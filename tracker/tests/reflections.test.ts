import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import type { BrowserPort, Sample } from '../src/browser';
import { Coordinator } from '../src/coordinator';
import { addDates, initial, newDay, prune, total } from '../src/core';
import {
  cancelFocus,
  deleteFocusDate,
  expireFocusDates,
  finishFocus,
  initialFocus,
  MINUTE,
  pauseFocus,
  reconcileFocus,
  resumeFocus,
  startFocus,
} from '../src/focus';
import { foldPeriod } from '../src/period';
import { emptySelection, project } from '../src/projection';
import {
  previousReminderResponse,
  REPORT_PROTOCOL,
  validCommand,
  validResponse,
} from '../src/protocol';
import {
  DAILY_REFLECTION_MAX,
  FOCUS_INTENTION_MAX,
  FOCUS_REFLECTION_MAX,
  FOCUS_REFLECTIONS_PER_DAY_MAX,
  normalizeMultiline,
  normalizeSingleLine,
  SITE_NOTE_MAX,
  SITE_NOTES_MAX,
} from '../src/reflections';
import { Repository, StaleRevision, validDailyReflection, validSiteNotes } from '../src/repository';
import { summarize } from '../src/summary';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

class ReflectionBrowser implements BrowserPort {
  clock = Date.UTC(2026, 11, 19, 10, 0);
  id = crypto.randomUUID();
  enabled = false;
  queries = 0;
  alarm = false;
  retained = false;
  invalidations = 0;
  next: Sample = { idle: 'active', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
  now() { return this.clock; }
  async nonce() { return this.id; }
  async latch(v: boolean) { this.enabled = v; }
  async permit() { return this.enabled; }
  async alarms(enabled: boolean, retained = false) { this.alarm = enabled; this.retained = retained; }
  threshold() {}
  invalidate() { this.invalidations++; }
  async sample() { this.queries++; return this.next; }
}

function rawDatabase(name: string) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open(name);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function rawEdit(name: string, edit: (store: IDBObjectStore) => void) {
  const db = await rawDatabase(name);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('sealed', 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    edit(tx.objectStore('sealed'));
  });
  db.close();
}

function instrumentIdb() {
  const stats = { gets: 0, counts: 0, puts: 0, deletes: 0, encrypts: 0, decrypts: 0 };
  const proto = IDBObjectStore.prototype;
  const origGet = proto.get;
  const origCount = proto.count;
  const origPut = proto.put;
  const origDelete = proto.delete;
  proto.get = function (...args: Parameters<typeof origGet>) { stats.gets++; return origGet.apply(this, args); };
  proto.count = function (...args: Parameters<typeof origCount>) { stats.counts++; return origCount.apply(this, args); };
  proto.put = function (...args: Parameters<typeof origPut>) { stats.puts++; return origPut.apply(this, args); };
  proto.delete = function (...args: Parameters<typeof origDelete>) { stats.deletes++; return origDelete.apply(this, args); };

  const subtle = crypto.subtle;
  const origEnc = subtle.encrypt.bind(subtle);
  const origDec = subtle.decrypt.bind(subtle);
  subtle.encrypt = function (...args: Parameters<typeof origEnc>) { stats.encrypts++; return origEnc(...args); };
  subtle.decrypt = function (...args: Parameters<typeof origDec>) { stats.decrypts++; return origDec(...args); };

  const restore = () => {
    proto.get = origGet;
    proto.count = origCount;
    proto.put = origPut;
    proto.delete = origDelete;
    subtle.encrypt = origEnc;
    subtle.decrypt = origDec;
  };
  const reset = () => { stats.gets = stats.counts = stats.puts = stats.deletes = stats.encrypts = stats.decrypts = 0; };
  return { stats, reset, restore };
}

