import { DIAGNOSTIC_DAYS, pruneDiagnostics, validDiagnostics } from './diagnostics';
import { modes, validMinutes, MINUTE } from './policy';
import { focusPolicies, initialFocus } from './focus';
import { canonicalSite, RULES } from './site';
import { addDates, initial, prune, total, type Day, type Days, type State } from './core';
import { summarize, type DailySummary } from './summary';
import { validRecovery, type RecoveredReceipt } from './recovery';
import {
  DAILY_REFLECTION_MAX,
  FOCUS_INTENTION_MAX,
  FOCUS_REFLECTION_MAX,
  FOCUS_REFLECTIONS_PER_DAY_MAX,
  SITE_NOTE_MAX,
  SITE_NOTES_MAX,
  normalizeMultiline,
  normalizeSingleLine,
  type DailyReflectionRecord,
  type FocusReflectionEntry,
  type SiteNotesRecord,
} from './reflections';

const DB_VERSION=1;
type Sealed={iv:Uint8Array<ArrayBuffer>;bytes:ArrayBuffer};
type Snapshot={revision:number;key:CryptoKey;state:State;pending?:Record<string,DailySummary>;today?:string;maintenanceChanged?:boolean;recovery?:RecoveredReceipt;loadedRecovery?:RecoveredReceipt;loadedDays?:Map<string,string>;pendingReflections?:Record<string,DailyReflectionRecord|null>;pendingSiteNotes?:SiteNotesRecord|null};
type Meta={schema:1;revision:number};
export class StaleRevision extends Error {}
const integer=(value:unknown):value is number=>Number.isSafeInteger(value)&&Number(value)>=0;
const date=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
  Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value);
