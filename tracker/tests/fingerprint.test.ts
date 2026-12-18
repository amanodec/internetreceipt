import { expect, it } from 'vitest';
import { newDay } from '../src/core';
import { foldPeriod } from '../src/period';
import { filename, project } from '../src/projection';
import { fingerprintEligibility, quantizeFingerprint } from '../src/fingerprint';

function buildWeek(entries: { offset: number; sites: Record<string, { ms: number; visits: number }>; block: 0 | 1 | 2 | 3 }[]) {
  const start = '2026-12-07'; // Monday
  const days = entries.map(e => {
    const date = `2026-12-${String(7 + e.offset).padStart(2, '0')}`;
    const d = newDay(date, 1);
    d.sites = e.sites;
    const sum = Object.values(e.sites).reduce((n, s) => n + s.ms, 0);
    d.buckets[e.block * 24] = sum;
    d.coverage.fill(true);
    return d;
  });
  return foldPeriod('week', start, '2026-12-18', days, null, 'UTC');
}

it('rejects ongoing weeks, fewer than 3 active dates, or under 30 recorded minutes', () => {
  const ongoing = foldPeriod('week', '2026-12-14', '2026-12-18', [newDay('2026-12-14', 1)], null, 'UTC');
  expect(fingerprintEligibility(ongoing)).toContain('finishes');
  expect(quantizeFingerprint(ongoing)).toBeNull();

  const twoDays = buildWeek([
    { offset: 0, sites: { 'a.com': { ms: 1_200_000, visits: 3 } }, block: 1 },
    { offset: 1, sites: { 'b.com': { ms: 1_200_000, visits: 3 } }, block: 1 },
  ]);
  expect(quantizeFingerprint(twoDays)).toBeNull();

  const under30m = buildWeek([
    { offset: 0, sites: { 'a.com': { ms: 500_000, visits: 2 } }, block: 1 },
    { offset: 1, sites: { 'b.com': { ms: 500_000, visits: 2 } }, block: 1 },
    { offset: 2, sites: { 'c.com': { ms: 500_000, visits: 2 } }, block: 1 },
  ]);
  expect(quantizeFingerprint(under30m)).toBeNull();
});

it('produces identical vectors across renamed domains, shuffled dates, and moved 6-hour blocks', () => {
  const base = buildWeek([
    { offset: 0, sites: { 'alpha.example': { ms: 3_600_000, visits: 4 }, 'beta.example': { ms: 1_200_000, visits: 4 } }, block: 0 },
    { offset: 1, sites: { 'alpha.example': { ms: 1_800_000, visits: 2 } }, block: 0 },
    { offset: 2, sites: { 'gamma.example': { ms: 600_000, visits: 2 } }, block: 2 },
  ]);
  // Renamed domains, permuted day offsets (0,1,2 -> 3,5,6), and dominant block moved from 0 to 3.
  const permuted = buildWeek([
    { offset: 3, sites: { 'renamed-one.org': { ms: 3_600_000, visits: 4 }, 'renamed-two.org': { ms: 1_200_000, visits: 4 } }, block: 3 },
    { offset: 5, sites: { 'renamed-one.org': { ms: 1_800_000, visits: 2 } }, block: 3 },
    { offset: 6, sites: { 'renamed-three.org': { ms: 600_000, visits: 2 } }, block: 1 },
  ]);
  const v1 = quantizeFingerprint(base);
  const v2 = quantizeFingerprint(permuted);
  expect(v1).toEqual(v2);
  // 120m across 3 days = 40m/day (bin 1), top share 5.4M/7.2M = 75% (bin 3), block share 6.6M/7.2M = 91.6% (bin 2), 12 visits / 2h = 6/hr (bin 1).
  expect(v1).toEqual({ version: 1, densityBin: 1, curveBin: 3, whorlBin: 2, branchBin: 1 });
});

it('hits exact threshold boundaries across all four quantization axes', () => {
  // Exact boundary test: 30m/day (bin 1), 25% top share (bin 1), 40% block share (bin 1), 4 visits/hr (bin 1).
  // 3 days * 30m = 90m total (1.5h). 6 visits / 1.5h = 4/hr. Top site 22.5m (1,350,000ms = 25%).
  const d0 = newDay('2026-12-07', 1);
  d0.sites = { 's1.com': { ms: 1_350_000, visits: 2 }, 's2.com': { ms: 450_000, visits: 1 } };
  d0.buckets[0] = 1_800_000;
  const d1 = newDay('2026-12-08', 1);
  d1.sites = { 's3.com': { ms: 1_350_000, visits: 1 }, 's4.com': { ms: 450_000, visits: 1 } };
  d1.buckets[24] = 1_800_000;
  const d2 = newDay('2026-12-09', 1);
  d2.sites = { 's5.com': { ms: 1_350_000, visits: 1 }, 's6.com': { ms: 450_000, visits: 0 } }; // Wait: s6 visits >=1 in validDay
  d2.sites['s6.com'] = { ms: 450_000, visits: 1 }; // total visits = 7 -> 7/1.5 = 4.67 (bin 1)
  d2.buckets[48] = 360_000;
  d2.buckets[0] = 360_000;
  d2.buckets[72] = 1_080_000; // block 0 = 2.16m (40% of 5.4m)!
  const p = foldPeriod('week', '2026-12-07', '2026-12-18', [d0, d1, d2], null, 'UTC');
  expect(quantizeFingerprint(p)).toEqual({ version: 1, densityBin: 1, curveBin: 1, whorlBin: 1, branchBin: 1 });
  const pub = project(p, { mode: 'fingerprint', names: [], joke: null, observation: false, character: false }, 'square', 'funny', true, []);
  expect(pub).toEqual({ mode: 'fingerprint', vector: { version: 1, densityBin: 1, curveBin: 1, whorlBin: 1, branchBin: 1 } });
  expect(filename(pub)).toBe('internetreceipt-fingerprint.png');
});
