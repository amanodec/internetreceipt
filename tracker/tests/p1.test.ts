import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import { Chromium, type BrowserPort, type Sample } from '../src/browser';
import { Coordinator } from '../src/coordinator';
import { civilBounds, compare, initial, newDay, observe, total } from '../src/core';
import { foldPeriod, weekComparison } from '../src/period';
import { Repository } from '../src/repository';

const nextMacro = () => new Promise<void>(resolve => {
  const ch = new MessageChannel();
  ch.port1.onmessage = () => { ch.port1.close(); resolve(); };
  ch.port2.postMessage(null);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

class P1Browser implements BrowserPort {
  private wall = Date.UTC(2026, 11, 19, 9);
  mono = 0;
  get clock() { return this.wall; }
  set clock(value: number) { this.mono += value - this.wall; this.wall = value; }
  id = crypto.randomUUID();
  enabled = false;
  queries = 0;
  lag = 0;
  next: Sample = { idle: 'active', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
  nowOverride: (() => number) | null = null;
  sampleOverride: (() => Promise<Sample>) | null = null;
  now() { return this.nowOverride ? this.nowOverride() : this.clock; }
  monotonic() { return this.mono; }
  async nonce() { return this.id; }
  async latch(v: boolean) { this.enabled = v; }
  async permit() { return this.enabled; }
  async alarms() {}
  threshold() {}
  invalidate() {}
  async sample() {
    this.queries++;
    this.clock += this.lag;
    if (this.sampleOverride) return this.sampleOverride();
    return this.next;
  }
}

it('P1-A (T4): separates unrelated background tab updates and overlapping activation+update without losing foreground time', async () => {
  const base = Date.UTC(2026, 11, 19, 9);

  // 1. Overlapping background tab(55) updates at 55s -> 65s, 1 visit, 0 extra samples
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P1Browser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });
    const samplesBefore = browser.queries;

    browser.clock = base + 55_000;
    await Promise.all([
      coord.event({ kind: 'tab', tab: 55 }),
      coord.event({ kind: 'tab', tab: 55 }),
    ]);
    expect(browser.queries - samplesBefore).toBeLessThanOrEqual(2);

    browser.clock = base + 65_000;
    await coord.event({ kind: 'refresh' });
    const snap = await repo.read();
    const day = (await repo.days(snap, Object.keys(snap.state.refs)))['2026-12-19']!;
    expect(day.sites['example.com']).toEqual({ ms: 65_000, visits: 1 });
  }

  // 2. 60 sequential background tab(55) updates with 80ms read lag -> 70,000 ms (no 4,720 ms wait loss)
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P1Browser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });

    browser.lag = 80;
    for (let s = 11; s <= 70; s++) {
      browser.clock = base + s * 1000;
      await coord.event({ kind: 'tab', tab: 55 });
    }
    browser.lag = 0;
    browser.clock = base + 70_000;
    const read = await coord.command({ kind: 'read' });
    expect(read).toMatchObject({ ok: true });
    const day = read.ok ? read.report?.day : null;
    expect(day?.sites['example.com']).toEqual({ ms: 70_000, visits: 1 });
  }

  // 3. Overlapping activate(tab 2) + tab(2) status update credits A through 55s and B 10s
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P1Browser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });

    browser.clock = base + 55_000;
    browser.next = { idle: 'active', candidate: { site: 'example.org', tab: 2, window: 1, sound: false } };
    await Promise.all([
      coord.event({ kind: 'activate', window: 1, tab: 2 }),
      coord.event({ kind: 'tab', tab: 2 }),
    ]);
    browser.clock = base + 65_000;
    await coord.event({ kind: 'refresh' });
    const snap = await repo.read();
    const day = (await repo.days(snap, Object.keys(snap.state.refs)))['2026-12-19']!;
    expect(day.sites['example.com']).toEqual({ ms: 55_000, visits: 1 });
    expect(day.sites['example.org']).toEqual({ ms: 10_000, visits: 1 });
  }
});

