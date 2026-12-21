import { afterEach, expect, it, vi } from 'vitest';
import { parseHTML } from 'linkedom';
import type { Root } from 'react-dom/client';
import { characters, type CharacterId } from '../src/characters';
import { addDates, newDay } from '../src/core';
import { foldPeriod } from '../src/period';
import { REPORT_PROTOCOL, type Command, type Report, type Response } from '../src/protocol';
import { FICTIONAL_WEEK_PERIOD, splitCharacterTitle, splitPosterDuration, weeklyRhythm } from '../src/weekly-scenes';

function makeWeekDays(start = '2026-12-07', activeCount = 7) {
  const days = [];
  for (let i = 0; i < activeCount; i++) {
    const d = newDay(addDates(start, i), 1);
    d.sites = {
      'youtube.com': { ms: (i + 1) * 900_000, visits: 3 },
      'github.com': { ms: 600_000, visits: 2 },
      'wikipedia.org': { ms: 400_000, visits: 1 },
      'example.com': { ms: 200_000, visits: 1 },
    };
    const dayTotal = Object.values(d.sites).reduce((s, v) => s + v.ms, 0);
    d.buckets[48] = dayTotal;
    d.coverage.fill(true);
    d.opens = 35;
    d.closes = 12;
    d.longest = 1_200_000;
    days.push(d);
  }
  return days;
}

function sampleReport(overrides: Partial<Report> = {}): Report {
  const periodDays = makeWeekDays();
  return {
    workerProtocol: REPORT_PROTOCOL,
    status: 'on',
    zone: 'UTC',
    idle: 180,
    audio: true,
    exclusions: [],
    today: '2026-12-14',
    dates: periodDays.map(d => d.date),
    focusDates: [],
    day: periodDays[periodDays.length - 1]!,
    revision: 1,
    generation: 1,
    comparison: null,
    activity: 'active',
    retention: 90,
    archiveStart: null,
    archiveDates: [],
    theme: 'light',
    voice: 'funny',
    siteHumor: true,
    alerts: false,
    badge: true,
    gentle: false,
    reachedSite: null,
    guardProblem: false,
    reminderEnabled: false,
    reminderMinute: 1320,
    reminderAvailable: false,
    reminderPending: null,
    focus: {
      badge: true,
      sound: false,
      autoOpen: true,
      session: null,
      slip: null,
      completion: null,
    },
    valuationEnabled: false,
    reflection: null,
    focusReflections: [],
    reflectionDates: [],
    periodDays,
    previousDays: [],
    cutoff: 40,
    recapReady: true,
    recovery: null,
    ...overrides,
  };
}

async function setupDom(hash = '') {
  const dom = parseHTML(`<!doctype html><html><body><div id="root"></div></body></html>`);
  (dom.document as unknown as Record<string, unknown>).oninput = null;
  (dom.document as unknown as Record<string, unknown>).onchange = null;
  const win = dom.window as unknown as Record<string, unknown>;
  vi.stubGlobal('window', dom.window);
  vi.stubGlobal('document', dom.document);
  vi.stubGlobal('navigator', dom.navigator);
  vi.stubGlobal('HTMLElement', win.HTMLElement);
  vi.stubGlobal('HTMLInputElement', win.HTMLInputElement);
  vi.stubGlobal('HTMLTextAreaElement', win.HTMLTextAreaElement);
  vi.stubGlobal('HTMLSelectElement', win.HTMLSelectElement);
  vi.stubGlobal('HTMLDialogElement', win.HTMLDialogElement ?? win.HTMLElement);
  vi.stubGlobal('Node', win.Node);
  vi.stubGlobal('Element', win.Element);
  vi.stubGlobal('Event', win.Event);
  vi.stubGlobal('KeyboardEvent', win.KeyboardEvent);
  vi.stubGlobal('location', { hash });
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0));
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  return dom;
}

let activeRoot: Root | null = null;
let lastAct: ((cb: () => Promise<void> | void) => Promise<void>) | null = null;

