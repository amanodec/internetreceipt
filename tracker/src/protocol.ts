import { validDiagnosticReport, type DiagnosticReport } from './diagnostics';
import { modes, validMinutes, type Config, type Directory, type Slip } from './policy';
import { focusPolicies, validBreakMinutes, validFocusMinutes, type FocusCompletion, type FocusPolicy, type FocusSession, type FocusSlip } from './focus';
import { exclusionKey } from './site';
import { characters, type CharacterId } from './characters';
import { validDay, validFocusReflectionEntry } from "./repository";
import { validReminderMinute } from "./reminder";
import {validRecovery,type RecoveredReceipt} from './recovery';
import {
  DAILY_REFLECTION_MAX,
  FOCUS_INTENTION_MAX,
  FOCUS_REFLECTION_MAX,
  FOCUS_REFLECTIONS_PER_DAY_MAX,
  SITE_NOTE_MAX,
  normalizeMultiline,
  normalizeSingleLine,
  type FocusReflectionEntry,
} from './reflections';

import type { Day, State, Retention, Voice, Theme, ValuationConfig } from './core';
import { CURRENCIES } from './valuation';

export type Command =
  | {kind:'sites';key:string}
  | ({kind:'rule';key:string;generation:number;date:string;confirm:boolean}&Config)
  | {kind:'alerts'|'badgePreference';enabled:boolean}
  | {kind:'slip'}
  | {kind:'answer';id:string;minutes:number|null}
  | {kind:'read'; date?:string; week?:boolean}
  | {kind:'start'; idle:number; audio:boolean; exclusions:string[]; retention?:Retention; archive?:boolean}
  | {kind:'pause'|'resume'|'reset'|'popupClosed'}
  | {kind:'open'; page?:'settings'|'overview'|'receipt'|'weekly'|'focus'}
  | {kind:'exclude'|'include'; key:string}
  | {kind:'estimate'; idle:number; audio:boolean}
  | {kind:'delete'; date:string}
  | {kind:'retention'; days:Retention}
  | {kind:'archive'; enabled:boolean}
  | {kind:'reminder'; enabled:boolean; minute:number}
  | {kind:'receiptViewed'; date:string}
  | {kind:'preferences'; theme:Theme; voice:Voice; siteHumor:boolean}
  | {kind:'export'; date:string; generation:number; week?:true; includeCharacter?:true}
  | {kind:'focusStart'; focusMinutes:number|null; breakMinutes:number; policy:FocusPolicy; list:string[]; intention?:string}
  | {kind:'focusPause'|'focusResume'|'focusFinish'|'focusCancel'|'focusBreak'|'focusDismiss'|'focusAcknowledge'|'focusViewed'|'focusList'}
  | {kind:'focusChime'; id:string}
  | {kind:'focusPreferences'; badge:boolean; sound:boolean; autoOpen?:boolean}
  | {kind:'reflectionSet'; date:string; text:string}
  | {kind:'focusReflect'; slipId:string; text:string}
  | {kind:'focusReflectionSet'; date:string; id:string; text:string}
  | {kind:'siteNoteSet'; key:string; text:string}
  | {kind:'diagnosticsRead'|'diagnosticsClear'}
  | {kind:'diagnosticsSet';enabled:boolean}
  | {kind:'valuationRead'}
  | {kind:'valuationSet'; config:ValuationConfig|null};
