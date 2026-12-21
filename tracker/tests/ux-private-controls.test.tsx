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


it('reports a partially committed note and retries only the failed rule', async () => {
 const { dom, React, act, createRoot, SiteControls } = await installDom(); lastAct=act;
 const row={key:'example.com',minutes:60,mode:'Mindful',ask:false,note:null,used:0,limit:3600000};
 vi.stubGlobal('chrome',{runtime:{sendMessage:async()=>({ok:true,directory:{date:'2026-12-19',generation:1,partial:false,sites:[row]}})}});
 const commands:unknown[]=[];const close=vi.fn();let fail=true;
 const save=vi.fn(async(c:{kind:string})=>{commands.push(c);return c.kind==='rule'&&fail?{ok:false,error:'stale'}:{ok:true};});
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 await act(async()=>root.render(React.createElement(SiteControls,{site:'example.com',report:sampleReport(),close,save:save as never})));
 const note=dom.document.querySelector('[name="site-note"]') as HTMLInputElement;
 const budget=dom.document.querySelector('input[type="number"]') as HTMLInputElement;
 await act(()=>{setNativeValue(note,'Read intentionally');setNativeValue(budget,'45');});
 const submit=()=>Array.from(dom.document.querySelectorAll('button')).find(b=>b.textContent==='Save')!.click();
 await act(async()=>submit());
 expect(close).not.toHaveBeenCalled();expect(dom.document.querySelector('[role="alert"]')?.textContent).toContain('Note saved. The rule couldn’t be saved.');
 expect(note.value).toBe('Read intentionally');expect(budget.value).toBe('45');
 fail=false;await act(async()=>submit());expect(close).toHaveBeenCalledTimes(1);
 expect(commands.map(c=>(c as {kind:string}).kind)).toEqual(['siteNoteSet','rule','rule']);
});
it('keeps valuation input and its editor on failed save or failed disable', async()=>{
 const {dom,React,act,createRoot,foldPeriod}=await installDom();lastAct=act;
 const {ValuationPanel}=await import('../src/valuation-ui');let ok=false;
 const save=vi.fn(async()=>ok);const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 const period=foldPeriod('day','2026-12-19','2026-12-19',[],null,'UTC');
 await act(()=>root.render(React.createElement(ValuationPanel,{period,valuation:null,busy:false,save,share:vi.fn()})));
 await act(()=>{dom.document.querySelector('button')!.click();});
 await act(()=>setNativeValue(dom.document.querySelector('input') as HTMLInputElement,'25.00'));
 const saveButton=()=>Array.from(dom.document.querySelectorAll('button')).find(b=>b.textContent?.includes('Save rate'))!;
 await act(async()=>saveButton().click());expect(dom.document.querySelector('input')?.value).toBe('25.00');
 await act(()=>root.render(React.createElement(ValuationPanel,{period,valuation:{currency:'USD',minorRate:'2500'},busy:false,save,share:vi.fn()})));
 await act(async()=>{Array.from(dom.document.querySelectorAll('button')).find(b=>b.textContent==='Turn off')!.click();});
 expect(dom.document.querySelector('input')?.value).toBe('25.00');
 ok=true;await act(async()=>saveButton().click());expect(dom.document.querySelector('input')).toBeNull();
});
it('preserves a failed reflection draft, ignores composition shortcuts and fences date changes',async()=>{
 const {dom,React,act,createRoot,Paper,foldPeriod}=await installDom();lastAct=act;
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 let resolve!:(r:Response)=>void;const save=vi.fn((_date:string,_text:string)=>new Promise<Response>(r=>{resolve=r;}));
 const render=(date:string)=>root.render(React.createElement(Paper,{period:foldPeriod('day',date,'2026-12-19',[],null,'UTC'),copy:null,canReflect:true,onSaveReflection:save}));
 const add=()=>Array.from(dom.document.querySelectorAll('button')).find(b=>b.textContent?.includes('Add a reflection'))!.click();
 await act(()=>render('2026-12-19'));await act(()=>add());
 const input=dom.document.querySelector('textarea') as HTMLTextAreaElement;await act(()=>setNativeValue(input,'Private draft'));
 await act(()=>{const e=new window.Event('keydown',{bubbles:true});Object.assign(e,{key:'Enter',ctrlKey:true,isComposing:true});input.dispatchEvent(e);});
 expect(save).not.toHaveBeenCalled();
 const submit=()=>Array.from(dom.document.querySelectorAll('button')).find(b=>b.textContent==='Save')!.click();
 await act(()=>submit());await act(()=>resolve({ok:false,error:'quota'}));
 expect(input.value).toBe('Private draft');expect(dom.document.querySelector('[role="alert"]')?.textContent).toContain('draft is preserved');
 await act(()=>submit());await act(()=>render('2026-12-18'));await act(()=>add());
 await act(()=>setNativeValue(dom.document.querySelector('textarea') as HTMLTextAreaElement,'Other day'));
 await act(()=>resolve({ok:true}));expect(dom.document.querySelector('textarea')?.value).toBe('Other day');
 expect(save.mock.calls[0]?.[0]).toBe('2026-12-19');
});
it('distinguishes a failed Focus list read and fences a response for a replaced session',async()=>{
 const {dom,React,act,createRoot}=await installDom('#focus');lastAct=act;
 Object.defineProperty(dom.document,'hasFocus',{value:()=>true});
 const {FocusPage}=await import('../src/focus-ui');const {initialFocus,startFocus}=await import('../src/focus');
 const focus=initialFocus();startFocus(focus,{focusMinutes:25,breakMinutes:5,policy:'block',list:['example.com']},Date.now(),'UTC',true);
 let release!:(keys:string[]|null)=>void;const list=vi.fn(()=>new Promise<string[]|null>(r=>{release=r;}));
 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 const render=()=>root.render(React.createElement(FocusPage,{report:sampleReport({focus:{...focus,session:{...focus.session!,listCount:1}}}),busy:false,act:async()=>true,refresh:async()=>{},loadList:list,onOpenDaily:()=>{}}));
 const reveal=()=>Array.from(dom.document.querySelectorAll('button')).find(b=>b.textContent?.trim()==='Show site list')!.click();
 await act(()=>render());await act(()=>reveal());await act(()=>release(null));
 expect(dom.document.querySelector('[role="alert"]')?.textContent).toContain('Could not load the site list');
 expect(dom.document.querySelector('.focus-list-preview')).toBeNull();
 await act(()=>reveal());focus.session!.id=crypto.randomUUID();await act(()=>render());
 await act(()=>release(['example.com']));expect(dom.document.querySelector('.focus-list-preview')).toBeNull();
});

