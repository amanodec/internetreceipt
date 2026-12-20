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
  const { PeriodNav } = await import('../src/personal-ui');
  const { SiteControls } = await import('../src/site-controls');
  const { App } = await import('../src/ui');
  const { foldPeriod } = await import('../src/period');
  const { newDay } = await import('../src/core');
  const { REPORT_PROTOCOL } = await import('../src/protocol');
  return { dom, React, act, createRoot, PeriodNav, Paper, FocusSlipCard, SiteControls, App, foldPeriod, newDay, REPORT_PROTOCOL };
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


it('clamps month navigation across leap days and year boundaries',async()=>{
 const { shiftMonth, validReportingDate }=await import('../src/period-picker');
 expect(shiftMonth('2024-01-31',1)).toBe('2024-02-29');
 expect(shiftMonth('2025-01-31',1)).toBe('2025-02-28');
 expect(shiftMonth('2026-12-31',1)).toBe('2027-01-31');
 expect(validReportingDate('2025-02-29','2025-01-01','2025-12-31')).toBe(false);
});
it('calendar exploration never commits and a selected retained empty day commits once',async()=>{
 const {dom,React,act,createRoot,PeriodNav,foldPeriod}=await installDom('#overview');lastAct=act;
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;const change=vi.fn();const report=sampleReport();
 await act(()=>root.render(React.createElement(PeriodNav,{period:foldPeriod('week','2026-12-14',report.today,report.periodDays,null,'UTC'),today:report.today,first:'2026-09-21',change})));
 await act(()=>{(dom.document.querySelector('.calendar-trigger') as HTMLButtonElement).click();});
 expect(dom.document.querySelectorAll('[role="gridcell"]')).toHaveLength(42);
 await act(()=>{(dom.document.querySelector('[aria-label="Previous month"]') as HTMLButtonElement).click();});
 expect(change).not.toHaveBeenCalled();
 const day=dom.document.querySelector('button[data-date="2026-11-18"]') as HTMLButtonElement;
 await act(()=>day.click());expect(change).toHaveBeenCalledExactlyOnceWith('week','2026-11-16');
});
it('keeps the report controls mounted, withdraws old figures and fences superseded reads',async()=>{
 const {dom,React,act,createRoot,App}=await installDom('#overview');lastAct=act;
 let hold=false;const pending:Array<{command:{date?:string},resolve:(r:unknown)=>void}>=[];
 vi.stubGlobal('chrome',{runtime:{onMessage:{addListener(){},removeListener(){}},sendMessage:async(command:{kind:string;date?:string})=>{
   if(command.kind!=='read')return {ok:false,error:'invalid'};
   if(hold)return new Promise(resolve=>pending.push({command,resolve}));
   return {ok:true,report:sampleReport()};
 }}});
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 await act(async()=>root.render(React.createElement(App,{popup:false})));
 const nav=dom.document.querySelector('.period-nav'),surface=dom.document.querySelector('.overview-grid');expect(nav).not.toBeNull();hold=true;
 const previous=()=>dom.document.querySelector('.date-stepper button') as HTMLButtonElement;
 await act(async()=>previous().click());
 expect(dom.document.querySelector('.period-nav')).toBe(nav);
 expect(dom.document.querySelector('.overview-grid')).toBe(surface);
 expect(surface?.getAttribute('aria-busy')).toBe('true');
 expect(surface?.textContent).not.toContain('example.com');
 expect(dom.document.querySelector('.report-status')?.textContent).toContain('Opening');
 await act(async()=>previous().click());expect(pending).toHaveLength(2);
 const response=(date:string)=>{const d=newDay(date,1);return {ok:true,report:sampleReport({day:d,periodDays:[d]})};};
 await act(async()=>pending[1]!.resolve(response(pending[1]!.command.date!)));
 expect(dom.document.querySelector('.overview-grid')).not.toBeNull();
 await act(async()=>pending[0]!.resolve(response(pending[0]!.command.date!)));
 expect(dom.document.querySelector('.period-nav')).toBe(nav);
 expect(dom.document.querySelector('.calendar-trigger')?.textContent).toContain('17');
});