it('normalizes multiline and single-line text consistently and rejects control chars and oversized inputs', () => {
  expect(normalizeMultiline('  line1\r\n\r\n\r\n  line2  \n\n', 500)).toBe('line1\n\n  line2');
  expect(normalizeMultiline('a\n  \n  \nb', 500)).toBe('a\n\nb');
  expect(normalizeMultiline('   \r\n  \n ', 500)).toBeNull();
  expect(normalizeMultiline('bad\x00text', 500)).toBeUndefined();
  expect(normalizeMultiline('bad\ttext', 500)).toBeUndefined();
  expect(normalizeMultiline('a'.repeat(DAILY_REFLECTION_MAX), DAILY_REFLECTION_MAX)).toHaveLength(DAILY_REFLECTION_MAX);
  expect(normalizeMultiline('a'.repeat(DAILY_REFLECTION_MAX + 1), DAILY_REFLECTION_MAX)).toBeUndefined();

  expect(normalizeSingleLine('  focus\r\n\tgoal  ', FOCUS_INTENTION_MAX)).toBe('focus goal');
  expect(normalizeSingleLine('\n\t  ', FOCUS_INTENTION_MAX)).toBeNull();
  expect(normalizeSingleLine('bad\x07', FOCUS_INTENTION_MAX)).toBeUndefined();
  expect(normalizeSingleLine('a'.repeat(FOCUS_INTENTION_MAX + 1), FOCUS_INTENTION_MAX)).toBeUndefined();
  expect(normalizeSingleLine('a'.repeat(SITE_NOTE_MAX + 1), SITE_NOTE_MAX)).toBeUndefined();
});