export const activities=['active','audio','idle','no-focus','no-site','excluded','locked','checking'] as const;
export type Activity=typeof activities[number];
export const REPORT_PROTOCOL=8;
export type FocusSessionView = Omit<FocusSession,'list'> & {listCount:number};
export type FocusReport = {badge:boolean; sound:boolean; autoOpen:boolean; session:FocusSessionView|null; slip:FocusSlip|null; completion:FocusCompletion|null};
export type Report = {
  workerProtocol:typeof REPORT_PROTOCOL;
  status:State['status']; zone:string; idle:number; audio:boolean; exclusions:string[];
  today:string; dates:string[]; focusDates:string[]; day:Day|null; revision:number; generation:number;
  comparison:{from:number;to:number;delta:number}|null;
  activity:Activity|null; retention:Retention; archiveStart:string|null; archiveDates:string[]; theme:Theme; voice:Voice; siteHumor:boolean;
  alerts:boolean;badge:boolean;gentle:boolean;reachedSite:string|null;guardProblem:boolean;reminderEnabled:boolean; reminderMinute:number; reminderAvailable:boolean; reminderPending:string|null;
  focus:FocusReport; valuationEnabled:boolean;
  reflection:string|null; focusReflections:FocusReflectionEntry[]; reflectionDates:string[]; diagnosticDates?:string[];
  periodDays:Day[]; previousDays:Day[]; cutoff:number; recapReady:boolean; recovery:RecoveredReceipt|null;
};
export type Numbers = {
  date:string; end?:string; cutoff:number; partial:boolean; total:number; opens:number; closes:number;
  siteCount:number; visits:number; longest:number; character?:CharacterId;
};
export type Response = {ok:true; directory?:Directory; slip?:Slip; report?:Report; numbers?:Numbers; focusList?:string[]; chime?:boolean; valuation?:ValuationConfig|null; diagnostics?:DiagnosticReport; updatePending?:true} | {ok:false;error:'interrupted'|'worker-unavailable'|'stop-failed'|'invalid'|'clock'|'stale'|'quota'|'limit'|'reminder-permission'|'reminder-failed'};
const uuidOk=(u:unknown)=>typeof u==='string'&&/^[a-f0-9-]{36}$/.test(u);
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
  const key=()=>typeof c.key==='string'&&exclusionKey(c.key)===c.key;
  switch(c.kind){
    case 'sites':return exact('key')&&(c.key===''||key());
    case 'rule':return exact('key','generation','date','minutes','mode','ask','confirm')&&key()&&dateOk(c.date)&&nonnegative(c.generation)&&
      validMinutes(c.minutes,0)&&modes.some(m=>m===c.mode)&&typeof c.ask==='boolean'&&typeof c.confirm==='boolean';
    case 'diagnosticsSet':case 'alerts':case 'badgePreference':return exact('enabled')&&typeof c.enabled==='boolean';
    case 'diagnosticsRead':case 'diagnosticsClear':case 'slip':return exact();
    case 'answer':return exact('id','minutes')&&typeof c.id==='string'&&/^[a-f0-9-]{36}$/.test(c.id)&&(c.minutes===null||validMinutes(c.minutes,0));
    case 'read':return exact()||exact('date')&&dateOk(c.date)||exact('date','week')&&mondayOk(c.date)&&c.week===true;
    case 'start':return (exact('idle','audio','exclusions')||exact('idle','audio','exclusions','retention','archive')&&retentionOk(c.retention)&&typeof c.archive==='boolean')&&idleOk(c.idle)&&typeof c.audio==='boolean'&&Array.isArray(c.exclusions)&&c.exclusions.length<=500&&c.exclusions.every(k=>typeof k==='string'&&k.length<=253);
    case 'pause':case 'resume':case 'reset':case 'popupClosed':return exact();
    case 'open':return exact()||exact('page')&&['settings','overview','receipt','weekly','focus'].includes(String(c.page));
    case 'include':case 'exclude':return exact('key')&&typeof c.key==='string'&&c.key.length<=253;
    case 'estimate':return exact('idle','audio')&&idleOk(c.idle)&&typeof c.audio==='boolean';
    case 'retention':return exact('days')&&retentionOk(c.days);
    case 'archive':return exact('enabled')&&typeof c.enabled==='boolean';
    case 'receiptViewed':return exact('date')&&dateOk(c.date);
    case 'reminder':return exact('enabled','minute')&&typeof c.enabled==='boolean'&&validReminderMinute(c.minute);
    case 'preferences':return exact('theme','voice','siteHumor')&&themeOk(c.theme)&&voiceOk(c.voice)&&typeof c.siteHumor==='boolean';
    case 'delete':return exact('date')&&dateOk(c.date);
    case 'export':return (exact('date','generation')||exact('date','generation','week')||exact('date','generation','includeCharacter')||exact('date','generation','week','includeCharacter'))&&dateOk(c.date)&&Number.isSafeInteger(c.generation)&&(!Object.hasOwn(c,'week')||c.week===true&&mondayOk(c.date))&&(!Object.hasOwn(c,'includeCharacter')||c.includeCharacter===true);
    case 'focusStart':return (exact('focusMinutes','breakMinutes','policy','list')||exact('focusMinutes','breakMinutes','policy','list','intention')&&typeof c.intention==='string'&&normalizeSingleLine(c.intention,FOCUS_INTENTION_MAX)!==undefined)&&
      validFocusMinutes(c.focusMinutes)&&validBreakMinutes(c.breakMinutes)&&
      focusPolicies.some(p=>p===c.policy)&&Array.isArray(c.list)&&c.list.length<=500&&c.list.every(k=>typeof k==='string'&&k.length<=253)&&
      (c.policy==='timer'||c.list.length>0);
    case 'focusPause':case 'focusResume':case 'focusFinish':case 'focusCancel':case 'focusBreak':case 'focusDismiss':case 'focusAcknowledge':case 'focusViewed':case 'focusList':case 'valuationRead':return exact();
    case 'focusChime':return exact('id')&&uuidOk(c.id);
    case 'focusPreferences':return (exact('badge','sound')||exact('badge','sound','autoOpen')&&typeof c.autoOpen==='boolean')&&typeof c.badge==='boolean'&&typeof c.sound==='boolean';
    case 'reflectionSet':return exact('date','text')&&dateOk(c.date)&&typeof c.text==='string'&&normalizeMultiline(c.text,DAILY_REFLECTION_MAX)!==undefined;
    case 'focusReflect':return exact('slipId','text')&&uuidOk(c.slipId)&&typeof c.text==='string'&&normalizeMultiline(c.text,FOCUS_REFLECTION_MAX)!==undefined;
    case 'focusReflectionSet':return exact('date','id','text')&&dateOk(c.date)&&uuidOk(c.id)&&typeof c.text==='string'&&normalizeMultiline(c.text,FOCUS_REFLECTION_MAX)!==undefined;
    case 'siteNoteSet':return exact('key','text')&&key()&&typeof c.text==='string'&&normalizeSingleLine(c.text,SITE_NOTE_MAX)!==undefined;
    case 'valuationSet':{
      if(!exact('config'))return false;
      if(c.config===null)return true;
      const v=c.config as Record<string,unknown>;
      if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==2||!Object.hasOwn(CURRENCIES,String(v.currency))||typeof v.minorRate!=='string'||!/^[1-9]\d{0,10}$/.test(v.minorRate))return false;
      const digits=CURRENCIES[v.currency as keyof typeof CURRENCIES].digits;
      return BigInt(v.minorRate)<=1_000_000n*10n**BigInt(digits);
    }
    default:return false;
  }
}

