import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Chromium, type BrowserPort, type Sample } from '../src/browser';
import { Coordinator } from '../src/coordinator';
import { initial, newDay, observe, total } from '../src/core';
import { Repository } from '../src/repository';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

class AccBrowser implements BrowserPort {
  wall = Date.UTC(2026, 11, 19, 10);
  mono = 0;
  id = crypto.randomUUID();
  enabled = false;
  sampleDelayMs = 0;
  queries = 0;
  next: Sample = { idle: 'active', candidate: { site: 'youtube.com', tab: 1, window: 1, sound: true } };
  get clock() { return this.wall; }
  set clock(v: number) { this.mono += v - this.wall; this.wall = v; }
  now() { return this.wall; }
  monotonic() { return this.mono; }
  async nonce() { return this.id; }
  async latch(v: boolean) { this.enabled = v; }
  async permit() { return this.enabled; }
  async alarms() {}
  threshold() {}
  invalidate() {}
  async sample(): Promise<Sample> {
    this.queries++;
    if (this.sampleDelayMs > 0) {
      this.clock += this.sampleDelayMs;
      await new Promise(r => setTimeout(r, this.sampleDelayMs));
    }
    return this.next;
  }
}

describe('tracking accuracy acceptance suite', () => {
  it('Diag 1: preserves prior elapsed time across Brave YouTube SPA / Shorts rapid tabs.onUpdated burst', async () => {
    const repo = new Repository(crypto.randomUUID());
    const browser = new AccBrowser();
    const coord = new Coordinator(repo, browser, async () => true);
    const start = await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    expect(start.ok).toBe(true);

    browser.clock += 50_000;
    browser.sampleDelayMs = 25;

    const p1 = coord.event({ kind: 'tab', tab: 1 }, undefined, undefined, undefined, 1);
    await new Promise(r => setTimeout(r, 18));
    const p2 = coord.event({ kind: 'tab', tab: 1 });
    await new Promise(r => setTimeout(r, 2));
    const p3 = coord.event({ kind: 'tab', tab: 1, nav: true }, undefined, undefined, undefined, 1);
    await Promise.all([p1, p2, p3]);

    browser.sampleDelayMs = 0;
    const read = await coord.command({ kind: 'read' });
    expect(read.ok).toBe(true);
    const day = read.ok ? read.report?.day : null;
    expect(day?.sites['youtube.com']?.ms).toBeGreaterThanOrEqual(50_000);
    expect(day?.sites['youtube.com']?.visits).toBe(1);
    expect(day?.partial).toBe(true); // only initial start-of-quarter partial, not artificial mid-session break
  });

  it('Diag 2: preserves prior 35s interval across Cmd+T (onCreated + onActivated + onUpdated loading)', async () => {
    const repo = new Repository(crypto.randomUUID());
    const browser = new AccBrowser();
    const coord = new Coordinator(repo, browser, async () => true);
    const start = await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    expect(start.ok).toBe(true);

    browser.clock += 35_000;
    browser.sampleDelayMs = 10;
    browser.next = { idle: 'active', candidate: null, reason: 'no-site' };

    const p1 = coord.event({ kind: 'refresh' }, undefined, undefined, { window: 1, tab: 2, event: 'open', incognito: false });
    await new Promise(r => setTimeout(r, 1));
    const p2 = coord.event({ kind: 'activate', window: 1, tab: 2 });
    await new Promise(r => setTimeout(r, 15));
    const p3 = coord.event({ kind: 'tab', tab: 2, nav: true }, undefined, undefined, undefined, 2);
    await Promise.all([p1, p2, p3]);

    browser.sampleDelayMs = 0;
    const read = await coord.command({ kind: 'read' });
    expect(read.ok).toBe(true);
    const day = read.ok ? read.report?.day : null;
    expect(day?.sites['youtube.com']?.ms).toBeGreaterThanOrEqual(35_000);
    expect(day?.sites['youtube.com']?.ms).toBeLessThanOrEqual(35_100);
    expect(day?.sites['youtube.com']?.visits).toBe(1);
    expect(day?.opens).toBe(1);
  });

  it('Diag 3: preserves [120s, 180.5s) on active -> idle discovered by checkpoint refresh before idle.onStateChanged', () => {
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    const yt = { site: 'youtube.com', tab: 1, window: 1, sound: true };
    const t0 = Date.UTC(2026, 11, 19, 10);

    observe(state, days, { at: t0, end: t0, candidate: yt, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: t0 + 60_000, end: t0 + 60_000, candidate: yt, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: t0 + 120_000, end: t0 + 120_000, candidate: yt, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: t0 + 180_500, end: t0 + 180_500, candidate: yt, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });

    expect(days['2026-12-19']!.sites['youtube.com']!.ms).toBe(180_500);
  });

  it('Diag 4: preserves prior idle audio interval when user becomes active and clicks next silent video before idle.onStateChanged', () => {
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    const ytSound = { site: 'youtube.com', tab: 1, window: 1, sound: true };
    const ytSilent = { site: 'youtube.com', tab: 1, window: 1, sound: false };
    const t0 = Date.UTC(2026, 11, 19, 10);

    observe(state, days, { at: t0, end: t0, candidate: ytSound, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: t0 + 10_000, end: t0 + 10_000, candidate: ytSound, idle: 'idle', hint: { kind: 'idle' }, nonce: 'n' });
    observe(state, days, { at: t0 + 70_000, end: t0 + 70_000, candidate: ytSound, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: t0 + 125_000, end: t0 + 125_000, candidate: ytSilent, idle: 'active', hint: { kind: 'tab', tab: 1, nav: true }, nonce: 'n' });

    const day = days['2026-12-19']!;
    expect(day.sites['youtube.com']!.ms).toBe(125_000);
    expect(day.audio).toBe(115_000);
  });

  it('Diag 5: credits verified >=5s sustained idle audio including recovery when confirm timer is missed by SW suspension', () => {
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    const ytSound = { site: 'youtube.com', tab: 1, window: 1, sound: true };
    const ytSilent = { site: 'youtube.com', tab: 1, window: 1, sound: false };
    const t0 = Date.UTC(2026, 11, 19, 10);

    observe(state, days, { at: t0, end: t0, candidate: ytSound, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: t0 + 10_000, end: t0 + 10_000, candidate: ytSound, idle: 'idle', hint: { kind: 'idle' }, nonce: 'n' });
    observe(state, days, { at: t0 + 40_000, end: t0 + 40_000, candidate: ytSilent, idle: 'idle', hint: { kind: 'tab', tab: 1, sound: true }, nonce: 'n' });
    observe(state, days, { at: t0 + 42_000, end: t0 + 42_000, candidate: ytSound, idle: 'idle', hint: { kind: 'tab', tab: 1, sound: true }, nonce: 'n' });
    // Intermediate SPA status event at 44s while awaiting 5s confirmation must not drop [42s, 44s)
    observe(state, days, { at: t0 + 44_000, end: t0 + 44_000, candidate: ytSound, idle: 'idle', hint: { kind: 'tab', tab: 1 }, nonce: 'n' });
    // Simulate SW suspension delaying next sample until 100s checkpoint
    observe(state, days, { at: t0 + 100_000, end: t0 + 100_000, candidate: ytSound, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });

    const day = days['2026-12-19']!;
    expect(day.sites['youtube.com']!.ms).toBe(98_000);
    expect(day.audio).toBe(88_000);
  });

  it('Diag 6: protects YouTube audible toggle + concurrent background tab loading from interval loss', async () => {
    const repo = new Repository(crypto.randomUUID());
    const browser = new AccBrowser();
    const coord = new Coordinator(repo, browser, async () => true);
    const start = await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    expect(start.ok).toBe(true);

    browser.clock += 50_000;
    browser.sampleDelayMs = 15;
    const p1 = coord.event({ kind: 'tab', tab: 1, sound: true });
    await new Promise(r => setTimeout(r, 5));
    const p2 = coord.event({ kind: 'tab', tab: 99, nav: true }, undefined, undefined, undefined, 99);
    await Promise.all([p1, p2]);

    browser.sampleDelayMs = 0;
    const read = await coord.command({ kind: 'read' });
    const day = read.ok ? read.report?.day : null;
    expect(day?.sites['youtube.com']?.ms).toBeGreaterThanOrEqual(50_000);
    expect(day?.sites['youtube.com']?.visits).toBe(1);
  });

  it('does not cancel the 5s sound confirmation timer on harmless SPA tab updates', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const repo = new Repository(crypto.randomUUID());
    const browser = new AccBrowser();
    vi.setSystemTime(browser.clock);
    const coord = new Coordinator(repo, browser, async () => true);
    const start = await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    expect(start.ok).toBe(true);

    browser.clock += 10_000;
    browser.next = { idle: 'idle', candidate: { site: 'youtube.com', tab: 1, window: 1, sound: false } };
    await coord.event({ kind: 'idle' }, 'idle');

    browser.clock += 2_000;
    browser.next = { idle: 'idle', candidate: { site: 'youtube.com', tab: 1, window: 1, sound: true } };
    await coord.event({ kind: 'tab', tab: 1, sound: true });

    // Harmless SPA URL/status update 1s later
    browser.clock += 1_000;
    await coord.event({ kind: 'tab', tab: 1, nav: true }, undefined, undefined, undefined, 1);

    // Confirm at +4s more (5s total since soundSince = +12s)
    browser.clock += 4_000;
    await vi.advanceTimersByTimeAsync(5_000);
    const nextMacro = () => new Promise<void>(resolve => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => { ch.port1.close(); resolve(); };
      ch.port2.postMessage(null);
    });
    for (let i = 0; i < 50; i++) {
      await nextMacro();
      if ((await repo.read()).state.cursor?.mode === 'audio') break;
    }
    expect((await repo.read()).state.cursor?.mode).toBe('audio');
    const read = await coord.command({ kind: 'read' });
    expect(read.ok && read.report?.day?.audio).toBe(5_000);
    expect(read.ok && read.report?.day?.sites['youtube.com']?.ms).toBe(15_000);
  });

  it('preserves 40s prior time across activate(tab 2) overlapped by tab 2 loading', async () => {
    const repo = new Repository(crypto.randomUUID());
    const browser = new AccBrowser();
    const coord = new Coordinator(repo, browser, async () => true);
    const start = await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    expect(start.ok).toBe(true);

    browser.clock += 40_000;
    browser.sampleDelayMs = 15;
    browser.next = { idle: 'active', candidate: { site: 'example.org', tab: 2, window: 1, sound: false } };
    const p1 = coord.event({ kind: 'activate', window: 1, tab: 2 });
    await new Promise(r => setTimeout(r, 5));
    const p2 = coord.event({ kind: 'tab', tab: 2, nav: true }, undefined, undefined, undefined, 2);
    await Promise.all([p1, p2]);

    browser.sampleDelayMs = 0;
    const read = await coord.command({ kind: 'read' });
    const day = read.ok ? read.report?.day : null;
    expect(day?.sites['youtube.com']?.ms).toBeGreaterThanOrEqual(40_000);
  });

  it('preserves 35s across Cmd+T then Cmd+W within 2s without bridging closed gap', async () => {
    const repo = new Repository(crypto.randomUUID());
    const browser = new AccBrowser();
    const coord = new Coordinator(repo, browser, async () => true);
    const start = await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    expect(start.ok).toBe(true);

    browser.clock += 35_000;
    browser.sampleDelayMs = 10;
    browser.next = { idle: 'active', candidate: null, reason: 'no-site' };
    await Promise.all([
      coord.event({ kind: 'refresh' }, undefined, undefined, { window: 1, tab: 2, event: 'open', incognito: false }),
      coord.event({ kind: 'activate', window: 1, tab: 2 }),
      coord.event({ kind: 'tab', tab: 2, nav: true }, undefined, undefined, undefined, 2),
    ]);

    browser.clock += 2_000;
    browser.next = { idle: 'active', candidate: { site: 'youtube.com', tab: 1, window: 1, sound: true } };
    await Promise.all([
      coord.event({ kind: 'tab', tab: 2 }, undefined, undefined, { window: 1, tab: 2, event: 'close' }, 2),
      coord.event({ kind: 'activate', window: 1, tab: 1 }),
    ]);

    browser.sampleDelayMs = 0;
    browser.clock += 3_000;
    const read = await coord.command({ kind: 'read' });
    const day = read.ok ? read.report?.day : null;
    const ytMs = day?.sites['youtube.com']?.ms ?? 0;
    expect(ytMs).toBeGreaterThanOrEqual(38_000);
    expect(ytMs).toBeLessThan(38_500); // must NOT bridge the 2s blank tab gap!
  });

  it('treats Chromium sample where only sound flipped between reads as consistent rather than UnstableObservation', async () => {
    const window = { id: 1, type: 'normal', incognito: false, state: 'normal', focused: true };
    const tab1 = { id: 7, windowId: 1, active: true, incognito: false, discarded: false, audible: true, mutedInfo: { muted: false }, url: 'https://www.youtube.com/watch?v=test' };
    const tab2 = { ...tab1, audible: false };
    vi.stubGlobal('chrome', {
      idle: { queryState: vi.fn().mockResolvedValue('active') },
      windows: { getAll: vi.fn().mockResolvedValue([window]) },
      tabs: { query: vi.fn().mockResolvedValueOnce([tab1]).mockResolvedValueOnce([tab2]) },
    });
    const port = new Chromium();
    await expect(port.sample(180)).resolves.toEqual({
      idle: 'active',
      candidate: { site: 'youtube.com', tab: 7, window: 1, sound: false },
    });
  });

  it('never double-counts active time across active -> idle -> audio transitions', () => {
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    const ytSound = { site: 'youtube.com', tab: 1, window: 1, sound: true };
    const t0 = Date.UTC(2026, 11, 19, 10);

    observe(state, days, { at: t0, end: t0, candidate: ytSound, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    // 10s active -> still <5s sound? Wait: sound started at 10s right as user became idle at 12s
    observe(state, days, { at: t0 + 10_000, end: t0 + 10_000, candidate: { ...ytSound, sound: false }, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: t0 + 11_000, end: t0 + 11_000, candidate: ytSound, idle: 'active', hint: { kind: 'tab', tab: 1, sound: true }, nonce: 'n' });
    observe(state, days, { at: t0 + 12_000, end: t0 + 12_000, candidate: ytSound, idle: 'idle', hint: { kind: 'idle' }, nonce: 'n' });
    observe(state, days, { at: t0 + 16_000, end: t0 + 16_000, candidate: ytSound, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });

    const day = days['2026-12-19']!;
    expect(day.sites['youtube.com']!.ms).toBe(16_000);
    expect(total(day)).toBe(16_000);
    expect(day.audio).toBe(4_000); // [11s, 12s) already credited active, [12s, 16s) credited audio!
  });

  it('negative safeguards: refuses <5s idle chirps, muted playback, locked screen, missed lock, and >90s gaps', () => {
    const t0 = Date.UTC(2026, 11, 19, 10);
    const ytSound = { site: 'youtube.com', tab: 1, window: 1, sound: true };
    const ytMuted = { site: 'youtube.com', tab: 1, window: 1, sound: false };

    // 1. 4s chirp while idle -> 0ms
    {
      const state = initial('UTC');
      state.status = 'on';
      const days: Record<string, ReturnType<typeof newDay>> = {};
      observe(state, days, { at: t0, end: t0, candidate: ytSound, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });
      observe(state, days, { at: t0 + 4_000, end: t0 + 4_000, candidate: ytMuted, idle: 'idle', hint: { kind: 'tab', tab: 1, sound: true }, nonce: 'n' });
      expect(Object.values(days).reduce((n, d) => n + total(d), 0)).toBe(0);
    }

    // 2. Missed lock (active -> locked via refresh) -> rejected
    {
      const state = initial('UTC');
      state.status = 'on';
      const days: Record<string, ReturnType<typeof newDay>> = {};
      observe(state, days, { at: t0, end: t0, candidate: ytSound, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
      observe(state, days, { at: t0 + 30_000, end: t0 + 30_000, candidate: null, idle: 'locked', hint: { kind: 'refresh' }, nonce: 'n' });
      expect(Object.values(days).reduce((n, d) => n + total(d), 0)).toBe(0);
    }

    // 3. Sleep >90s gap -> rejected
    {
      const state = initial('UTC');
      state.status = 'on';
      const days: Record<string, ReturnType<typeof newDay>> = {};
      observe(state, days, { at: t0, end: t0, candidate: ytSound, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
      observe(state, days, { at: t0 + 91_000, end: t0 + 91_000, candidate: ytSound, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
      expect(Object.values(days).reduce((n, d) => n + total(d), 0)).toBe(0);
      expect(days['2026-12-19']!.partial).toBe(true);
    }
  });
});