it('encrypts reflections and site notes with AAD, hides all plaintext in IDB, enforces caps/empty deletion, and rejects corruption', async () => {
  const name = crypto.randomUUID();
  const repo = new Repository(name);

  // createKey deferral on empty off profile
  const genSpy = vi.spyOn(crypto.subtle, 'generateKey');
  const deferred = await repo.read(false, false);
  expect(deferred.state.status).toBe('off');
  expect(genSpy).not.toHaveBeenCalled();
  genSpy.mockRestore();

  const snap = await repo.read();
  snap.state.consent = 1;
  snap.state.status = 'paused';
  const canaryDaily = 'CANARY_DAILY_REFLECTION_SECRET';
  const canaryGoal = 'CANARY_FOCUS_GOAL_SECRET';
  const canaryAcc = 'CANARY_FOCUS_ACCOMPLISHMENT_SECRET';
  const canaryNote = 'CANARY_SITE_NOTE_SECRET';

  const date = '2026-12-19';
  snap.pendingReflections = {
    [date]: {
      version: 1,
      date,
      text: canaryDaily,
      focus: [{
        id: crypto.randomUUID(),
        finishedAt: Date.UTC(2026, 11, 19, 11, 0),
        mode: 'timed',
        plannedMs: 25 * MINUTE,
        elapsedMs: 25 * MINUTE,
        intention: canaryGoal,
        reflection: canaryAcc,
      }],
    },
  };
  snap.pendingSiteNotes = { version: 1, notes: { 'example.com': canaryNote } };
  await repo.commit(snap, {}, []);

  // Raw IDB dump contains zero plaintext canaries
  const db = await rawDatabase(name);
  const allValues = await new Promise<unknown[]>((resolve, reject) => {
    const r = db.transaction('sealed').objectStore('sealed').getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  db.close();
  const rawDump = JSON.stringify(allValues, (_, v) => v instanceof ArrayBuffer ? new TextDecoder().decode(v) : v);
  for (const canary of [canaryDaily, canaryGoal, canaryAcc, canaryNote]) {
    expect(rawDump).not.toContain(canary);
  }

  // Reload and verify decryption
  const reloaded = await new Repository(name).read();
  expect(reloaded.state.hasSiteNotes).toBe(true);
  expect(Object.keys(reloaded.state.reflectionRefs)).toEqual([date]);
  expect(await new Repository(name).reflection(reloaded, date)).toMatchObject({
    text: canaryDaily,
    focus: [{ intention: canaryGoal, reflection: canaryAcc }],
  });
  expect(await new Repository(name).siteNotes(reloaded)).toEqual({
    version: 1,
    notes: { 'example.com': canaryNote },
  });

  // AAD tamper check: swap reflection record with wrong ID's AAD or copy to another key -> fails closed
  const refId = reloaded.state.reflectionRefs[date]!;
  await rawEdit(name, store => {
    const req = store.get('siteNotes');
    req.onsuccess = () => {
      store.put(req.result, refId); // wrong AAD!
    };
  });
  await expect(repo.reflection(reloaded, date)).rejects.toThrow();

  // Prototype-polluting keys & oversized / cap checks in validators
  const protoObj = JSON.parse('{"version":1,"notes":{"__proto__":"bad"}}');
  expect(validSiteNotes(protoObj)).toBe(false);
  expect(validSiteNotes({ version: 1, notes: {} })).toBe(false);
  const tooManyNotes: Record<string, string> = {};
  for (let i = 0; i <= SITE_NOTES_MAX; i++) tooManyNotes[`s${i}.com`] = 'ok';
  expect(validSiteNotes({ version: 1, notes: tooManyNotes })).toBe(false);
  expect(validDailyReflection({ version: 1, date, text: null, focus: [] }, date)).toBe(false);
  expect(validDailyReflection({
    version: 1,
    date,
    text: null,
    focus: Array.from({ length: FOCUS_REFLECTIONS_PER_DAY_MAX + 1 }, (_, i) => ({
      id: crypto.randomUUID(),
      finishedAt: 1000 + i,
      mode: 'timed' as const,
      plannedMs: MINUTE,
      elapsedMs: MINUTE,
      intention: null,
      reflection: 'ok',
    })),
  }, date)).toBe(false);

  // Empty-record deletion clears reflectionRefs[date] and hasSiteNotes
  const cleanRepo = new Repository(crypto.randomUUID());
  const s2 = await cleanRepo.read();
  s2.state.consent = 1;
  s2.state.status = 'paused';
  s2.pendingReflections = { [date]: { version: 1, date, text: 'hello', focus: [] } };
  s2.pendingSiteNotes = { version: 1, notes: { 'example.org': 'note' } };
  await cleanRepo.commit(s2, {}, []);
  const s3 = await cleanRepo.read();
  s3.pendingReflections = { [date]: null };
  s3.pendingSiteNotes = null;
  await cleanRepo.commit(s3, {}, []);
  const s4 = await cleanRepo.read();
  expect(s4.state.reflectionRefs).toEqual({});
  expect(s4.state.hasSiteNotes).toBe(false);
});

it.each(['off', 'on', 'paused'] as const)('migrates schema 5 %s to schema 6 preserving cursor, recovery, reminder, and Focus', async status => {
  const name = crypto.randomUUID();
  const repo = new Repository(name);
  const snap = await repo.read();
  const today = '2026-12-19';
  const now = Date.UTC(2026, 11, 19, 10, 0);
  snap.state.status = status;
  snap.state.consent = status === 'off' ? 0 : 1;
  snap.state.zone = 'UTC';
  snap.state.watermark = now;
  snap.state.nonce = status === 'off' ? '' : crypto.randomUUID();
  const day = newDay(today, 1);
  day.sites['example.com'] = { ms: 60_000, visits: 1 };
  day.buckets[40] = 60_000;
  day.longest = 60_000;

  let slipId: string | null = null;
  if (status !== 'off') {
    snap.state.reminder = { enabled: true, minute: 1320, lastDate: '2026-12-18' };
    startFocus(snap.state.focus, { focusMinutes: 25, breakMinutes: 5, policy: 'timer', list: [] }, now - 60_000, 'UTC', status === 'on');
    if (status === 'paused') {
      finishFocus(snap.state.focus, now, 'UTC');
      slipId = snap.state.focus.slip!.id;
    }
    snap.recovery = {
      version: 1, date: '2026-12-18', zone: 'UTC', foreground: '1m', estimate: '1m',
      rows: [{ key: 'example.com', visits: 1, foreground: '1m', estimate: '1m' }],
    };
  }
  if (status === 'on') {
    snap.state.cursor = {
      end: now, candidate: { site: 'example.com', tab: 1, window: 1, sound: false }, mode: 'active',
      soundSince: null, date: today, stretch: 60_000, visited: true, coverageStart: now - 60_000,
      gapDate: today, gapQuarter: 40, gapMs: 0,
    };
  }
  await repo.commit(snap, status === 'off' ? {} : { [today]: day }, []);

  // Re-encrypt a genuine schema: 5 payload (without schema 6 fields)
  const { reflectionRefs: _rr, hasSiteNotes: _hsn, ...restState } = snap.state;
  const legacyFocus = {
    ...restState.focus,
    session: restState.focus.session ? (({ intention: _i, ...s }) => s)(restState.focus.session) : null,
    slip: restState.focus.slip ? (({ intention: _i, reflection: _r, ...p }) => p)(restState.focus.slip) : null,
  };
  const v5 = { ...restState, schema: 5, focus: legacyFocus };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('InternetReceipt:1:control'), tagLength: 128 },
    snap.key,
    new TextEncoder().encode(JSON.stringify(v5)),
  );
  await rawEdit(name, store => store.put({ iv, bytes }, 'control'));

  const migrated = await repo.read();
  expect(migrated.state.schema).toBe(6);
  expect(migrated.state.reflectionRefs).toEqual({});
  expect(migrated.state.hasSiteNotes).toBe(false);
  expect(migrated.state.status).toBe(status);
  if (status === 'on') {
    expect(migrated.state.cursor).toEqual(snap.state.cursor);
    expect(migrated.state.focus.session?.intention).toBeNull();
  }
  if (status === 'paused') {
    expect(migrated.state.focus.slip?.id).toBe(slipId);
    expect(migrated.state.focus.slip?.intention).toBeNull();
    expect(migrated.state.focus.slip?.reflection).toBeNull();
  }
  if (status !== 'off') {
    expect(migrated.recovery).toEqual(snap.recovery);
    expect(migrated.state.reminder).toEqual(snap.state.reminder);
    expect((await repo.days(migrated, [today]))[today]).toEqual(day);
  }
  // Second read is idempotent (no redundant commit)
  expect((await repo.read()).revision).toBe(migrated.revision);
});