it('P1-B (T5): requires matching transition evidence and rejects D4 unrelated status misattribution', () => {
  const base = Date.UTC(2026, 11, 19, 9);
  const A = { site: 'example.com', tab: 1, window: 1, sound: false };
  const B = { site: 'example.org', tab: 2, window: 1, sound: false };

  // D4: status update on tab 1 must NOT justify switching to tab 2 (B)
  {
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    observe(state, days, { at: base, end: base, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: base + 10_000, end: base + 10_000, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: base + 55_000, end: base + 55_000, candidate: B, idle: 'active', hint: { kind: 'tab', tab: 1 }, nonce: 'n' });
    observe(state, days, { at: base + 65_000, end: base + 65_000, candidate: B, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    const day = days['2026-12-19']!;
    expect(day.sites['example.com']?.ms).toBe(10_000);
    expect(day.sites['example.org']?.ms).toBe(10_000);
  }

  // Same-tab key change requires nav: true, and sound loss requires sound: true
  {
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    observe(state, days, { at: base, end: base, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    // Status-only update on tab 1 with site key change -> rejected
    observe(state, days, { at: base + 20_000, end: base + 20_000, candidate: { ...B, tab: 1 }, idle: 'active', hint: { kind: 'tab', tab: 1 }, nonce: 'n' });
    expect(days['2026-12-19']?.sites['example.com']).toBeUndefined();
    // Same-tab nav: true -> accepted
    observe(state, days, { at: base + 30_000, end: base + 30_000, candidate: A, idle: 'active', hint: { kind: 'tab', tab: 1, nav: true }, nonce: 'n' });
    expect(days['2026-12-19']?.sites['example.org']?.ms).toBe(10_000);
  }

  // Unrelated idle hint must NOT justify tab switch; sound loss while idle requires sound evidence
  {
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    const Asound = { ...A, sound: true };
    observe(state, days, { at: base, end: base, candidate: Asound, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: base + 10_000, end: base + 10_000, candidate: Asound, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });
    // Tab switch under idle hint -> [base+10s, base+20s) rejected while prior verified 10s remains
    observe(state, days, { at: base + 20_000, end: base + 20_000, candidate: B, idle: 'idle', hint: { kind: 'idle' }, nonce: 'n' });
    expect(days['2026-12-19']?.sites['example.com']?.ms).toBe(10_000);
    // Sound loss under nav-only tab hint -> [40s, 50s) rejected while prior verified 20s remains
    observe(state, days, { at: base + 30_000, end: base + 30_000, candidate: { ...B, sound: true }, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: base + 40_000, end: base + 40_000, candidate: { ...B, sound: true }, idle: 'idle', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: base + 50_000, end: base + 50_000, candidate: B, idle: 'idle', hint: { kind: 'tab', tab: 2, nav: true }, nonce: 'n' });
    expect(days['2026-12-19']?.audio).toBe(20_000);
  }
});

it('P1-C (T6): keeps permit on unstable snapshots, rejects invalid idle/window states, and retries once independently of badge', async () => {
  // 1. Unknown idle string never converts to audio; omitted window state rejected
  {
    vi.stubGlobal('chrome', {
      idle: { async queryState() { return 'bogus' as 'active'; } },
      windows: { async getAll() { return [{ id: 1, focused: true, incognito: false, type: 'normal', state: 'normal' }]; } },
      tabs: { async query() { return [{ id: 1, windowId: 1, active: true, incognito: false, discarded: false, audible: true, mutedInfo: { muted: false }, url: 'https://example.com/' }]; } },
    });
    const chromium = new Chromium();
    const s = await chromium.sample(180);
    expect(s.candidate).toBeNull();
    expect(s.reason).toBe('checking');
    vi.unstubAllGlobals();

    vi.stubGlobal('chrome', {
      idle: { async queryState() { return 'active'; } },
      windows: { async getAll() { return [{ id: 1, focused: true, incognito: false, type: 'normal' }]; } },
      tabs: { async query() { return [{ id: 1, windowId: 1, active: true, incognito: false, discarded: false, url: 'https://example.com/' }]; } },
    });
    const s2 = await chromium.sample(180);
    expect(s2.candidate).toBeNull();
    expect(s2.reason).toBe('no-focus');
    vi.unstubAllGlobals();
  }

  // 2. Three consecutive UnstableObservation errors do NOT close permit, and badge-off 2.1s read gets 1 bounded settle retry
  {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const repo = new Repository(crypto.randomUUID());
    const browser = new P1Browser();
    vi.setSystemTime(browser.clock);
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    await coord.command({ kind: 'badgePreference', enabled: false });

    const { UnstableObservation } = await import('../src/browser');
    // Inject 4 consecutive UnstableObservation throws -> permit must stay true!
    browser.sampleOverride = async () => { throw new UnstableObservation('Unstable observation'); };
    for (let i = 0; i < 4; i++) {
      browser.clock += 1000;
      await coord.event({ kind: 'refresh' });
    }
    expect(browser.enabled).toBe(true);
    expect((await repo.read()).state.status).toBe('on');

    // Recover with a clean sample, then simulate one 2.1s read at 55s with badge OFF -> settle retry recovers without waiting 60s
    browser.sampleOverride = null;
    browser.clock += 10_000;
    await coord.event({ kind: 'refresh' });
    browser.lag = 2100;
    browser.clock += 45_000;
    await coord.event({ kind: 'refresh' }); // end - at = 2100 > 2000 -> raced, cursor cleared
    browser.lag = 0;
    const queriesAfterSlow = browser.queries;
    // Advance fake timers past settle delay and drain fake-indexeddb I/O.
    await vi.advanceTimersByTimeAsync(500);
    await vi.waitFor(async()=>{
      expect(browser.queries).toBe(queriesAfterSlow + 1);
      expect((await repo.read()).state.cursor).not.toBeNull();
    },{timeout:1000,interval:20});
    // Advance further -> at most one retry per quiet episode
    await vi.advanceTimersByTimeAsync(2000);
    for (let i = 0; i < 20; i++) await nextMacro();
    expect(browser.queries).toBe(queriesAfterSlow + 1);

    // Subsequent checkpoints at +60s and +120s record both full minutes instead of losing the first minute!
    browser.clock += 60_000;
    await coord.event({ kind: 'refresh' });
    browser.clock += 60_000;
    await coord.event({ kind: 'refresh' });
    const read = await coord.command({ kind: 'read' });
    expect(read.ok && read.report?.day && total(read.report.day)).toBeGreaterThanOrEqual(120_000);
  }
});

it('P1-D (T7): confirms idle sound promptly at 5s without backfill on mute', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  const base = Date.UTC(2026, 11, 19, 9);

  // Sound starts while idle at 16s -> confirms at 21s -> stops at 136s => 115s audio
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P1Browser();
    browser.clock = base;
    vi.setSystemTime(base);
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });

    browser.clock = base + 15_000;
    browser.next = { idle: 'idle', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
    await coord.event({ kind: 'idle' }, 'idle');

    browser.clock = base + 16_000;
    browser.next = { idle: 'idle', candidate: { site: 'example.com', tab: 1, window: 1, sound: true } };
    await coord.event({ kind: 'tab', tab: 1, sound: true });

    // Advance 5s to 21s -> prompt confirmation triggers automatically and commits mode: 'audio'
    browser.clock = base + 21_000;
    await vi.advanceTimersByTimeAsync(5000);
    for (let i = 0; i < 50; i++) {
      await nextMacro();
      if ((await repo.read()).state.cursor?.mode === 'audio') break;
    }
    expect((await repo.read()).state.cursor?.mode).toBe('audio');

    // Continue with sound through 136s (two checkpoints)
    browser.clock = base + 76_000;
    await coord.event({ kind: 'refresh' });
    browser.clock = base + 136_000;
    await coord.event({ kind: 'refresh' });

    const snap = await repo.read();
    const day = (await repo.days(snap, Object.keys(snap.state.refs)))['2026-12-19']!;
    expect(day.audio).toBe(120_000);
    expect(total(day)).toBe(135_000);
  }

  // Mute before 5s cancels confirmation and adds zero audio
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P1Browser();
    browser.clock = base;
    vi.setSystemTime(base);
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });

    browser.clock = base + 15_000;
    browser.next = { idle: 'idle', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
    await coord.event({ kind: 'idle' }, 'idle');

    browser.clock = base + 16_000;
    browser.next = { idle: 'idle', candidate: { site: 'example.com', tab: 1, window: 1, sound: true } };
    await coord.event({ kind: 'tab', tab: 1, sound: true });

    browser.clock = base + 19_000;
    browser.next = { idle: 'idle', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
    await coord.event({ kind: 'tab', tab: 1, sound: true });

    browser.clock = base + 25_000;
    await vi.advanceTimersByTimeAsync(6000);
    const snap = await repo.read();
    const day = (await repo.days(snap, Object.keys(snap.state.refs)))['2026-12-19']!;
    expect(day.audio).toBe(0);
  }
});

