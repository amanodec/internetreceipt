import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import { Chromium, type BrowserPort, type Sample } from '../src/browser';
import { Coordinator } from '../src/coordinator';
import { newDay, total } from '../src/core';
import { Repository } from '../src/repository';

afterEach(() => {
  vi.unstubAllGlobals();
});

class P2Browser implements BrowserPort {
  clock = Date.UTC(2026, 11, 19, 9);
  id = crypto.randomUUID();
  enabled = false;
  queries = 0;
  next: Sample = { idle: 'active', candidate: { site: 'example.com', tab: 1, window: 1, sound: false } };
  nonceOverride: (() => Promise<string>) | null = null;
  now() { return this.clock; }
  async nonce() { return this.nonceOverride ? this.nonceOverride() : this.id; }
  async latch(v: boolean) { this.enabled = v; }
  async permit() { return this.enabled; }
  async alarms() {}
  threshold() {}
  invalidate() {}
  async sample() { this.queries++; return this.next; }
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

it('P2-A (T11): avoids reading or re-sealing an unchanged recovery attachment and skips unchanged day writes on ticks', async () => {
  const inst = instrumentIdb();
  try {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P2Browser();
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });

    // Seed a recovery attachment on today.
    const snap = await repo.read();
    const today = '2026-12-19';
    snap.recovery = {
      version: 1, date: today, zone: snap.state.zone, foreground: '1m', estimate: '1m',
      rows: [{ key: 'example.com', visits: 1, foreground: '1m', estimate: '1m' }],
    };
    await repo.commit(snap, {}, []);

    // Warm one daily check so recoveryCheckedDate is today.
    browser.clock += 10_000;
    await coord.event({ kind: 'refresh' });

    // Steady checkpoint tick with recovery attachment present must NOT read/decrypt/encrypt/put recovery!
    inst.reset();
    browser.clock += 10_000;
    await coord.event({ kind: 'refresh' });
    expect(inst.stats.counts).toBe(0);
    expect(inst.stats.puts).toBe(3); // control, day, meta only (NOT 4 with recovery!)
    expect(inst.stats.encrypts).toBe(2); // control + day only (NOT 3 with recovery!)
    expect(inst.stats.decrypts).toBe(2); // control + day only (NOT 3 with recovery!)

    // Control-only commit with an unchanged day loaded must not re-seal or put that unchanged day!
    const snap2 = await repo.read();
    const loadedDays = await repo.days(snap2, [today]);
    inst.reset();
    snap2.state.generation++;
    await repo.commit(snap2, loadedDays, []);
    expect(inst.stats.encrypts).toBe(1); // control only, unchanged day + unchanged recovery skipped!
    expect(inst.stats.puts).toBe(2); // control + meta only

    // Explicit read still returns recovery, and delete still removes it!
    const read = await coord.command({ kind: 'read' });
    expect(read.ok && read.report?.recovery).toEqual(snap.recovery);
    const del = await coord.command({ kind: 'delete', date: today });
    expect(del.ok && del.report?.recovery).toBeNull();
  } finally {
    inst.restore();
  }
});