const site=(value:unknown):value is string=>typeof value==='string'&&canonicalSite('https://'+value)===value;
function record(value:unknown): value is Record<string,unknown>{
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype&&
    !['__proto__','constructor','prototype'].some(k=>Object.hasOwn(value,k));
}
function keys(value:Record<string,unknown>,expected:string){
  return Object.keys(value).sort().join(' ')===expected.split(' ').sort().join(' ');
}
const schema2Keys='schema rules consent status zone idle audio exclusions version generation nonce watermark cursor recent refs retention archiveStart summaryRefs theme voice siteHumor';
export function validFeatures(f:unknown,excluded:string[]){
  if(!record(f)||!keys(f,'version alerts badge reminderPending legacyReminderCleanup date rules pending helpers')||f.version!==4||
    typeof f.alerts!=='boolean'||typeof f.badge!=='boolean'||typeof f.legacyReminderCleanup!=='boolean'||!(f.reminderPending===null||date(f.reminderPending))||!(f.date===null||date(f.date))||
    !record(f.rules)||Object.keys(f.rules).length>500||!record(f.helpers)||Object.keys(f.helpers).length>500||
    !Object.entries(f.helpers).every(([w,t])=>/^\d+$/.test(w)&&integer(t)))return false;
  let gentle=false;
  for(const [k,r] of Object.entries(f.rules)){
    if(!site(k)||excluded.includes(k)||!record(r)||!keys(r,'revision minutes mode ask limit noticed choice')||
      !integer(r.revision)||!r.revision||!validMinutes(r.minutes,0)||!modes.some(m=>m===r.mode)||
      typeof r.ask!=='boolean'||!(r.ask||r.minutes)||typeof r.noticed!=='boolean'||!integer(r.limit)||
      r.limit<r.minutes*MINUTE||(r.mode!=='Mindful'||!r.minutes)&&r.limit!==r.minutes*MINUTE)return false;
    gentle ||= !!r.minutes&&r.mode==='Gentle';
    const c=r.choice;
    if(c!==null&&(!r.ask||!record(c)||!keys(c,'start duration last')||!integer(c.start)||!integer(c.last)||
      !integer(c.duration)||!validMinutes(c.duration/MINUTE,0)))return false;
  }
  if(f.alerts&&!gentle)return false;
  const b=f.pending;
  if(b===null)return true;
  if(!record(b)||!keys(b,'document id key window source revision action inline')||!(b.document===null||typeof b.document==='string'&&/^[a-f0-9-]{32,36}$/i.test(b.document))||!uuid(b.id)||!site(b.key)||
    !integer(b.window)||!integer(b.source)||typeof b.inline!=='boolean'||!['Strict','Mindful','entry','expiry','Focus'].some(a=>a===b.action))return false;
  if(b.action==='Focus')return integer(b.revision)&&b.revision>=1;
  const r=f.rules[b.key];
  return record(r)&&r.revision===b.revision;
}
function validNotes(d:Record<string,unknown>){
  if(typeof d.mixed!=='boolean'||!record(d.notes)||!record(d.sites))return false;
  for(const [k,n] of Object.entries(d.notes)){
    const item=d.sites[k];
    if(!record(item)||!record(n)||!keys(n,'frozen base evaluated changed reached grants used renewals added')||
      typeof n.frozen!=='boolean'||typeof n.changed!=='boolean'||typeof n.reached!=='boolean'||!integer(n.base)||!validMinutes(n.base/MINUTE,0)||
      !integer(n.evaluated)||n.evaluated>Number(item.ms)||!integer(n.grants)||!integer(n.used)||
      n.used>n.grants*5*MINUTE||n.used>n.evaluated||!integer(n.renewals)||!integer(n.added)||
      n.added%MINUTE||n.added<n.renewals*MINUTE||n.added>n.renewals*1440*MINUTE)return false;
  }
  return true;
}
function validValuation(v:unknown,consent:0|1){
  if(v===null)return true;
  if(!consent||!record(v)||!keys(v,'currency minorRate'))return false;
  if(!['INR','USD','EUR','JPY','KWD'].includes(String(v.currency))||typeof v.minorRate!=='string'||!/^[1-9]\d{0,10}$/.test(v.minorRate))return false;
  const digits=v.currency==='JPY'?0:v.currency==='KWD'?3:2;
  return BigInt(v.minorRate)<=1_000_000n*10n**BigInt(digits);
}
export function validFocus(f:unknown,excluded:string[],consent:0|1,status:string){
  if(!record(f)||!keys(f,'badge sound autoOpen session slip completion')||typeof f.badge!=='boolean'||typeof f.sound!=='boolean'||typeof f.autoOpen!=='boolean')return false;
  if(!consent&&(f.session!==null||f.slip!==null||f.completion!==null))return false;
  if(f.session!==null){
    const s=f.session;
    if(!record(s)||!keys(s,'id revision mode phase paused focusMs breakMs anchor elapsed breakElapsed deadline watermark policy list startedDate dates browsingMs audioMs opens blocks lastBlockedKey recordingAvailable attributionStopped partial intention')||
      !uuid(s.id)||!integer(s.revision)||!s.revision||!['timed','open'].includes(String(s.mode))||!['focus','break'].includes(String(s.phase))||
      typeof s.paused!=='boolean'||!integer(s.focusMs)||s.focusMs>1440*MINUTE||!integer(s.breakMs)||s.breakMs>120*MINUTE||
      (s.mode==='open'?s.focusMs!==0:s.focusMs<MINUTE)||
      !(s.anchor===null||integer(s.anchor))||!integer(s.elapsed)||!integer(s.breakElapsed)||
      !(s.deadline===null||integer(s.deadline))||!integer(s.watermark)||
      (s.paused?(s.anchor!==null||s.deadline!==null):(s.anchor===null||(s.phase==='focus'&&s.mode==='open'?s.deadline!==null:s.deadline===null||s.deadline<s.anchor)))||
      !focusPolicies.some(p=>p===s.policy)||!Array.isArray(s.list)||s.list.length>500||
      !s.list.every(k=>site(k)&&!excluded.includes(k))||
      (s.policy!=='timer'&&(!s.list.length||s.phase!=='focus'||status!=='on'))||
      !date(s.startedDate)||!Array.isArray(s.dates)||!s.dates.length||s.dates.length>400||!s.dates.every(date)||
      !integer(s.browsingMs)||!integer(s.audioMs)||s.audioMs>s.browsingMs||!integer(s.opens)||!integer(s.blocks)||
      !(s.lastBlockedKey===null||site(s.lastBlockedKey))||typeof s.recordingAvailable!=='boolean'||
      typeof s.attributionStopped!=='boolean'||typeof s.partial!=='boolean'||
      !(s.intention===null||typeof s.intention==='string'&&normalizeSingleLine(s.intention,FOCUS_INTENTION_MAX)===s.intention))return false;
  }
  if(f.slip!==null){
    const p=f.slip;
    if(!record(p)||!keys(p,'id finishedAt mode plannedMs elapsedMs early delayed browsingMs audioMs opens blocks partial breakMs breakUsed dates intention reflection')||
      !uuid(p.id)||!integer(p.finishedAt)||!['timed','open'].includes(String(p.mode))||!integer(p.plannedMs)||p.plannedMs>1440*MINUTE||
      !integer(p.elapsedMs)||typeof p.early!=='boolean'||typeof p.delayed!=='boolean'||
      (p.browsingMs===null?(p.audioMs!==null||p.opens!==null):( !integer(p.browsingMs)||!integer(p.audioMs)||p.audioMs>p.browsingMs||!integer(p.opens)))||
      !integer(p.blocks)||typeof p.partial!=='boolean'||!integer(p.breakMs)||p.breakMs>120*MINUTE||typeof p.breakUsed!=='boolean'||
      !Array.isArray(p.dates)||!p.dates.length||p.dates.length>400||!p.dates.every(date)||
      !(p.intention===null||typeof p.intention==='string'&&normalizeSingleLine(p.intention,FOCUS_INTENTION_MAX)===p.intention)||
      !(p.reflection===null||typeof p.reflection==='string'&&normalizeMultiline(p.reflection,FOCUS_REFLECTION_MAX)===p.reflection))return false;
  }
  if(f.completion!==null){
    if(f.session!==null)return false;
    const c=f.completion;
    if(!record(c)||!keys(c,'id phase finishedAt delayed popupAttempted chimePending dates')||
      !uuid(c.id)||!['focus','break'].includes(String(c.phase))||!integer(c.finishedAt)||
      typeof c.delayed!=='boolean'||typeof c.popupAttempted!=='boolean'||typeof c.chimePending!=='boolean'||
      !Array.isArray(c.dates)||!c.dates.length||c.dates.length>400||!c.dates.every(date))return false;
  }
  return true;
}
export function validFocusReflectionEntry(e:unknown):e is FocusReflectionEntry{
  return record(e)&&keys(e,'id finishedAt mode plannedMs elapsedMs intention reflection')&&
    uuid(e.id)&&integer(e.finishedAt)&&(e.mode==='timed'||e.mode==='open')&&
    integer(e.plannedMs)&&e.plannedMs<=1440*MINUTE&&(e.mode==='open'?e.plannedMs===0:e.plannedMs>=MINUTE)&&
    integer(e.elapsedMs)&&
    (e.intention===null||typeof e.intention==='string'&&normalizeSingleLine(e.intention,FOCUS_INTENTION_MAX)===e.intention)&&
    typeof e.reflection==='string'&&normalizeMultiline(e.reflection,FOCUS_REFLECTION_MAX)===e.reflection;
}
export function validDailyReflection(value:unknown,expected:string):value is DailyReflectionRecord{
  if(!record(value)||!keys(value,'version date text focus')||value.version!==1||value.date!==expected||!date(value.date))return false;
  if(!(value.text===null||typeof value.text==='string'&&normalizeMultiline(value.text,DAILY_REFLECTION_MAX)===value.text))return false;
  if(!Array.isArray(value.focus)||value.focus.length>FOCUS_REFLECTIONS_PER_DAY_MAX)return false;
  if(value.text===null&&value.focus.length===0)return false;
  const seen=new Set<string>();
  for(const e of value.focus){
    if(!validFocusReflectionEntry(e)||seen.has(e.id))return false;
    seen.add(e.id);
  }
  return true;
}
export function validSiteNotes(value:unknown):value is SiteNotesRecord{
  if(!record(value)||!keys(value,'version notes')||value.version!==1||!record(value.notes))return false;
  const entries=Object.entries(value.notes);
  return entries.length>0&&entries.length<=SITE_NOTES_MAX&&
    entries.every(([k,v])=>site(k)&&typeof v==='string'&&normalizeSingleLine(v,SITE_NOTE_MAX)===v);
}
function validState(s:unknown):s is State{
  if(!record(s)||!keys(s,schema2Keys+' reminder features focus valuation reflectionRefs hasSiteNotes'+(Object.hasOwn(s,'diagnostics')?' diagnostics':'')))return false;
  if(!record(s.reminder)||!keys(s.reminder,'enabled minute lastDate')||typeof s.reminder.enabled!=='boolean'||!integer(s.reminder.minute)||s.reminder.minute>=1440||!(s.reminder.lastDate===null||date(s.reminder.lastDate)))return false;
  if(s.schema!==6||![7,30,90,365].includes(s.retention as number)||
    !(s.archiveStart===null||date(s.archiveStart))||!record(s.summaryRefs)||Object.keys(s.summaryRefs).length>400||
    !Object.entries(s.summaryRefs).every(([d,id])=>date(d)&&typeof s.archiveStart==='string'&&d>=s.archiveStart&&uuid(id))||
    !['system','light','dark'].includes(s.theme as string)||!['funny','wholesome','minimal','off'].includes(s.voice as string)||typeof s.siteHumor!=='boolean'||s.rules!==RULES||![0,1].includes(s.consent as number)||
    !['on','off','paused'].includes(s.status as string)||(s.status==='off'?s.consent!==0:s.consent!==1)||
    typeof s.zone!=='string'||s.zone.length>100||![60,180,300,600].includes(s.idle as number)||
    typeof s.audio!=='boolean'||!Array.isArray(s.exclusions)||s.exclusions.length>500||!s.exclusions.every(site)||
    !integer(s.version)||!integer(s.generation)||!integer(s.watermark)||typeof s.nonce!=='string'||
    (s.nonce!==''&&!uuid(s.nonce))||!record(s.refs)||Object.keys(s.refs).length>365||
    !Object.entries(s.refs).every(([d,id])=>date(d)&&uuid(id))||
    !record(s.reflectionRefs)||Object.keys(s.reflectionRefs).length>365||
    !Object.entries(s.reflectionRefs).every(([d,id])=>date(d)&&uuid(id))||
    typeof s.hasSiteNotes!=='boolean'||
    !Array.isArray(s.recent)||s.recent.length>4096||!s.recent.every(e=>record(e)&&keys(e,'key at')&&typeof e.key==='string'&&/^(open|close):\d+$/.test(e.key)&&integer(e.at)))return false;
  try{new Intl.DateTimeFormat('en',{timeZone:s.zone});}catch{return false;}
  if(!validFeatures(s.features,s.exclusions))return false;
  if(!validFocus(s.focus,s.exclusions,s.consent as 0|1,s.status as string))return false;
  if(!validValuation(s.valuation,s.consent as 0|1))return false;
  const f=s.features as State['features'];
  if(s.status!=='on'&&(f.pending||Object.values(f.rules).some(rule=>rule.choice)))return false;
  if(f.pending?.action==='Focus'){
    const fs=(s.focus as State['focus']).session;
    if(!fs||fs.phase!=='focus'||fs.paused||fs.policy==='timer'||fs.revision!==f.pending.revision)return false;
  }
  if(f.reminderPending!==null&&(s.status!=='on'||!s.reminder.enabled||!s.refs[f.reminderPending]||typeof s.reminder.lastDate!=='string'||f.reminderPending>s.reminder.lastDate))return false;
  if(!s.consent&&(f.alerts||f.badge||Object.keys(f.rules).length||Object.keys(s.reflectionRefs).length||s.hasSiteNotes))return false;
  if(Object.hasOwn(s,'diagnostics')&&(!s.consent||!validDiagnostics(s.diagnostics)))return false;
  const c=s.cursor;
  if(c===null)return true;
  if(s.status!=='on'||!record(c))return false;
  const hasGap=['gapDate','gapQuarter','gapMs'].every(k=>Object.hasOwn(c,k));
  const hasPending=Object.hasOwn(c,'pendingAudioSince');
  const expectedCursorKeys='end candidate mode soundSince date stretch visited coverageStart'+(hasGap?' gapDate gapQuarter gapMs':'')+(hasPending?' pendingAudioSince':'');
  if(!keys(c,expectedCursorKeys)||
    !integer(c.end)||!integer(c.coverageStart)||c.coverageStart>c.end||c.end>s.watermark||
    !integer(c.stretch)||!date(c.date)||typeof c.visited!=='boolean'||!['none','audio','active'].includes(c.mode as string)||
    !(c.soundSince===null||integer(c.soundSince)&&c.soundSince<=c.end)||
    (hasGap&&(!date(c.gapDate)||!integer(c.gapQuarter)||Number(c.gapQuarter)>=96||!integer(c.gapMs)))||
    (hasPending&&(c.mode!=='none'||c.soundSince===null||!integer(c.pendingAudioSince)||c.pendingAudioSince<c.coverageStart||c.pendingAudioSince>c.end)))return false;
  const a=c.candidate;
  return a===null?c.mode==='none':record(a)&&keys(a,'site tab window sound')&&site(a.site)&&integer(a.tab)&&integer(a.window)&&typeof a.sound==='boolean';
}
export function validDay(value:unknown,expected:string):value is Day{
  const base='date version sites buckets coverage opens closes audio longest partial cutoff';
  const optional=(v:Record<string,unknown>)=>{
    const k=Object.keys(v).filter(name=>!base.split(' ').includes(name));
    if(!k.every(name=>['mixed','notes','semantics'].includes(name)))return false;
    if(Object.hasOwn(v,'mixed')&&typeof v.mixed!=='boolean')return false;
    if(Object.hasOwn(v,'semantics')&&v.semantics!==2)return false;
    if(Object.hasOwn(v,'notes')&&!validNotes(v))return false;
    return base.split(' ').every(name=>Object.hasOwn(v,name));
  };
  if(!record(value)||!optional(value)||
    value.date!==expected||!date(value.date)||!integer(value.version)||!record(value.sites)||
    !Object.entries(value.sites).every(([k,s])=>site(k)&&record(s)&&keys(s,'ms visits')&&integer(s.ms)&&s.ms>0&&integer(s.visits)&&s.visits>0)||
    !Array.isArray(value.buckets)||value.buckets.length!==96||!value.buckets.every(integer)||
    !Array.isArray(value.coverage)||value.coverage.length!==96||!value.coverage.every(b=>typeof b==='boolean')||
    !integer(value.opens)||!integer(value.closes)||!integer(value.audio)||!integer(value.longest)||!integer(value.cutoff)||typeof value.partial!=='boolean')return false;
  const ms=total(value as Day);
  return Number.isSafeInteger(ms)&&ms===value.buckets.reduce((n,s)=>n+s,0)&&value.audio<=ms&&value.longest<=ms;
}
function validSummary(value:unknown,expected:string):value is DailySummary{
  return record(value)&&keys(value,'date version total opens closes visits siteCount longest blocks partial')&&
    value.date===expected&&date(value.date)&&[value.version,value.total,value.opens,value.closes,value.visits,value.siteCount,value.longest].every(integer)&&
    Array.isArray(value.blocks)&&value.blocks.length===6&&value.blocks.every(integer)&&value.blocks.reduce((n,x)=>n+x,0)===value.total&&
    Number(value.longest)<=Number(value.total)&&typeof value.partial==='boolean';
}
const request=<T>(r:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{
  r.onsuccess=()=>resolve(r.result);
  r.onerror=()=>reject(r.error?.name?new DOMException('Storage request failed',r.error.name):Error('Storage request failed'));
});
const complete=(tx:IDBTransaction)=>new Promise<void>((resolve,reject)=>{
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(tx.error?.name?new DOMException('Storage transaction aborted',tx.error.name):Error('Storage transaction aborted'));
  tx.onerror=()=>reject(tx.error?.name?new DOMException('Storage transaction failed',tx.error.name):Error('Storage transaction failed'));
});
const aad=(id:string)=>new TextEncoder().encode('InternetReceipt:1:'+id);
async function seal(key:CryptoKey,id:string,value:unknown):Promise<Sealed>{
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id),tagLength:128},key,new TextEncoder().encode(JSON.stringify(value)));
  return {iv,bytes};
}
async function unseal(key:CryptoKey,id:string,value:Sealed|undefined):Promise<unknown>{
  if(!value||!(value.iv instanceof Uint8Array)||value.iv.byteLength!==12||!(value.bytes instanceof ArrayBuffer))throw Error('Invalid sealed record');
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:value.iv,additionalData:aad(id),tagLength:128},key,value.bytes);
  return JSON.parse(new TextDecoder().decode(bytes));
}
export class Repository {
  private connection:Promise<IDBDatabase>|null=null;
  constructor(private readonly name='internetreceipt-private'){}
  private db(){
    if(!this.connection)this.connection=new Promise((resolve,reject)=>{
      const opening=indexedDB.open(this.name,DB_VERSION);
      let blocked=false;
      opening.onupgradeneeded=()=>{opening.result.createObjectStore('sealed');};
      opening.onblocked=()=>{blocked=true;this.connection=null;reject(Error('Storage upgrade blocked'));};
      opening.onerror=()=>{this.connection=null;reject(Error('Storage unavailable'));};
      opening.onsuccess=()=>{
        if(blocked){opening.result.close();this.connection=null;return;}
        opening.result.onversionchange=()=>{opening.result.close();this.connection=null;};
        resolve(opening.result);
      };
    });
    return this.connection;
  }
  async read(includeRecovery=true,createKey=true):Promise<Snapshot>{
    const db=await this.db();
    const tx=db.transaction('sealed','readonly');
    const done=complete(tx),store=tx.objectStore('sealed');
    const [meta,key,control,recovered]=await Promise.all([
      request<Meta|undefined>(store.get('meta')),request<CryptoKey|undefined>(store.get('key')),
      request<Sealed|undefined>(store.get('control')),
      includeRecovery?request<Sealed|undefined>(store.get('recovery')):Promise.resolve(undefined),
    ]);
    if(!meta&&!key&&!control){
      const count=await request(store.count());
      await done;
      if(count===0){
        const newKey=createKey?await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']):(undefined as unknown as CryptoKey);
        return {revision:0,key:newKey,state:initial(),loadedDays:new Map()};
      }
      throw Error('Storage integrity failure');
    }
    await done;
    if(!meta||meta.schema!==1||!integer(meta.revision)||!key||key.extractable||key.algorithm.name!=='AES-GCM'||!control)throw Error('Storage integrity failure');
    let state=await unseal(key,'control',control);
    const legacy=record(state)&&state.schema===1&&keys(state,'schema rules consent status zone idle audio exclusions version generation nonce watermark cursor recent refs');
    const beforeReminder=record(state)&&state.schema===2&&keys(state,schema2Keys);
    const prior=record(state)&&state.schema===3&&keys(state,schema2Keys+' reminder');
    if(legacy)state={...initial(),...state as object,schema:4,voice:'off',siteHumor:false};
    else if(beforeReminder)state={...state as object,schema:4,features:initial().features,reminder:initial().reminder};
    else if(prior)state={...state as object,schema:4,features:{...initial().features,legacyReminderCleanup:true}};
    const priorFeatures=record(state)&&state.schema===4&&record(state.features)&&
      (state.features.version===1&&keys(state.features,'version guess alerts date rules pending helpers')||
       state.features.version===2&&keys(state.features,'version guess alerts badge date rules pending helpers')||
       state.features.version===3&&keys(state.features,'version alerts badge date rules pending helpers'));
    if(priorFeatures&&record(state)&&record(state.features)){
      const {guess,version,...features}=state.features;
      if(version!==3&&(typeof guess!=='boolean'||!state.consent&&guess))throw Error('Unsupported or invalid control');
      state={...state,features:{...features,version:4,reminderPending:null,legacyReminderCleanup:true,badge:version===1?state.consent===1:features.badge}};
    }
    // The initial private 0.5.7 build briefly used the same feature version
    // before adding the resumable legacy grant cleanup flag. Decode that exact
    // authenticated shape without discarding a pending reminder or any history.
    const earlyReminder=record(state)&&state.schema===4&&record(state.features)&&state.features.version===4&&keys(state.features,'version alerts badge reminderPending date rules pending helpers');
    if(earlyReminder&&record(state)&&record(state.features))state={...state,features:{...state.features,legacyReminderCleanup:true}};
    const wasV4=record(state)&&state.schema===4;
    if(wasV4)state={...state as object,schema:5,focus:initialFocus(),valuation:null};
    const earlyFocus=record(state)&&state.schema===5&&record(state.focus)&&keys(state.focus,'badge sound session slip');
    if(earlyFocus&&record(state)&&record(state.focus))state={...state,focus:{...state.focus,autoOpen:true,completion:null}};
    const wasV5=record(state)&&state.schema===5;
    if(wasV5&&record(state)){
      const focus=record(state.focus)?{
        ...state.focus,
        session:record(state.focus.session)?{...state.focus.session,intention:null}:state.focus.session,
        slip:record(state.focus.slip)?{...state.focus.slip,intention:null,reflection:null}:state.focus.slip,
      }:state.focus;
      state={...state,schema:6,focus,reflectionRefs:{},hasSiteNotes:false};
    }
    if(!validState(state))throw Error('Unsupported or invalid control');
    // Users without a previous badge setting receive the default after tracking consent.
    if(legacy||beforeReminder||prior)state.features.badge=state.consent===1;
    const snapshot:Snapshot={revision:meta.revision,key,state,loadedDays:new Map()};
    if(recovered!==undefined){
      const recovery=await unseal(key,'recovery',recovered);
      if(!state.consent||!validRecovery(recovery))throw Error('Invalid recovered receipt');
      snapshot.recovery=recovery;
      snapshot.loadedRecovery=recovery;
    }
    const legacyCursor=!!state.cursor&&state.cursor.gapMs===undefined;
    if(legacy||beforeReminder||prior||wasV4||legacyCursor){
      const days=state.cursor?await this.days(snapshot,[state.cursor.date]):{};
      for(const day of Object.values(days))day.partial=true;
      state.cursor=null;state.recent=[];state.generation++;
      await this.commit(snapshot,days,[]);
    }else if(priorFeatures||earlyReminder||earlyFocus||wasV5){
      // Presentation and additive schema migrations do not change the accounting cursor.
      await this.commit(snapshot,{},[]);
    }
    return snapshot;
  }
  async days(snapshot:Snapshot,dates:string[]):Promise<Days>{
    const ids=[...new Set(dates)].filter(d=>snapshot.state.refs[d]);
    if(ids.length===0)return {};
    const db=await this.db(),tx=db.transaction('sealed','readonly'),done=complete(tx),store=tx.objectStore('sealed');
    const [meta,records]=await Promise.all([request<Meta>(store.get('meta')),
      Promise.all(ids.map(d=>request<Sealed>(store.get(snapshot.state.refs[d]!)))),done]);
    if(meta.revision!==snapshot.revision)throw new StaleRevision('Stale revision');
    const result:Days={};
    snapshot.loadedDays??=new Map();
    await Promise.all(ids.map(async(d,i)=>{
      const value=await unseal(snapshot.key,'day:'+snapshot.state.refs[d],records[i] as Sealed);
      if(!validDay(value,d))throw Error('Invalid day');
      value.mixed??=value.partial||!value.coverage.every(Boolean);
      snapshot.loadedDays!.set(d,JSON.stringify(value));
      result[d]=value;
    }));
    return result;
  }
  async summaries(snapshot:Snapshot,dates:string[]):Promise<Record<string,DailySummary>>{
    const ids=[...new Set(dates)].filter(d=>snapshot.state.summaryRefs[d]);
    if(!ids.length)return {};
    const db=await this.db(),tx=db.transaction('sealed','readonly'),done=complete(tx),store=tx.objectStore('sealed');
    const [meta,records]=await Promise.all([request<Meta>(store.get('meta')),
      Promise.all(ids.map(d=>request<Sealed>(store.get(snapshot.state.summaryRefs[d]!)))),done]);
    if(meta.revision!==snapshot.revision)throw new StaleRevision('Stale revision');
    const result:Record<string,DailySummary>={};
    await Promise.all(ids.map(async(d,i)=>{
      const value=await unseal(snapshot.key,'summary:'+snapshot.state.summaryRefs[d],records[i] as Sealed);
      if(!validSummary(value,d))throw Error('Invalid summary');
      result[d]=value;
    }));
    return result;
  }
  async reflection(snapshot:Snapshot,targetDate:string):Promise<DailyReflectionRecord|null>{
    const id=snapshot.state.reflectionRefs[targetDate];
    if(!id)return null;
    const db=await this.db(),tx=db.transaction('sealed','readonly'),done=complete(tx),store=tx.objectStore('sealed');
    const [meta,sealed]=await Promise.all([request<Meta>(store.get('meta')),request<Sealed|undefined>(store.get(id)),done]);
    if(meta.revision!==snapshot.revision)throw new StaleRevision('Stale revision');
    const value=await unseal(snapshot.key,'reflection:'+id,sealed);
    if(!validDailyReflection(value,targetDate))throw Error('Invalid daily reflection');
    return value;
  }
  async siteNotes(snapshot:Snapshot):Promise<SiteNotesRecord|null>{
    if(!snapshot.state.hasSiteNotes)return null;
    const db=await this.db(),tx=db.transaction('sealed','readonly'),done=complete(tx),store=tx.objectStore('sealed');
    const [meta,sealed]=await Promise.all([request<Meta>(store.get('meta')),request<Sealed|undefined>(store.get('siteNotes')),done]);
    if(meta.revision!==snapshot.revision)throw new StaleRevision('Stale revision');
    const value=await unseal(snapshot.key,'siteNotes',sealed);
    if(!validSiteNotes(value))throw Error('Invalid site notes');
    return value;
  }
  async maintain(snapshot:Snapshot,today:string,now=Date.parse(today+'T12:00:00Z')){
    const s=snapshot.state,first=addDates(today,-399);
    snapshot.today=today;
    snapshot.pending??={};
    if(s.archiveStart){
      const dates=Object.keys(s.refs).filter(d=>d>=s.archiveStart!&&d>=first&&d<today&&!s.summaryRefs[d]);
      const days=await this.days(snapshot,dates);
      for(const d of Object.values(days))snapshot.pending[d.date]=summarize(d);
    }
    // Focus details live in encrypted control, so their expiry can change the
    // snapshot without removing a separate IndexedDB record.
    const firstDetail=addDates(today,1-s.retention);
    snapshot.maintenanceChanged||=[s.focus.session,s.focus.slip,s.focus.completion]
      .some(item=>item?.dates.some(date=>date<firstDetail));
    if(s.diagnostics&&pruneDiagnostics(s.diagnostics,addDates(today,1-DIAGNOSTIC_DAYS),today))snapshot.maintenanceChanged=true;
    const removed=prune(s,today,now);
    if(snapshot.recovery&&snapshot.recovery.date<addDates(today,1-s.retention)){
      delete snapshot.recovery;removed.push('recovery');
    }
    for(const [date,id] of Object.entries(s.summaryRefs))if(date<first){removed.push(id);delete s.summaryRefs[date];}
    return removed;
  }
  async commit(snapshot:Snapshot,days:Days,removed:string[],guard=()=>true){
    const {state,revision}=snapshot;
    const key=snapshot.key??(snapshot.key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']));
    const create=revision===0;
    const loadedDays=snapshot.loadedDays??(snapshot.loadedDays=new Map());
    const dirtyDays:{day:Day;json:string}[]=[];
    for(const day of Object.values(days)){
      if(!validDay(day,day.date))throw Error('Invalid day');
      state.refs[day.date]??=crypto.randomUUID();
      const json=JSON.stringify(day);
      if(json!==loadedDays.get(day.date))dirtyDays.push({day,json});
    }
    const pending=snapshot.pending??{};
    if(snapshot.today&&state.archiveStart){
      for(const {day} of dirtyDays)if(day.date>=state.archiveStart&&day.date>=addDates(snapshot.today,-399)&&day.date<snapshot.today)pending[day.date]=summarize(day);
    }
    const archived=await Promise.all(Object.values(pending).filter(d=>state.archiveStart&&d.date>=state.archiveStart).map(async d=>{
      if(!validSummary(d,d.date))throw Error('Invalid summary');
      const id=state.summaryRefs[d.date]??(state.summaryRefs[d.date]=crypto.randomUUID());
      return [id,await seal(key,'summary:'+id,d)] as const;
    }));
    const deletes=[...removed];
    const reflectionEntries:[string,Sealed][]=[];
    if(snapshot.pendingReflections){
      for(const [d,rec] of Object.entries(snapshot.pendingReflections)){
        if(!date(d))throw Error('Invalid reflection date');
        if(rec===null){
          const oldId=state.reflectionRefs[d];
          if(oldId){deletes.push(oldId);delete state.reflectionRefs[d];}
        }else{
          if(!validDailyReflection(rec,d))throw Error('Invalid daily reflection');
          const id=state.reflectionRefs[d]??(state.reflectionRefs[d]=crypto.randomUUID());
          reflectionEntries.push([id,await seal(key,'reflection:'+id,rec)]);
        }
      }
    }
    let sealedSiteNotes:Sealed|null=null;
    if(snapshot.pendingSiteNotes!==undefined){
      if(snapshot.pendingSiteNotes===null){
        state.hasSiteNotes=false;
        deletes.push('siteNotes');
      }else{
        if(!validSiteNotes(snapshot.pendingSiteNotes))throw Error('Invalid site notes');
        state.hasSiteNotes=true;
        sealedSiteNotes=await seal(key,'siteNotes',snapshot.pendingSiteNotes);
      }
    }
    if(!validState(state))throw Error('Invalid control');
    const entries=await Promise.all(dirtyDays.map(async({day})=>{
      const id=state.refs[day.date];return [id,await seal(key,'day:'+id,day)] as const;
    }));
    const recovery=snapshot.recovery;
    const recoveryChanged=!!recovery&&recovery!==snapshot.loadedRecovery;
    if(recoveryChanged&&(!state.consent||!validRecovery(recovery)))throw Error('Invalid recovered receipt');
    const sealedRecovery=recoveryChanged?await seal(key,'recovery',recovery):null;
    const control=await seal(key,'control',state);
    if(!guard())return false;
    const db=await this.db(),tx=db.transaction('sealed','readwrite'),done=complete(tx),store=tx.objectStore('sealed');
    // Schedule all writes inside the revision-read callback, without awaiting crypto in the transaction.
    const check=store.get('meta');
    let stale=false,cancelled=false;
    check.onsuccess=()=>{
      const current=check.result as Meta|undefined;
      if(!guard()){cancelled=true;tx.abort();return;}
      if(create?current!==undefined:current?.schema!==1||current.revision!==revision){stale=true;tx.abort();return;}
      if(create)store.put(key,'key');
      for(const id of deletes)store.delete(id);
      for(const [id,value] of [...entries,...archived,...reflectionEntries])store.put(value,id);
      if(sealedSiteNotes)store.put(sealedSiteNotes,'siteNotes');
      if(sealedRecovery)store.put(sealedRecovery,'recovery');
      store.put(control,'control');
      store.put({schema:1,revision:revision+1},'meta');
    };
    try{await done;}catch(error){
      if(cancelled)return false;
      if(stale)throw new StaleRevision('Stale revision');
      throw error;
    }
    snapshot.revision++;
    snapshot.pending={};snapshot.maintenanceChanged=false;
    delete snapshot.pendingReflections;delete snapshot.pendingSiteNotes;
    for(const {day,json} of dirtyDays)loadedDays.set(day.date,json);
    for(const date of [...loadedDays.keys()])if(!state.refs[date])loadedDays.delete(date);
    if(sealedRecovery)snapshot.loadedRecovery=recovery;
    if(deletes.includes('recovery'))delete snapshot.loadedRecovery;
    return true;
  }
  async reset(){
    if(this.connection){
      try{(await this.connection).close();}catch{/* Damaged or blocked storage can be deleted independently. */}
      this.connection=null;
    }
    await new Promise<void>((resolve,reject)=>{
      const deletion=indexedDB.deleteDatabase(this.name);
      deletion.onsuccess=()=>resolve();deletion.onerror=()=>reject(Error('Reset failed'));
      deletion.onblocked=()=>reject(Error('Reset blocked'));
    });
  }
}
