import { afterEach, expect, it, vi } from 'vitest';
import { parseHTML } from 'linkedom';
import type { Root } from 'react-dom/client';

async function installDom(hash = '#receipt') {
  const dom = parseHTML(`<!doctype html><html><body><div id="root"></div></body></html>`);
  (dom.document as unknown as Record<string, unknown>).oninput = null;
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
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0));
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const htmlProto = (win.HTMLElement as { prototype: Record<string, unknown> }).prototype;
  if (!htmlProto.showModal) {
    htmlProto.showModal = function (this: { setAttribute: (k: string, v: string) => void }) { this.setAttribute('open', ''); };
    htmlProto.close = function (this: { removeAttribute: (k: string) => void }) { this.removeAttribute('open'); };
  }
  const React = (await import('react')).default;
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { Paper } = await import('../src/personal-ui');
  const { FocusSlipCard } = await import('../src/focus-ui');
  const { SiteControls } = await import('../src/site-controls');
  const { App } = await import('../src/ui');
  const { foldPeriod } = await import('../src/period');
  const { newDay } = await import('../src/core');
  const { REPORT_PROTOCOL } = await import('../src/protocol');
  return { dom, React, act, createRoot, Paper, FocusSlipCard, SiteControls, App, foldPeriod, newDay, REPORT_PROTOCOL };
}

import { newDay } from '../src/core';
import { REPORT_PROTOCOL, type Report, type Response } from '../src/protocol';

function sampleReport(overrides: Partial<Report> = {}): Report {
  const d = newDay('2026-12-19', 1);
  d.sites['example.com'] = { ms: 120_000, visits: 2 };
  d.buckets[40] = 120_000;
  return {
    workerProtocol: REPORT_PROTOCOL,
    status: 'on',
    zone: 'UTC',
    idle: 180,
    audio: true,
    exclusions: [],
    today: '2026-12-19',
    dates: ['2026-12-19'],
    focusDates: [],
    day: d,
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
      slip: {
        id: crypto.randomUUID(),
        finishedAt: Date.UTC(2026, 11, 19, 10, 25),
        mode: 'timed',
        plannedMs: 25 * 60_000,
        elapsedMs: 25 * 60_000,
        early: false,
        delayed: false,
        browsingMs: 0,
        audioMs: 0,
        opens: 0,
        blocks: 0,
        partial: false,
        breakMs: 5 * 60_000,
        breakUsed: false,
        dates: ['2026-12-19'],
        intention: 'Focus goal',
        reflection: null,
      },
      completion: null,
    },
    valuationEnabled: false,
    reflection: null,
    focusReflections: [],
    reflectionDates: [],
    periodDays: [d],
    previousDays: [],
    cutoff: 42,
    recapReady: false,
    recovery: null,
    ...overrides,
  };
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

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
  desc?.set?.call(el, value);
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
}

