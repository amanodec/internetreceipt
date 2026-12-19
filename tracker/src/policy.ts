import type { Day } from './core';
import { focusAllowsSite, type FocusSession } from './focus';

export const MINUTE=60000;
export const modes=['Gentle','Mindful','Strict'] as const;
export type Mode=typeof modes[number];
export type Config={mode:Mode;minutes:number;ask:boolean}; // zero disables the budget
export type Choice={start:number;duration:number;last:number}; // zero duration is an explicit skip
export type Rule=Config & {revision:number;limit:number;noticed:boolean;choice:Choice|null};
export type Action='Strict'|'Mindful'|'entry'|'expiry'|'Focus';
export type Binding={document:string|null;id:string;key:string;window:number;source:number;revision:number;action:Action;inline:boolean};
export type Features={
  version:4;alerts:boolean;badge:boolean;reminderPending:string|null;legacyReminderCleanup:boolean;date:string|null;rules:Record<string,Rule>;
  pending:Binding|null;helpers:Record<string,number>;
};
export type Note={frozen:boolean;base:number;evaluated:number;changed:boolean;reached:boolean;grants:number;used:number;renewals:number;added:number};
export const defaults=():Features=>({version:4,alerts:false,badge:false,reminderPending:null,legacyReminderCleanup:false,date:null,rules:{},pending:null,helpers:{}});
export const validMinutes=(n:unknown,min=1):n is number=>Number.isInteger(n)&&Number(n)>=min&&Number(n)<=1440;
export const hasGentle=(f:Features)=>Object.values(f.rules).some(r=>r.minutes&&r.mode==='Gentle');

export function clearVisits(f:Features){
  f.pending=null;
  for(const r of Object.values(f.rules))r.choice=null;
}
export function rollover(f:Features,date:string){
  if(f.date===date)return;
  f.date=date;clearVisits(f);
  for(const r of Object.values(f.rules)){r.limit=r.minutes*MINUTE;r.noticed=false;}
}
export function advance(f:Features,date:string,now:number,site?:string){
  rollover(f,date);
  for(const [key,r] of Object.entries(f.rules)){
    if(!r.choice||f.pending?.key===key&&site===undefined)continue;
    if(now-r.choice.last>=5*MINUTE)r.choice=null;
    else if(site===key)r.choice.last=now;
  }
}
function annotation(d:Day,key:string){
  const notes=d.notes??={};
  return notes[key]??={frozen:false,base:0,evaluated:0,changed:false,reached:false,grants:0,used:0,renewals:0,added:0};
}
function evaluate(r:Rule,d:Day,key:string){
  const u=d.sites[key]?.ms??0;
  if(!r.minutes||!u)return;
  const n=annotation(d,key);
  n.frozen=false;n.base=r.minutes*MINUTE;n.evaluated=u;n.reached ||= u>=n.base;
}
export function edit(f:Features,key:string,config:Config,date:string,d?:Day){
  rollover(f,date);
  const old=f.rules[key],{minutes,mode,ask}=config;
  const changed=old?.minutes!==minutes||!!minutes&&old?.mode!==mode;
  if(!changed&&old?.ask===ask)return;
  if(f.pending?.key===key)f.pending=null;
  if(changed&&d?.notes?.[key]?.base){
    const n=d.notes[key]!;
    if(!minutes)n.frozen=true;
    else if(old?.minutes||n.base!==minutes*MINUTE)n.changed=true;
  }
  if(!minutes&&!ask)delete f.rules[key];
  else{
    const r:Rule={minutes,mode,ask,revision:(old?.revision??0)+1,
      limit:changed?minutes*MINUTE:old!.limit,choice:ask&&old?.ask?old.choice:null,
      noticed:changed?!!minutes&&mode==='Gentle'&&(d?.sites[key]?.ms??0)>=minutes*MINUTE:old!.noticed};
    f.rules[key]=r;
    if(d)evaluate(r,d,key);
  }
  if(!hasGentle(f))f.alerts=false;
}
export type Credit={start:number;end:number;date:string;key:string;audio:boolean};
export function credit(f:Features,d:Day,slice:Credit){
  rollover(f,slice.date);
  const key=slice.key,r=f.rules[key];
  if(!r)return;
  const u=d.sites[key]!.ms,ms=slice.end-slice.start;
  if(r.choice)r.choice.last=slice.end;
  evaluate(r,d,key);
  if(r.mode==='Mindful'&&r.limit>r.minutes*MINUTE){
    annotation(d,key).used+=Math.max(0,Math.min(u,r.limit)-Math.max(u-ms,r.limit-5*MINUTE));
  }
}
export function decision(r:Rule,u:number):Action|null{
  if(r.minutes&&r.mode!=='Gentle'&&u>=r.limit)return r.mode;
  if(!r.ask)return null;
  if(!r.choice)return 'entry';
  return r.choice.duration&&u>=r.choice.start+r.choice.duration?'expiry':null;
}
export function deadline(r:Rule,u:number){
  const next=[r.limit,r.choice?.duration?r.choice.start+r.choice.duration:0].filter(n=>n>u);
  return next.length?Math.min(...next)-u:null;
}
// null finishes without a return. Zero continues untimed. The coordinator consumes the binding atomically.
export function answer(r:Rule,d:Day|undefined,key:string,action:Action,minutes:number|null,now:number){
  const u=d?.sites[key]?.ms??0;
  if(decision(r,u)!==action)return false;
  if(minutes===null){r.choice=null;return true;}
  if(!validMinutes(minutes,0)||action==='Strict')return false;
  const duration=minutes*MINUTE;
  if(action==='Mindful'){
    if(minutes!==5||!d)return false;
    r.limit=u+duration;annotation(d,key).grants++;
  }else if(action==='expiry'&&minutes){
    if(!d)return false;
    const n=annotation(d,key);n.renewals++;n.added+=duration;
  }
  if(r.ask)r.choice={start:u,duration,last:now};
  return true;
}

