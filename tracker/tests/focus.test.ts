import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { Coordinator } from '../src/coordinator';
import { Repository } from '../src/repository';
import { FocusBadge, ToolbarBadge, type BadgeDisplay, type GlobalBadgeView } from '../src/badge';
import type { BrowserPort, Sample } from '../src/browser';
import { arbitrate, edit, type Binding } from '../src/policy';
import type { GuardPort } from '../src/guard';
import type { ReminderPort } from '../src/reminder';
import { initial, newDay, observe, total } from '../src/core';
import {
  cancelFocus,
  deleteFocusDate,
  dismissFocusSlip,
  excludeFromFocus,
  expireFocusDates,
  finishFocus,
  focusAllowsSite,
  focusBadgeView,
  focusElapsedAt,
  initialFocus,
  pauseFocus,
  reconcileFocus,
  resumeFocus,
  startBreak,
  startFocus,
  stopAttributionOnTrackingPause,
  MINUTE,
} from '../src/focus';

it('accounts 25m focus with 6m A, 4m B, 15m away and an independent 5m break', () => {
  const focus = initialFocus();
  const t0 = Date.UTC(2026, 11, 18, 10, 0);
  expect(startFocus(focus, { focusMinutes: 25, breakMinutes: 5, policy: 'timer', list: [] }, t0, 'UTC', true)).toBe(true);
  // Second start cannot overwrite an active session.
  expect(startFocus(focus, { focusMinutes: 50, breakMinutes: 10, policy: 'timer', list: [] }, t0 + 1000, 'UTC', true)).toBe(false);

  const s = initial('UTC');
  s.status = 'on';
  s.consent = 1;
  s.nonce = 's1';
  s.focus = focus;
  const days = { '2026-12-18': newDay('2026-12-18', 1) };

  // 6m on example.com, 4m on example.org, 15m away (locked/idle)
  const step = (at: number, site: string | null, idle: 'active' | 'locked' = 'active') => {
    observe(s, days, {
      at,
      end: at,
      candidate: site ? { site, tab: 1, window: 1, sound: false } : null,
      idle,
      hint: { kind: 'refresh' },
      nonce: 's1',
    });
  };
  step(t0, 'example.com');
  for (let m = 1; m <= 6; m++) step(t0 + m * MINUTE, 'example.com');
  step(t0 + 6 * MINUTE, 'example.org');
  for (let m = 7; m <= 10; m++) step(t0 + m * MINUTE, 'example.org');
  step(t0 + 10 * MINUTE, null, 'locked');

  const end = t0 + 25 * MINUTE;
  const out = reconcileFocus(s.focus, end, 'UTC');
  expect(out).toEqual({ completed: 'focus', delayed: false });
  expect(s.focus.session).toBeNull();
  expect(s.focus.slip).toMatchObject({
    mode: 'timed',
    plannedMs: 25 * MINUTE,
    elapsedMs: 25 * MINUTE,
    early: false,
    delayed: false,
    browsingMs: 10 * MINUTE,
    audioMs: 0,
    breakMs: 5 * MINUTE,
    breakUsed: false,
  });

  // Duplicate reconciliation does not re-create or duplicate the receipt.
  expect(reconcileFocus(s.focus, end + 5000, 'UTC')).toEqual({ completed: null, delayed: false });

  // Break starts only on request, adds neither focus elapsed nor browsing time, and preserves slip on cancel.
  expect(startBreak(s.focus, end + 5000, 'UTC')).toBe(true);
  expect(s.focus.session?.phase).toBe('break');
  expect(cancelFocus(s.focus)).toBe(true);
  expect(s.focus.session).toBeNull();
  expect(s.focus.slip?.browsingMs).toBe(10 * MINUTE);

  // Offline / no-browsing session yields 25m elapsed and 0m observed browsing.
  const offline = initialFocus();
  expect(startFocus(offline, { focusMinutes: 25, breakMinutes: 0, policy: 'timer', list: [] }, t0, 'UTC', true)).toBe(true);
  expect(reconcileFocus(offline, t0 + 25 * MINUTE, 'UTC')).toEqual({ completed: 'focus', delayed: false });
  expect(offline.slip?.browsingMs).toBe(0);
});