it('preserves Paper reflection draft on failed save (quota) and across prop refreshes for same date', async () => {
  const { dom, React, act, createRoot, Paper, foldPeriod, newDay } = await installDom('#receipt');
  lastAct = act;
  const root = createRoot(dom.document.getElementById('root')!);
  activeRoot = root;

  const d = newDay('2026-12-19', 1);
  const period = foldPeriod('day', '2026-12-19', '2026-12-19', [d], null, 'UTC');
  const onSave = vi.fn(async (): Promise<Response> => ({ ok: false, error: 'quota' }));

  await act(async () => {
    root.render(React.createElement(Paper, {
      period,
      copy: null,
      reflection: null,
      focusReflections: [],
      canReflect: true,
      onSaveReflection: onSave,
    }));
  });

  const addBtn = Array.from(dom.document.querySelectorAll('button')).find(b => b.textContent?.includes('Add a reflection'))!;
  await act(async () => { addBtn.click(); });

  const textarea = dom.document.querySelector('textarea[aria-label="Daily reflection"]') as HTMLTextAreaElement;
  await act(async () => { setNativeValue(textarea, 'Keep this draft safe'); });

  const refreshedPeriod = foldPeriod('day', '2026-12-19', '2026-12-19', [d], null, 'UTC');
  await act(async () => {
    root.render(React.createElement(Paper, {
      period: refreshedPeriod,
      copy: null,
      reflection: null,
      focusReflections: [],
      canReflect: true,
      onSaveReflection: onSave,
    }));
  });
  expect((dom.document.querySelector('textarea[aria-label="Daily reflection"]') as HTMLTextAreaElement).value).toBe('Keep this draft safe');

  const saveBtn = Array.from(dom.document.querySelectorAll('button')).find(b => b.textContent === 'Save')!;
  await act(async () => { saveBtn.click(); });
  expect(onSave).toHaveBeenCalledWith('2026-12-19', 'Keep this draft safe');
  expect((dom.document.querySelector('textarea[aria-label="Daily reflection"]') as HTMLTextAreaElement).value).toBe('Keep this draft safe');
  expect(dom.document.querySelector('[role="alert"]')?.textContent).toContain('Storage is full');
});

it('preserves FocusSlipCard draft on stale/clock failure and across refreshes', async () => {
  const { dom, React, act, createRoot, FocusSlipCard } = await installDom('#focus');
  lastAct = act;
  const root = createRoot(dom.document.getElementById('root')!);
  activeRoot = root;

  const slip = sampleReport().focus.slip!;
  const onReflect = vi.fn(async (): Promise<Response> => ({ ok: false, error: 'stale' }));

  await act(async () => {
    root.render(React.createElement(FocusSlipCard, {
      slip,
      canBreak: false,
      busy: false,
      act: async () => true,
      onOpenDaily: () => {},
      onReflect,
    }));
  });

  const textarea = dom.document.getElementById('focus-accomplishment') as HTMLTextAreaElement;
  await act(async () => { setNativeValue(textarea, 'Unfinished focus note'); });

  await act(async () => {
    root.render(React.createElement(FocusSlipCard, {
      slip: { ...slip },
      canBreak: false,
      busy: false,
      act: async () => true,
      onOpenDaily: () => {},
      onReflect,
    }));
  });
  expect((dom.document.getElementById('focus-accomplishment') as HTMLTextAreaElement).value).toBe('Unfinished focus note');

  const saveBtn = Array.from(dom.document.querySelectorAll('button')).find(b => b.textContent === 'Save')!;
  await act(async () => { saveBtn.click(); });
  expect((dom.document.getElementById('focus-accomplishment') as HTMLTextAreaElement).value).toBe('Unfinished focus note');
  expect(dom.document.querySelector('[role="alert"]')?.textContent).toContain('draft is preserved');
});

