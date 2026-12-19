import { addDates, dateAt } from './core';
import { FOCUS_INTENTION_MAX, normalizeSingleLine } from './reflections';

export const MINUTE = 60_000;
export const focusPolicies = ['timer', 'block', 'allow'] as const;
export type FocusPolicy = typeof focusPolicies[number];

export type FocusConfig = {
  focusMinutes: number | null; // null = open-ended ("Until I finish"), 1..1440 otherwise
  breakMinutes: number; // 0..120, 0 disables break
  policy: FocusPolicy;
  list: string[];
  intention?: string | null;
};

export type FocusSession = {
  id: string;
  revision: number;
  mode: 'timed' | 'open';
  phase: 'focus' | 'break';
  paused: boolean;
  focusMs: number;
  breakMs: number;
  anchor: number | null;
  elapsed: number;
  breakElapsed: number;
  deadline: number | null;
  watermark: number;
  policy: FocusPolicy;
  list: string[];
  startedDate: string;
  dates: string[];
  browsingMs: number;
  audioMs: number;
  opens: number;
  blocks: number;
  lastBlockedKey: string | null;
  recordingAvailable: boolean;
  attributionStopped: boolean;
  partial: boolean;
  intention: string | null;
};

export type FocusSlip = {
  id: string;
  finishedAt: number;
  mode: 'timed' | 'open';
  plannedMs: number;
  elapsedMs: number;
  early: boolean;
  delayed: boolean;
  browsingMs: number | null;
  audioMs: number | null;
  opens: number | null;
  blocks: number;
  partial: boolean;
  breakMs: number;
  breakUsed: boolean;
  dates: string[];
  intention: string | null;
  reflection: string | null;
};

export type FocusCompletion = {
  id: string;
  phase: 'focus' | 'break';
  finishedAt: number;
  delayed: boolean;
  popupAttempted: boolean;
  chimePending: boolean;
  dates: string[];
};

export type FocusState = {
  badge: boolean;
  sound: boolean;
  autoOpen: boolean;
  session: FocusSession | null;
  slip: FocusSlip | null;
  completion: FocusCompletion | null;
};

export const initialFocus = (): FocusState => ({
  badge: true,
  sound: false,
  autoOpen: true,
  session: null,
  slip: null,
  completion: null,
});

export function validFocusMinutes(value: unknown): value is number | null {
  return value === null || (Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 1440);
}

export function validBreakMinutes(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 120;
}

export function spanDates(start: number, end: number, zone: string, existing: string[] = []): string[] {
  const set = new Set(existing);
  if (end < start) return [...set].sort();
  const first = dateAt(start, zone);
  const last = dateAt(end, zone);
  set.add(first);
  let cursor = first;
  // Guard against unreasonable loops; max focus is 1440m or multi-day open-ended.
  for (let i = 0; i < 400 && cursor < last; i++) {
    cursor = addDates(cursor, 1);
    set.add(cursor);
  }
  set.add(last);
  return [...set].sort();
}

export function focusElapsedAt(session: FocusSession, now: number): number {
  if (session.phase !== 'focus') return session.elapsed;
  if (session.paused || session.anchor === null) return session.elapsed;
  const end = session.deadline !== null ? Math.min(now, session.deadline) : now;
  return session.elapsed + Math.max(0, end - session.anchor);
}

export function breakElapsedAt(session: FocusSession, now: number): number {
  if (session.phase !== 'break') return session.breakElapsed;
  if (session.paused || session.anchor === null) return session.breakElapsed;
  const end = session.deadline !== null ? Math.min(now, session.deadline) : now;
  return session.breakElapsed + Math.max(0, end - session.anchor);
}

export function focusRemainingAt(session: FocusSession, now: number): number | null {
  if (session.phase === 'focus') {
    if (session.mode === 'open') return null;
    return Math.max(0, session.focusMs - focusElapsedAt(session, now));
  }
  return Math.max(0, session.breakMs - breakElapsedAt(session, now));
}

