import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { Coordinator } from '../src/coordinator';
import { Repository } from '../src/repository';
import type { BrowserPort, Sample } from '../src/browser';
import { newDay } from '../src/core';
import { foldPeriod } from '../src/period';
import { filename, project } from '../src/projection';
import { evaluatePeriod, formatCurrencyAmount, parseHourlyRate, valueMinorForMs } from '../src/valuation';

const HOUR = 3_600_000;
const MIN = 60_000;

it('computes INR 500/hr for 2h 45m, JPY 1/hr for 30m, and KWD 3-decimal precision', () => {
  const inrRate = parseHourlyRate('500', 'INR');
  expect(inrRate).toBe('50000');
  expect(formatCurrencyAmount(valueMinorForMs(2 * HOUR + 45 * MIN, inrRate!), 'INR')).toBe('INR 1,375.00');

  const jpyRate = parseHourlyRate('1', 'JPY');
  expect(jpyRate).toBe('1');
  expect(formatCurrencyAmount(valueMinorForMs(30 * MIN, jpyRate!), 'JPY')).toBe('JPY 1');

  const kwdRate = parseHourlyRate('12.345', 'KWD');
  expect(kwdRate).toBe('12345');
  expect(formatCurrencyAmount(valueMinorForMs(HOUR, kwdRate!), 'KWD')).toBe('KWD 12.345');
  expect(formatCurrencyAmount(valueMinorForMs(30 * MIN, kwdRate!), 'KWD')).toBe('KWD 6.173'); // 6172.5 -> 6173 half-up
});

it('rejects ambiguous, invalid, negative, zero, over-precision, and >1,000,000 inputs', () => {
  for (const bad of ['', '0', '0.00', '-10', '1e3', '1,000', '10.123', '1000000.01', '1000001']) {
    expect(parseHourlyRate(bad, 'USD')).toBeNull();
  }
  expect(parseHourlyRate('10.5', 'JPY')).toBeNull();
  expect(parseHourlyRate('10.1234', 'KWD')).toBeNull();
  expect(parseHourlyRate('1000000', 'USD')).toBe('100000000');
  expect(parseHourlyRate('1000000.000', 'KWD')).toBe('1000000000');
});

it('computes totals independently from lines and detects line-rounding differences', () => {
  // At JPY 1/hr, two 30m sites each round to JPY 1 (sum = 2), while 60m total = JPY 1!
  const day = newDay('2026-12-18', 1);
  day.sites = {
    'a.com': { ms: 30 * MIN, visits: 1 },
    'b.com': { ms: 30 * MIN, visits: 1 },
  };
  day.buckets[0] = 60 * MIN;
  day.coverage.fill(true);
  const period = foldPeriod('day', '2026-12-18', '2026-12-18', [day], null, 'UTC');
  const slip = evaluatePeriod(period, { currency: 'JPY', minorRate: '1' });
  expect(slip.totalFormatted).toBe('JPY 1');
  expect(slip.lines.map(l => l.formatted)).toEqual(['JPY 1', 'JPY 1']);
  expect(slip.roundingDifference).toBe(true);
});

it('handles overflow-safe maximum values (365 days at 1,000,000 KWD/hr) without precision loss', () => {
  const maxRate = parseHourlyRate('1000000', 'KWD')!;
  const yearMs = 365 * 24 * HOUR;
  const minor = valueMinorForMs(yearMs, maxRate);
  expect(minor).toBe(8_760_000_000_000n); // 8.76 billion KWD = 8.76 trillion fils
  expect(formatCurrencyAmount(minor, 'KWD')).toBe('KWD 8,760,000,000.000');
});

class FakeValuationBrowser implements BrowserPort {
  clock = Date.UTC(2026, 11, 18, 10, 0);
  marker = crypto.randomUUID();
  permitted = false;
  next: Sample = { candidate: { site: 'example.com', tab: 1, window: 1, sound: false }, idle: 'active' };
  now() { return this.clock; }
  async nonce() { return this.marker; }
  async permit() { return this.permitted; }
  async latch(value: boolean) { this.permitted = value; }
  async alarms() {}
  async sample() { return this.next; }
  threshold() {}
  invalidate() {}
}

it('keeps valuation rate out of broad Report, clears on Turn off, and projects total-only public print', async () => {
  const repo = new Repository(crypto.randomUUID());
  const browser = new FakeValuationBrowser();
  const coord = new Coordinator(repo, browser);
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  browser.clock += 60_000;
  await coord.event({ kind: 'refresh' });

  const setResp = await coord.command({ kind: 'valuationSet', config: { currency: 'USD', minorRate: '10000' } });
  expect(setResp.ok && setResp.report?.valuationEnabled).toBe(true);
  // Broad Report never exposes currency or minorRate.
  expect(JSON.stringify(setResp.ok ? setResp.report : {})).not.toContain('10000');
  expect(JSON.stringify(setResp.ok ? setResp.report : {})).not.toContain('USD');

  const readVal = await coord.command({ kind: 'valuationRead' });
  expect(readVal.ok && readVal.valuation).toEqual({ currency: 'USD', minorRate: '10000' });

  const day = newDay('2026-12-18', 1);
  day.sites['example.com'] = { ms: 30 * MIN, visits: 1 };
  day.buckets[0] = 30 * MIN;
  const period = foldPeriod('day', '2026-12-18', '2026-12-18', [day], null, 'UTC');
  const pub = project(period, { mode: 'valuation', names: [], joke: null, observation: false, character: false }, 'portrait', 'funny', true, [], readVal.ok ? readVal.valuation : null);
  expect(pub).toEqual({ mode: 'valuation', currency: 'USD', formattedTotal: 'USD 50.00', ongoing: true });
  expect(filename(pub)).toBe('internetreceipt-valuation.png');

  const cleared = await coord.command({ kind: 'valuationSet', config: null });
  expect(cleared.ok && cleared.report?.valuationEnabled).toBe(false);
  const afterClear = await coord.command({ kind: 'valuationRead' });
  expect(afterClear.ok && afterClear.valuation).toBeNull();
});