it('handles Focus intention lifecycle, durable daily-receipt attachment, midnight span, edit/delete, and expiry', async () => {
  // Pure focus.ts checks
  const f = initialFocus();
  const t0 = Date.UTC(2026, 11, 18, 23, 50);
  expect(startFocus(f, { focusMinutes: 25, breakMinutes: 5, policy: 'timer', list: [], intention: '  Finish\n\treview  ' }, t0, 'UTC', true)).toBe(true);
  expect(f.session?.intention).toBe('Finish review');
  pauseFocus(f, t0 + 5 * MINUTE, 'UTC');
  expect(f.session?.intention).toBe('Finish review');
  resumeFocus(f, t0 + 6 * MINUTE, 'UTC');
  expect(reconcileFocus(f, t0 + 26 * MINUTE, 'UTC').completed).toBe('focus');
  expect(f.slip?.intention).toBe('Finish review');
  expect(f.slip?.reflection).toBeNull();
  expect(f.slip?.dates).toEqual(['2026-12-18', '2026-12-19']);

  // Cancel during active focus discards unsaved intention
  const fCancel = initialFocus();
  startFocus(fCancel, { focusMinutes: 25, breakMinutes: 0, policy: 'timer', list: [], intention: 'Discard me' }, t0, 'UTC', true);
  expect(cancelFocus(fCancel)).toBe(true);
  expect(fCancel.session).toBeNull();

  // expireFocusDates preserves session.intention for open-ended continuation
  const fOpen = initialFocus();
  startFocus(fOpen, { focusMinutes: null, breakMinutes: 0, policy: 'block', list: ['example.com'], intention: 'Keep goal' }, t0, 'UTC', true);
  expireFocusDates(fOpen, '2026-12-25', Date.UTC(2026, 11, 25, 12, 0), 'UTC');
  expect(fOpen.session?.intention).toBe('Keep goal');
  expect(fOpen.session?.policy).toBe('timer');

  // Coordinator integration: durable Focus reflections survive focusDismiss & subsequent sessions
  const repo = new Repository(crypto.randomUUID());
  const browser = new ReflectionBrowser();
  browser.clock = Date.UTC(2026, 11, 18, 23, 50);
  const coord = new Coordinator(repo, browser);
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });

  await coord.command({ kind: 'focusStart', focusMinutes: 20, breakMinutes: 0, policy: 'timer', list: [], intention: 'Midnight goal' }, undefined, 'options');
  browser.clock = Date.UTC(2026, 11, 19, 0, 10); // finishes on 2026-12-19!
  const midRead = await coord.command({ kind: 'read' }, undefined, 'options');
  expect(midRead.ok).toBe(true);
  const slip1 = midRead.ok ? midRead.report!.focus.slip! : null;
  expect(slip1?.intention).toBe('Midnight goal');

  const saved1 = await coord.command({ kind: 'focusReflect', slipId: slip1!.id, text: 'Shipped R1' }, undefined, 'options');
  expect(saved1.ok).toBe(true);
  expect(saved1.ok && saved1.report?.focus.slip?.reflection).toBe('Shipped R1');
  expect(saved1.ok && saved1.report?.focusReflections).toHaveLength(1);
  expect(saved1.ok && saved1.report?.focusReflections[0]).toMatchObject({
    id: slip1!.id,
    intention: 'Midnight goal',
    reflection: 'Shipped R1',
  });

  // Dismiss slip and complete a second session -> first entry survives on 2026-12-19!
  await coord.command({ kind: 'focusDismiss' }, undefined, 'options');
  await coord.command({ kind: 'focusStart', focusMinutes: 15, breakMinutes: 0, policy: 'timer', list: [], intention: 'Second goal' }, undefined, 'options');
  browser.clock += 15 * MINUTE;
  const r2 = await coord.command({ kind: 'read' }, undefined, 'options');
  const slip2 = r2.ok ? r2.report!.focus.slip! : null;
  await coord.command({ kind: 'focusReflect', slipId: slip2!.id, text: 'Second outcome' }, undefined, 'options');

  const dayReport = await coord.command({ kind: 'read', date: '2026-12-19' }, undefined, 'options');
  expect(dayReport.ok && dayReport.report?.focusReflections.map(e => e.reflection)).toEqual(['Shipped R1', 'Second outcome']);

  // Editing via focusReflectionSet updates live FocusSlip.reflection when matching id
  const editRes = await coord.command({ kind: 'focusReflectionSet', date: '2026-12-19', id: slip2!.id, text: 'Edited second outcome' }, undefined, 'options');
  expect(editRes.ok && editRes.report?.focus.slip?.reflection).toBe('Edited second outcome');
  expect(editRes.ok && editRes.report?.focusReflections[1]?.reflection).toBe('Edited second outcome');

  // Deleting via focusReflectionSet removes entry and syncs FocusSlip.reflection = null
  const delRes = await coord.command({ kind: 'focusReflectionSet', date: '2026-12-19', id: slip2!.id, text: '' }, undefined, 'options');
  expect(delRes.ok && delRes.report?.focus.slip?.reflection).toBeNull();
  expect(delRes.ok && delRes.report?.focusReflections.map(e => e.id)).toEqual([slip1!.id]);

  // Deleting 2026-12-19 removes attached Focus reflections on 2026-12-19
  await coord.command({ kind: 'delete', date: '2026-12-19' }, undefined, 'options');
  const afterDel = await coord.command({ kind: 'read', date: '2026-12-19' }, undefined, 'options');
  expect(afterDel.ok && afterDel.report?.focusReflections).toEqual([]);
  expect(afterDel.ok && afterDel.report?.reflectionDates).toEqual([]);
  deleteFocusDate(fOpen, '2026-12-25');
  expect(fOpen.session).toBeNull();
});

