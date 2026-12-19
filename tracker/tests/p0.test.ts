import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { Chromium, type BrowserPort, type Sample } from '../src/browser';
import { Coordinator } from '../src/coordinator';
import { MINUTE, type Binding, type Features } from '../src/policy';
import { ChromeReminder, type ReminderPort } from '../src/reminder';
import { Repository } from '../src/repository';
import type { GuardPort } from '../src/guard';

class SyntheticBrowser implements BrowserPort {
  clock = Date.UTC(2026, 11, 19, 9);
  id = crypto.randomUUID();
  enabled = false;
  next: Sample = { idle: 'active', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
  queries = 0;
  now() { return this.clock; }
  async nonce() { return this.id; }
  async latch(v: boolean) { this.enabled = v; }
  async permit() { return this.enabled; }
  async alarms() {}
  threshold() {}
  invalidate() {}
  async sample() { this.queries++; return this.next; }
}

class SyntheticGuard implements GuardPort {
  helperTab = 8;
  docId = crypto.randomUUID();
  changedCalls = 0;
  dismissed: number[] = [];
  resumed: number[] = [];
  async schedule() {}
  async prepare() { return this.helperTab; }
  async document() { return this.docId; }
  async show() {}
  async active(id: number, window: number, _idle: number, doc?: string) {
    return id === this.helperTab && window === 1 && (!doc || doc === this.docId);
  }
  async resume(b: Binding) { this.resumed.push(b.source); }
  async dismiss(b: Binding) { this.dismissed.push(b.source); }
  changed() { this.changedCalls++; }
}

class SpyReminder implements ReminderPort {
  shown = false;
  attempts = 0;
  popups = 0;
  constructor(private browser?: BrowserPort) {}
  async allowed() { return false; }
  async schedule() {}
  async indicator(show: boolean) { this.shown = show; }
  async openPopup(idle: number, current: () => boolean | Promise<boolean>) {
    if (!await current()) return;
    this.attempts++;
    if (this.browser) {
      const s = await this.browser.sample(idle);
      if (s.idle !== 'active' || !s.candidate || !await current()) return;
    }
    this.popups++;
  }
  async revoke() {}
}

it('P0-A (T1): never inspects foreground tabs on paused Focus or break completion and never retries on resume', async () => {
  const repo = new Repository(crypto.randomUUID());
  const browser = new SyntheticBrowser();
  const calls: string[] = [];
  vi.stubGlobal('chrome', {
    runtime: { ContextType: { POPUP: 'POPUP' }, async getContexts() { calls.push('contexts'); return []; } },
    action: {
      async setTitle() {},
      async setIcon() {},
      async openPopup() { calls.push('popup'); },
    },
    idle: { async queryState() { calls.push('idle'); return 'active'; } },
    windows: {
      async getAll() {
        calls.push('windows');
        return [{ id: 1, focused: true, incognito: false, type: 'normal', state: 'normal' }];
      },
    },
    tabs: {
      async query() {
        calls.push('tab');
        return [{ id: 1, windowId: 1, incognito: false, active: true, discarded: false, url: 'https://example.com/' }];
      },
    },
  });
  try {
    const chromium = new Chromium();
    const reminder = new ChromeReminder(idle => chromium.sample(idle));
    const coord = new Coordinator(repo, browser, async () => true, async () => {}, reminder);
    expect((await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] })).ok).toBe(true);
    await coord.command({ kind: 'pause' });

    await coord.command({ kind: 'focusStart', focusMinutes: 1, breakMinutes: 1, policy: 'timer', list: [] });
    browser.clock += MINUTE;
    await coord.event({ kind: 'refresh' });
    await coord.maintenance();
    expect(calls).toEqual([]);
    const afterFocus = await coord.command({ kind: 'read' });
    expect(afterFocus.ok && afterFocus.report?.focus.completion).toMatchObject({ phase: 'focus', popupAttempted: true });
    expect(afterFocus.ok && afterFocus.report?.focus.slip).toMatchObject({ elapsedMs: MINUTE, browsingMs: null });
    expect(afterFocus.ok && afterFocus.report?.day?.sites).toEqual({});