it('P2-B (T10): resets cursor on maintenance nonce rotation, preserves current-session open under contention, and tracks self/regular IDs across worker restart', async () => {
  const base = Date.UTC(2026, 11, 19, 9);

  // 1. Stale maintenance with a new nonce cannot let the next refresh bridge the old cursor!
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P2Browser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });

    // Simulate browser session restart (new nonce) followed by stale maintenance before next refresh
    browser.id = crypto.randomUUID();
    browser.clock = base + 55_000;
    await coord.maintenance();
    browser.clock = base + 60_000;
    await coord.event({ kind: 'refresh' });

    const snap = await repo.read();
    const day = (await repo.days(snap, Object.keys(snap.state.refs)))['2026-12-19']!;
    expect(day.sites['example.com']?.ms).toBe(10_000); // Must NOT bridge [10s, 60s) across new nonce!
  }

  // 2. New-session regular open overtaken by an activation (raced=true) still counts opens=1, while old-session event cannot replay
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P2Browser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' });

    // Rotate nonce (browser restart -> recreated worker), then deliver a new-session open overtaken by activate(2)
    browser.id = crypto.randomUUID();
    const restarted = new Coordinator(repo, browser, async () => true);
    browser.clock = base + 20_000;
    await Promise.all([
      restarted.event({ kind: 'refresh' }, undefined, undefined, { window: 1, tab: 44, event: 'open', incognito: false }),
      restarted.event({ kind: 'activate', window: 1, tab: 2 }),
    ]);
    const read = await restarted.command({ kind: 'read' });
    expect(read.ok && read.report?.day?.opens).toBe(1);
  }

  // 3. StaleRevision retry preserves verified current-generation lifecycle open count
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P2Browser();
    browser.clock = base;
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
    const origCommit = repo.commit.bind(repo);
    let failOnce = true;
    repo.commit = async (...args) => {
      if (failOnce) {
        failOnce = false;
        const { StaleRevision } = await import('../src/repository');
        throw new StaleRevision('Injected stale revision');
      }
      return origCommit(...args);
    };
    browser.clock = base + 10_000;
    await coord.event({ kind: 'refresh' }, undefined, undefined, { window: 1, tab: 77, event: 'open', incognito: false });
    const read = await coord.command({ kind: 'read' });
    expect(read.ok && read.report?.day?.opens).toBe(1);
  }

  // 4. Chromium selfTabs and regular window close survive worker recreation within the same browser session
  {
    const sessionStore: Record<string, unknown> = {};
    let winRemoved = false;
    vi.stubGlobal('chrome', {
      runtime: { getURL: (p: string) => `chrome-extension://ext/${p}` },
      storage: {
        local: { async setAccessLevel() {}, async get() { return {}; }, async set() {} },
        session: {
          async setAccessLevel() {},
          async get(k: string | string[]) {
            if (Array.isArray(k)) return Object.fromEntries(k.map(key => [key, sessionStore[key]]));
            return { [k]: sessionStore[k] };
          },
          async set(obj: Record<string, unknown>) { Object.assign(sessionStore, obj); },
          async remove(k: string) { delete sessionStore[k]; },
        },
      },
      tabs: { async create() { return { id: 88, windowId: 1 }; } },
      windows: {
        async get(id: number) {
          if (winRemoved) throw Error('Window gone');
          return { id, type: 'normal', incognito: false, state: 'normal', focused: true };
        },
      },
    });
    const firstWorker = new Chromium();
    await firstWorker.open('settings'); // tab 88 created by extension
    expect(await firstWorker.regularTab(2, 99, false, true)).toBe(true); // window 2 seen as regular

    // Simulate MV3 worker restart: new Chromium instance sharing chrome.storage.session
    const secondWorker = new Chromium();
    expect(await secondWorker.regularTab(1, 88, false, false)).toBe(false); // closing self-opened options tab 88 must NOT count!
    winRemoved = true;
    secondWorker.removedWindow(2);
    expect(await secondWorker.regularTab(2, 99, false, false)).toBe(true); // closing tab 99 in recently removed window 2 still counts!
  }
});