it('enforces boundary redaction on popup, intervention slip, weekly receipts, public exports, and adapts protocol 2..6', async () => {
  expect(validCommand({ kind: 'reflectionSet', date: '2026-12-19', text: 'a'.repeat(501) })).toBe(false);
  expect(validCommand({ kind: 'reflectionSet', date: '2026-12-19', text: 'bad\x00' })).toBe(false);
  expect(validCommand({ kind: 'focusReflect', slipId: crypto.randomUUID(), text: 'a'.repeat(401) })).toBe(false);
  expect(validCommand({ kind: 'siteNoteSet', key: 'bad host', text: 'ok' })).toBe(false);
  expect(validCommand({ kind: 'siteNoteSet', key: 'example.com', text: 'a'.repeat(241) })).toBe(false);
  expect(validCommand({ kind: 'focusStart', focusMinutes: 25, breakMinutes: 5, policy: 'timer', list: [], intention: 'a'.repeat(141) })).toBe(false);

  const repo = new Repository(crypto.randomUUID());
  const browser = new ReflectionBrowser();
  const coord = new Coordinator(repo, browser);
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });

  const dailyCanary = 'SECRET_DAILY_CANARY';
  const goalCanary = 'SECRET_GOAL_CANARY';
  const accCanary = 'SECRET_ACCOMPLISHMENT_CANARY';
  const noteCanary = 'SECRET_SITE_NOTE_CANARY';

  await coord.command({ kind: 'reflectionSet', date: '2026-12-19', text: dailyCanary }, undefined, 'options');
  await coord.command({ kind: 'siteNoteSet', key: 'example.com', text: noteCanary }, undefined, 'options');
  await coord.command({ kind: 'focusStart', focusMinutes: 5, breakMinutes: 5, policy: 'block', list: ['example.com'], intention: goalCanary }, undefined, 'options');
  browser.clock += 60_000;
  await coord.event({ kind: 'refresh' });

  // Popup read & popup commands strip all user-authored text
  const popupRead = await coord.command({ kind: 'read' });
  expect(popupRead.ok).toBe(true);
  expect(JSON.stringify(popupRead)).not.toContain(dailyCanary);
  expect(JSON.stringify(popupRead)).not.toContain(goalCanary);
  expect(JSON.stringify(popupRead)).not.toContain(noteCanary);
  if (popupRead.ok && popupRead.report) {
    expect(popupRead.report.reflection).toBeNull();
    expect(popupRead.report.focusReflections).toEqual([]);
    expect(popupRead.report.reflectionDates).toEqual([]);
    expect(popupRead.report.focus.session?.intention).toBeNull();
  }

  // Finish Focus, reflect, then verify popup pause/resume/focusBreak/focusAcknowledge redact slip & reflection
  await coord.command({ kind: 'focusFinish' }, undefined, 'options');
  const optRead = await coord.command({ kind: 'read' }, undefined, 'options');
  const slipId = optRead.ok ? optRead.report!.focus.slip!.id : '';
  await coord.command({ kind: 'focusReflect', slipId, text: accCanary }, undefined, 'options');

  for (const cmd of [
    { kind: 'focusBreak' } as const,
    { kind: 'pause' } as const,
    { kind: 'resume' } as const,
    { kind: 'focusAcknowledge' } as const,
  ]) {
    const res = await coord.command(cmd);
    expect(res.ok).toBe(true);
    const s = JSON.stringify(res);
    expect(s).not.toContain(dailyCanary);
    expect(s).not.toContain(goalCanary);
    expect(s).not.toContain(accCanary);
    expect(s).not.toContain(noteCanary);
  }

  // Weekly report even in 'options' scope returns no daily/focus reflections
  const weekly = await coord.command({ kind: 'read', date: '2026-12-14', week: true }, undefined, 'options');
  expect(weekly.ok && weekly.report?.reflection).toBeNull();
  expect(weekly.ok && weekly.report?.focusReflections).toEqual([]);

  // Export Numbers & projection & DailySummary exclude all user-authored text
  const gen = (await coord.command({ kind: 'read' }, undefined, 'options'));
  const exported = await coord.command({ kind: 'export', date: '2026-12-19', generation: gen.ok ? gen.report!.generation : 0 });
  expect(exported.ok).toBe(true);
  expect(JSON.stringify(exported)).not.toMatch(/CANARY/);

  const day = gen.ok ? gen.report!.day! : newDay('2026-12-19', 1);
  expect(JSON.stringify(summarize(day))).not.toMatch(/CANARY/);
  const period = foldPeriod('day', '2026-12-19', '2026-12-19', [day], null, 'UTC');
  expect(JSON.stringify(project(period, emptySelection(), 'portrait', 'funny', true, []))).not.toMatch(/CANARY/);

  // previousReminderResponse adapts protocol 6 cleanly to REPORT_PROTOCOL 7
  const proto6Report = {
    ...(gen.ok ? gen.report! : {}),
    workerProtocol: 6,
  } as Record<string, unknown>;
  delete proto6Report.reflection;
  delete proto6Report.focusReflections;
  delete proto6Report.reflectionDates;
  const adapted = previousReminderResponse({ ok: true, report: proto6Report });
  expect(adapted?.workerProtocol).toBe(REPORT_PROTOCOL);
  expect(adapted?.reflection).toBeNull();
  expect(adapted?.focusReflections).toEqual([]);
  expect(adapted?.reflectionDates).toEqual([]);
  expect(validResponse({ ok: true, report: adapted })).toBe(true);
});

