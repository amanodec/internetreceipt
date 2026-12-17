import { characters, type CharacterId } from './characters';
import { validDay } from "./repository";
import { validReminderMinute } from "./reminder";

import type { Day, State, Retention, Voice, Theme } from './core';

export type Command =
  | {kind:'read'; date?:string; week?:boolean}
  | {kind:'start'; idle:number; audio:boolean; exclusions:string[]; retention?:Retention; archive?:boolean}
  | {kind:'pause'|'resume'|'reset'}
  | {kind:'open'; page?:'settings'|'overview'|'receipt'|'weekly'}
  | {kind:'exclude'|'include'; key:string}
  | {kind:'estimate'; idle:number; audio:boolean}
  | {kind:'delete'; date:string}
  | {kind:'retention'; days:Retention}
  | {kind:'archive'; enabled:boolean}
  | {kind:'reminder'; enabled:boolean; minute:number}
  | {kind:'preferences'; theme:Theme; voice:Voice; siteHumor:boolean}
  | {kind:'export'; date:string; generation:number; week?:true; includeCharacter?:true};
export const activities=['active','audio','idle','no-focus','no-site','excluded','locked','checking'] as const;
export type Activity=typeof activities[number];
export type Report = {
  status:State['status']; zone:string; idle:number; audio:boolean; exclusions:string[];
  today:string; dates:string[]; day:Day|null; revision:number; generation:number;
  comparison:{from:number;to:number;delta:number}|null;
  activity:Activity|null; retention:Retention; archiveStart:string|null; archiveDates:string[]; theme:Theme; voice:Voice; siteHumor:boolean;
  reminderEnabled:boolean; reminderMinute:number; reminderAvailable:boolean;
  periodDays:Day[]; previousDays:Day[]; cutoff:number; recapReady:boolean;
};
export type Numbers = {
  date:string; end?:string; cutoff:number; partial:boolean; total:number; opens:number; closes:number;
  siteCount:number; visits:number; longest:number; character?:CharacterId;
};
export type Response = {ok:true; report?:Report; numbers?:Numbers} | {ok:false;error:'interrupted'|'stop-failed'|'invalid'|'clock'|'stale'|'reminder-permission'|'reminder-failed'};
const dateOk=(d:unknown)=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const mondayOk=(d:unknown)=>dateOk(d)&&new Date(String(d)+'T00:00:00Z').getUTCDay()===1;
const retentionOk=(v:unknown)=>[7,30,90,365].includes(v as number);
const themeOk=(v:unknown)=>['system','light','dark'].includes(String(v));
const voiceOk=(v:unknown)=>['funny','wholesome','minimal','off'].includes(String(v));
const idleOk=(v:unknown)=>[60,180,300,600].includes(v as number);
export function validCommand(v:unknown):v is Command {
  if(!v||typeof v!=='object'||Array.isArray(v))return false;
  const c=v as Record<string,unknown>;
  const exact=(...names:string[])=>Object.keys(c).length===names.length+1&&names.every(n=>Object.hasOwn(c,n));
  switch(c.kind){
    case 'read':return exact()||exact('date')&&dateOk(c.date)||exact('date','week')&&mondayOk(c.date)&&c.week===true;
    case 'start':return (exact('idle','audio','exclusions')||exact('idle','audio','exclusions','retention','archive')&&retentionOk(c.retention)&&typeof c.archive==='boolean')&&idleOk(c.idle)&&typeof c.audio==='boolean'&&Array.isArray(c.exclusions)&&c.exclusions.length<=500&&c.exclusions.every(k=>typeof k==='string'&&k.length<=253);
    case 'pause':case 'resume':case 'reset':return exact();
    case 'open':return exact()||exact('page')&&['settings','overview','receipt','weekly'].includes(String(c.page));
    case 'include':case 'exclude':return exact('key')&&typeof c.key==='string'&&c.key.length<=253;
    case 'estimate':return exact('idle','audio')&&idleOk(c.idle)&&typeof c.audio==='boolean';
    case 'retention':return exact('days')&&retentionOk(c.days);
    case 'archive':return exact('enabled')&&typeof c.enabled==='boolean';
    case 'reminder':return exact('enabled','minute')&&typeof c.enabled==='boolean'&&validReminderMinute(c.minute);
    case 'preferences':return exact('theme','voice','siteHumor')&&themeOk(c.theme)&&voiceOk(c.voice)&&typeof c.siteHumor==='boolean';
    case 'delete':return exact('date')&&dateOk(c.date);
    case 'export':return (exact('date','generation')||exact('date','generation','week')||exact('date','generation','includeCharacter')||exact('date','generation','week','includeCharacter'))&&dateOk(c.date)&&Number.isSafeInteger(c.generation)&&(!Object.hasOwn(c,'week')||c.week===true&&mondayOk(c.date))&&(!Object.hasOwn(c,'includeCharacter')||c.includeCharacter===true);
    default:return false;
  }
}

const nonnegative=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0;
export function validResponse(value:unknown):value is Response {
  if(!value||typeof value!=='object')return false;
  const r=value as Record<string,unknown>;
  if(r.ok===false)return ['interrupted','stop-failed','invalid','clock','stale','reminder-permission','reminder-failed'].includes(String(r.error));
  if(r.ok!==true)return false;
  if(r.numbers!==undefined){
    const n=r.numbers as Partial<Numbers>|null;
    if(!n||!dateOk(n.date)||n.end!==undefined&&!dateOk(n.end)||typeof n.partial!=='boolean'||(n.character!==undefined&&!Object.hasOwn(characters,n.character))||![n.cutoff,n.total,n.opens,n.closes,n.siteCount,n.visits,n.longest].every(nonnegative))return false;
  }
  if(r.report!==undefined){
    const p=r.report as Partial<Report>|null;
    if(!p||!['off','on','paused'].includes(String(p.status))||typeof p.zone!=='string'||!idleOk(p.idle)||
      typeof p.audio!=='boolean'||!dateOk(p.today)||!Array.isArray(p.dates)||!p.dates.every(dateOk)||
      !Array.isArray(p.exclusions)||!p.exclusions.every(k=>typeof k==='string')||
      !retentionOk(p.retention)||!(p.archiveStart===null||dateOk(p.archiveStart))||!Array.isArray(p.archiveDates)||!p.archiveDates.every(dateOk)||!themeOk(p.theme)||!voiceOk(p.voice)||typeof p.siteHumor!=='boolean'||
      !Array.isArray(p.periodDays)||!Array.isArray(p.previousDays)||![...p.periodDays,...p.previousDays].every(d=>d&&validDay(d,d.date))||!nonnegative(p.cutoff)||Number(p.cutoff)>96||typeof p.recapReady!=='boolean'||
      typeof p.reminderEnabled!=='boolean'||!validReminderMinute(p.reminderMinute)||typeof p.reminderAvailable!=='boolean'||
      !nonnegative(p.generation)||!nonnegative(p.revision)||
      (p.status==='on'?!activities.includes(p.activity as Activity):p.activity!==null)||
      (p.day!==null&&(!p.day||!validDay(p.day,p.day.date))))return false;
    if(p.comparison!==null){
      const c=p.comparison;
      if(!c||!nonnegative(c.from)||!nonnegative(c.to)||!Number.isSafeInteger(c.delta)||c.from>=c.to||c.to>96)return false;
    }
  }
  return true;
}