it('P2-C (T12): repairs wrong-period alarms, recovers from transient DB open and trusted-init failures, and preserves QuotaExceededError', async () => {
  // 1. Wrong-period alarm is cleared and recreated once with exact period
  {
    const alarms = new Map<string, { name: string; periodInMinutes?: number }>();
    alarms.set('checkpoint', { name: 'checkpoint', periodInMinutes: 5 });
    const cleared: string[] = [];
    const created: { name: string; periodInMinutes?: number }[] = [];
    vi.stubGlobal('chrome', {
      alarms: {
        async get(name: string) { return alarms.get(name); },
        async clear(name: string) { cleared.push(name); alarms.delete(name); },
        async create(name: string, opts: { periodInMinutes?: number }) {
          created.push({ name, ...opts });
          alarms.set(name, { name, ...opts });
        },
      },
    });
    const c = new Chromium();
    await c.alarms(true, false);
    await c.alarms(true, false);
    expect(cleared).toEqual(['checkpoint']);
    expect(created).toEqual([{ name: 'checkpoint', periodInMinutes: 1 }]);
    vi.unstubAllGlobals();
  }

  // 2. Transient DB open failure recovers on explicit retry; persistent fault stays closed
  {
    const origOpen = indexedDB.open.bind(indexedDB);
    let failOpens = 1;
    vi.spyOn(indexedDB, 'open').mockImplementation((...args: Parameters<typeof indexedDB.open>) => {
      if (failOpens > 0) {
        failOpens--;
        const fakeReq = { onupgradeneeded: null, onblocked: null, onerror: null as null | (() => void), onsuccess: null };
        queueMicrotask(() => fakeReq.onerror?.());
        return fakeReq as unknown as IDBOpenDBRequest;
      }
      return origOpen(...args);
    });
    try {
      const repo = new Repository(crypto.randomUUID());
      const browser = new P2Browser();
      const coord = new Coordinator(repo, browser, async () => true);
      const first = await coord.command({ kind: 'read' });
      expect(first).toEqual({ ok: false, error: 'interrupted' });
      // Explicit retry after transient failure recovers cleanly!
      const second = await coord.command({ kind: 'read' });
      expect(second.ok).toBe(true);
    } finally {
      vi.restoreAllMocks();
    }
  }

  // 3. Transient nonce() failure in trusted() recovers on explicit retry without poisoning this.load
  {
    const repo = new Repository(crypto.randomUUID());
    const browser = new P2Browser();
    let failNonce = true;
    browser.nonceOverride = async () => {
      if (failNonce) { failNonce = false; throw Error('Transient session unavailable'); }
      return browser.id;
    };
    const coord = new Coordinator(repo, browser, async () => true);
    await coord.event({ kind: 'refresh' }); // fails in trusted() -> fault()
    const retry = await coord.command({ kind: 'read' });
    expect(retry.ok).toBe(true);
  }

  // 4. IDB transaction QuotaExceededError is preserved with sanitized DOMException name
  {
    const repo = new Repository(crypto.randomUUID());
    const snap = await repo.read();
    const day = newDay('2026-12-19', 1);
    const origPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: Parameters<typeof origPut>) {
      const tx = this.transaction;
      Object.defineProperty(tx, 'error', { value: new DOMException('Private key leak', 'QuotaExceededError'), writable: true, configurable: true });
      queueMicrotask(() => tx.onabort?.(new Event('abort')));
      return origPut.apply(this, args);
    });
    try {
      await expect(repo.commit(snap, { '2026-12-19': day }, [])).rejects.toSatisfy(
        (e: unknown) => e instanceof DOMException && e.name === 'QuotaExceededError' && !String(e.message).includes('Private key leak'),
      );
    } finally {
      vi.restoreAllMocks();
    }
  }
});

it('keeps maintenance scheduled for a recovery-only paused profile', async () => {
  const repo = new Repository(crypto.randomUUID());
  const browser = new P2Browser();
  const alarms = vi.spyOn(browser, 'alarms');
  const coord = new Coordinator(repo, browser);
  const snap = await repo.read();
  snap.state.consent = 1;
  snap.state.status = 'paused';
  snap.state.retention = 7;
  snap.state.watermark = browser.clock;
  snap.recovery = { version: 1, date: '2026-12-18', zone: snap.state.zone, foreground: '1m', estimate: '1m',
    rows: [{ key: 'example.com', visits: 1, foreground: '1m', estimate: '1m' }] };
  await repo.commit(snap, {}, []);
  await coord.command({ kind: 'read' });
  await coord.command({ kind: 'pause' });
  await coord.event({ kind: 'refresh' });
  expect((await repo.read()).state.refs).toEqual({});
  expect(alarms).toHaveBeenLastCalledWith(false, true);
  browser.clock += 7 * 86_400_000;
  await coord.maintenance();
  expect((await repo.read()).recovery).toBeUndefined();
  expect(alarms).toHaveBeenLastCalledWith(false, false);
});

it('shares session initialization across concurrent lifecycle queries', async () => {
  let resolveSession!: (value: unknown) => void;
  const get = vi.fn(() => new Promise(resolve => { resolveSession = resolve; }));
  vi.stubGlobal('chrome', {
    storage: { session: { get, set: vi.fn(), remove: vi.fn() } },
    windows: { get: vi.fn().mockRejectedValue(new Error('Window gone')) },
  });
  const port = new Chromium();
  const self = port.regularTab(1, 88, false, false);
  const regular = port.regularTab(2, 99, false, false);
  await Promise.resolve();
  port.removedWindow(2);
  resolveSession({ selfTabs: [88], regularWindows: [2] });
  expect(await self).toBe(false);
  expect(await regular).toBe(true);
  expect(get).toHaveBeenCalledTimes(1);
});