export function startFocus(
  focus: FocusState,
  config: FocusConfig,
  now: number,
  zone: string,
  trackingActive: boolean,
): boolean {
  if (focus.session) return false;
  if (!validFocusMinutes(config.focusMinutes) || !validBreakMinutes(config.breakMinutes)) return false;
  const policy: FocusPolicy = trackingActive ? config.policy : 'timer';
  const list = policy === 'timer' ? [] : [...new Set(config.list)].sort();
  if (policy !== 'timer' && !list.length) return false;
  let intention: string | null = null;
  if (config.intention !== undefined && config.intention !== null) {
    const normalized = normalizeSingleLine(config.intention, FOCUS_INTENTION_MAX);
    if (normalized === undefined) return false;
    intention = normalized;
  }
  const mode = config.focusMinutes === null ? 'open' : 'timed';
  const focusMs = config.focusMinutes === null ? 0 : config.focusMinutes * MINUTE;
  const today = dateAt(now, zone);
  focus.completion = null;
  focus.session = {
    id: crypto.randomUUID(),
    revision: 1,
    mode,
    phase: 'focus',
    paused: false,
    focusMs,
    breakMs: config.breakMinutes * MINUTE,
    anchor: now,
    elapsed: 0,
    breakElapsed: 0,
    deadline: mode === 'timed' ? now + focusMs : null,
    watermark: now,
    policy,
    list,
    startedDate: today,
    dates: [today],
    browsingMs: 0,
    audioMs: 0,
    opens: 0,
    blocks: 0,
    lastBlockedKey: null,
    recordingAvailable: trackingActive,
    attributionStopped: !trackingActive,
    partial: false,
    intention,
  };
  return true;
}

function finalizeFocus(focus: FocusState, now: number, zone: string, early: boolean, delayed: boolean): FocusSlip {
  const s = focus.session!;
  const elapsedMs = focusElapsedAt(s, now);
  const endAt = s.deadline !== null && !early ? s.deadline : now;
  const dates = s.anchor !== null && !s.paused ? spanDates(s.anchor, Math.max(s.anchor, endAt), zone, s.dates) : [...s.dates];
  const slip: FocusSlip = {
    id: s.id,
    finishedAt: endAt,
    mode: s.mode,
    plannedMs: s.focusMs,
    elapsedMs,
    early: s.mode === 'timed' && early && elapsedMs < s.focusMs,
    delayed,
    browsingMs: s.recordingAvailable ? s.browsingMs : null,
    audioMs: s.recordingAvailable ? s.audioMs : null,
    opens: s.recordingAvailable ? s.opens : null,
    blocks: s.blocks,
    partial: s.partial,
    breakMs: s.breakMs,
    breakUsed: false,
    dates,
    intention: s.intention,
    reflection: null,
  };
  focus.slip = slip;
  focus.session = null;
  return slip;
}

export type FocusOutcome = {
  completed: 'focus' | 'break' | null;
  delayed: boolean;
};

export function reconcileFocus(focus: FocusState, now: number, zone: string, lateThresholdMs = 30_000): FocusOutcome {
  const s = focus.session;
  if (!s) return { completed: null, delayed: false };
  if (now < s.watermark) throw new Error('Focus clock rollback');
  s.watermark = now;
  if (s.paused || s.anchor === null) return { completed: null, delayed: false };
  if (s.deadline !== null && now >= s.deadline) {
    const delayed = now - s.deadline > lateThresholdMs;
    if (s.phase === 'focus') {
      const slip = finalizeFocus(focus, s.deadline, zone, false, delayed);
      focus.completion = {
        id: slip.id,
        phase: 'focus',
        finishedAt: slip.finishedAt,
        delayed,
        popupAttempted: delayed,
        chimePending: !delayed && focus.sound,
        dates: [...slip.dates],
      };
      return { completed: 'focus', delayed };
    }
    const dates = spanDates(s.anchor, Math.max(s.anchor, s.deadline), zone, s.dates);
    focus.completion = {
      id: s.id,
      phase: 'break',
      finishedAt: s.deadline,
      delayed,
      popupAttempted: delayed,
      chimePending: !delayed && focus.sound,
      dates,
    };
    focus.session = null;
    return { completed: 'break', delayed };
  }
  s.dates = spanDates(s.anchor, now, zone, s.dates);
  return { completed: null, delayed: false };
}

export function pauseFocus(focus: FocusState, now: number, zone: string): boolean {
  const s = focus.session;
  if (!s || s.paused) return false;
  const done = reconcileFocus(focus, now, zone);
  if (done.completed || !focus.session) return false;
  if (s.phase === 'focus') {
    s.elapsed = focusElapsedAt(s, now);
    if (s.anchor !== null) s.dates = spanDates(s.anchor, now, zone, s.dates);
  } else {
    s.breakElapsed = breakElapsedAt(s, now);
  }
  s.anchor = null;
  s.deadline = null;
  s.paused = true;
  s.lastBlockedKey = null;
  s.revision++;
  return true;
}