it('defaults reminders off, rules empty, Focus to Timer only, and discloses Focus auto-open before Start Focus',async()=>{
 const {dom,React,act,createRoot}=await installDom('#focus');lastAct=act;
 Object.defineProperty(dom.document,'hasFocus',{value:()=>true});
 const {initial}=await import('../src/core');
 const {FocusPage}=await import('../src/focus-ui');
 const defaults=initial('UTC');
 expect(defaults.reminder.enabled).toBe(false);
 expect(defaults.features.rules).toEqual({});

 const root=createRoot(dom.document.getElementById('root')!);activeRoot=root;
 const base=sampleReport({focus:{badge:true,sound:false,autoOpen:true,session:null,slip:null,completion:null}});
 await act(async()=>{root.render(React.createElement(FocusPage,{report:base,busy:false,act:async()=>{},loadList:async()=>[],refresh:async()=>{},onOpenDaily:()=>{}}));});
 const timerRadio=Array.from(dom.document.querySelectorAll('label')).find(l=>l.textContent?.includes('Timer only'))?.querySelector('input') as HTMLInputElement;
 expect(timerRadio.checked).toBe(true);
 expect(dom.document.body.textContent).toContain('opens the toolbar popup once (toggle this off below)');

 await act(async()=>{root.render(React.createElement(FocusPage,{report:{...base,focus:{...base.focus,autoOpen:false}},busy:false,act:async()=>{},loadList:async()=>[],refresh:async()=>{},onOpenDaily:()=>{}}));});
 expect(dom.document.body.textContent).toContain('Completion popup is off; a toolbar dot marks finished timers.');
});