it('preserves both reporting shells through a failed read and recovers on Retry',async()=>{
 const {dom,React,act,createRoot,App}=await installDom('#receipt');lastAct=act;let fail=false;
 vi.stubGlobal('chrome',{runtime:{onMessage:{addListener(){},removeListener(){}},sendMessage:async(command:{kind:string})=>command.kind==='read'?fail?{ok:false,error:'interrupted'}:{ok:true,report:sampleReport()}:{ok:false,error:'invalid'}}});
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 await act(async()=>root.render(React.createElement(App,{popup:false})));
 const nav=dom.document.querySelector('.period-nav'),paper=dom.document.querySelector('.paper');fail=true;
 await act(async()=>{(dom.document.querySelector('.date-stepper button') as HTMLButtonElement).click();});
 expect(dom.document.querySelector('.period-nav')).toBe(nav);expect(dom.document.querySelector('.paper')).toBe(paper);
 expect(paper?.getAttribute('aria-busy')).toBe('true');expect(paper?.textContent).not.toContain('example.com');
 expect(dom.document.querySelector('.report-status')?.textContent).toContain('unavailable');
 fail=false;await act(async()=>{Array.from(dom.document.querySelectorAll('button')).find(b=>b.textContent==='Retry')!.click();});
 expect(dom.document.querySelector('.period-nav')).toBe(nav);expect(dom.document.querySelector('.paper')).not.toBeNull();
});
it('keyboard month and day exploration stays local and respects retained bounds',async()=>{
 const {dom,React,act,createRoot,PeriodNav,foldPeriod}=await installDom('#overview');lastAct=act;
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;const change=vi.fn();
 await act(()=>root.render(React.createElement(PeriodNav,{period:foldPeriod('day','2024-03-31','2024-04-15',[],null,'UTC'),today:'2024-04-15',first:'2024-02-01',change})));
 await act(()=>{(dom.document.querySelector('.calendar-trigger') as HTMLButtonElement).click();});
 const key=async(value:string)=>act(()=>{const event=new window.Event('keydown',{bubbles:true,cancelable:true});Object.defineProperty(event,'key',{value});dom.document.querySelector('[data-date][tabindex="0"]')!.dispatchEvent(event);});
 await key('PageUp');expect(dom.document.querySelector('[data-date][tabindex="0"]')?.getAttribute('data-date')).toBe('2024-02-29');
 await key('Home');expect(dom.document.querySelector('[data-date][tabindex="0"]')?.getAttribute('data-date')).toBe('2024-02-26');
 await key('End');expect(dom.document.querySelector('[data-date][tabindex="0"]')?.getAttribute('data-date')).toBe('2024-03-03');
 expect(change).not.toHaveBeenCalled();
 await key('Escape');expect(dom.document.querySelector('[role="dialog"]')).toBeNull();expect(change).not.toHaveBeenCalled();
});

it('preserves a reflection editor through a routine same-date focus refresh',async()=>{
 const {dom,React,act,createRoot,App}=await installDom('#receipt');lastAct=act;let hold=false;let release!:(r:unknown)=>void;
 vi.stubGlobal('chrome',{runtime:{onMessage:{addListener(){},removeListener(){}},sendMessage:async(command:{kind:string})=>{
  if(command.kind!=='read')return {ok:false,error:'invalid'};
  if(hold)return new Promise(resolve=>{release=resolve;});
  return {ok:true,report:sampleReport()};
 }}});
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 await act(async()=>root.render(React.createElement(App,{popup:false})));
 await act(()=>{Array.from(dom.document.querySelectorAll('button')).find(b=>b.textContent?.includes('Add a reflection'))!.click();});
 const editor=dom.document.querySelector('textarea') as HTMLTextAreaElement;
 await act(()=>setNativeValue(editor,'Keep this unfinished reflection'));hold=true;
 await act(async()=>dom.window.dispatchEvent(new dom.window.Event('focus')));
 expect(dom.document.querySelector('textarea')).toBe(editor);expect(editor.value).toBe('Keep this unfinished reflection');
 await act(async()=>release({ok:true,report:sampleReport()}));
 expect(dom.document.querySelector('textarea')).toBe(editor);expect(editor.value).toBe('Keep this unfinished reflection');
});

it('withdraws private figures immediately on invalidation and removes the frame when consent is off',async()=>{
 const {dom,React,act,createRoot,App}=await installDom('#receipt');lastAct=act;let hold=false;let release!:(r:unknown)=>void;let invalidate!:(r:unknown)=>void;
 vi.stubGlobal('chrome',{runtime:{onMessage:{addListener(fn:(r:unknown)=>void){invalidate=fn;},removeListener(){}},sendMessage:async(command:{kind:string})=>{
  if(command.kind!=='read')return {ok:false,error:'invalid'};
  if(hold)return new Promise(resolve=>{release=resolve;});
  return {ok:true,report:sampleReport()};
 }}});
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 await act(async()=>root.render(React.createElement(App,{popup:false})));
 const nav=dom.document.querySelector('.period-nav');expect(dom.document.querySelector('.paper')).not.toBeNull();hold=true;
 await act(async()=>invalidate({kind:'invalidate'}));
 expect(dom.document.querySelector('.paper')?.getAttribute('aria-busy')).toBe('true');
 expect(dom.document.querySelector('.paper')?.textContent).not.toContain('example.com');expect(dom.document.querySelector('.period-nav')).toBe(nav);
 await act(async()=>release({ok:true,report:sampleReport({status:'off',activity:null})}));
 expect(dom.document.querySelector('.period-nav')).toBeNull();expect(dom.document.querySelector('.private-view .paper')).toBeNull();
 expect(dom.document.querySelector('.welcome-print')?.textContent).toContain('Fictional sample');
});
