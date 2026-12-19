import { advance, clearVisits, credit, defaults, type Features, type Note } from './policy';
import {
  countFocusOpen,
  creditFocusSlice,
  expireFocusDates,
  initialFocus,
  markFocusPartialOnRecovery,
  type FocusState,
} from './focus';
import { RULES } from './site';
import { addDiagnosticIncident, addDiagnosticInterval, DIAGNOSTIC_DAYS, type Diagnostics, type IntervalReason, type IncidentReason } from './diagnostics';

export const MAX_GAP = 90_000;
export const QUARTER = 900_000;
export const QUARTER_GAP_TOLERANCE = 15_000;
export const COMPARISON_SEMANTICS = 2;
export type Idle = 'active' | 'idle' | 'locked';
export type Candidate = {site: string; tab: number; window: number; sound: boolean};
export type Hint =
  | {kind:'refresh' | 'focus' | 'idle' | 'uncertain'}
  | {kind:'tab'; tab:number; nav?:boolean; sound?:boolean}
  | {kind:'activate' | 'window'; window:number;tab?:number}
  | {kind:'life'; event:'open' | 'close'; tab:number; regular:boolean};
type Mode = 'active' | 'audio' | 'none';
export type Cursor = {
  end:number; candidate:Candidate | null; mode:Mode; soundSince:number | null;
  date:string; stretch:number; visited:boolean; coverageStart:number;
  gapDate?:string; gapQuarter?:number; gapMs?:number; pendingAudioSince?:number;
};
export type Day = {
  mixed?:boolean; semantics?:2; notes?:Record<string,Note>; date:string; version:number; sites:Record<string,{ms:number;visits:number}>;
  buckets:number[]; coverage:boolean[]; opens:number; closes:number;
  audio:number; longest:number; partial:boolean; cutoff:number;
};
export type Retention = 7|30|90|365;
export type Voice = 'funny'|'wholesome'|'minimal'|'off';
export type Theme = 'system'|'light'|'dark';
export type ReminderSettings = {enabled:boolean; minute:number; lastDate:string|null};
export type Preferences = {retention:Retention; archiveStart:string|null; theme:Theme; voice:Voice; siteHumor:boolean; reminder:ReminderSettings};
export type ValuationCurrency = 'INR' | 'USD' | 'EUR' | 'JPY' | 'KWD';
export type ValuationConfig = { currency: ValuationCurrency; minorRate: string };
export type State = Preferences & {
  schema:6; features:Features; focus:FocusState; valuation:ValuationConfig | null; rules:string; consent:0 | 1; status:'off' | 'on' | 'paused';
  zone:string; idle:number; audio:boolean; exclusions:string[];
  version:number; generation:number; nonce:string; watermark:number;
  cursor:Cursor | null; recent:{key:string;at:number}[];
  refs:Record<string,string>; summaryRefs:Record<string,string>;
  reflectionRefs:Record<string,string>; hasSiteNotes:boolean; diagnostics?:Diagnostics;
};
export type Days = Record<string,Day>;
export type Observation = {
  at:number; end:number; candidate:Candidate | null; idle:Idle; hint:Hint; nonce:string; diagnosticReason?:IntervalReason;
};
export function initial(zone='UTC'):State {
  return {schema:6,features:defaults(),focus:initialFocus(),valuation:null,reminder:{enabled:false,minute:1320,lastDate:null},retention:90,archiveStart:null,theme:'system',voice:'funny',siteHumor:true,summaryRefs:{},rules:RULES,consent:0,status:'off',zone,idle:180,audio:true,
    exclusions:[],version:1,generation:0,nonce:'',watermark:0,cursor:null,recent:[],refs:{},reflectionRefs:{},hasSiteNotes:false};
}
export function newDay(date:string,version:number):Day {
  return {date,version,semantics:COMPARISON_SEMANTICS,mixed:false,sites:{},buckets:Array(96).fill(0),coverage:Array(96).fill(false),
    opens:0,closes:0,audio:0,longest:0,partial:false,cutoff:0};
}
const formatters = new Map<string,Intl.DateTimeFormat>();
function civil(epoch:number,zone:string){
  let formatter=formatters.get(zone);
  if(!formatter){
    formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',
      year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
    formatters.set(zone,formatter);
  }
  const parts=Object.fromEntries(formatter.formatToParts(epoch).map(p=>[p.type,p.value]));
  const date=parts.year+'-'+parts.month+'-'+parts.day;
  const quarter=Number(parts.hour)*4+Math.floor(Number(parts.minute)/15);
  const msInQuarter=(Number(parts.minute)%15*60+Number(parts.second))*1000+epoch%1000;
  const offset=Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day),Number(parts.hour),Number(parts.minute),Number(parts.second))-Math.floor(epoch/1000)*1000;
  return {date,quarter,msInQuarter,offset};
}
export function dateAt(epoch:number,zone:string){return civil(epoch,zone).date;}
export function quarterAt(epoch:number,zone:string){return civil(epoch,zone).quarter;}
export function addDates(date:string,delta:number) {
  const utc=new Date(date+'T00:00:00Z');
  utc.setUTCDate(utc.getUTCDate()+delta);
  return utc.toISOString().slice(0,10);
}
// Resolve a local clock minute to the first matching instant; skip nonexistent DST minutes.
export function localMinuteEpoch(date:string,minute:number,zone:string):number|null {
  const wall=Date.parse(date+'T00:00:00Z')+minute*60000;
  const offsets=new Set([-36,0,36].map(hours=>civil(wall+hours*3600000,zone).offset));
  const matches=[...offsets].map(offset=>wall-offset).filter(epoch=>{
    const local=civil(epoch,zone);
    return local.date===date&&local.quarter*15+Math.floor(local.msInQuarter/60000)===minute;
  });
  return matches.length?Math.min(...matches):null;
}
export function split(start:number,end:number,zone:string){
  const slices:{date:string;quarter:number;ms:number;start:number;end:number;completeEnd:boolean}[]=[];
  while(start<end){
    const p=civil(start,zone);
    let boundary=start+QUARTER-p.msInQuarter;
    // Resolve offset changes that occur before the normal quarter boundary.
    if(civil(boundary-1,zone).offset!==p.offset){
      let low=start+1,high=boundary;
      while(low<high){
        const mid=Math.floor((low+high)/2);
        if(civil(mid,zone).offset===p.offset) low=mid+1;
        else high=mid;
      }
      boundary=low;
    }
    const next=Math.min(end,boundary);
    slices.push({date:p.date,quarter:p.quarter,ms:next-start,start,end:next,completeEnd:next===boundary});
    start=next;
  }
  return slices;
}
export function total(day:Day){return Object.values(day.sites).reduce((n,s)=>n+s.ms,0);}
export function prune(state:State,today:string,now=Date.parse(today+'T12:00:00Z')){
  const first=addDates(today,1-state.retention);
  const deleted:string[]=[];
  for(const [date,id] of Object.entries(state.refs)) if(date<first){
    deleted.push(id); delete state.refs[date];
    if(state.features.reminderPending===date)state.features.reminderPending=null;
  }
  for(const [date,id] of Object.entries(state.reflectionRefs)) if(date<first){
    deleted.push(id); delete state.reflectionRefs[date];
  }
  expireFocusDates(state.focus,first,now,state.zone);
  return deleted;
}
function dayFor(state:State,days:Days,date:string){
  const day=days[date]??(days[date]=newDay(date,state.version));
  if(day.version!==state.version||day.semantics!==COMPARISON_SEMANTICS){
    if(total(day)>0)day.mixed=true;
    day.version=state.version;
    day.semantics=COMPARISON_SEMANTICS;
    day.coverage.fill(false);
    day.partial=true;
  }
  return day;
}
function partial(state:State,days:Days,at:number){
  if(state.cursor){
    const d=dayFor(state,days,state.cursor.date);
    d.partial=true;
  }
  const day=days[dateAt(at,state.zone)];
  if(day) day.partial=true;
}
export function stop(state:State,days:Days){
  if(state.cursor) partial(state,days,state.cursor.end);
  state.cursor=null; state.recent=[]; state.generation++;
  if(state.diagnostics)state.diagnostics.prior=null;
}
export function resetSession(state:State,days:Days,nonce:string,at?:number){
  if(state.nonce===nonce)return false;
  if(state.cursor)partial(state,days,at??state.cursor.end);
  clearVisits(state.features);
  state.features.helpers={};
  markFocusPartialOnRecovery(state.focus);
  if(state.diagnostics)state.diagnostics.prior=null;
  state.cursor=null;
  state.recent=[];
  state.nonce=nonce;
  return true;
}
function same(a:Candidate|null,b:Candidate|null){
  return a===null ? b===null : b!==null && a.tab===b.tab && a.window===b.window && a.site===b.site;
}
function explainsOwner(h:Hint,old:Candidate|null,candidate:Candidate|null,idle:Idle){
  if(h.kind==='uncertain') return false;
  if(!old){
    if(!candidate) return true;
    return h.kind==='focus'||h.kind==='idle'||h.kind==='activate'||h.kind==='window'||(h.kind==='tab'&&!!h.nav);
  }
  if(!candidate){
    return (idle==='locked'&&h.kind==='idle') ||
      h.kind==='focus' ||
      (h.kind==='window'&&h.window===old.window) ||
      (h.kind==='life'&&h.event==='close'&&h.tab===old.tab) ||
      (h.kind==='activate'&&h.window===old.window) ||
      (h.kind==='tab'&&h.tab===old.tab&&!!h.nav);
  }
  if(candidate.window!==old.window){
    return h.kind==='focus'||(h.kind==='window'&&h.window===old.window);
  }
  if(candidate.tab!==old.tab){
    return (h.kind==='activate'&&h.window===old.window&&(h.tab===undefined||h.tab===candidate.tab)) ||
      (h.kind==='life'&&h.event==='close'&&h.tab===old.tab);
  }
  if(candidate.site!==old.site){
    return h.kind==='tab'&&h.tab===old.tab&&!!h.nav;
  }
  return true;
}
// Both recording and the optional read-only toolbar preview use this continuity check.
export function verifiedInterval(old:Cursor|null,candidate:Candidate|null,o:Pick<Observation,'at'|'end'|'idle'|'hint'>):old is Cursor{
  const matching=same(old?.candidate??null,candidate);
  const gap=old?o.at-old.end:0;
  const validIdle=o.idle==='active'||o.idle==='idle'||o.idle==='locked';
  if(!old||!validIdle||gap<0||gap>MAX_GAP||o.end-o.at>2000||o.end<o.at||o.hint.kind==='uncertain') return false;
  if(!matching && !explainsOwner(o.hint,old.candidate,candidate,o.idle)) return false;
  if(old.mode==='active' && o.idle==='locked' && o.hint.kind!=='idle') return false;
  if(old.mode==='audio' && !(candidate?.sound && matching)){
    if(matching){
      if(o.idle!=='active' && !(o.hint.kind==='tab'&&o.hint.tab===old.candidate!.tab&&!!o.hint.sound) && !(o.idle==='locked'&&o.hint.kind==='idle')) return false;
      if(o.idle==='active' && o.hint.kind!=='idle' && !(o.hint.kind==='tab'&&o.hint.tab===old.candidate!.tab&&(!!o.hint.sound||!!o.hint.nav))) return false;
    }
  }
  return true;
}
export function count(state:State,days:Days,o:Observation){
  if(o.hint.kind!=='life'||!o.hint.regular) return;
  const key=o.hint.event+':'+o.hint.tab;
  state.recent=state.recent.filter(e=>o.at-e.at<=MAX_GAP*2);
  if(state.recent.some(e=>e.key===key)) return;
  const d=dayFor(state,days,dateAt(o.at,state.zone));
  if(state.recent.length>=4096){d.partial=true;return;}
  state.recent.push({key,at:o.at});
  if(o.hint.event==='open'){d.opens++;countFocusOpen(state.focus,o.at,state.status==='on');}else d.closes++;
  d.cutoff=Math.max(d.cutoff,o.at);
}
// Only committed observation decisions contribute to diagnostics. In particular,
// a pending sound episode is held until the reducer confirms or abandons it.
export function diagnosticIncident(state:State,at:number,reason:IncidentReason,ms=0){
  const d=state.diagnostics;
  if(state.status==='on'&&d&&at>=d.since)addDiagnosticIncident(d,dateAt(at,state.zone),reason,ms);
}
function diagnosticInterval(state:State,start:number,end:number,reason:IntervalReason,at:number){
  const d=state.diagnostics;
  if(!d||state.status!=='on'||end<=Math.max(start,d.since))return;
  start=Math.max(start,d.since);
  const first=addDates(dateAt(at,state.zone),1-DIAGNOSTIC_DAYS);
  if(dateAt(start,state.zone)<first)start=Math.max(start,civilBounds(first,state.zone).first);
  if(start>=end)return;
  // Normally both endpoints are in one reporting date. Only exceptional
  // gaps need the bounded calendar splitter.
  const date=dateAt(start,state.zone);
  if(date===dateAt(end-1,state.zone)){addDiagnosticInterval(d,date,reason,end-start);return;}
  while(start<end){
    const date=dateAt(start,state.zone),next=Math.min(end,civilBounds(date,state.zone).next);
    addDiagnosticInterval(d,date,reason,next-start);
    start=next;
  }
}
function diagnosticDecision(state:State,old:Cursor|null,o:Observation,candidate:Candidate|null,verified:boolean,
  creditMode:Mode,confirmed:boolean,pendingAudioSince:number|undefined){
  const d=state.diagnostics;
  if(!d)return;
  const rejection:IntervalReason=o.diagnosticReason&&o.hint.kind==='uncertain'?o.diagnosticReason:
    old&&o.at-old.end>MAX_GAP?'GAP_EXCEEDED':o.end-o.at>2000?'SAMPLE_TIMEOUT':
    o.hint.kind==='uncertain'?'UNSTABLE_OBSERVATION':'UNEXPLAINED_TRANSITION';
  if(o.diagnosticReason==='UNSTABLE_OBSERVATION'&&o.hint.kind!=='uncertain')diagnosticIncident(state,o.end,'UNSTABLE_OBSERVATION');
  if(rejection==='UNSTABLE_OBSERVATION'||rejection==='SAMPLE_TIMEOUT'||rejection==='SAMPLE_FAILED'){
    diagnosticIncident(state,o.end,rejection);
  }
  const pending=old?.pendingAudioSince;
  const carries=verified&&pending!==undefined&&pendingAudioSince===pending&&!confirmed;
  const failedAudio:IntervalReason=!verified?rejection:
    old?.soundSince!==null&&old?.soundSince!==undefined&&o.at-old.soundSince>=5000?'AUDIO_UNCONFIRMED':'AUDIO_NOT_SUSTAINED';
  if(old){
    if(pending!==undefined&&!carries){
      const reason=confirmed?'SOUND_ONLY':failedAudio;
      diagnosticInterval(state,pending,old.end,reason,o.end);
      if(!confirmed&&o.end>=d.since)diagnosticIncident(state,o.end,'AUDIO_QUALIFICATION_FAILED');
    }
    if(!carries){
      const reason:IntervalReason=!verified?rejection:creditMode==='active'?'ACTIVE':creditMode==='audio'?'SOUND_ONLY':
        pending!==undefined?failedAudio:d.prior??'NO_ANCHOR';
      diagnosticInterval(state,old.end,o.at,reason,o.end);
    }
  }
  if(confirmed&&old){
    const recovered=Math.max(0,o.at-Math.max(pending??old.end,d.since));
    diagnosticIncident(state,o.end,'AUDIO_CONFIRMED',recovered);
  }
  if(!carries)diagnosticInterval(state,o.at,o.end,'OBSERVATION_LATENCY',o.end);
  d.prior=o.hint.kind==='uncertain'?null:o.idle==='locked'?'LOCKED':
    o.candidate&&state.exclusions.includes(o.candidate.site)?'EXCLUDED':
    !candidate?o.diagnosticReason??'NO_FOREGROUND':
    !state.audio?'AUDIO_DISABLED':o.diagnosticReason??'IDLE_NO_AUDIO';
}
export function observe(state:State,days:Days,o:Observation){
  if(state.status!=='on') return;
  if(o.end<state.watermark || o.at<(state.cursor?.end??0)) return;
  resetSession(state,days,o.nonce,o.at);
  state.watermark=Math.max(state.watermark,o.end);
  const countDate=dateAt(o.at,state.zone);
  const hadCountDay=!!days[countDate];
  count(state,days,o);
  const old=state.cursor;
  if(!hadCountDay&&days[countDate]){
    const cs=old?.coverageStart;
    if(!cs||dateAt(cs,state.zone)===countDate&&(civil(cs,state.zone).quarter!==0||civil(cs,state.zone).msInQuarter!==0))days[countDate]!.partial=true;
  }
  const validIdle=o.idle==='active'||o.idle==='idle'||o.idle==='locked';
  const candidate=!validIdle||o.idle==='locked'||!o.candidate||state.exclusions.includes(o.candidate.site)?null:o.candidate;
  const matching=same(old?.candidate??null,candidate);
  const gap=old?o.at-old.end:0;
  const oldMode=old?.mode;
  const verified=verifiedInterval(old,candidate,o);
  const oldAudioConfirm=verified&&old.mode==='none'&&matching&&!!old.candidate?.sound&&!!candidate?.sound&&
    old.soundSince!==null&&state.audio&&o.idle!=='locked'&&o.end-old.soundSince>=5000;
  const creditMode:Mode=old?.mode==='none'?(oldAudioConfirm?'audio':'none'):(old?.mode??'none');
  let stretch=verified?old.stretch:0;
  let visited=verified&&old.visited;
  let date=old?.date??dateAt(o.end,state.zone);
  let coverageStart=verified?old.coverageStart:o.end;
  let gDate=verified?(old.gapDate??old.date):dateAt(o.end,state.zone);
  let gQuarter=verified?(old.gapQuarter??quarterAt(old.end,state.zone)):quarterAt(o.end,state.zone);
  let gMs=verified?(old.gapMs??0):0;
  if(old&&!verified){partial(state,days,o.at);if(oldMode!=='none')markFocusPartialOnRecovery(state.focus);}
  if(oldAudioConfirm&&old.pendingAudioSince!==undefined&&old.pendingAudioSince<old.end&&old.candidate){
    let pDate=dateAt(old.pendingAudioSince,state.zone);
    for(const slice of split(old.pendingAudioSince,old.end,state.zone)){
      if(slice.date!==pDate){pDate=slice.date;stretch=0;visited=false;}
      const day=dayFor(state,days,slice.date);
      const item=day.sites[old.candidate.site]??(day.sites[old.candidate.site]={ms:0,visits:0});
      if(!visited){item.visits++;visited=true;}
      item.ms+=slice.ms; day.buckets[slice.quarter]=(day.buckets[slice.quarter]??0)+slice.ms;
      credit(state.features,day,{start:slice.start,end:slice.end,date:slice.date,key:old.candidate.site,audio:true});
      creditFocusSlice(state.focus,{start:slice.start,end:slice.end,audio:true});
      day.audio+=slice.ms;
      stretch+=slice.ms;day.longest=Math.max(day.longest,stretch);
    }
    if(date!==pDate){stretch=0;visited=false;}
  }
  if(verified&&gap>0){
    for(const slice of split(old.end,o.at,state.zone)){
      if(slice.date!==date){date=slice.date;stretch=0;visited=false;}
      const existing=days[date];
      const day=dayFor(state,days,date);
      if(!existing&&dateAt(coverageStart,state.zone)===date&&(civil(coverageStart,state.zone).quarter!==0||civil(coverageStart,state.zone).msInQuarter!==0))day.partial=true;
      day.cutoff=Math.max(day.cutoff,slice.end);
      if(slice.completeEnd && coverageStart<=slice.end-QUARTER){
        const qGap=slice.date===gDate&&slice.quarter===gQuarter?gMs:0;
        if(qGap<=QUARTER_GAP_TOLERANCE)day.coverage[slice.quarter]=true;
        else day.partial=true;
      }
      if(creditMode==='none'||!old.candidate) continue;
      const item=day.sites[old.candidate.site]??(day.sites[old.candidate.site]={ms:0,visits:0});
      if(!visited){item.visits++;visited=true;}
      item.ms+=slice.ms; day.buckets[slice.quarter]=(day.buckets[slice.quarter]??0)+slice.ms;
      credit(state.features,day,{start:slice.start,end:slice.end,date,key:old.candidate.site,audio:creditMode==='audio'});
      creditFocusSlice(state.focus,{start:slice.start,end:slice.end,audio:creditMode==='audio'});
      if(creditMode==='audio')day.audio+=slice.ms;
      stretch+=slice.ms;day.longest=Math.max(day.longest,stretch);
    }
  }
  if(verified&&o.end>o.at){
    for(const lat of split(o.at,o.end,state.zone)){
      const existing=days[lat.date];
      const day=dayFor(state,days,lat.date);
      if(!existing&&dateAt(coverageStart,state.zone)===lat.date&&(civil(coverageStart,state.zone).quarter!==0||civil(coverageStart,state.zone).msInQuarter!==0))day.partial=true;
      if(lat.date===gDate&&lat.quarter===gQuarter)gMs+=lat.ms;
      else{gDate=lat.date;gQuarter=lat.quarter;gMs=lat.ms;}
      if(gMs>QUARTER_GAP_TOLERANCE)day.partial=true;
      if(lat.completeEnd&&coverageStart<=lat.end-QUARTER){
        if(gMs<=QUARTER_GAP_TOLERANCE)day.coverage[lat.quarter]=true;
        else day.partial=true;
      }
    }
  }
  const continuity=verified&&creditMode!=='none'&&candidate!==null;
  const soundSince=candidate?.sound?(verified&&matching&&old.soundSince!==null?old.soundSince:o.end):null;
  const mode:Mode=!candidate?'none':o.idle==='active'?'active':
    state.audio&&soundSince!==null&&o.end-soundSince>=5000?'audio':'none';
  const pendingAudioSince=mode==='none'&&candidate?.sound&&soundSince!==null&&state.audio&&o.idle!=='locked'
    ?(verified&&old.mode==='none'&&matching&&old.pendingAudioSince!==undefined?old.pendingAudioSince:o.end)
    :undefined;
  if(state.diagnostics)diagnosticDecision(state,old,o,candidate,verified,creditMode,oldAudioConfirm,pendingAudioSince);
  const currentDate=dateAt(o.end,state.zone);
  if(currentDate!==date||!continuity||mode==='none')stretch=0;
  if(currentDate!==date||!continuity||mode==='none'||old?.candidate?.site!==candidate?.site)visited=false;
  if(o.idle==='locked'&&o.hint.kind!=='uncertain')clearVisits(state.features);
  advance(state.features,currentDate,o.end,mode!=='none'?candidate?.site:undefined);
  if(!validIdle||o.hint.kind==='uncertain'){
    markFocusPartialOnRecovery(state.focus);
    state.cursor=null;
    return;
  }
  state.cursor={end:o.end,candidate,mode,soundSince,date:currentDate,stretch,visited,
    coverageStart,gapDate:gDate,gapQuarter:gQuarter,gapMs:gMs,...(pendingAudioSince!==undefined?{pendingAudioSince}:{})};
  const d=days[currentDate];
  if(d&&!old)d.partial=true;
  if(d)d.cutoff=Math.max(d.cutoff,o.end);
}
export function civilBounds(date:string,zone:string){
  const midnight=Date.parse(date+'T00:00:00Z');
  // Find the first instant of each civil date independently, including fractional offsets.
  function boundary(target:string){
    let low=midnight-36*3600000,high=midnight+60*3600000;
    while(low<high){
      const mid=Math.floor((low+high)/2);
      if(dateAt(mid,zone)<target)low=mid+1;
      else high=mid;
    }
    return low;
  }
  const first=boundary(date),next=boundary(addDates(date,1));
  return {first,next};
}
export function civilMinutes(date:string,zone:string){
  const {first,next}=civilBounds(date,zone);return (next-first)/60000;
}
export function offsetChanges(date:string,zone:string){
  const {first,next}=civilBounds(date,zone);
  return first===next||civil(first,zone).offset!==civil(next-1,zone).offset;
}
export function compare(today:Day,yesterday:Day,cutoff:number,zone:string){
  if(today.version!==yesterday.version||(today.semantics??1)!==(yesterday.semantics??1)||cutoff<1||cutoff>96||offsetChanges(today.date,zone)||offsetChanges(yesterday.date,zone))return null;
  let from=cutoff;
  while(from>0&&today.coverage[from-1]&&yesterday.coverage[from-1])from--;
  if(from===cutoff)return null;
  const delta=today.buckets.slice(from,cutoff).reduce((a,b)=>a+b,0)-yesterday.buckets.slice(from,cutoff).reduce((a,b)=>a+b,0);
  return {from,to:cutoff,delta};
}