it('excludes paused browsing from Focus and clips a straddling slice at the deadline', () => {
  const t0 = Date.UTC(2026, 11, 18, 14, 0);
  const s = initial('UTC');
  s.status = 'on';
  s.consent = 1;
  s.nonce = 's1';
  const days = { '2026-12-18': newDay('2026-12-18', 1) };
  expect(startFocus(s.focus, { focusMinutes: 25, breakMinutes: 0, policy: 'timer', list: [] }, t0, 'UTC', true)).toBe(true);

  const sample = (at: number, site: string | null) => {
    observe(s, days, {
      at,
      end: at,
      candidate: site ? { site, tab: 1, window: 1, sound: false } : null,
      idle: 'active',
      hint: { kind: 'refresh' },
      nonce: 's1',
    });
  };
  sample(t0, 'example.com');
  sample(t0 + 10 * MINUTE, null);
  expect(pauseFocus(s.focus, t0 + 10 * MINUTE, 'UTC')).toBe(true);

  // Browse 3m while Focus timer is paused.
  sample(t0 + 10 * MINUTE + 1000, 'example.com');
  sample(t0 + 11 * MINUTE, 'example.com');
  sample(t0 + 12 * MINUTE, 'example.com');
  sample(t0 + 13 * MINUTE + 1000, 'example.com');
  expect(s.focus.session?.browsingMs).toBe(0);
  const dailyBeforeResume = total(days['2026-12-18']!);
  expect(dailyBeforeResume).toBe(3 * MINUTE);

  expect(resumeFocus(s.focus, t0 + 13 * MINUTE + 1000, 'UTC')).toBe(true);
  // Advance 14m 20s -> 24m 20s elapsed (40s left until 25m deadline), then send a valid 60s slice straddling deadline by 20s.
  for (let m = 1; m <= 14; m++) sample(t0 + (13 + m) * MINUTE + 1000, 'example.com');
  sample(t0 + 27 * MINUTE + 21_000, 'example.com');
  const beforeStraddle = total(days['2026-12-18']!);
  expect(beforeStraddle).toBe(17 * MINUTE + 20_000);
  sample(t0 + 28 * MINUTE + 21_000, 'example.com');
  expect(total(days['2026-12-18']!)).toBe(18 * MINUTE + 20_000);
  expect(s.focus.session?.browsingMs).toBe(15 * MINUTE);

  const done = reconcileFocus(s.focus, t0 + 28 * MINUTE + 21_000, 'UTC');
  expect(done).toEqual({ completed: 'focus', delayed: false });
  expect(s.focus.slip?.elapsedMs).toBe(25 * MINUTE);
  expect(s.focus.slip?.browsingMs).toBe(15 * MINUTE);
});

it('recovers 50/10 across midnight sleep with delayed marker and no invented time', () => {
  const focus = initialFocus();
  const start = Date.UTC(2026, 11, 18, 23, 45);
  expect(startFocus(focus, { focusMinutes: 50, breakMinutes: 10, policy: 'timer', list: [] }, start, 'UTC', true)).toBe(true);

  const wake = Date.UTC(2026, 11, 19, 0, 35);
  const out = reconcileFocus(focus, wake, 'UTC');
  expect(out).toEqual({ completed: 'focus', delayed: false }); // exact deadline 00:35 is not > 30s late
  expect(focus.slip).toMatchObject({
    elapsedMs: 50 * MINUTE,
    browsingMs: 0,
    dates: ['2026-12-18', '2026-12-19'],
    breakMs: 10 * MINUTE,
  });

  // Late wake past deadline (00:36:00) marks delayed: true and does not auto-start break.
  const late = initialFocus();
  expect(startFocus(late, { focusMinutes: 50, breakMinutes: 10, policy: 'timer', list: [] }, start, 'UTC', true)).toBe(true);
  const lateOut = reconcileFocus(late, Date.UTC(2026, 11, 19, 0, 36), 'UTC');
  expect(lateOut).toEqual({ completed: 'focus', delayed: true });
  expect(late.session).toBeNull();
  expect(late.slip?.delayed).toBe(true);
});