export type Slip={id:string;key:string;action:Action;inline:boolean;minutes:number;used:number;limit:number;
  intended:number;consumed:number;grants:number;reset:string;zone:string;voice:string;theme:string;
  focusElapsed?:number;focusRemaining?:number|null;focusMode?:'timed'|'open'};
export type Listing={key:string;minutes:number;mode:Mode;ask:boolean;limit:number;used:number;note:string|null};
export type Directory={date:string;generation:number;partial:boolean;sites:Listing[]};

export function retireFocusBinding(f:Features,session:FocusSession|null):boolean{
  const b=f.pending;
  if(!b||b.action!=='Focus')return false;
  if(session&&session.phase==='focus'&&!session.paused&&session.policy!=='timer'&&session.revision===b.revision&&!focusAllowsSite(session,b.key))return false;
  f.pending=null;
  return true;
}

// The sampled destination wins. A departure may finish accounting for another key.
export function arbitrate(f:Features,d:Day|undefined,target:{site:string;tab:number;window:number}|null,focusSession:FocusSession|null=null){
  const key=target?.site,r=key?f.rules[key]:undefined;
  const focusBlocked=!!(key&&focusSession&&!focusAllowsSite(focusSession,key));
  const action:Action|null=focusBlocked?'Focus':key&&r?decision(r,d?.sites[key]?.ms??0):null;
  const revision=focusBlocked?focusSession!.revision:r?.revision;
  let alert=false,inline=false;
  for(const [name,rule] of Object.entries(f.rules)){
    if(!rule.minutes||rule.mode!=='Gentle'||rule.noticed||(d?.sites[name]?.ms??0)<rule.limit)continue;
    rule.noticed=true;
    if(name===key&&action)inline=true;
    else alert=true;
  }
  const previous=f.pending;
  f.pending=target&&key&&action&&revision!==undefined?{
    document:null,id:crypto.randomUUID(),key,source:target.tab,window:target.window,action,revision,
    inline:inline||!!(previous?.key===key&&previous.inline)
  }:null;
  return alert&&f.alerts;
}