it('keeps SiteControls open with note draft on failed save and across background invalidate in App', async () => {
  const { dom, React, act, createRoot, SiteControls, App } = await installDom('#settings');
  lastAct = act;
  const root = createRoot(dom.document.getElementById('root')!);
  activeRoot = root;

  let listener: ((m: unknown) => void) | undefined;
  let currentReport = sampleReport();
  const sent: unknown[] = [];

  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: {
        addListener(fn: (m: unknown) => void) { listener = fn; },
        removeListener() {},
      },
      async sendMessage(msg: { kind: string }) {
        sent.push(msg);
        if (msg.kind === 'read') return { ok: true, report: currentReport };
        if (msg.kind === 'sites') {
          return {
            ok: true,
            directory: {
              date: '2026-12-19',
              generation: 1,
              partial: false,
              sites: [{ key: 'example.com', minutes: 0, ask: false, mode: 'Gentle', limit: 0, used: 120_000, note: null }],
            },
          };
        }
        if (msg.kind === 'siteNoteSet') return { ok: false, error: 'clock' };
        return { ok: true, report: currentReport };
      },
    },
  });

  const close = vi.fn();
  const save = vi.fn(async (c): Promise<Response> => chrome.runtime.sendMessage(c));
  await act(async () => {
    root.render(React.createElement(SiteControls, {
      site: 'example.com',
      report: currentReport,
      close,
      save,
    }));
  });

  const noteInput = dom.document.querySelector('input[name="site-note"]') as HTMLInputElement;
  await act(async () => { setNativeValue(noteInput, 'Educational lectures only'); });
  const saveBtn = Array.from(dom.document.querySelectorAll('button')).find(b => b.textContent === 'Save')!;
  await act(async () => { saveBtn.click(); });

  expect(sent.some(m => (m as { kind: string }).kind === 'rule')).toBe(false);
  expect(close).not.toHaveBeenCalled();
  expect((dom.document.querySelector('input[name="site-note"]') as HTMLInputElement).value).toBe('Educational lectures only');
  expect(dom.document.querySelector('[role="alert"]')?.textContent).toContain('clock');

  sent.length = 0;
  await act(async () => {
    root.render(React.createElement(App, { popup: false }));
  });
  const wcBtn = Array.from(dom.document.querySelectorAll('button')).find(b => b.textContent === 'Website controls')!;
  await act(async () => { wcBtn.click(); });
  const editBtn = Array.from(dom.document.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === 'Edit controls for example.com')!;
  await act(async () => { editBtn.click(); });
  const appNoteInput = dom.document.querySelector('input[name="site-note"]') as HTMLInputElement;
  await act(async () => { setNativeValue(appNoteInput, 'Keep open across 60s tick'); });

  currentReport = sampleReport({ revision: 2 });
  await act(async () => { listener?.({ kind: 'invalidate' }); });
  expect(dom.document.querySelector('dialog.controls')).not.toBeNull();
  expect((dom.document.querySelector('input[name="site-note"]') as HTMLInputElement).value).toBe('Keep open across 60s tick');
});

it('renders Focus Reflections with Intention/Accomplishment hierarchy, aligned meta, secondary actions, and missing optional intention', async () => {
  const { dom, React, act, createRoot, Paper, foldPeriod, newDay } = await installDom('#receipt');
  lastAct = act;
  const root = createRoot(dom.document.getElementById('root')!);
  activeRoot = root;

  const d = newDay('2026-12-19', 1);
  const period = foldPeriod('day', '2026-12-19', '2026-12-19', [d], null, 'UTC');

  await act(async () => {
    root.render(React.createElement(Paper, {
      period,
      copy: null,
      reflection: null,
      canReflect: true,
      zone: 'UTC',
      onSaveFocusReflection: async () => ({ ok: true as const }),
      focusReflections: [
        {
          id: 'f1',
          finishedAt: Date.UTC(2026, 11, 19, 9, 30),
          mode: 'timed',
          plannedMs: 25 * 60_000,
          elapsedMs: 25 * 60_000,
          intention: 'Finish UI refinements',
          reflection: 'Completed layout and CSS updates.',
        },
        {
          id: 'f2',
          finishedAt: Date.UTC(2026, 11, 19, 14, 5),
          mode: 'open',
          plannedMs: 0,
          elapsedMs: 15 * 60_000,
          intention: null,
          reflection: 'Reviewed dark theme contrast.',
        },
      ],
    }));
  });

  const entries = Array.from(dom.document.querySelectorAll('.paper-focus-entry'));
  expect(entries.length).toBe(2);
  expect(dom.document.body.textContent).not.toContain('Goal:');

  expect(entries[0]!.querySelector('.paper-focus-duration')?.textContent).toBe('25 min focus');
  expect(entries[0]!.querySelector('.paper-focus-time')?.textContent).toBe('09:30');
  const labels0 = Array.from(entries[0]!.querySelectorAll('.paper-focus-label')).map(el => el.textContent);
  expect(labels0).toEqual(['Intention', 'Accomplishment']);
  expect(entries[0]!.querySelector('.paper-focus-actions')?.textContent).toBe('EditDelete');

  expect(entries[1]!.querySelector('.paper-focus-duration')?.textContent).toBe('15 min open focus');
  expect(entries[1]!.querySelector('.paper-focus-time')?.textContent).toBe('14:05');
  const labels1 = Array.from(entries[1]!.querySelectorAll('.paper-focus-label')).map(el => el.textContent);
  expect(labels1).toEqual(['Accomplishment']);
});