it('supports timer-only focus while tracking is paused and global pause stops attribution', () => {
  const focus = initialFocus();
  const t0 = Date.UTC(2026, 11, 18, 12, 0);
  expect(startFocus(focus, { focusMinutes: null, breakMinutes: 0, policy: 'block', list: ['example.com'] }, t0, 'UTC', false)).toBe(true);
  expect(focus.session?.mode).toBe('open');
  expect(focus.session?.policy).toBe('timer');
  expect(focus.session?.recordingAvailable).toBe(false);
  expect(focusElapsedAt(focus.session!, t0 + 12 * MINUTE)).toBe(12 * MINUTE);
  expect(finishFocus(focus, t0 + 12 * MINUTE, 'UTC')).toBe(true);
  expect(focus.slip).toMatchObject({ mode: 'open', elapsedMs: 12 * MINUTE, browsingMs: null, early: false });

  // Global pause during active restricted Focus releases policy and marks partial.
  const active = initialFocus();
  expect(startFocus(active, { focusMinutes: 25, breakMinutes: 0, policy: 'block', list: ['example.com'] }, t0, 'UTC', true)).toBe(true);
  expect(focusAllowsSite(active.session, 'example.com')).toBe(false);
  stopAttributionOnTrackingPause(active, t0 + 5 * MINUTE, 'UTC');
  expect(focusAllowsSite(active.session, 'example.com')).toBe(true);
  expect(active.session?.partial).toBe(true);
  expect(active.session?.attributionStopped).toBe(true);
});

it('deletes spanned dates, expires old retention safely, and enforces clock watermark', () => {
  const focus = initialFocus();
  const day1 = Date.UTC(2026, 11, 17, 23, 50);
  const day2 = Date.UTC(2026, 11, 18, 0, 10);
  expect(startFocus(focus, { focusMinutes: 30, breakMinutes: 0, policy: 'allow', list: ['docs.example.com'] }, day1, 'UTC', true)).toBe(true);
  reconcileFocus(focus, day2, 'UTC');
  expect(focus.session?.dates).toEqual(['2026-12-17', '2026-12-18']);
  expect(() => reconcileFocus(focus, day2 - 1000, 'UTC')).toThrow('Focus clock rollback');

  // Automatic retention expiry drops stats/policy/old dates while continuing elapsed timer.
  expireFocusDates(focus, '2026-12-18', day2, 'UTC');
  expect(focus.session).not.toBeNull();
  expect(focus.session?.dates).toEqual(['2026-12-18']);
  expect(focus.session?.policy).toBe('timer');
  expect(focus.session?.list).toEqual([]);
  expect(focus.session?.recordingAvailable).toBe(false);

  // Explicit deletion of a spanned date cancels live session and discards slip.
  deleteFocusDate(focus, '2026-12-18');
  expect(focus.session).toBeNull();

  // Excluding a site updates Focus list; removing last item switches to timer-only.
  expect(startFocus(focus, { focusMinutes: 25, breakMinutes: 0, policy: 'block', list: ['a.com'] }, day2, 'UTC', true)).toBe(true);
  expect(excludeFromFocus(focus, 'a.com')).toBe(true);
  expect(focus.session?.policy).toBe('timer');
  expect(focus.session?.list).toEqual([]);
  finishFocus(focus, day2 + 60_000, 'UTC');
  expect(focus.slip).not.toBeNull();
  deleteFocusDate(focus, '2026-12-18');
  expect(focus.slip).toBeNull();
  expect(dismissFocusSlip(focus)).toBe(false);
});

it('formats 4-character Focus and Break badges cleanly across bounds', () => {
  const focus = initialFocus();
  const t0 = Date.UTC(2026, 11, 18, 9, 0);
  startFocus(focus, { focusMinutes: 1440, breakMinutes: 120, policy: 'timer', list: [] }, t0, 'UTC', true);
  expect(focusBadgeView(focus.session!, t0).text).toBe('24h');
  expect(focusBadgeView(focus.session!, t0 + (1440 - 25) * MINUTE).text).toBe('25m');
  pauseFocus(focus.session ? focus : focus, t0 + MINUTE, 'UTC');
  expect(focusBadgeView(focus.session!, t0 + MINUTE).text).toBe('||');
  finishFocus(focus, t0 + 2 * MINUTE, 'UTC');
  startBreak(focus, t0 + 2 * MINUTE, 'UTC');
  expect(focusBadgeView(focus.session!, t0 + 2 * MINUTE).text).toBe('B120');
  expect(focusBadgeView(focus.session!, t0 + 25 * MINUTE).text).toBe('B97m');
  pauseFocus(focus, t0 + 25 * MINUTE, 'UTC');
  expect(focusBadgeView(focus.session!, t0 + 25 * MINUTE).text).toBe('B||');

  const open = initialFocus();
  startFocus(open, { focusMinutes: null, breakMinutes: 0, policy: 'timer', list: [] }, t0, 'UTC', true);
  expect(focusBadgeView(open.session!, t0).text).toBe('∞');
});