    // Start break while still paused and let it complete.
    expect((await coord.command({ kind: 'focusBreak' })).ok).toBe(true);
    browser.clock += MINUTE;
    await coord.deadlineAlarm(browser.clock);
    expect(calls).toEqual([]);
    const afterBreak = await coord.command({ kind: 'read' });
    expect(afterBreak.ok && afterBreak.report?.focus.completion).toMatchObject({ phase: 'break', popupAttempted: true });

    // Resuming must never retry the paused completion popup.
    await coord.command({ kind: 'resume' });
    expect(calls).toEqual([]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('P0-A (T1): cancels popup sampling and opening if tracking permit is revoked asynchronously mid-step', async () => {
  const repo = new Repository(crypto.randomUUID());
  const browser = new SyntheticBrowser();
  const calls: string[] = [];
  let onContextCheck: (() => void) | null = null;
  vi.stubGlobal('chrome', {
    runtime: {
      ContextType: { POPUP: 'POPUP' },
      async getContexts() {
        calls.push('contexts');
        onContextCheck?.();
        return [];
      },
    },
    action: { async setTitle() {}, async setIcon() {}, async openPopup() { calls.push('popup'); } },
    idle: { async queryState() { calls.push('idle'); return 'active'; } },
    windows: { async getAll() { calls.push('windows'); return [{ id: 1, focused: true, incognito: false, type: 'normal', state: 'normal' }]; } },
    tabs: { async query() { calls.push('tab'); return [{ id: 1, windowId: 1, incognito: false, active: true, discarded: false, url: 'https://example.com/' }]; } },
  });
  try {
    const chromium = new Chromium();
    const reminder = new ChromeReminder(idle => chromium.sample(idle));
    const coord = new Coordinator(repo, browser, async () => true, async () => {}, reminder);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    await coord.command({ kind: 'focusStart', focusMinutes: 1, breakMinutes: 0, policy: 'timer', list: [] });
    // Revoke permit while getContexts is executing during completion popup check.
    onContextCheck = () => { browser.enabled = false; };
    browser.clock += MINUTE;
    await coord.event({ kind: 'refresh' });
    expect(calls).toEqual(['contexts']);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('P0-B (T2): retires stale Focus binding atomically at deadline while keeping permit, prior time, and competing rules intact', async () => {
  const repo = new Repository(crypto.randomUUID());
  const browser = new SyntheticBrowser();
  const guard = new SyntheticGuard();
  const reminder = new SpyReminder(browser);
  const coord = new Coordinator(repo, browser, async () => true, async () => {}, reminder, guard);
  const helper: Sample = { idle: 'active', candidate: null, reason: 'no-site' };

  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  // Also configure a competing Strict rule on example.com at 10s so we ensure no automatic prompt runs while on helper.
  const init = await coord.command({ kind: 'read' });
  const gen = init.ok ? init.report!.generation : 0;
  await coord.command({ kind: 'rule', key: 'example.com', date: '2026-12-19', generation: gen, confirm: true, mode: 'Strict', minutes: 1, ask: false });

  await coord.command({ kind: 'focusStart', focusMinutes: 1, breakMinutes: 0, policy: 'block', list: ['example.com'] });
  browser.clock += 10_000;
  await coord.event({ kind: 'refresh' });
  // User switches to bound helper at 11s; Focus binding is pending.
  browser.clock += 1_000;
  browser.next = helper;
  await coord.event({ kind: 'activate', window: 1, tab: guard.helperTab });

  const preDeadline = await repo.read();
  expect(preDeadline.state.features.pending?.action).toBe('Focus');
  const bindingId = preDeadline.state.features.pending!.id;
  const changedBefore = guard.changedCalls;

  // At 60s deadline, helper is still selected (no-site). Focus must complete atomically without throwing Invalid control.
  browser.clock += 49_000;
  await coord.event({ kind: 'refresh' });
  // Duplicate wake at 61s must not double-complete or fail.
  browser.clock += 1_000;
  await coord.deadlineAlarm(browser.clock);

  const after = await repo.read();
  expect(browser.enabled).toBe(true);
  expect(after.state.status).toBe('on');
  expect(after.state.features.pending).toBeNull();
  expect(after.state.focus.session).toBeNull();
  expect(after.state.focus.slip).toMatchObject({ elapsedMs: MINUTE, browsingMs: 11_000 });
  expect(reminder.attempts).toBe(1);
  expect(reminder.popups).toBe(0); // helper is no-site, so SpyReminder checks sample and does not open over helper
  expect(guard.changedCalls).toBeGreaterThan(changedBefore);

  // Stale answer from the helper after deadline must fail safely without closing the source tab.
  const staleAns = await coord.command({ kind: 'answer', id: bindingId, minutes: null }, { tab: guard.helperTab, window: 1, document: guard.docId });
  expect(staleAns).toEqual({ ok: false, error: 'stale' });
  expect(guard.dismissed).toEqual([]);

  // Returning to example.com in the next minute records normally under the recreated worker too.
  const restarted = new Coordinator(repo, browser, async () => true, async () => {}, reminder, guard);
  browser.next = { idle: 'active', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
  await restarted.event({ kind: 'activate', window: 1, tab: 1 });
  browser.clock += 60_000;
  await restarted.event({ kind: 'refresh' });
  const snap2 = await repo.read();
  const days = await repo.days(snap2, Object.keys(snap2.state.refs));
  const day = Object.values(days)[0]!;
  expect(day.sites['example.com']?.ms).toBe(71_000);
});

it('P0-B (T2): races stale answer with deadline and expires Focus binding cleanly during retention maintenance', async () => {
  const repo = new Repository(crypto.randomUUID());
  const browser = new SyntheticBrowser();
  const guard = new SyntheticGuard();
  const coord = new Coordinator(repo, browser, async () => true, async () => {}, undefined, guard);
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  await coord.command({ kind: 'focusStart', focusMinutes: 1, breakMinutes: 0, policy: 'block', list: ['example.com'] });
  browser.clock += 10_000;
  await coord.event({ kind: 'refresh' });
  browser.clock += 1_000;
  browser.next = { idle: 'active', candidate: null, reason: 'no-site' };
  await coord.event({ kind: 'activate', window: 1, tab: guard.helperTab });
  const pendingId = (await repo.read()).state.features.pending!.id;

  // Jump past deadline and send an old answer directly without prior refresh.
  browser.clock += 50_000;
  const ans = await coord.command({ kind: 'answer', id: pendingId, minutes: null }, { tab: guard.helperTab, window: 1, document: guard.docId });
  expect(ans).toEqual({ ok: false, error: 'stale' });
  expect(guard.dismissed).toEqual([]);
  const snap = await repo.read();
  expect(snap.state.status).toBe('on');
  expect(browser.enabled).toBe(true);
  expect(snap.state.features.pending).toBeNull();
  expect(snap.state.focus.slip?.elapsedMs).toBe(MINUTE);

  // Also check retention expiry on an open-ended Focus session while Focus binding is pending.
  await coord.command({ kind: 'focusStart', focusMinutes: null, breakMinutes: 0, policy: 'block', list: ['example.com'] });
  browser.next = { idle: 'active', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
  browser.clock += 1_000;
  await coord.event({ kind: 'refresh' });
  browser.clock += 1_000;
  browser.next = { idle: 'active', candidate: null, reason: 'no-site' };
  await coord.event({ kind: 'activate', window: 1, tab: guard.helperTab });
  expect((await repo.read()).state.features.pending?.action).toBe('Focus');

  // Advance 91 days -> retention expiry turns Focus into timer policy and clears statistics.
  browser.clock += 91 * 86_400_000;
  const readAfterExpiry = await coord.command({ kind: 'read' });
  expect(readAfterExpiry.ok).toBe(true);
  const expiredSnap = await repo.read();
  expect(expiredSnap.state.status).toBe('on');
  expect(expiredSnap.state.features.pending).toBeNull();
  expect(expiredSnap.state.focus.session?.policy).toBe('timer');
});

it('P0-C (T3): preserves hard stops (lock, blur, switch) and anonymous counts across preference commands', async () => {
  const base = Date.UTC(2026, 11, 19, 9);

  // 1. Lock -> badgePreference -> active
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new SyntheticBrowser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });

    browser.clock = base + 55_000;
    const lock = coord.event({ kind: 'idle' }, 'locked');
    const edit = coord.command({ kind: 'badgePreference', enabled: false });
    browser.clock = base + 56_000;
    const active = coord.event({ kind: 'idle' }, 'active');
    await Promise.all([lock, edit, active]);

    const read = await coord.command({ kind: 'read' });
    const ms = read.ok && read.report?.day ? read.report.day.sites['example.com']?.ms ?? 0 : 0;
    expect(ms).toBeLessThanOrEqual(55_000);
  }

  // 2. Blur -> preferences -> refocus
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new SyntheticBrowser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });

    browser.clock = base + 55_000;
    const blur = coord.event({ kind: 'focus' }, undefined, true);
    const pref = coord.command({ kind: 'preferences', theme: 'dark', voice: 'minimal', siteHumor: false });
    browser.clock = base + 56_000;
    const refocus = coord.event({ kind: 'focus' }, undefined, false);
    await Promise.all([blur, pref, refocus]);

    const read = await coord.command({ kind: 'read' });
    const ms = read.ok && read.report?.day ? read.report.day.sites['example.com']?.ms ?? 0 : 0;
    expect(ms).toBeLessThanOrEqual(55_000);
  }

  // 3. A -> B -> badgePreference -> A
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new SyntheticBrowser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });

    browser.clock = base + 20_000;
    const toB = coord.event({ kind: 'activate', window: 1, tab: 2 });
    const edit = coord.command({ kind: 'badgePreference', enabled: false });
    browser.clock = base + 56_000;
    const toA = coord.event({ kind: 'activate', window: 1, tab: 1 });
    await Promise.all([toB, edit, toA]);

    const read = await coord.command({ kind: 'read' });
    const ms = read.ok && read.report?.day ? read.report.day.sites['example.com']?.ms ?? 0 : 0;
    expect(ms).toBeLessThanOrEqual(20_000);
  }

  // 4. Queued anonymous tab open survives cosmetic preference command
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new SyntheticBrowser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    const open = coord.event({ kind: 'refresh' }, undefined, undefined, { window: 1, tab: 44, event: 'open', incognito: false });
    const pref = coord.command({ kind: 'preferences', theme: 'light', voice: 'funny', siteHumor: true });
    await Promise.all([open, pref]);
    const read = await coord.command({ kind: 'read' });
    expect(read.ok && read.report?.day?.opens).toBe(1);
  }

  // 5. Preference/read command queued BEFORE lock must not credit past queued lock
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new SyntheticBrowser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });

    browser.clock = base + 55_000;
    const readCmd = coord.command({ kind: 'read' });
    const lock = coord.event({ kind: 'idle' }, 'locked');
    browser.clock = base + 56_000;
    const active = coord.event({ kind: 'idle' }, 'active');
    await Promise.all([readCmd, lock, active]);

    const finalRead = await coord.command({ kind: 'read' });
    const ms = finalRead.ok && finalRead.report?.day ? finalRead.report.day.sites['example.com']?.ms ?? 0 : 0;
    expect(ms).toBeLessThanOrEqual(55_000);
  }

  // 6. Pause and delete still win immediately over queued events
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new SyntheticBrowser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });
    browser.clock = base + 55_000;
    const lock = coord.event({ kind: 'idle' }, 'locked');
    const pause = coord.command({ kind: 'pause' });
    await Promise.all([lock, pause]);
    expect(browser.enabled).toBe(false);
    const snap = await repo.read();
    expect(snap.state.status).toBe('paused');
    await coord.command({ kind: 'delete', date: '2026-12-19' });
    const afterDelete = await coord.command({ kind: 'read' });
    expect(afterDelete.ok && afterDelete.report?.day).toBeNull();
  }
});