const nonnegative=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0;
export function validResponse(value:unknown):value is Response {
  if(!value||typeof value!=='object')return false;
  const r=value as Record<string,unknown>;
  if(r.ok===false)return ['interrupted','worker-unavailable','stop-failed','invalid','clock','stale','quota','limit','reminder-permission','reminder-failed'].includes(String(r.error));
  if(r.ok!==true)return false;
  if(r.diagnostics!==undefined&&!validDiagnosticReport(r.diagnostics))return false;
  if(r.directory!==undefined){
    const d=r.directory as Directory;
    if(!d||!dateOk(d.date)||!nonnegative(d.generation)||typeof d.partial!=='boolean'||!Array.isArray(d.sites)||
      !d.sites.every(row=>row&&typeof row.key==='string'&&exclusionKey(row.key)===row.key&&modes.includes(row.mode)&&validMinutes(row.minutes,0)&&typeof row.ask==='boolean'&&nonnegative(row.used)&&nonnegative(row.limit)&&
        (row.note===null||typeof row.note==='string'&&normalizeSingleLine(row.note,SITE_NOTE_MAX)===row.note)))return false;
  }
  if(r.slip!==undefined){
    const a=r.slip as Slip;
    if(!a||typeof a.key!=='string'||exclusionKey(a.key)!==a.key||typeof a.id!=='string'||!['Strict','Mindful','entry','expiry','Focus'].includes(a.action)||
      ![a.used,a.limit,a.intended,a.consumed,a.grants,a.minutes].every(nonnegative)||!themeOk(a.theme)||!voiceOk(a.voice)||!dateOk(a.reset)||typeof a.zone!=='string'||typeof a.inline!=='boolean'||
      (a.focusElapsed!==undefined&&!nonnegative(a.focusElapsed))||
      (a.focusRemaining!==undefined&&a.focusRemaining!==null&&!nonnegative(a.focusRemaining))||
      (a.focusMode!==undefined&&!['timed','open'].includes(a.focusMode)))return false;
  }
  if(r.numbers!==undefined){
    const n=r.numbers as Partial<Numbers>|null;
    if(!n||!dateOk(n.date)||n.end!==undefined&&!dateOk(n.end)||typeof n.partial!=='boolean'||(n.character!==undefined&&!Object.hasOwn(characters,n.character))||![n.cutoff,n.total,n.opens,n.closes,n.siteCount,n.visits,n.longest].every(nonnegative))return false;
  }
  if(r.focusList!==undefined){
    if(!Array.isArray(r.focusList)||r.focusList.length>500||!r.focusList.every(k=>typeof k==='string'&&exclusionKey(k)===k))return false;
  }
  if(r.chime!==undefined&&typeof r.chime!=='boolean')return false;
  if(r.valuation!==undefined&&r.valuation!==null){
    const v=r.valuation as Record<string,unknown>;
    if(!v||typeof v!=='object'||!Object.hasOwn(CURRENCIES,String(v.currency))||typeof v.minorRate!=='string'||!/^[1-9]\d{0,10}$/.test(v.minorRate))return false;
  }
  if(r.report!==undefined){
    const p=r.report as Partial<Report>|null;
    if(!p||p.workerProtocol!==REPORT_PROTOCOL||!(p.recovery===null||validRecovery(p.recovery))||!['off','on','paused'].includes(String(p.status))||typeof p.zone!=='string'||!idleOk(p.idle)||
      typeof p.audio!=='boolean'||!dateOk(p.today)||!Array.isArray(p.dates)||!p.dates.every(dateOk)||
      !Array.isArray(p.focusDates)||!p.focusDates.every(dateOk)||
      !Array.isArray(p.exclusions)||!p.exclusions.every(k=>typeof k==='string')||
      !retentionOk(p.retention)||!(p.archiveStart===null||dateOk(p.archiveStart))||!Array.isArray(p.archiveDates)||!p.archiveDates.every(dateOk)||!themeOk(p.theme)||!voiceOk(p.voice)||typeof p.siteHumor!=='boolean'||
      !Array.isArray(p.periodDays)||!Array.isArray(p.previousDays)||![...p.periodDays,...p.previousDays].every(d=>d&&validDay(d,d.date))||!nonnegative(p.cutoff)||Number(p.cutoff)>96||typeof p.recapReady!=='boolean'||
      ![p.gentle,p.alerts,p.badge,p.guardProblem].every(v=>typeof v==='boolean')||
      !(p.reachedSite===null||typeof p.reachedSite==='string'&&exclusionKey(p.reachedSite)===p.reachedSite)||
      typeof p.reminderEnabled!=='boolean'||!validReminderMinute(p.reminderMinute)||typeof p.reminderAvailable!=='boolean'||!(p.reminderPending===null||dateOk(p.reminderPending))||
      !p.focus||typeof p.focus!=='object'||typeof p.focus.badge!=='boolean'||typeof p.focus.sound!=='boolean'||typeof p.focus.autoOpen!=='boolean'||
      !(p.focus.session===null||typeof p.focus.session==='object'&&p.focus.session!==null&&(p.focus.session.intention===null||typeof p.focus.session.intention==='string'&&normalizeSingleLine(p.focus.session.intention,FOCUS_INTENTION_MAX)===p.focus.session.intention))||
      !(p.focus.slip===null||typeof p.focus.slip==='object'&&p.focus.slip!==null&&(p.focus.slip.intention===null||typeof p.focus.slip.intention==='string'&&normalizeSingleLine(p.focus.slip.intention,FOCUS_INTENTION_MAX)===p.focus.slip.intention)&&(p.focus.slip.reflection===null||typeof p.focus.slip.reflection==='string'&&normalizeMultiline(p.focus.slip.reflection,FOCUS_REFLECTION_MAX)===p.focus.slip.reflection))||
      !(p.reflection===null||typeof p.reflection==='string'&&normalizeMultiline(p.reflection,DAILY_REFLECTION_MAX)===p.reflection)||
      !Array.isArray(p.focusReflections)||p.focusReflections.length>FOCUS_REFLECTIONS_PER_DAY_MAX||!p.focusReflections.every(validFocusReflectionEntry)||
      !Array.isArray(p.reflectionDates)||p.reflectionDates.length>365||!p.reflectionDates.every(dateOk)||
      (p.diagnosticDates!==undefined&&(!Array.isArray(p.diagnosticDates)||p.diagnosticDates.length>7||!p.diagnosticDates.every(dateOk)))||
      typeof p.valuationEnabled!=='boolean'||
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

// Older workers may survive an unpacked extension reload. Adapt only a complete,
// valid earlier receipt report for read-only display; never accept its mutations
// as the current reminder protocol.
export function previousReminderResponse(value:unknown):Report|null{
  if(!value||typeof value!=='object')return null;
  const response=value as Record<string,unknown>;
  const report=response.report;
  if(response.ok!==true||!report||typeof report!=='object')return null;
  const prior=report as Record<string,unknown>;
  if(Object.hasOwn(prior,'workerProtocol')&&![2,3,4,5,6,7].includes(Number(prior.workerProtocol)))return null;
  const recovery=prior.workerProtocol===3||prior.workerProtocol===4||prior.workerProtocol===5||prior.workerProtocol===6||prior.workerProtocol===7?prior.recovery:null;
  const rawFocus=prior.focus&&typeof prior.focus==='object'?prior.focus as Record<string,unknown>:{badge:true,sound:false,autoOpen:true,session:null,slip:null,completion:null};
  const rawSession=rawFocus.session&&typeof rawFocus.session==='object'?{intention:null,...rawFocus.session as Record<string,unknown>}:null;
  const rawSlip=rawFocus.slip&&typeof rawFocus.slip==='object'?{intention:null,reflection:null,...rawFocus.slip as Record<string,unknown>}:null;
  const focus={autoOpen:true,completion:null,...rawFocus,session:rawSession,slip:rawSlip};
  const adapted={...response,report:{reminderPending:null,focusDates:[],valuationEnabled:false,reflection:null,focusReflections:[],reflectionDates:[],...prior,recovery,focus,workerProtocol:REPORT_PROTOCOL}};
  return validResponse(adapted)&&adapted.ok?adapted.report??null:null;
}