class FakeFocusBrowser implements BrowserPort {
  clock = Date.UTC(2026, 11, 18, 10, 0);
  marker = crypto.randomUUID();
  permitted = false;
  queries = 0;
  alarm = false;
  retained = false;
  next: Sample = { candidate: { site: 'example.com', tab: 1, window: 1, sound: false }, idle: 'active' };
  now() { return this.clock; }
  async nonce() { return this.marker; }
  async permit() { return this.permitted; }
  async latch(value: boolean) { this.permitted = value; }
  async alarms(tracking: boolean, retained: boolean) { this.alarm = tracking; this.retained = retained; }
  async sample() { this.queries++; return this.next; }
  threshold() {}
  invalidate() {}
}

class FakeDisplay implements BadgeDisplay {
  site: { tab: number; text: string } | null = null;
  global: GlobalBadgeView | null = null;
  async paint(view: { tab: number; text: string } | null) { this.site = view; }
  async paintGlobal(view: GlobalBadgeView | null) { this.global = view; }
}

it('coordinates Focus timer while tracking is paused without querying tabs and restores site badge after Focus', async () => {
  const repo = new Repository(crypto.randomUUID());
  const browser = new FakeFocusBrowser();
  const display = new FakeDisplay();
  const siteBadge = new ToolbarBadge(browser, display);
  let coord!: Coordinator;
  const focusBadge = new FocusBadge(() => browser.now(), display, () => void coord.deadlineAlarm(browser.now()));
  coord = new Coordinator(repo, browser, async () => true, async () => {}, undefined, undefined, siteBadge, focusBadge);

  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  await coord.command({ kind: 'pause' });
  await coord.command({ kind: 'delete', date: '2026-12-18' });
  const queriesBefore = browser.queries;
  expect(browser.retained).toBe(false);

  const started = await coord.command({ kind: 'focusStart', focusMinutes: 25, breakMinutes: 5, policy: 'timer', list: [] });
  expect(started.ok).toBe(true);
  if (!started.ok) return;
  expect(started.report?.focus.session?.mode).toBe('timed');
  expect(browser.retained).toBe(true);
  await new Promise(r => setTimeout(r, 0));
  expect(display.global?.text).toBe('25m');
  expect(display.site).toBeNull();

  browser.clock += 25 * MINUTE;
  await coord.deadlineAlarm(browser.clock);
  expect(browser.queries).toBe(queriesBefore);
  const done = await coord.command({ kind: 'read' });
  expect(done.ok && done.report?.focus.session).toBeNull();
  expect(done.ok && done.report?.focus.slip).toMatchObject({ elapsedMs: 25 * MINUTE, browsingMs: null });
  await new Promise(r => setTimeout(r, 0));
  expect(display.global).toBeNull();

  // Resuming tracking restores the site badge; Focus preferences hide/show Focus badge independently.
  await coord.command({ kind: 'resume' });
  browser.clock += 5000;
  await coord.command({ kind: 'read' });
  await new Promise(r => setTimeout(r, 0));
  expect(display.site?.text).toBe('5s');

  // Deleting the spanned date clears the Focus slip.
  const del = await coord.command({ kind: 'delete', date: '2026-12-18' });
  expect(del.ok && del.report?.focus.slip).toBeNull();
});

class FakeGuard implements GuardPort {
  activeWindow = 1;
  helperTab = 99;
  docId = 'a'.repeat(32);
  shown = 0;
  resumed = 0;
  dismissed: number[] = [];
  constructor(private browser: FakeFocusBrowser, private onShow?: () => void) {}
  async schedule() {}
  async prepare() { return this.helperTab; }
  async document() { return this.docId; }
  async show() {
    this.shown++;
    this.browser.next = { candidate: null, idle: 'active', reason: 'no-site' };
  }
  async active(id: number, window: number) { return id === this.helperTab && window === this.activeWindow; }
  async resume(b: Binding) {
    this.resumed++;
    this.browser.next = { candidate: { site: b.key, tab: b.source, window: b.window, sound: false }, idle: 'active' };
    this.onShow?.();
  }
  async dismiss(b: Binding) {
    this.dismissed.push(b.source);
  }
  changed() {}
}