export function resumeFocus(focus: FocusState, now: number, zone: string): boolean {
  const s = focus.session;
  if (!s || !s.paused) return false;
  if (now < s.watermark) throw new Error('Focus clock rollback');
  s.watermark = now;
  s.paused = false;
  s.anchor = now;
  if (s.phase === 'focus') {
    s.deadline = s.mode === 'timed' ? now + Math.max(0, s.focusMs - s.elapsed) : null;
    s.dates = spanDates(now, now, zone, s.dates);
  } else {
    s.deadline = now + Math.max(0, s.breakMs - s.breakElapsed);
  }
  s.revision++;
  return true;
}

export function finishFocus(focus: FocusState, now: number, zone: string): boolean {
  const s = focus.session;
  if (!s) return false;
  const done = reconcileFocus(focus, now, zone);
  if (done.completed) {
    focus.completion = null;
    return true;
  }
  if (s.phase === 'focus') {
    finalizeFocus(focus, now, zone, true, false);
    focus.completion = null;
    return true;
  }
  focus.session = null;
  focus.completion = null;
  return true;
}

export function cancelFocus(focus: FocusState): boolean {
  if (!focus.session) return false;
  // Cancelling a break preserves the completed Focus receipt slip.
  focus.session = null;
  focus.completion = null;
  return true;
}

export function startBreak(focus: FocusState, now: number, zone: string): boolean {
  const slip = focus.slip;
  if (focus.session || !slip || !slip.breakMs || slip.breakUsed) return false;
  slip.breakUsed = true;
  focus.completion = null;
  focus.completion = null;
  focus.session = {
    id: crypto.randomUUID(),
    revision: 1,
    mode: 'timed',
    phase: 'break',
    paused: false,
    focusMs: slip.plannedMs,
    breakMs: slip.breakMs,
    anchor: now,
    elapsed: slip.elapsedMs,
    breakElapsed: 0,
    deadline: now + slip.breakMs,
    watermark: now,
    policy: 'timer',
    list: [],
    startedDate: dateAt(now, zone),
    dates: [...slip.dates],
    browsingMs: 0,
    audioMs: 0,
    opens: 0,
    blocks: 0,
    lastBlockedKey: null,
    recordingAvailable: false,
    attributionStopped: true,
    partial: false,
    intention: null,
  };
  return true;
}

export function acknowledgeFocusCompletion(focus: FocusState): boolean {
  if (!focus.completion) return false;
  focus.completion = null;
  return true;
}

export function dismissFocusSlip(focus: FocusState): boolean {
  if (!focus.slip && !focus.completion) return false;
  focus.slip = null;
  focus.completion = null;
  return true;
}

export function stopAttributionOnTrackingPause(focus: FocusState, now: number, zone: string) {
  const s = focus.session;
  if (!s || s.phase !== 'focus') return;
  if (!s.paused && s.anchor !== null) s.dates = spanDates(s.anchor, now, zone, s.dates);
  if (s.policy !== 'timer' || s.list.length) {
    s.policy = 'timer';
    s.list = [];
    s.revision++;
  }
  if (!s.attributionStopped && !s.paused) s.partial = true;
  s.attributionStopped = true;
  s.lastBlockedKey = null;
}

export function markFocusPartialOnRecovery(focus: FocusState) {
  const s = focus.session;
  if (!s || s.phase !== 'focus') return;
  if (s.recordingAvailable && !s.attributionStopped && !s.paused) {
    s.partial = true;
  }
}

export function creditFocusSlice(
  focus: FocusState,
  slice: { start: number; end: number; audio: boolean },
) {
  const s = focus.session;
  if (!s || s.phase !== 'focus' || s.paused || s.attributionStopped || !s.recordingAvailable || s.anchor === null) return;
  const segStart = s.anchor;
  const segEnd = s.deadline !== null ? s.deadline : slice.end;
  const overlap = Math.max(0, Math.min(slice.end, segEnd) - Math.max(slice.start, segStart));
  if (!overlap) return;
  s.browsingMs += overlap;
  if (slice.audio) s.audioMs += overlap;
}