afterEach(async () => {
  if (activeRoot && lastAct) {
    await lastAct(() => { activeRoot!.unmount(); });
    activeRoot = null;
  }
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('splits poster durations and character titles cleanly for every case', () => {
  expect(splitPosterDuration(0)).toEqual({ primary: '0 min', secondary: null, single: true });
  expect(splitPosterDuration(30_000)).toEqual({ primary: '<1 min', secondary: null, single: true });
  expect(splitPosterDuration(42 * 60_000)).toEqual({ primary: '42 min', secondary: null, single: true });
  expect(splitPosterDuration(18 * 3_600_000 + 42 * 60_000)).toEqual({ primary: '18h', secondary: '42m', single: false });
  expect(splitPosterDuration(2 * 3_600_000)).toEqual({ primary: '2h', secondary: '00m', single: false });

  expect(FICTIONAL_WEEK_PERIOD.buckets.reduce<number>((s, v) => s + (v ?? 0), 0)).toBe(FICTIONAL_WEEK_PERIOD.total);
  expect(FICTIONAL_WEEK_PERIOD.sites.reduce((s, v) => s + v.ms, 0)).toBe(FICTIONAL_WEEK_PERIOD.total);

  for (const id of Object.keys(characters) as CharacterId[]) {
    const [lead, tail] = splitCharacterTitle(characters[id].title);
    expect(`${lead} ${tail}`.trim()).toBe(characters[id].title);
    expect(lead.length).toBeGreaterThan(0);
  }
});

it('computes honest 7-day rhythm preserving gaps and peak day from period buckets', () => {
  const days = makeWeekDays('2026-12-07', 3);
  const period = foldPeriod('week', '2026-12-07', '2026-12-14', days, null, 'UTC');
  const rhythm = weeklyRhythm(period);
  expect(rhythm.days).toHaveLength(7);
  expect(rhythm.days.filter(d => d.active)).toHaveLength(3);
  expect(rhythm.days.slice(3).every(d => !d.active && d.ms === null)).toBe(true);
  expect(rhythm.peak?.label).toBe('Wed');
  expect(rhythm.peak?.fullLabel).toBe('Wednesday');
  expect(rhythm.leadSharePct).toBeGreaterThan(0);
  expect(rhythm.topSharePct).toBeGreaterThan(rhythm.leadSharePct);
});

it('renders steady pending frame, factual sparse fallback, full four-scene story, and isolated sample preview', async () => {
  const dom = await setupDom('#weekly');
  const React = (await import('react')).default;
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { Weekly } = await import('../src/weekly-scenes');
  lastAct = act;

  const root = createRoot(dom.document.getElementById('root')!);
  activeRoot = root;

  const days = makeWeekDays('2026-12-07', 7);
  const period = foldPeriod('week', '2026-12-07', '2026-12-14', days, '38 min less vs previous week', 'UTC');
  const present = vi.fn();
  const exit = vi.fn();

  // Pending state must not flash the ineligible fallback
  await act(async () => {
    root.render(React.createElement(Weekly, {
      period: { ...period, activeDates: 0, days: [] },
      pending: true,
      exit,
      receipt: vi.fn(),
      share: vi.fn(),
      sharePersonality: vi.fn(),
      copy: null,
      shift: null,
    }));
  });
  expect(dom.document.querySelector('.weekly-pending')).not.toBeNull();
  expect(dom.document.body.textContent).not.toContain('at least three recorded browsing dates');

  // Full eligible week
  await act(async () => {
    root.render(React.createElement(Weekly, {
      period,
      present,
      exit,
      receipt: vi.fn(),
      share: vi.fn(),
      sharePersonality: vi.fn(),
      copy: 'A playful note.',
      shift: 'github.com moved from #3 to #2 among recorded sites.',
    }));
  });

  expect(dom.document.querySelector('.scene-0')).not.toBeNull();
  expect(dom.document.querySelector('.scene-count')?.textContent).toBe('01 / 04');
  expect(dom.document.querySelector('.weekly-total')?.textContent).toContain('h');
  expect(dom.document.querySelectorAll('.rhythm-col')).toHaveLength(7);

  const clickButton = async (label: string) => {
    const btn = Array.from(dom.document.querySelectorAll('button')).find(b => b.textContent?.includes(label));
    expect(btn).toBeTruthy();
    await act(async () => { btn!.click(); });
  };

  await clickButton('Next');
  expect(dom.document.querySelector('.scene-1')).not.toBeNull();
  expect(dom.document.querySelector('.weekly-scene')?.getAttribute('data-dir')).toBe('forward');
  expect(dom.document.querySelectorAll('.regulars li')).toHaveLength(3);
  expect(dom.document.body.textContent).toContain('github.com moved from #3 to #2 among recorded sites.');

  await clickButton('Next');
  expect(dom.document.querySelector('.scene-2')).not.toBeNull();
  expect(present).toHaveBeenCalledWith('weekly', 'collector');
  expect(dom.document.querySelector('.character-thread-svg.thread-collector')).not.toBeNull();
  expect(dom.document.querySelector('.scene-2 .art img')?.getAttribute('src')).toBe('/assets/collector-original.png');

  await clickButton('Next');
  expect(dom.document.querySelector('.scene-3')).not.toBeNull();
  expect(dom.document.querySelector('.weekly-mini-paper')).not.toBeNull();
  expect(dom.document.body.textContent).toContain('View receipt');
  expect(dom.document.body.textContent).toContain('Make a shareable receipt');

  await clickButton('Back');
  expect(dom.document.querySelector('.scene-2')).not.toBeNull();
  expect(dom.document.querySelector('.weekly-scene')?.getAttribute('data-dir')).toBe('back');

  await act(async () => {
    const evt = new window.Event('keydown', { bubbles: true });
    Object.defineProperty(evt, 'key', { value: 'Escape' });
    window.dispatchEvent(evt);
  });
  expect(exit).toHaveBeenCalledTimes(1);

  // Sparse eligible week with no shift, 2 sites, under 1h, and no character
  const sparseDays = [0, 2, 4].map(offset => {
    const d = newDay(addDates('2026-12-07', offset), 1);
    d.sites = { 'example.com': { ms: 300_000, visits: 1 }, 'model.org': { ms: 180_000, visits: 1 } };
    d.buckets[40] = 480_000;
    d.opens = 6;
    d.coverage.fill(true);
    return d;
  });
  const sparse = foldPeriod('week', '2026-12-07', '2026-12-14', sparseDays, null, 'UTC');
  await act(async () => {
    root.render(React.createElement(Weekly, {
      period: sparse,
      initialScene: 2,
      exit,
      receipt: vi.fn(),
      share: vi.fn(),
      sharePersonality: vi.fn(),
      copy: null,
      shift: null,
    }));
  });
  expect(dom.document.querySelector('.character-fallback')).not.toBeNull();
  expect(dom.document.querySelector('.character-stage')).toBeNull();
  expect(dom.document.body.textContent).toContain('A week in numbers.');
  expect(dom.document.body.textContent).toContain('18');

  // Ineligible week offers isolated Fictional sample preview without mixing real actions
  const ineligible = foldPeriod('week', '2026-12-07', '2026-12-14', sparseDays.slice(0, 1), null, 'UTC');
  await act(async () => {
    root.render(React.createElement(Weekly, {
      period: ineligible,
      exit,
      receipt: vi.fn(),
      share: vi.fn(),
      sharePersonality: vi.fn(),
      copy: null,
      shift: null,
    }));
  });
  expect(dom.document.body.textContent).toContain('at least three recorded browsing dates');
  await clickButton('Preview sample week');
  expect(dom.document.querySelector('.scene-0')).not.toBeNull();
  expect(dom.document.body.textContent).toContain('Fictional sample · Not your data');
  expect(dom.document.querySelector('.weekly-total')?.textContent).toBe('18h 42m');
  await clickButton('Next');
  await clickButton('Next');
  expect(dom.document.querySelector('.scene-2')).not.toBeNull();
  expect(dom.document.body.textContent).toContain('The Tab Collector');
  expect(dom.document.body.textContent).toContain('Sample preview · Not shareable');
  expect(dom.document.querySelector('.scene-2 .art img')?.getAttribute('src')).toBe('/assets/collector-original.png');
  await clickButton('Next');
  expect(dom.document.querySelector('.scene-3')).not.toBeNull();
  expect(dom.document.querySelector('.weekly-mini-paper .sample-stamp')?.textContent).toBe('Fictional sample');
  await clickButton('Exit sample preview');
  expect(dom.document.querySelector('[data-weekly-sample="trigger"]')).not.toBeNull();
});

it('retains selected week on exit, skips double paper release on View receipt, and returns to Weekly from ShareEditor', async () => {
  const dom = await setupDom('#overview');
  const commands: Command[] = [];
  const report = sampleReport();

  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: { addListener() {}, removeListener() {} },
      sendMessage: async (cmd: Command): Promise<Response> => {
        commands.push(cmd);
        return { ok: true, report };
      },
    },
  });

  const React = (await import('react')).default;
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { App } = await import('../src/ui');
  lastAct = act;

  const present = vi.fn();
  const root = createRoot(dom.document.getElementById('root')!);
  activeRoot = root;

  await act(async () => {
    root.render(React.createElement(App, { popup: false, present }));
  });

  const click = async (text: string) => {
    const btn = Array.from(dom.document.querySelectorAll('button')).find(b => b.textContent?.includes(text));
    expect(btn).toBeTruthy();
    await act(async () => { btn!.click(); });
  };

  await click('Last week’s recap is ready');
  expect(dom.document.querySelector('.scene-0')).not.toBeNull();
  const commandCountAfterEnter = commands.length;

  await click('Next');
  await click('Next');
  await click('Next');
  expect(dom.document.querySelector('.scene-3')).not.toBeNull();
  // Zero extra worker commands while stepping through Weekly Wrapped
  expect(commands.length).toBe(commandCountAfterEnter);

  // Opening ShareEditor from Weekly provides back button to Weekly Wrapped on the same scene
  await click('Make a shareable receipt');
  expect(dom.document.querySelector('.share-editor')).not.toBeNull();
  await click('← Weekly Wrapped');
  expect(dom.document.querySelector('.scene-3')).not.toBeNull();

  // Clicking View receipt from Scene 4 skips the second long Last Tooth entrance
  present.mockClear();
  await click('View receipt');
  expect(dom.document.querySelector('.private-receipt-col .paper')).not.toBeNull();
  expect(present).not.toHaveBeenCalledWith('receipt', expect.anything());
});