it('enforces Focus precedence over site budgets/visits, counts distinct entries, and applies budgets on end', async () => {
  const repo = new Repository(crypto.randomUUID());
  const browser = new FakeFocusBrowser();
  const guard = new FakeGuard(browser);
  const coord = new Coordinator(repo, browser, async () => true, async () => {}, undefined, guard);

  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  // Seed 2 minutes on both a.com and b.com using 60s checkpoint steps within MAX_GAP.
  browser.next = { candidate: { site: 'a.com', tab: 1, window: 1, sound: false }, idle: 'active' };
  await coord.event({ kind: 'refresh' });
  browser.clock += MINUTE; await coord.event({ kind: 'refresh' });
  browser.clock += MINUTE; await coord.event({ kind: 'refresh' });
  browser.next = { candidate: { site: 'b.com', tab: 2, window: 1, sound: false }, idle: 'active' };
  await coord.event({ kind: 'activate', window: 1, tab: 2 });
  browser.clock += MINUTE; await coord.event({ kind: 'refresh' });
  browser.clock += MINUTE; await coord.event({ kind: 'refresh' });

  const initRead = await coord.command({ kind: 'read' });
  const gen = initRead.ok ? initRead.report!.generation : 0;

  // Site A has an already-reached 1m Mindful budget and Ask when I visit enabled; site B has a 1m Strict budget.
  await coord.command({ kind: 'rule', key: 'a.com', date: '2026-12-18', generation: gen, confirm: true, mode: 'Mindful', minutes: 1, ask: true });
  const afterA = await coord.command({ kind: 'read' });
  await coord.command({ kind: 'rule', key: 'b.com', date: '2026-12-18', generation: afterA.ok ? afterA.report!.generation : 0, confirm: true, mode: 'Strict', minutes: 1, ask: false });

  // Start Allowlist-only Focus allowing b.com (disallowing a.com).
  const started = await coord.command({ kind: 'focusStart', focusMinutes: 25, breakMinutes: 0, policy: 'allow', list: ['b.com'] });
  expect(started.ok && started.report?.focus.session?.listCount).toBe(1);
  // Policy list is kept out of broad Report and retrieved only on request.
  expect(started.ok && 'list' in (started.report?.focus.session ?? {})).toBe(false);
  const listResp = await coord.command({ kind: 'focusList' });
  expect(listResp.ok && listResp.focusList).toEqual(['b.com']);

  // On allowed site b.com, Strict budget still triggers!
  browser.next = { candidate: { site: 'b.com', tab: 2, window: 1, sound: false }, idle: 'active' };
  await coord.event({ kind: 'refresh' });
  await new Promise(r => setTimeout(r, 100));
  const bSlip = await coord.command({ kind: 'slip' }, { tab: 99, window: 1, document: guard.docId });
  expect(bSlip.ok && bSlip.slip?.action).toBe('Strict');

  // Visit disallowed site a.com while a.com's Mindful budget and visit entry are also due -> Focus wins!
  browser.next = { candidate: { site: 'a.com', tab: 1, window: 1, sound: false }, idle: 'active' };
  await coord.event({ kind: 'refresh' });
  await new Promise(r => setTimeout(r, 100));
  const sender = { tab: 99, window: 1, document: guard.docId };
  const fSlip1 = await coord.command({ kind: 'slip' }, sender);
  expect(fSlip1.ok && fSlip1.slip?.action).toBe('Focus');
  // Re-reading slip on reload/retry without leaving a.com does NOT double-count blocks.
  const fSlip2 = await coord.command({ kind: 'slip' }, sender);
  expect(fSlip2.ok && fSlip2.slip?.action).toBe('Focus');
  const mid = await coord.command({ kind: 'read' });
  expect(mid.ok && mid.report?.focus.session?.blocks).toBe(1);

  // Returning to focus (minutes: null) closes the blocked source tab without ending the session.
  const backAns = await coord.command({ kind: 'answer', id: fSlip2.ok ? fSlip2.slip!.id : '', minutes: null }, sender);
  expect(backAns.ok).toBe(true);
  expect(guard.dismissed).toEqual([1]);

  // Re-visiting a disallowed site re-presents the Focus slip cleanly.
  browser.next = { candidate: { site: 'a.com', tab: 1, window: 1, sound: false }, idle: 'active' };
  browser.clock += 1000;
  await coord.event({ kind: 'refresh' });
  await new Promise(r => setTimeout(r, 100));
  const fSlip3 = await coord.command({ kind: 'slip' }, sender);
  expect(fSlip3.ok && fSlip3.slip?.action).toBe('Focus');

  // End session from the Focus slip (minutes: 0) -> resumes a.com without closing it and immediately applies Mindful budget before visit!
  const dismissedCount = guard.dismissed.length;
  const endAns = await coord.command({ kind: 'answer', id: fSlip3.ok ? fSlip3.slip!.id : '', minutes: 0 }, sender);
  expect(guard.dismissed.length).toBe(dismissedCount);
  expect(endAns.ok).toBe(true);
  await new Promise(r => setTimeout(r, 100));
  const afterEnd = await coord.command({ kind: 'slip' }, sender);
  expect(afterEnd.ok && afterEnd.slip?.action).toBe('Mindful');
  const finalRead = await coord.command({ kind: 'read' });
  expect(finalRead.ok && finalRead.report?.focus.slip?.blocks).toBe(2);

  // Direct arbitrate check: Gentle rule retains noticed without OS alert when Focus wins.
  const s = initial('UTC');
  const d = newDay('2026-12-18', 1);
  d.sites['a.com'] = { ms: 2 * MINUTE, visits: 1 };
  s.features.alerts = true;
  edit(s.features, 'a.com', { mode: 'Gentle', minutes: 1, ask: false }, '2026-12-18', d);
  const fSess = { id: crypto.randomUUID(), revision: 1, mode: 'timed' as const, phase: 'focus' as const, paused: false, focusMs: 25 * MINUTE, breakMs: 0, anchor: 0, elapsed: 0, breakElapsed: 0, deadline: 25 * MINUTE, watermark: 0, policy: 'block' as const, list: ['a.com'], startedDate: '2026-12-18', dates: ['2026-12-18'], browsingMs: 0, audioMs: 0, opens: 0, blocks: 0, lastBlockedKey: null, recordingAvailable: true, attributionStopped: false, partial: false, intention: null };
  expect(arbitrate(s.features, d, { site: 'a.com', tab: 1, window: 1 }, fSess)).toBe(false);
  expect(s.features.pending?.action).toBe('Focus');
  expect(s.features.rules['a.com']?.noticed).toBe(true);
});

