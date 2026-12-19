import { afterEach, expect, it, vi } from 'vitest';
import { badgeText, badgeEstimate, ChromeBadge, ToolbarBadge, type BadgeFrame } from '../src/badge';
import type { Sample } from '../src/browser';
import { initial, observe } from '../src/core';

const start=Date.UTC(2026,11,18,12);
const site={site:'example.com',tab:1,window:1,sound:false};
const sample:Sample={candidate:site,idle:'active'};
const frame:BadgeFrame={cursor:{end:start,candidate:site,mode:'active',soundSince:null,date:'2026-12-18',stretch:0,visited:false,coverageStart:start},zone:'UTC',idle:180,used:2000};

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

it.each([[0,'0s'],[29999,'29s'],[59999,'59s'],[60000,'1m'],[3599999,'59m'],[3600000,'1h'],[3959999,'1h'],[3960000,'1.1h'],[4320000,'1.2h'],[7199999,'1.9h'],[7200000,'2h'],[7560000,'2.1h'],[35999999,'9.9h'],[36000000,'10h'],[108000000,'30h']] as const)('uses compact cumulative units for %s ms', (ms,text)=>expect(badgeText(ms)).toBe(text));

it('previews the same verified tail as the accounting reducer without mutating the anchor',()=>{
  const state=initial('UTC');state.status='on';state.consent=1;state.nonce='session';state.cursor=structuredClone(frame.cursor);
  const days={};
  expect(badgeEstimate(frame,sample,start+10000,start+10000)).toBe(12000);
  observe(state,days,{at:start+10000,end:start+10000,candidate:site,idle:'active',hint:{kind:'refresh'},nonce:'session'});
  expect((days as Record<string,{sites:Record<string,{ms:number}>}>)[frame.cursor.date]?.sites[site.site]?.ms).toBe(10000);
  expect(frame.cursor.end).toBe(start);
  expect(badgeEstimate(frame,{candidate:{...site,tab:2},idle:'active'},start+1000,start+1000)).toBeNull();
  expect(badgeEstimate(frame,{candidate:null,idle:'active',reason:'no-focus'},start+1000,start+1000)).toBeNull();
  expect(badgeEstimate(frame,{candidate:site,idle:'idle'},start+1000,start+1000)).toBeNull();
  expect(badgeEstimate(frame,sample,start+91000,start+91000)).toBeNull();
  expect(badgeEstimate(frame,sample,start-1,start)).toBeNull();
  expect(badgeEstimate({...frame,cursor:{...frame.cursor,mode:'none'}},{candidate:site,idle:'idle'},start+1000,start+1000)).toBe(2000);
  const audio={...frame,cursor:{...frame.cursor,mode:'audio' as const,candidate:{...site,sound:true}}};
  expect(badgeEstimate(audio,{candidate:{...site,sound:true},idle:'idle'},start+1000,start+1000)).toBe(3000);
  expect(badgeEstimate(audio,{candidate:site,idle:'idle'},start+1000,start+1000)).toBeNull();
});

it('ticks seconds, follows new frames and rejects an in-flight tick after clearing',async()=>{
  vi.useFakeTimers();vi.setSystemTime(start);
  const paint=vi.fn(async()=>{});
  let source:()=>Promise<Sample>=async()=>sample;
  const badge=new ToolbarBadge({now:()=>Date.now(),permit:async()=>true,sample:()=>source()},{paint});
  await badge.update(frame);
  expect(paint).toHaveBeenLastCalledWith({tab:1,text:'2s'});
  await vi.advanceTimersByTimeAsync(1000);
  expect(paint).toHaveBeenLastCalledWith({tab:1,text:'3s'});
  const second={...frame,cursor:{...frame.cursor,candidate:{...site,tab:2,site:'example.org'}}};
  source=async()=>({candidate:second.cursor.candidate,idle:'active'});
  await badge.update({...second,used:64000});
  expect(paint).toHaveBeenLastCalledWith({tab:2,text:'1m'});
  let release!:(s:Sample)=>void;
  source=()=>new Promise(resolve=>{release=resolve;});
  await badge.update({...frame,cursor:{...frame.cursor,end:Date.now()}});
  await vi.advanceTimersByTimeAsync(1000);
  await badge.clear();
  release(sample);
  await vi.advanceTimersByTimeAsync(1000);
  expect(paint).toHaveBeenLastCalledWith(null);
  expect(vi.getTimerCount()).toBe(0);
});

it('repaints at a tenth-hour boundary using only the verified live tail',async()=>{
  vi.useFakeTimers();vi.setSystemTime(start);
  const paint=vi.fn(async()=>{});
  const badge=new ToolbarBadge({now:()=>Date.now(),permit:async()=>true,sample:async()=>sample},{paint});
  await badge.update({...frame,used:4319000});
  expect(paint).toHaveBeenLastCalledWith({tab:1,text:'1.1h'});
  await vi.advanceTimersByTimeAsync(999);
  expect(paint).toHaveBeenLastCalledWith({tab:1,text:'1.1h'});
  await vi.advanceTimersByTimeAsync(1);
  expect(paint).toHaveBeenLastCalledWith({tab:1,text:'1.2h'});
  await badge.clear();
});