it.each([
  {kind:'focusFinish'}, {kind:'focusCancel'}, {kind:'focusPause'}, {kind:'pause'}, {kind:'exclude',key:'example.com'},
] as const)('retires a pending Focus binding during $kind', async command => {
  const repo = new Repository(crypto.randomUUID()), browser = new SyntheticBrowser(), guard = new SyntheticGuard();
  const coord = new Coordinator(repo, browser, async () => true, async () => {}, undefined, guard);
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  await coord.command({ kind: 'focusStart', focusMinutes: 5, breakMinutes: 0, policy: 'block', list: ['example.com'] });
  browser.clock += 10_000;
  await coord.event({kind:'refresh'});
  browser.clock += 1000;
  browser.next = { idle: 'active', candidate: null, reason: 'no-site' };
  await coord.event({ kind: 'activate', window: 1, tab: guard.helperTab });
  const pending = (await repo.read()).state.features.pending!;
  expect(pending.action).toBe('Focus');
  expect((await coord.command(command)).ok).toBe(true);
  const state = (await repo.read()).state;
  expect(state.features.pending).toBeNull();
  expect(state.status).toBe(command.kind === 'pause' ? 'paused' : 'on');
  expect(browser.enabled).toBe(command.kind !== 'pause');
  expect(await coord.command({kind:'answer', id:pending.id, minutes:null}, {tab:guard.helperTab, window:1, document:guard.docId}))
    .toEqual({ok:false,error:'stale'});
  expect(guard.dismissed).toEqual([]);
  expect(guard.resumed).toEqual([]);
});