class FakeFocusReminder implements ReminderPort {
  scheduled: number | null = null;
  shown = false;
  title = 'InternetReceipt';
  popups = 0;
  attempts = 0;
  foreground = true;
  throwOnOpen = false;
  async allowed() { return false; }
  async schedule(when: number | null) { this.scheduled = when; }
  async indicator(show: boolean, title?: string) {
    this.shown = show;
    this.title = show ? (title ?? 'InternetReceipt · Daily receipt ready') : 'InternetReceipt';
  }
  async openPopup(_idle: number, current: () => boolean) {
    if (!current()) return;
    this.attempts++;
    if (this.throwOnOpen) throw new Error('openPopup failed');
    if (this.foreground) this.popups++;
  }
  async revoke() {}
}

function setupCompletionHarness() {
  const repo = new Repository(crypto.randomUUID());
  const browser = new FakeFocusBrowser();
  const display = new FakeDisplay();
  const reminder = new FakeFocusReminder();
  const siteBadge = new ToolbarBadge(browser, display);
  let coord!: Coordinator;
  const focusBadge = new FocusBadge(() => browser.now(), display, () => void coord.deadlineAlarm(browser.now()));
  coord = new Coordinator(repo, browser, async () => true, async () => {}, reminder, undefined, siteBadge, focusBadge);
  return { repo, browser, display, reminder, coord };
}

