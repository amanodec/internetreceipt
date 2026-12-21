import { afterEach, expect, it, vi } from 'vitest';
import { parseHTML } from 'linkedom';
import type { Root } from 'react-dom/client';
import { newDay } from '../src/core';
import { REPORT_PROTOCOL, type Command, type Report, type Response } from '../src/protocol';

function baseReport(overrides: Partial<Report> = {}): Report {
  const status = overrides.status ?? 'off';
  return {
    workerProtocol: REPORT_PROTOCOL,
    status,
    zone: 'UTC',
    idle: 180,
    audio: true,
    exclusions: [],
    today: '2026-12-20',
    dates: [],
    focusDates: [],
    day: null,
    revision: 1,
    generation: 1,
    comparison: null,
    activity: status === 'on' ? 'no-site' : null,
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
    periodDays: [],
    previousDays: [],
    cutoff: 40,
    recapReady: false,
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

  const commands: Command[] = [];
  let currentReport = baseReport();
  let startFails = false;

  vi.stubGlobal('chrome', {
    runtime: {
      onMessage: { addListener() {}, removeListener() {} },
      sendMessage: async (cmd: Command): Promise<Response> => {
        commands.push(cmd);
        if (cmd.kind === 'read') return { ok: true, report: currentReport };
        if (cmd.kind === 'start') {
          if (startFails) return { ok: false, error: 'interrupted' };
          currentReport = baseReport({
            status: 'on',
            activity: 'no-site',
            idle: cmd.idle,
            audio: cmd.audio,
            retention: cmd.retention,
            archiveStart: cmd.archive ? '2026-12-21' : null,
            exclusions: cmd.exclusions,
            day: newDay('2026-12-20', 0),
          });
          return { ok: true, report: currentReport };
        }
        if (cmd.kind === 'pause') {
          currentReport = baseReport({ status: 'paused', activity: null, day: newDay('2026-12-20', 0) });
          return { ok: true, report: currentReport };
        }
        if (cmd.kind === 'reset') {
          currentReport = baseReport({ status: 'off' });
          return { ok: true, report: currentReport };
        }
        return { ok: true, report: currentReport };
      },
    },
  });

  const React = (await import('react')).default;
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { App } = await import('../src/ui');
  return {
    dom,
    React,
    act,
    createRoot,
    App,
    commands,
    setReport(next: Report) { currentReport = next; },
    setStartFails(v: boolean) { startFails = v; },
  };
}

let activeRoot: Root | null = null;
let lastAct: ((cb: () => Promise<void> | void) => Promise<void>) | null = null;

afterEach(async () => {
  if (activeRoot && lastAct) {
    await lastAct(async () => { activeRoot?.unmount(); });
  }
  activeRoot = null;
  lastAct = null;
  vi.unstubAllGlobals();
  vi.resetModules();
});

const button = (doc: Document, label: string) =>
  Array.from(doc.querySelectorAll('button')).find(b => b.textContent?.trim() === label);

it('G13a: renders concise first-install view, keeps sample isolated, and preserves pre-consent choices', async () => {
  const { dom, React, act, createRoot, App, commands } = await setupDom();
  lastAct = act;
  activeRoot = createRoot(dom.document.getElementById('root')!);

  await act(async () => {
    activeRoot!.render(React.createElement(App, { popup: false }));
  });
  await act(async () => { await Promise.resolve(); });

  const doc = dom.document;
  expect(doc.body.textContent).toContain('Your internet,itemized.');
  expect(doc.querySelector('.welcome-assurance')?.textContent).toContain('What it reads:');
  expect(doc.querySelector('.welcome-assurance')?.textContent).toContain('No data is sent to our servers.');
  expect(button(doc, 'Start tracking')).toBeTruthy();
  expect(button(doc, 'Try the sample')).toBeTruthy();
  expect(button(doc, 'How it works')).toBeTruthy();
  expect(button(doc, 'Privacy & defaults')).toBeTruthy();
  const welcomePolicyLink = doc.querySelector('.welcome-links a[href="privacy.html"]') as HTMLAnchorElement | null;
  expect(welcomePolicyLink?.textContent).toBe('Privacy policy');
  expect(welcomePolicyLink?.getAttribute('target')).toBe('_blank');
  expect(button(doc, 'Maybe later')).toBeTruthy();
  expect(doc.querySelector('.welcome-showcase')?.textContent).toContain('Fictional sample');

  // Open Privacy & defaults and adjust exclusions + archive
  await act(async () => { button(doc, 'Privacy & defaults')!.click(); });
  const hostInput = doc.querySelector('input[placeholder="example.com"]') as HTMLInputElement;
  const valDesc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(hostInput), 'value');
  await act(async () => {
    valDesc?.set?.call(hostInput, 'example.org');
    hostInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  await act(async () => {
    doc.querySelector('.site-add')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(doc.querySelector('.exclusion-list')?.textContent).toContain('example.org');
  const archiveBox = Array.from(doc.querySelectorAll('label')).find(l => l.textContent?.includes('Keep my year in numbers'))?.querySelector('input') as HTMLInputElement;
  expect(archiveBox.checked).toBe(false);
  await act(async () => {
    archiveBox.checked = true;
    archiveBox.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
  });

  // Launch pre-consent sample and verify zero worker commands during all 3 steps
  const baselineCalls = commands.length;
  await act(async () => { button(doc, 'Try the sample')!.click(); });
  expect(doc.querySelector('.welcome-sample')?.textContent).toContain('Fictional sample · Tracking off');
  expect(doc.querySelector('.welcome-sample')?.textContent).toContain('example.com');
  expect(button(doc, 'Start tracking')).toBeTruthy(); // Consent CTA stays visible

  await act(async () => { button(doc, 'Next')!.click(); });
  expect(doc.querySelector('.welcome-sample')?.textContent).toContain('Your own character comes from recorded patterns.');

  await act(async () => { button(doc, 'Next')!.click(); });
  expect(doc.querySelector('.sample-proof-card')?.textContent).toContain('0 websites visible');
  await act(async () => { button(doc, 'Include example.com')!.click(); });
  expect(doc.querySelector('.sample-proof-card')?.textContent).toContain('1 website visible');
  await act(async () => { button(doc, 'Hide name')!.click(); });
  expect(doc.querySelector('.sample-proof-card')?.textContent).toContain('0 websites visible');
  expect(doc.querySelector('.sample-proof-card')?.textContent).toContain('20m');
  expect(commands.length).toBe(baselineCalls);

  // Finish sample & try Maybe later -> Set up -> Start tracking carries archive choice
  await act(async () => { button(doc, 'Finish sample')!.click(); });
  expect(doc.querySelector('.welcome-sample')).toBeNull();
  await act(async () => { button(doc, 'Maybe later')!.click(); });
  expect(doc.body.textContent).toContain('Come back whenever.');
  await act(async () => { button(doc, 'Set up InternetReceipt')!.click(); });
  await act(async () => { button(doc, 'Start tracking')!.click(); });

  const startCmd = commands.find(c => c.kind === 'start');
  expect(startCmd).toBeTruthy();
  expect(startCmd && startCmd.kind === 'start' && startCmd.exclusions).toEqual(['example.org']);
  expect(startCmd && startCmd.kind === 'start' && startCmd.archive).toBe(true);
});

it('G13b: failed start never offers tour; confirmed start opens empty Overview, pin hint, 5-stop tour, and paused Replay', async () => {
  const { dom, React, act, createRoot, App, commands, setStartFails, setReport } = await setupDom();
  lastAct = act;
  activeRoot = createRoot(dom.document.getElementById('root')!);

  await act(async () => {
    activeRoot!.render(React.createElement(App, { popup: false }));
  });
  await act(async () => { await Promise.resolve(); });

  // Failed start must never offer tour or pin hint
  setStartFails(true);
  await act(async () => { button(dom.document, 'Start tracking')!.click(); });
  expect(dom.document.querySelector('.tour-invite')).toBeNull();
  expect(dom.document.querySelector('.pin-hint')).toBeNull();

  // Retry cleanly with confirmed start
  setStartFails(false);
  await act(async () => { button(dom.document, 'Retry')!.click(); });
  await act(async () => { await Promise.resolve(); });
  await act(async () => { button(dom.document, 'Start tracking')!.click(); });
  await act(async () => { await Promise.resolve(); });

  const doc = dom.document;
  expect(doc.querySelector('.overview-grid')).toBeTruthy();
  expect(doc.body.textContent).toContain('Your first receipt is waiting for its first line.');
  expect(doc.querySelector('.pin-hint')).toBeTruthy();
  expect(doc.querySelector('.tour-invite')).toBeTruthy();

  // Dismiss pin hint & start tour
  await act(async () => {
    (doc.querySelector('.pin-hint-close') as HTMLButtonElement).click();
  });
  expect(doc.querySelector('.pin-hint')).toBeNull();

  const callsBeforeTour = commands.length;
  await act(async () => { button(doc, 'Take a quick tour')!.click(); });
  expect(doc.querySelector('.guided-tour')?.textContent).toContain('Fictional example · No changes to your data');
  expect(doc.querySelector('nav button[data-tour-target="true"]')?.textContent).toBe('Overview');

  // Stop 2: Website budgets interactive limit check
  await act(async () => { button(doc, 'Next')!.click(); });
  expect(doc.querySelector('.guided-tour')?.textContent).toContain('8m left');
  await act(async () => { button(doc, '30m')!.click(); });
  expect(doc.querySelector('.guided-tour')?.textContent).toContain('18m left');
  expect(doc.querySelector('nav button[data-tour-target="true"]')?.textContent).toBe('Settings');

  // Walk through Focus -> Receipt -> Settings -> Finish
  await act(async () => { button(doc, 'Next')!.click(); });
  expect(doc.querySelector('nav button[data-tour-target="true"]')?.textContent).toBe('Focus');
  await act(async () => { button(doc, 'Next')!.click(); });
  expect(doc.querySelector('nav button[data-tour-target="true"]')?.textContent).toBe('Receipt');
  await act(async () => { button(doc, 'Include example.com')!.click(); });
  expect(doc.querySelector('.guided-tour')?.textContent).toContain('example.com · 12m');
  await act(async () => { button(doc, 'Next')!.click(); });
  expect(doc.querySelector('.guided-tour .pin-hint')).toBeTruthy();
  await act(async () => { button(doc, 'Finish')!.click(); });
  expect(doc.querySelector('.guided-tour')).toBeNull();
  expect(commands.length).toBe(callsBeforeTour);

  // Replay tour from Settings -> Appearance & voice while Paused
  await act(async () => { button(doc, 'Pause')!.click(); });
  await act(async () => { await Promise.resolve(); });
  await act(async () => { button(doc, 'Settings')!.click(); });
  await act(async () => { await Promise.resolve(); });
  await act(async () => { button(doc, 'Data & privacy')!.click(); });
  expect(doc.body.textContent).toContain('Cleanup may wait until your browser is open.');
  expect(doc.body.textContent).not.toContain('Brave');
  const settingsPolicyLink = doc.querySelector('a[href="privacy.html"]') as HTMLAnchorElement | null;
  expect(settingsPolicyLink?.textContent).toBe('Privacy policy');
  expect(settingsPolicyLink?.getAttribute('target')).toBe('_blank');
  await act(async () => { button(doc, 'Appearance & voice')!.click(); });
  const callsBeforeReplay = commands.length;
  await act(async () => { button(doc, 'Replay tour')!.click(); });
  expect(doc.querySelector('.guided-tour')).toBeTruthy();
  expect(doc.querySelector('.header-status')?.textContent).toContain('Paused');
  expect(commands.length).toBe(callsBeforeReplay);
});