it('clears at the reporting midnight and requests ordinary reconciliation for the new day',async()=>{
  vi.useFakeTimers();
  const midnight=Date.UTC(2026,11,19),at=midnight-500;
  vi.setSystemTime(at);
  const paint=vi.fn(async()=>{}),refresh=vi.fn();
  const badge=new ToolbarBadge({now:()=>Date.now(),permit:async()=>true,sample:async()=>sample},{paint},refresh);
  const nearMidnight={...frame,cursor:{...frame.cursor,end:at}};
  expect(badgeEstimate(nearMidnight,sample,midnight,midnight)).toBeNull();
  await badge.update(nearMidnight);
  await vi.advanceTimersByTimeAsync(500);
  expect(paint).toHaveBeenLastCalledWith(null);
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('recovers and clears the previous tab binding when a worker is recreated',async()=>{
  let stored:number|undefined=1;
  const setBadgeText=vi.fn(async()=>{}),setTitle=vi.fn(async()=>{});
  vi.stubGlobal('chrome',{
    storage:{session:{get:async()=>({badgeTab:stored}),set:async(value:{badgeTab:number})=>{stored=value.badgeTab;},remove:async()=>{stored=undefined;}}},
    action:{setBadgeText,setTitle,setBadgeBackgroundColor:async()=>{},setBadgeTextColor:async()=>{}}
  });
  await new ChromeBadge().paint({tab:2,text:'12s'});
  expect(setBadgeText.mock.calls).toEqual([[{tabId:1,text:undefined}],[{tabId:2,text:'12s'}]]);
  expect(stored).toBe(2);
  await new ChromeBadge().paint(null);
  expect(setBadgeText).toHaveBeenLastCalledWith({tabId:2,text:undefined});
  expect(setTitle).toHaveBeenLastCalledWith({tabId:2,title:'InternetReceipt'});
  expect(stored).toBeUndefined();
});

it('removes per-tab badge overrides when switching to global Focus/Break badge so old tab does not shadow it',async()=>{
  const perTab=new Map<number,string|undefined>();
  let globalText='';
  let globalBg='';
  vi.stubGlobal('chrome',{
    storage:{session:{get:async()=>({}),set:async()=>{},remove:async()=>{}}},
    tabs:{get:async()=>({})},
    action:{
      setBadgeText:async({tabId,text}:{tabId?:number;text?:string})=>{
        if(tabId!==undefined){
          if(text===undefined)perTab.delete(tabId);
          else perTab.set(tabId,text);
        }else globalText=text??'';
      },
      setTitle:async()=>{},
      setBadgeBackgroundColor:async({tabId,color}:{tabId?:number;color:string})=>{
        if(tabId===undefined)globalBg=color;
      },
      setBadgeTextColor:async()=>{},
    },
  });
  const badge=new ChromeBadge();
  await badge.paint({tab:1,text:'5m'});
  expect(perTab.get(1)).toBe('5m');
  await badge.paint(null);
  expect(perTab.has(1)).toBe(false);
  await badge.paintGlobal({text:'25m',title:'InternetReceipt · Focus: 25m remaining',breakPhase:false});
  expect(perTab.has(1)?perTab.get(1):globalText).toBe('25m');
  await badge.paintGlobal({text:'B5m',title:'InternetReceipt · Break: 5m remaining',breakPhase:true});
  expect(perTab.has(1)?perTab.get(1):globalText).toBe('B5m');
  expect(globalBg).toBe('#E97860');
});

it('requests a fresh foreground reconciliation when a display tick loses popup focus',async()=>{
  vi.useFakeTimers();vi.setSystemTime(start);
  const paint=vi.fn(async()=>{}),refresh=vi.fn();
  const badge=new ToolbarBadge({now:()=>Date.now(),permit:async()=>true,
    sample:async()=>({candidate:null,idle:'active',reason:'no-focus'})},{paint},refresh);
  await badge.update(frame);
  await vi.advanceTimersByTimeAsync(1000);
  expect(paint).toHaveBeenLastCalledWith(null);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('holds steady without clearing during popup no-focus and skips superseded clear paints',async()=>{
  vi.useFakeTimers();vi.setSystemTime(start);
  const paint=vi.fn(async()=>{}),refresh=vi.fn();
  let hold=true;
  const badge=new ToolbarBadge({now:()=>Date.now(),permit:async()=>true,
    sample:async()=>({candidate:null,idle:'active',reason:'no-focus'})},{paint},refresh,()=>hold);
  await badge.update(frame);
  expect(paint).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1000);
  expect(paint).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
  void badge.clear();
  await badge.update({...frame,used:3000});
  expect(paint).not.toHaveBeenCalledWith(null);
  expect(paint).toHaveBeenLastCalledWith({tab:1,text:'3s'});
  hold=false;
  await badge.clear();
});