it('auto-opens once on foreground Focus and break completion, preserves site badge, claims chime once, and clears dot on acknowledge/view', async () => {
  const { browser, display, reminder, coord } = setupCompletionHarness();
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  await coord.command({ kind: 'focusPreferences', badge: true, sound: true, autoOpen: true });

  browser.next = { candidate: { site: 'youtube.com', tab: 1, window: 1, sound: false }, idle: 'active' };
  await coord.event({ kind: 'refresh' });
  await coord.command({ kind: 'focusStart', focusMinutes: 25, breakMinutes: 5, policy: 'timer', list: [] });

  // Browse youtube.com up to deadline.
  for (let m = 1; m <= 25; m++) {
    browser.clock += MINUTE;
    await coord.event({ kind: 'refresh' });
  }
  await new Promise(r => setTimeout(r, 0));

  expect(reminder.attempts).toBe(1);
  expect(reminder.popups).toBe(1);
  expect(reminder.shown).toBe(true);
  expect(reminder.title).toContain('Focus complete');
  // Site-time badge is restored alongside the fallback dot.
  expect(display.global).toBeNull();
  expect(display.site?.text).toBe('25m');

  const r1 = await coord.command({ kind: 'read' });
  expect(r1.ok).toBe(true);
  if (!r1.ok) return;
  const comp = r1.report!.focus.completion!;
  expect(comp).toMatchObject({ phase: 'focus', delayed: false, popupAttempted: true, chimePending: true });

  // Duplicate refresh/alarm never re-opens popup.
  browser.clock += 5000;
  await coord.event({ kind: 'refresh' });
  expect(reminder.attempts).toBe(1);

  // First chime claim succeeds; duplicate claim returns false.
  const chime1 = await coord.command({ kind: 'focusChime', id: comp.id });
  const chime2 = await coord.command({ kind: 'focusChime', id: comp.id });
  expect(chime1).toEqual({ ok: true, chime: true });
  expect(chime2).toEqual({ ok: true, chime: false });

  // Starting break clears Focus completion dot, then break completion auto-opens popup with 'Break complete'.
  await coord.command({ kind: 'focusBreak' });
  expect(reminder.shown).toBe(false);

  for (let m = 1; m <= 5; m++) {
    browser.clock += MINUTE;
    await coord.event({ kind: 'refresh' });
  }
  expect(reminder.attempts).toBe(2);
  expect(reminder.popups).toBe(2);
  expect(reminder.shown).toBe(true);
  expect(reminder.title).toContain('Break complete');

  const rBreak = await coord.command({ kind: 'read' });
  expect(rBreak.ok && rBreak.report?.focus.completion?.phase).toBe('break');
  // Focus slip remains available after break completion.
  expect(rBreak.ok && rBreak.report?.focus.slip?.elapsedMs).toBe(25 * MINUTE);

  // Acknowledging completion clears dot & completion card while keeping slip; viewing Focus page also clears dot.
  await coord.command({ kind: 'focusAcknowledge' });
  expect(reminder.shown).toBe(false);
  const rAck = await coord.command({ kind: 'read' });
  expect(rAck.ok && rAck.report?.focus.completion).toBeNull();
  expect(rAck.ok && rAck.report?.focus.slip).not.toBeNull();

  // Another Focus completion cleared by opening Focus page (focusViewed).
  await coord.command({ kind: 'focusStart', focusMinutes: 10, breakMinutes: 0, policy: 'timer', list: [] });
  for (let m = 1; m <= 10; m++) {
    browser.clock += MINUTE;
    await coord.event({ kind: 'refresh' });
  }
  expect(reminder.shown).toBe(true);
  await coord.command({ kind: 'focusViewed' });
  expect(reminder.shown).toBe(false);
});