it('preserves exact tracking parity, non-faulting quota/stale errors, site note independence, and T11 overhead parity', async () => {
  // 1. Tracking non-interference: 0..60s with mid-interval reflectionSet & siteNoteSet == control 60,000 ms
  {
    const run = async (withNotes: boolean) => {
      const repo = new Repository(crypto.randomUUID());
      const browser = new ReflectionBrowser();
      const coord = new Coordinator(repo, browser);
      await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
      browser.clock += 20_000;
      await coord.event({ kind: 'refresh' });
      if (withNotes) {
        expect((await coord.command({ kind: 'reflectionSet', date: '2026-12-19', text: 'Mid-interval reflection' }, undefined, 'options')).ok).toBe(true);
        expect((await coord.command({ kind: 'siteNoteSet', key: 'example.com', text: 'Mid-interval note' }, undefined, 'options')).ok).toBe(true);
      }
      browser.clock += 40_000;
      await coord.event({ kind: 'refresh' });
      return {
        read: await coord.command({ kind: 'read' }, undefined, 'options'),
        snap: await repo.read(),
      };
    };
    const control = await run(false);
    const annotated = await run(true);
    expect(annotated.read.ok && annotated.read.report?.day?.sites['example.com']).toEqual({ ms: 60_000, visits: 1 });
    expect(annotated.read.ok && annotated.read.report?.day?.partial).toBe(control.read.ok && control.read.report?.day?.partial);
    expect(annotated.read.ok && annotated.read.report?.generation).toBe(control.read.ok ? control.read.report?.generation : -1);
    expect(annotated.snap.state.cursor).toEqual(control.snap.state.cursor);
  }

  // 2. Website note rule independence & exclusion atomic deletion
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new ReflectionBrowser();
    const coord = new Coordinator(repo, browser);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });

    await coord.command({ kind: 'siteNoteSet', key: 'arxiv.org', text: 'Preprints only' }, undefined, 'options');
    const dir = await coord.command({ kind: 'sites', key: '' }, undefined, 'options');
    expect(dir.ok && dir.directory?.sites).toEqual([{
      key: 'arxiv.org', minutes: 0, ask: false, mode: 'Gentle', limit: 0, used: 0, note: 'Preprints only',
    }]);
    // Excluding arxiv.org atomically removes its site note
    await coord.command({ kind: 'exclude', key: 'arxiv.org' }, undefined, 'options');
    expect((await repo.read()).state.hasSiteNotes).toBe(false);
    expect(await coord.command({ kind: 'siteNoteSet', key: 'arxiv.org', text: 'After exclude' }, undefined, 'options')).toEqual({ ok: false, error: 'invalid' });
    expect(browser.enabled).toBe(true);
  }

  // 3. Stale targets, per-day 20 limit, and retention shortening
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new ReflectionBrowser();
    const coord = new Coordinator(repo, browser);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });

    // Retention shortening prunes reflection on a zero-browsing date
    const oldDate = addDates('2026-12-19', -20);
    await coord.command({ kind: 'reflectionSet', date: oldDate, text: 'Old quiet day' }, undefined, 'options');
    expect(Object.keys((await repo.read()).state.reflectionRefs)).toEqual([oldDate]);
    await coord.command({ kind: 'retention', days: 7 }, undefined, 'options');
    expect((await repo.read()).state.reflectionRefs).toEqual({});

    // Editing a reflection on an expired date returns 'invalid' without faulting tracking
    expect(await coord.command({ kind: 'reflectionSet', date: oldDate, text: 'Too old' }, undefined, 'options')).toEqual({ ok: false, error: 'invalid' });
    expect(await coord.command({ kind: 'focusReflect', slipId: crypto.randomUUID(), text: 'Missing slip' }, undefined, 'options')).toEqual({ ok: false, error: 'stale' });
    expect(await coord.command({ kind: 'focusReflectionSet', date: '2026-12-19', id: crypto.randomUUID(), text: 'Deleted entry' }, undefined, 'options')).toEqual({ ok: false, error: 'stale' });
    expect(browser.enabled).toBe(true);
  }

  // 4. QuotaExceededError: bounded prune & retry succeeds without stop(), persistent quota returns 'quota' without faulting tracking
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new ReflectionBrowser();
    const coord = new Coordinator(repo, browser);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });

    browser.clock += 10_000;
    await coord.event({ kind: 'refresh' });
    const cursorBefore = (await repo.read()).state.cursor;

    // Seed an expired day in IDB right before note save so QuotaExceededError triggers bounded prune + retry
    const snap = await repo.read();
    const expiredDate = '2026-01-01';
    const expiredDay = newDay(expiredDate, 1);
    expiredDay.sites['old.com'] = { ms: 5000, visits: 1 };
    expiredDay.buckets[0] = 5000;
    await repo.commit(snap, { [expiredDate]: expiredDay }, []);

    // First commit throws QuotaExceededError -> bounded maintain() prunes 2026-01-01 and retries cleanly
    const origCommit = repo.commit.bind(repo);
    vi.spyOn(repo, 'commit').mockRejectedValueOnce(new DOMException('Synthetic quota', 'QuotaExceededError')).mockImplementation(origCommit);
    const recoveredSave = await coord.command({ kind: 'reflectionSet', date: '2026-12-19', text: 'Saved after prune' }, undefined, 'options');
    expect(recoveredSave.ok && recoveredSave.report?.reflection).toBe('Saved after prune');
    expect((await repo.read()).state.refs[expiredDate]).toBeUndefined();
    expect((await repo.read()).state.cursor).toEqual(cursorBefore);
    expect(browser.enabled).toBe(true);

    // Persistent QuotaExceededError -> returns 'quota' without faulting tracking or clearing cursor
    vi.spyOn(repo, 'commit').mockRejectedValue(new DOMException('Persistent quota', 'QuotaExceededError'));
    const failedSave = await coord.command({ kind: 'siteNoteSet', key: 'example.com', text: 'Quota blocked' }, undefined, 'options');
    expect(failedSave).toEqual({ ok: false, error: 'quota' });
    expect(browser.enabled).toBe(true);
    vi.restoreAllMocks();
    expect((await repo.read()).state.status).toBe('on');
    expect((await repo.read()).state.cursor).toEqual(cursorBefore);
  }

  // 5. T11 steady-state checkpoint overhead parity with saved reflections & site notes
  {
    const inst = instrumentIdb();
    try {
      const repo = new Repository(crypto.randomUUID());
      const browser = new ReflectionBrowser();
      const coord = new Coordinator(repo, browser);
      await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
      await coord.command({ kind: 'reflectionSet', date: '2026-12-19', text: 'Saved reflection' }, undefined, 'options');
      await coord.command({ kind: 'siteNoteSet', key: 'example.com', text: 'Saved note' }, undefined, 'options');

      // Warm checkpoint
      browser.clock += 10_000;
      await coord.event({ kind: 'refresh' });

      // Steady checkpoint tick must NOT read/decrypt/encrypt/put DailyReflectionRecord or SiteNotesRecord
      inst.reset();
      browser.clock += 10_000;
      await coord.event({ kind: 'refresh' });
      expect(inst.stats.counts).toBe(0);
      expect(inst.stats.puts).toBe(3); // control, day, meta only
      expect(inst.stats.encrypts).toBe(2); // control + day only
      expect(inst.stats.decrypts).toBe(2); // control + day only

      // Popup read skips DailyReflectionRecord and SiteNotesRecord decryption
      const refSpy = vi.spyOn(repo, 'reflection');
      const notesSpy = vi.spyOn(repo, 'siteNotes');
      inst.reset();
      await coord.command({ kind: 'read' }, undefined, 'popup');
      expect(refSpy).not.toHaveBeenCalled();
      expect(notesSpy).not.toHaveBeenCalled();
      expect(inst.stats.decrypts).toBe(4); // reconcile (control+day) + report (control+day), zero reflection/siteNotes decrypts
    } finally {
      inst.restore();
    }
  }
});

it('rejects StaleRevision on note saves without faulting tracking and handles prune() on reflectionRefs', async () => {
  const s = initial('UTC');
  s.consent = 1;
  s.status = 'on';
  s.retention = 7;
  s.reflectionRefs = { '2026-12-01': 'old-ref-id', '2026-12-19': 'keep-ref-id' };
  expect(prune(s, '2026-12-19')).toEqual(['old-ref-id']);
  expect(s.reflectionRefs).toEqual({ '2026-12-19': 'keep-ref-id' });

  const repo = new Repository(crypto.randomUUID());
  const browser = new ReflectionBrowser();
  const coord = new Coordinator(repo, browser);
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  vi.spyOn(repo, 'commit').mockRejectedValueOnce(new StaleRevision('Concurrent edit'));
  expect(await coord.command({ kind: 'reflectionSet', date: '2026-12-19', text: 'Draft' }, undefined, 'options')).toEqual({ ok: false, error: 'stale' });
  expect(browser.enabled).toBe(true);
  vi.restoreAllMocks();
  expect((await repo.read()).state.status).toBe('on');
});