it('P1-E (T8): disqualifies high-latency quarters, marks open-created day partial, handles quarter straddle, and versions semantics', () => {
  // 1. 450 reads 2s apart with 1.5s lag each -> 226,500 ms preserved, coverage[0] false, partial true
  {
    const midnight = Date.UTC(2026, 11, 19);
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    const A = { site: 'example.com', tab: 1, window: 1, sound: false };
    observe(state, days, { at: midnight, end: midnight, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    for (let i = 1; i <= 450; i++) {
      const at = midnight + 2000 * i;
      observe(state, days, { at, end: at + 1500, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    }
    const day = days['2026-12-19']!;
    expect(day.sites['example.com']?.ms).toBe(226_500);
    expect(day.coverage[0]).toBe(false);
    expect(day.partial).toBe(true);
  }

  // 2. First signal at 09:00:10 being a regular tab open must produce partial: true just like refresh
  {
    const nineAm = Date.UTC(2026, 11, 19, 9);
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    const A = { site: 'example.com', tab: 1, window: 1, sound: false };
    observe(state, days, { at: nineAm, end: nineAm, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    observe(state, days, { at: nineAm + 10_000, end: nineAm + 10_000, candidate: A, idle: 'active', hint: { kind: 'life', event: 'open', tab: 44, regular: true }, nonce: 'n' });
    const day = days['2026-12-19']!;
    expect(day.opens).toBe(1);
    expect(day.sites['example.com']?.ms).toBe(10_000);
    expect(day.partial).toBe(true);
  }

  // 3. Read straddling a quarter boundary with low latency marks the completed quarter covered without inventing time
  {
    const midnight = Date.UTC(2026, 11, 19);
    const state = initial('UTC');
    state.status = 'on';
    const days: Record<string, ReturnType<typeof newDay>> = {};
    const A = { site: 'example.com', tab: 1, window: 1, sound: false };
    observe(state, days, { at: midnight, end: midnight, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    for (let s = 60; s <= 840; s += 60) {
      observe(state, days, { at: midnight + s * 1000, end: midnight + s * 1000, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    }
    observe(state, days, { at: midnight + 899_000, end: midnight + 900_500, candidate: A, idle: 'active', hint: { kind: 'refresh' }, nonce: 'n' });
    const day = days['2026-12-19']!;
    expect(day.sites['example.com']?.ms).toBe(899_000);
    expect(day.coverage[0]).toBe(true);
  }

  // 4. Pre-P1-E legacy day without semantics=2 cannot compare against post-P1-E day
  {
    const today = newDay('2026-12-19', 1);
    const legacy = newDay('2026-12-18', 1);
    delete (legacy as { semantics?: number }).semantics;
    today.coverage[0] = legacy.coverage[0] = true;
    expect(compare(today, legacy, 1, 'UTC')).toBeNull();
    today.coverage.fill(true);
    legacy.coverage.fill(true);
    expect(weekComparison([today], [legacy], '2026-12-14', '2026-12-19', 1, 'UTC')).toBeNull();
    expect(foldPeriod('week', '2026-12-14', '2026-12-19', [legacy, today], null, 'UTC').partial).toBe(true);
  }
});

it('P1-F (T9): abandons a one-read future clock spike before destructive pruning while honoring confirmed retention', async () => {
  const base = Date.UTC(2026, 11, 19, 9);
  const repo = new Repository(crypto.randomUUID());
  const browser = new P1Browser();
  browser.clock = base;
  const coord = new Coordinator(repo, browser, async () => true);
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  browser.clock = base + 10_000;
  await coord.event({ kind: 'refresh' });

  // Inject a one-read +91 day clock spike (seen by capture + initial reconcile read, then corrected on re-read before commit).
  let spikeCalls = 0;
  browser.nowOverride = () => {
    spikeCalls++;
    if (spikeCalls <= 2) return base + 91 * 86_400_000;
    return base + 11_000;
  };
  await coord.event({ kind: 'refresh' });
  browser.nowOverride = null;

  // Retained day 2026-12-19 and watermark must survive, and subsequent reads must succeed!
  browser.clock = base + 20_000;
  const read = await coord.command({ kind: 'read' });
  expect(read.ok).toBe(true);
  expect(read.ok && read.report?.dates).toContain('2026-12-19');
  expect(read.ok && read.report?.day?.sites['example.com']?.ms).toBe(10_000);
});

it('closes the durable permit after three real sample failures and recovers to paused', async () => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser(),coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.sampleOverride=async()=>{throw Error('Synthetic access failure');};
  for(let i=0;i<3;i++){
    browser.clock+=1000;
    await coord.event({kind:'refresh'});
    expect(browser.enabled).toBe(i<2);
  }
  browser.sampleOverride=null;
  const read=await coord.command({kind:'read'});
  expect(read.ok&&read.report?.status).toBe('paused');
  expect(browser.enabled).toBe(false);
});

it.each(['switch','pause','lock','midnight','late-midnight'] as const)('cancels idle audio confirmation on %s', async reason => {
  vi.useFakeTimers({toFake:['setTimeout','clearTimeout','Date']});
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser();
  browser.clock=(reason==='midnight'||reason==='late-midnight')?civilBounds('2026-12-20',Intl.DateTimeFormat().resolvedOptions().timeZone).first-(reason==='midnight'?5000:10000):Date.UTC(2026,11,19,9);
  vi.setSystemTime(browser.clock);
  const coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=1000;
  browser.next={idle:'idle',candidate:{site:'example.com',tab:1,window:1,sound:true}};
  await coord.event({kind:'idle'},'idle');
  browser.clock+=2000;
  if(reason==='switch'){
    browser.next={idle:'idle',candidate:{site:'example.org',tab:2,window:1,sound:false}};
    await coord.event({kind:'activate',window:1,tab:2});
  }else if(reason==='pause')await coord.command({kind:'pause'});
  else if(reason==='lock')await coord.event({kind:'idle'},'locked');
  else browser.clock+=reason==='late-midnight'?8000:3000;
  const before=browser.queries;
  browser.clock+=6000;
  await vi.advanceTimersByTimeAsync(6000);
  for(let i=0;i<10;i++)await nextMacro();
  expect(browser.queries).toBe(before);
  const snap=await repo.read();
  expect(Object.values(await repo.days(snap,Object.keys(snap.state.refs))).every(d=>d.audio===0)).toBe(true);
});

it.each(['maintenance','read','sites','export','sample'] as const)('preserves retained days and does not advance watermark on a warm clock jump in %s', async path => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser(),coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=10_000;
  await coord.event({kind:'refresh'});
  const saved=(await repo.read()).state.watermark;
  const wrong=()=>browser.clock+91*86_400_000;
  if(path==='sample')browser.sampleOverride=async()=>{browser.nowOverride=wrong;return browser.next;};
  else browser.nowOverride=wrong;
  if(path==='maintenance')await coord.maintenance();
  else if(path==='read')expect(await coord.command({kind:'read'})).toEqual({ok:false,error:'clock'});
  else if(path==='sites')expect(await coord.command({kind:'sites',key:''})).toEqual({ok:false,error:'clock'});
  else if(path==='export')expect(await coord.command({kind:'export',date:'2026-12-19',generation:0})).toEqual({ok:false,error:'clock'});
  else await coord.event({kind:'refresh'});
  const held=await repo.read();
  expect(held.state.watermark).toBe(saved);
  expect(held.state.cursor).toBeNull();
  expect(held.state.refs['2026-12-19']).toBeDefined();
  expect(browser.enabled).toBe(true);
  browser.nowOverride=null;browser.sampleOverride=null;browser.clock+=1000;
  const read=await coord.command({kind:'read'});
  expect(read.ok&&read.report?.day?.sites['example.com']?.ms).toBe(10_000);
});

it('confirms a cold expiry date before pruning and honors genuine stable retention', async () => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser();
  const original=new Coordinator(repo,browser);
  await original.command({kind:'start',idle:180,audio:true,exclusions:[],retention:7});
  browser.clock+=10_000;
  await original.event({kind:'refresh'});
  const cold=new Coordinator(repo,browser);
  const base=browser.clock;
  let reads=0;
  browser.nowOverride=()=>++reads===1?base+91*86_400_000:base;
  await cold.maintenance();
  expect((await repo.read()).state.refs['2026-12-19']).toBeDefined();
  browser.nowOverride=null;
  browser.clock+=8*86_400_000;
  await cold.maintenance();
  expect((await repo.read()).state.refs['2026-12-19']).toBeUndefined();
});

it.each(['pause','reset','withdraw'] as const)('does not resume tracking after %s during a clock hold', async operation => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser(),coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=10_000;
  await coord.event({kind:'refresh'});
  browser.nowOverride=()=>browser.clock-5000;
  expect(await coord.command({kind:'read'})).toEqual({ok:false,error:'clock'});
  if(operation==='withdraw')await browser.latch(false);
  else expect((await coord.command({kind:operation})).ok).toBe(true);
  browser.nowOverride=null;browser.clock+=1000;
  const read=await coord.command({kind:'read'});
  expect(read.ok&&read.report?.status).toBe(operation==='reset'?'off':'paused');
  expect(browser.enabled).toBe(false);
});

it('withholds a sustained forward jump for a full monotonic checkpoint and never credits the jump', async () => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser(),coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[],retention:7});
  browser.clock+=10_000;
  await coord.event({kind:'refresh'});
  browser.nowOverride=()=>browser.clock+8*86_400_000;
  await coord.maintenance();
  browser.clock+=30_000;
  await coord.maintenance();
  expect((await repo.read()).state.refs['2026-12-19']).toBeDefined();
  browser.clock+=30_000;
  await coord.maintenance();
  expect((await repo.read()).state.refs['2026-12-19']).toBeUndefined();
  const fresh=await coord.command({kind:'read'});
  expect(fresh.ok&&fresh.report?.status).toBe('on');
  expect(fresh.ok&&fresh.report?.day).toBeNull();
});

it('rejects a forward jump across midnight before committing a retention deletion', async () => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser();
  browser.clock=civilBounds('2026-12-20',Intl.DateTimeFormat().resolvedOptions().timeZone).first-10_000;
  const coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[],retention:7});
  const snap=await repo.read();
  snap.state.refs['2026-12-13']=crypto.randomUUID();
  await repo.commit(snap,{'2026-12-13':newDay('2026-12-13',snap.state.version)},[]);
  browser.nowOverride=()=>browser.clock+20*60_000;
  await coord.maintenance();
  expect((await repo.read()).state.refs['2026-12-13']).toBeDefined();
  browser.nowOverride=null;
  browser.clock+=11_000;
  await coord.maintenance();
  expect((await repo.read()).state.refs['2026-12-13']).toBeUndefined();
});