it('keeps fallback dot when popup fails or runs in background, respects autoOpen opt-out, and suppresses sleep/restart popups', async () => {
  // 1. Background / failed openPopup preserves fallback dot without retries.
  {
    const { browser, reminder, coord } = setupCompletionHarness();
    reminder.foreground = false;
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    await coord.command({ kind: 'focusStart', focusMinutes: 5, breakMinutes: 0, policy: 'timer', list: [] });
    browser.clock += 5 * MINUTE;
    await coord.event({ kind: 'refresh' });
    expect(reminder.attempts).toBe(1);
    expect(reminder.popups).toBe(0);
    expect(reminder.shown).toBe(true);

    // Subsequent refreshes never retry auto-open.
    browser.clock += MINUTE;
    await coord.event({ kind: 'refresh' });
    expect(reminder.attempts).toBe(1);
    const read = await coord.command({ kind: 'read' });
    expect(read.ok && read.report?.focus.completion?.phase).toBe('focus');

    // Also test openPopup throwing.
    await coord.command({ kind: 'focusAcknowledge' });
    reminder.foreground = true;
    reminder.throwOnOpen = true;
    await coord.command({ kind: 'focusStart', focusMinutes: 5, breakMinutes: 0, policy: 'timer', list: [] });
    browser.clock += 5 * MINUTE;
    await coord.event({ kind: 'refresh' });
    expect(reminder.attempts).toBe(2);
    expect(reminder.shown).toBe(true);
  }

  // 2. Opt-out (autoOpen: false) skips auto-open while preserving dot and manual card.
  {
    const { browser, reminder, coord } = setupCompletionHarness();
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    await coord.command({ kind: 'focusPreferences', badge: true, sound: true, autoOpen: false });
    await coord.command({ kind: 'focusStart', focusMinutes: 5, breakMinutes: 0, policy: 'timer', list: [] });
    browser.clock += 5 * MINUTE;
    await coord.event({ kind: 'refresh' });
    expect(reminder.attempts).toBe(0);
    expect(reminder.shown).toBe(true);
    const read = await coord.command({ kind: 'read' });
    expect(read.ok && read.report?.focus.completion).toMatchObject({ phase: 'focus', chimePending: true });
  }

  // 3. Sleep (>30s late) and browser restart never auto-open retrospectively or play stale chimes.
  for (const kind of ['sleep', 'restart'] as const) {
    const { repo, browser, reminder, coord } = setupCompletionHarness();
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    await coord.command({ kind: 'focusPreferences', badge: true, sound: true, autoOpen: true });
    await coord.command({ kind: 'focusStart', focusMinutes: 10, breakMinutes: 0, policy: 'timer', list: [] });
    if (kind === 'sleep') {
      browser.clock += 12 * MINUTE; // 2m past deadline
      await coord.event({ kind: 'refresh' });
      expect(reminder.attempts).toBe(0);
    } else {
      browser.clock += 10 * MINUTE; // exact deadline, but new nonce = browser restarted
      browser.marker = crypto.randomUUID();
      const restarted = new Coordinator(repo, browser, async () => true, async () => {}, reminder);
      await restarted.event({ kind: 'refresh' });
      expect(reminder.attempts).toBe(0);
    }
    expect(reminder.shown).toBe(true);
    const read = await coord.command({ kind: 'read' });
    expect(read.ok && read.report?.focus.completion).toMatchObject({ delayed: true, popupAttempted: true, chimePending: false });
    expect(read.ok && read.report?.focus.slip?.delayed).toBe(true);
  }
});

it('coexists cleanly with the daily receipt reminder indicator and paused tracking', async () => {
  const { repo, browser, reminder, coord } = setupCompletionHarness();
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  const snap = await repo.read();
  snap.state.zone = 'UTC';
  const today = '2026-12-18';
  const day = newDay(today, snap.state.version);
  day.sites = { 'example.com': { ms: 60000, visits: 1 } };
  day.buckets[40] = 60000;
  await repo.commit(snap, { [today]: day }, []);

  // Arm daily reminder for 22:00 UTC and trigger it.
  await coord.command({ kind: 'reminder', enabled: true, minute: 22 * 60 });
  const remAlarm = reminder.scheduled!;
  browser.clock = remAlarm;
  await coord.reminderAlarm(remAlarm);
  expect(reminder.shown).toBe(true);
  expect(reminder.title).toContain('Daily receipt ready');

  // Complete a 5m Focus session while daily reminder is still pending.
  await coord.command({ kind: 'focusStart', focusMinutes: 5, breakMinutes: 0, policy: 'timer', list: [] });
  browser.clock += 5 * MINUTE;
  await coord.event({ kind: 'refresh' });
  expect(reminder.shown).toBe(true);
  expect(reminder.title).toContain('Focus & daily receipt ready');

  // Viewing daily receipt keeps the dot ON for Focus completion.
  await coord.command({ kind: 'receiptViewed', date: today });
  expect(reminder.shown).toBe(true);
  expect(reminder.title).toContain('Focus complete');

  // Acknowledging Focus completion then clears the dot completely.
  await coord.command({ kind: 'focusAcknowledge' });
  expect(reminder.shown).toBe(false);

  // Reverse: pausing tracking clears daily reminder and suppresses auto-popup while keeping Focus completion dot.
  await coord.command({ kind: 'focusStart', focusMinutes: 5, breakMinutes: 0, policy: 'timer', list: [] });
  await coord.command({ kind: 'pause' });
  browser.clock += 5 * MINUTE;
  await coord.deadlineAlarm(browser.clock);
  expect(reminder.shown).toBe(true);
  expect(reminder.attempts).toBe(2);
  await coord.command({ kind: 'delete', date: today });
  expect(reminder.shown).toBe(false);
});