it('defers key creation for an empty background read until the first write', async () => {
  const repo = new Repository(crypto.randomUUID());
  const generate = vi.spyOn(crypto.subtle, 'generateKey');
  try {
    const snap = await repo.read(false, false);
    expect(snap.state.status).toBe('off');
    expect(generate).not.toHaveBeenCalled();
    await repo.commit(snap, {}, []);
    expect(generate).toHaveBeenCalledTimes(1);
    expect((await repo.read()).key.extractable).toBe(false);
  } finally { generate.mockRestore(); }
});

it('retries a quota failure without losing or duplicating a current-session lifecycle event', async () => {
  const repo = new Repository(crypto.randomUUID()), browser = new P2Browser();
  const coord = new Coordinator(repo, browser, async () => true);
  await coord.command({ kind: 'start', idle: 180, audio: true, exclusions: [] });
  browser.clock += 10_000;
  await coord.event({ kind: 'refresh' });
  const original = repo.commit.bind(repo);
  vi.spyOn(repo, 'commit').mockRejectedValueOnce(new DOMException('Synthetic quota', 'QuotaExceededError'))
    .mockImplementation(original);
  browser.clock += 10_000;
  await coord.event({ kind: 'refresh' }, undefined, undefined, { window: 1, tab: 9, event: 'open' });
  browser.clock += 10_000;
  const read = await coord.command({ kind: 'read' });
  expect(read.ok && read.report?.day?.opens).toBe(1);
  expect(read.ok && read.report?.day && total(read.report.day)).toBe(20_000);
  expect(browser.enabled).toBe(true);
});

it('recovers a blocked readable off profile without automatically enabling tracking', async () => {
  const repo = new Repository(crypto.randomUUID()), browser = new P2Browser();
  const coord = new Coordinator(repo, browser);
  const read = repo.read.bind(repo);
  vi.spyOn(repo, 'read').mockRejectedValueOnce(new Error('Transient read')).mockImplementation(read);
  expect(await coord.command({ kind: 'read' })).toEqual({ ok: false, error: 'interrupted' });
  const result = await coord.command({ kind: 'read' });
  expect(result.ok && result.report?.status).toBe('off');
  expect(browser.enabled).toBe(false);
  expect(browser.queries).toBe(0);
});

it.each(['stale','quota'] as const)('retries %s failure in pre-Focus and post-resume reconciliation', async failure => {
  const repo=new Repository(crypto.randomUUID()),browser=new P2Browser(),coord=new Coordinator(repo,browser);
  await coord.command({kind:'start',idle:180,audio:true,exclusions:[]});
  const original=repo.commit.bind(repo);
  const {StaleRevision}=await import('../src/repository');
  const error=()=>failure==='stale'?new StaleRevision('Synthetic contention'):new DOMException('Synthetic quota','QuotaExceededError');
  const commit=vi.spyOn(repo,'commit').mockRejectedValueOnce(error()).mockImplementation(original);
  browser.clock+=10_000;
  const focus=await coord.command({kind:'focusStart',focusMinutes:5,breakMinutes:0,policy:'timer',list:[]});
  expect(focus.ok&&focus.report?.focus.session).toBeTruthy();
  expect(browser.enabled).toBe(true);
  await coord.command({kind:'pause'});
  commit.mockImplementationOnce(original).mockRejectedValueOnce(error());
  const resume=await coord.command({kind:'resume'});
  expect(resume.ok&&resume.report?.status).toBe('on');
  expect(browser.enabled).toBe(true);
});

it.each(['maintenance','read'] as const)('persists expiry of a Focus-only paused receipt on %s', async path => {
  const repo=new Repository(crypto.randomUUID()),browser=new P2Browser();
  const coord=new Coordinator(repo,browser);
  const {startFocus,finishFocus}=await import('../src/focus');
  const snap=await repo.read();
  snap.state.consent=1;snap.state.status='paused';snap.state.zone='UTC';snap.state.retention=7;
  const then=browser.clock-8*86_400_000;
  snap.state.watermark=then;snap.state.nonce=browser.id;
  startFocus(snap.state.focus,{focusMinutes:5,breakMinutes:0,policy:'timer',list:[]},then,'UTC',false);
  finishFocus(snap.state.focus,then+60_000,'UTC');
  await repo.commit(snap,{},[]);
  expect((await repo.read()).state.focus.slip).toBeTruthy();
  if(path==='maintenance')await coord.maintenance();
  else expect((await coord.command({kind:'read'})).ok).toBe(true);
  const expired=await repo.read();
  expect(expired.state.focus.slip).toBeNull();
  expect(expired.state.focus.completion).toBeNull();
});