it('settles a queued source navigation before creating an intervention from an overtaken sample', async () => {
  const repo=new Repository(crypto.randomUUID()),browser=new SyntheticBrowser(),guard=new SyntheticGuard();
  browser.next={idle:'active',candidate:{site:'example.org',tab:2,window:1,sound:false}};
  const coord=new Coordinator(repo,browser,async()=>true,async()=>{},undefined,guard);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[]});
  const snap=await repo.read();
  const {newDay}=await import('../src/core');
  const day=newDay('2026-12-19',snap.state.version);
  day.sites['example.com']={ms:60_000,visits:1};day.buckets[36]=60_000;day.longest=60_000;
  await repo.commit(snap,{[day.date]:day},[]);
  const current=await coord.command({kind:'read'});
  expect(current.ok).toBe(true);
  await coord.command({kind:'rule',key:'example.com',date:day.date,generation:current.ok?current.report!.generation:0,mode:'Mindful',minutes:1,ask:false,confirm:true});
  browser.next={idle:'active',candidate:{site:'example.com',tab:1,window:1,sound:false}};
  let entered!:()=>void, release!:()=>void;
  const sampling=new Promise<void>(resolve=>{entered=resolve;});
  const wait=new Promise<void>(resolve=>{release=resolve;});
  const sample=browser.sample.bind(browser);
  vi.spyOn(browser,'sample').mockImplementationOnce(async()=>{entered();await wait;return browser.next;}).mockImplementation(sample);
  guard.show=async()=>{browser.next={idle:'active',candidate:null,reason:'no-site'};};
  browser.clock+=1000;
  const activation=coord.event({kind:'activate',window:1,tab:1});
  await sampling;
  const navigation=coord.event({kind:'tab',tab:1,nav:true},undefined,undefined,undefined,1);
  release();
  await Promise.all([activation,navigation]);
  expect((await repo.read()).state.features.pending?.action).toBe('Mindful');
  expect(browser.enabled).toBe(true);
});
