// Bounded, site-free aggregates stored inside the authenticated control record.
export const DIAGNOSTIC_BUILD = '0.6.1';
export const DIAGNOSTIC_DAYS = 7;
export const DIAGNOSTIC_BUDGET = 32 * 1024;
export const creditedReasons = ['ACTIVE', 'SOUND_ONLY'] as const;
export const excludedReasons = ['IDLE_NO_AUDIO', 'AUDIO_DISABLED', 'TAB_MUTED', 'AUDIO_NOT_SUSTAINED', 'NO_FOREGROUND', 'UNSUPPORTED_WINDOW', 'NO_SITE', 'EXCLUDED', 'LOCKED'] as const;
export const unverifiedReasons = ['AUDIO_STATE_UNKNOWN', 'AUDIO_UNCONFIRMED', 'UNSTABLE_OBSERVATION', 'UNEXPLAINED_TRANSITION', 'SAMPLE_TIMEOUT', 'SAMPLE_FAILED', 'GAP_EXCEEDED', 'CLOCK_DISCONTINUITY', 'OBSERVATION_LATENCY', 'NO_ANCHOR'] as const;
export const intervalReasons = [...creditedReasons, ...excludedReasons, ...unverifiedReasons] as const;
export const incidentReasons = ['AUDIO_CONFIRMED', 'AUDIO_QUALIFICATION_FAILED', 'UNSTABLE_OBSERVATION', 'SAMPLE_TIMEOUT', 'SAMPLE_FAILED', 'CHECKPOINT', 'RETRY_RECOVERED', 'SESSION_CHANGED', 'CLOCK_DISCONTINUITY'] as const;
export type IntervalReason = typeof intervalReasons[number];
export type IncidentReason = typeof incidentReasons[number];
type Aggregate = {count:number; ms:number; maxMs:number};
type Metrics<K extends string> = Partial<Record<K,Aggregate>>;
export type DiagnosticDay = {intervals:Metrics<IntervalReason>; incidents:Metrics<IncidentReason>};
export type Diagnostics = {
  // since is a collection boundary, not a log of browsing events.
  since:number; prior:IntervalReason|null; days:Record<string,DiagnosticDay>;
};
export type DiagnosticReport = {build:typeof DIAGNOSTIC_BUILD; enabled:boolean; settings:{idleSeconds:number;soundEnabled:boolean}; days:Record<string,DiagnosticDay>};

export function newDiagnostics(since:number):Diagnostics {
  return {since,prior:null,days:{}};
}
export function diagnosticReport(diagnostics:Diagnostics|undefined,idleSeconds:number,soundEnabled:boolean):DiagnosticReport {
  return {build:DIAGNOSTIC_BUILD,enabled:!!diagnostics,settings:{idleSeconds,soundEnabled},days:diagnostics?.days??{}};
}
// Export includes a stable legend so consumers can separate interval categories
// and distinguish overlapping incident timing from browsing durations.
export function diagnosticExport(report:DiagnosticReport){
  return {
    format:1, ...report, units:'milliseconds',
    reasonGroups:{credited:creditedReasons,intentionallyUncredited:excludedReasons,unverified:unverifiedReasons,incidents:incidentReasons},
  };
}
export function pruneDiagnostics(diagnostics:Diagnostics|undefined,first:string,today:string){
  let changed=false;
  if(diagnostics)for(const date of Object.keys(diagnostics.days)){
    if(date<first||date>today){delete diagnostics.days[date];changed=true;}
  }
  return changed;
}
function dayFor(diagnostics:Diagnostics,date:string){
  const day=diagnostics.days[date]??(diagnostics.days[date]={intervals:{},incidents:{}});
  for(const oldest of Object.keys(diagnostics.days).sort().slice(0,-DIAGNOSTIC_DAYS))delete diagnostics.days[oldest];
  return day;
}
function increment<K extends string>(metrics:Metrics<K>,reason:K,ms:number){
  const aggregate=metrics[reason]??(metrics[reason]={count:0,ms:0,maxMs:0});
  aggregate.count=Math.min(Number.MAX_SAFE_INTEGER,aggregate.count+1);
  aggregate.ms=Math.min(Number.MAX_SAFE_INTEGER,aggregate.ms+ms);
  aggregate.maxMs=Math.max(aggregate.maxMs,ms);
}
export function addDiagnosticInterval(diagnostics:Diagnostics,date:string,reason:IntervalReason,ms:number){
  if(Number.isSafeInteger(ms)&&ms>0)increment(dayFor(diagnostics,date).intervals,reason,ms);
}
export function addDiagnosticIncident(diagnostics:Diagnostics,date:string,reason:IncidentReason,ms=0){
  if(Number.isSafeInteger(ms)&&ms>=0)increment(dayFor(diagnostics,date).incidents,reason,ms);
}
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x:Record<string,unknown>,names:string[])=>Object.keys(x).length===names.length&&names.every(n=>Object.hasOwn(x,n));
const integer=(x:unknown):x is number=>Number.isSafeInteger(x)&&Number(x)>=0;
function validMetrics(x:unknown,reasons:readonly string[]){
  return record(x)&&Object.entries(x).every(([reason,value])=>reasons.includes(reason)&&record(value)&&exact(value,['count','ms','maxMs'])&&
    integer(value.count)&&value.count>0&&integer(value.ms)&&integer(value.maxMs)&&value.maxMs<=value.ms);
}
function validDays(x:unknown){
  return record(x)&&Object.keys(x).length<=DIAGNOSTIC_DAYS&&Object.entries(x).every(([date,day])=>
    /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&
    record(day)&&exact(day,['intervals','incidents'])&&validMetrics(day.intervals,intervalReasons)&&validMetrics(day.incidents,incidentReasons));
}
export function validDiagnostics(x:unknown):x is Diagnostics{
  return record(x)&&exact(x,['since','prior','days'])&&integer(x.since)&&(x.prior===null||intervalReasons.includes(x.prior as IntervalReason))&&
    validDays(x.days)&&JSON.stringify(x).length<=DIAGNOSTIC_BUDGET;
}
export function validDiagnosticReport(x:unknown):x is DiagnosticReport{
  return record(x)&&exact(x,['build','enabled','settings','days'])&&x.build===DIAGNOSTIC_BUILD&&typeof x.enabled==='boolean'&&record(x.settings)&&exact(x.settings,['idleSeconds','soundEnabled'])&&[60,180,300,600].includes(Number(x.settings.idleSeconds))&&typeof x.settings.idleSeconds==='number'&&typeof x.settings.soundEnabled==='boolean'&&validDays(x.days)&&
    (x.enabled||Object.keys(x.days as object).length===0)&&JSON.stringify(x).length<=DIAGNOSTIC_BUDGET;
}