it('places excluded websites list before the add-exclusion form and integrates global status into page-header', async () => {
  const { dom, React, act, createRoot, App } = await installDom('#settings');
  lastAct = act;
  const root = createRoot(dom.document.getElementById('root')!);
  activeRoot = root;

  let currentReport = sampleReport({ exclusions: ['alpha.org', 'beta.net'] });
  const sent: Array<{ kind: string; key?: string }> = [];

  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: { addListener() {}, removeListener() {} },
      async sendMessage(msg: { kind: string; key?: string }) {
        sent.push(msg);
        if (msg.kind === 'pause') {
          currentReport = sampleReport({ exclusions: ['alpha.org', 'beta.net'], status: 'paused', activity: null });
        } else if (msg.kind === 'resume') {
          currentReport = sampleReport({ exclusions: ['alpha.org', 'beta.net'], status: 'on' });
        } else if (msg.kind === 'exclude' && msg.key) {
          currentReport = sampleReport({ exclusions: [...currentReport.exclusions, msg.key] });
        }
        return { ok: true, report: currentReport };
      },
    },
  });

  await act(async () => {
    root.render(React.createElement(App, { popup: false }));
  });

  // Global status is integrated into .page-header, and .status-row is removed from full pages.
  expect(dom.document.querySelector('.status-row')).toBeNull();
  const headerStatus = dom.document.querySelector('.page-header .header-status');
  expect(headerStatus).not.toBeNull();
  expect(headerStatus?.textContent).toContain('Tracking on');
  const pauseBtn = Array.from(headerStatus!.querySelectorAll('button')).find(b => b.textContent === 'Pause')!;
  await act(async () => { pauseBtn.click(); });
  expect(dom.document.querySelector('.page-header .header-status')?.textContent).toContain('Paused');
  expect(dom.document.querySelector('.page-header .header-status')?.textContent).toContain('Resume');

  // Switch to Website controls and verify exclusion list precedes the add-exclusion form.
  const wcBtn = Array.from(dom.document.querySelectorAll('button')).find(b => b.textContent === 'Website controls')!;
  await act(async () => { wcBtn.click(); });
  const exclusionHeading = Array.from(dom.document.querySelectorAll('h3')).find(h => h.textContent === 'Excluded websites')!;
  const section = exclusionHeading.closest('section')!;
  const ordered = Array.from(section.querySelectorAll('.exclusion-list, form.site-add'));
  expect(ordered).toHaveLength(2);
  expect(ordered[0]!.classList.contains('exclusion-list')).toBe(true);
  expect(ordered[1]!.tagName.toLowerCase()).toBe('form');

  // Adding an exclusion still opens confirmation dialog before sending exclude command.
  const hostInput = section.querySelector('input') as HTMLInputElement;
  await act(async () => { setNativeValue(hostInput, 'gamma.io'); });
  const addBtn = Array.from(section.querySelectorAll('button')).find(b => b.textContent === 'Add exclusion')!;
  expect(addBtn.disabled).toBe(false);
  await act(async () => { ordered[1]!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); });
  expect(sent.some(m => m.kind === 'exclude')).toBe(false);
  expect(dom.document.querySelector('dialog')?.textContent).toContain('Exclude this website?');

  // Popup still preserves its compact .status-row.
  await act(async () => {
    root.render(React.createElement(App, { popup: true }));
  });
  expect(dom.document.querySelector('.popup .status-row')).not.toBeNull();
});