export function countFocusOpen(focus: FocusState, at: number, trackingActive: boolean) {
  const s = focus.session;
  if (!trackingActive || !s || s.phase !== 'focus' || s.paused || s.attributionStopped || !s.recordingAvailable || s.anchor === null) return;
  if (at >= s.anchor && (s.deadline === null || at < s.deadline)) s.opens++;
}

export function focusAllowsSite(session: FocusSession | null, key: string): boolean {
  if (!session || session.phase !== 'focus' || session.paused || session.policy === 'timer') return true;
  if (session.policy === 'block') return !session.list.includes(key);
  return session.list.includes(key);
}

export function excludeFromFocus(focus: FocusState, key: string): boolean {
  const s = focus.session;
  if (!s || s.policy === 'timer' || !s.list.includes(key)) return false;
  s.list = s.list.filter(k => k !== key);
  if (s.lastBlockedKey === key) s.lastBlockedKey = null;
  if (!s.list.length) s.policy = 'timer';
  s.revision++;
  return true;
}

export function deleteFocusDate(focus: FocusState, date: string) {
  if (focus.slip && focus.slip.dates.includes(date)) focus.slip = null;
  if (focus.completion && focus.completion.dates.includes(date)) focus.completion = null;
  if (focus.session && focus.session.dates.includes(date)) focus.session = null;
}

export function expireFocusDates(focus: FocusState, firstRetainedDate: string, now: number, zone: string) {
  if (focus.slip && focus.slip.dates.some(d => d < firstRetainedDate)) {
    focus.slip = null;
  }
  if (focus.completion && focus.completion.dates.some(d => d < firstRetainedDate)) {
    focus.completion = null;
  }
  const s = focus.session;
  if (!s) return;
  if (!s.dates.some(d => d < firstRetainedDate)) return;
  if (s.phase === 'break') {
    s.dates = s.dates.filter(d => d >= firstRetainedDate);
    if (!s.dates.length) s.dates = [dateAt(now, zone)];
    return;
  }
  // Retention expiry drops session statistics, old anchors and policy while allowing elapsed timer to continue.
  const elapsed = focusElapsedAt(s, now);
  const today = dateAt(now, zone);
  s.elapsed = elapsed;
  s.anchor = s.paused ? null : now;
  s.deadline = !s.paused && s.mode === 'timed' ? now + Math.max(0, s.focusMs - elapsed) : null;
  s.policy = 'timer';
  s.list = [];
  s.startedDate = today;
  s.dates = [today];
  s.browsingMs = 0;
  s.audioMs = 0;
  s.opens = 0;
  s.blocks = 0;
  s.lastBlockedKey = null;
  s.recordingAvailable = false;
  s.attributionStopped = true;
  s.partial = true;
  s.revision++;
}

export function focusBadgeView(session: FocusSession, now: number): { text: string; title: string; nextBoundaryMs: number | null } {
  if (session.phase === 'break') {
    if (session.paused) {
      return { text: 'B||', title: 'InternetReceipt · Break paused', nextBoundaryMs: null };
    }
    const rem = Math.max(0, focusRemainingAt(session, now) ?? 0);
    const mins = Math.max(1, Math.ceil(rem / MINUTE));
    const text = mins <= 99 ? `B${mins}m` : `B${mins}`;
    const toNext = rem % MINUTE || MINUTE;
    return {
      text,
      title: `InternetReceipt · Break: ${mins}m remaining`,
      nextBoundaryMs: rem > 0 ? now + Math.min(rem, toNext) : null,
    };
  }
  if (session.paused) {
    return { text: '||', title: 'InternetReceipt · Focus session paused', nextBoundaryMs: null };
  }
  if (session.mode === 'open') {
    return { text: '∞', title: 'InternetReceipt · Focus session running (open-ended)', nextBoundaryMs: null };
  }
  const rem = Math.max(0, focusRemainingAt(session, now) ?? 0);
  const mins = Math.max(1, Math.ceil(rem / MINUTE));
  const text = mins <= 999 ? `${mins}m` : `${Math.ceil(mins / 60)}h`;
  const toNext = rem % MINUTE || MINUTE;
  return {
    text,
    title: `InternetReceipt · Focus: ${mins}m remaining`,
    nextBoundaryMs: rem > 0 ? now + Math.min(rem, toNext) : null,
  };
}