it('rechecks the retention date inside a destructive commit after the clock corrects', async () => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser(),coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[],retention:7});
  browser.clock+=10_000;
  await coord.event({kind:'refresh'});
  const base=browser.clock;
  browser.clock+=8*86_400_000;
  const original=repo.commit.bind(repo);
  vi.spyOn(repo,'commit').mockImplementationOnce(async(...args)=>{
    browser.nowOverride=()=>base;
    return original(...args);
  }).mockImplementation(original);
  await coord.maintenance();
  expect((await repo.read()).state.refs['2026-12-19']).toBeDefined();
  expect(browser.enabled).toBe(true);
});

it('carries an observed forward-clock hold across worker recycling within one browser session', async () => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser();
  let held:number|null=null;
  const port=Object.assign(browser,{clockHold:async()=>held,setClockHold:async(wall:number|null)=>{held=wall;}});
  const coord=new Coordinator(repo,port);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[],retention:7});
  browser.clock+=10_000;
  await coord.event({kind:'refresh'});
  browser.nowOverride=()=>browser.clock+8*86_400_000;
  await coord.maintenance();
  expect(held).toBe(browser.now());
  browser.clock+=30_000;
  const restarted=new Coordinator(repo,port);
  await restarted.maintenance();
  expect((await repo.read()).state.refs['2026-12-19']).toBeDefined();
  browser.nowOverride=null;browser.clock+=1000;
  const read=await restarted.command({kind:'read'});
  expect(read.ok&&read.report?.day?.sites['example.com']?.ms).toBe(10_000);
  expect(held).toBeNull();
});

it('rejects an unstable clock before quota-recovery maintenance can delete history', async () => {
  const repo=new Repository(crypto.randomUUID()),browser=new P1Browser(),coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[],retention:7});
  browser.clock+=10_000;
  await coord.event({kind:'refresh'});
  const original=repo.commit.bind(repo);
  vi.spyOn(repo,'commit').mockImplementationOnce(async()=>{
    browser.nowOverride=()=>browser.clock+91*86_400_000;
    throw new DOMException('Synthetic quota','QuotaExceededError');
  }).mockImplementation(original);
  browser.clock+=1000;
  await coord.event({kind:'refresh'});
  expect((await repo.read()).state.refs['2026-12-19']).toBeDefined();
  expect((await repo.read()).state.cursor).toBeNull();
  expect(browser.enabled).toBe(true);
  browser.nowOverride=null;browser.clock+=1000;
  const read=await coord.command({kind:'read'});
  expect(read.ok&&read.report?.day?.sites['example.com']?.ms).toBe(10_000);
});
