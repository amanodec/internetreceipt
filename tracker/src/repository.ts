import { canonicalSite, RULES } from './site';
import { addDates, initial, prune, total, type Day, type Days, type State } from './core';
import { summarize, type DailySummary } from './summary';

const DB_VERSION=1;
type Sealed={iv:Uint8Array<ArrayBuffer>;bytes:ArrayBuffer};
type Snapshot={revision:number;key:CryptoKey;state:State;pending?:Record<string,DailySummary>;today?:string};
type Meta={schema:1;revision:number};
export class StaleRevision extends Error {}
const integer=(value:unknown):value is number=>Number.isSafeInteger(value)&&Number(value)>=0;
const date=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
  Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value);
const site=(value:unknown):value is string=>typeof value==='string'&&canonicalSite('https://'+value)===value;
function record(value:unknown): value is Record<string,unknown>{
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
}
function keys(value:Record<string,unknown>,expected:string){
  return Object.keys(value).sort().join(' ')===expected.split(' ').sort().join(' ');
}
const schema2Keys='schema rules consent status zone idle audio exclusions version generation nonce watermark cursor recent refs retention archiveStart summaryRefs theme voice siteHumor';
function validState(s:unknown):s is State{
  if(!record(s)||!keys(s,schema2Keys+' reminder'))return false;
  if(!record(s.reminder)||!keys(s.reminder,'enabled minute lastDate')||typeof s.reminder.enabled!=='boolean'||!integer(s.reminder.minute)||s.reminder.minute>=1440||!(s.reminder.lastDate===null||date(s.reminder.lastDate)))return false;
  if(s.schema!==3||![7,30,90,365].includes(s.retention as number)||
    !(s.archiveStart===null||date(s.archiveStart))||!record(s.summaryRefs)||Object.keys(s.summaryRefs).length>400||
    !Object.entries(s.summaryRefs).every(([d,id])=>date(d)&&typeof s.archiveStart==='string'&&d>=s.archiveStart&&uuid(id))||
    !['system','light','dark'].includes(s.theme as string)||!['funny','wholesome','minimal','off'].includes(s.voice as string)||typeof s.siteHumor!=='boolean'||s.rules!==RULES||![0,1].includes(s.consent as number)||
    !['on','off','paused'].includes(s.status as string)||(s.status==='off'?s.consent!==0:s.consent!==1)||
    typeof s.zone!=='string'||s.zone.length>100||![60,180,300,600].includes(s.idle as number)||
    typeof s.audio!=='boolean'||!Array.isArray(s.exclusions)||s.exclusions.length>500||!s.exclusions.every(site)||
    !integer(s.version)||!integer(s.generation)||!integer(s.watermark)||typeof s.nonce!=='string'||
    (s.nonce!==''&&!uuid(s.nonce))||!record(s.refs)||Object.keys(s.refs).length>365||
    !Object.entries(s.refs).every(([d,id])=>date(d)&&uuid(id))||
    !Array.isArray(s.recent)||s.recent.length>4096||!s.recent.every(e=>record(e)&&keys(e,'key at')&&typeof e.key==='string'&&/^(open|close):\d+$/.test(e.key)&&integer(e.at)))return false;
  try{new Intl.DateTimeFormat('en',{timeZone:s.zone});}catch{return false;}
  const c=s.cursor;
  if(c===null)return true;
  if(s.status!=='on'||!record(c)||!keys(c,'end candidate mode soundSince date stretch visited coverageStart')||
    !integer(c.end)||!integer(c.coverageStart)||c.coverageStart>c.end||c.end>s.watermark||
    !integer(c.stretch)||!date(c.date)||typeof c.visited!=='boolean'||!['none','audio','active'].includes(c.mode as string)||
    !(c.soundSince===null||integer(c.soundSince)&&c.soundSince<=c.end))return false;
  const a=c.candidate;
  return a===null?c.mode==='none':record(a)&&keys(a,'site tab window sound')&&site(a.site)&&integer(a.tab)&&integer(a.window)&&typeof a.sound==='boolean';
}
export function validDay(value:unknown,expected:string):value is Day{
  if(!record(value)||!keys(value,'date version sites buckets coverage opens closes audio longest partial cutoff')||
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
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Storage request failed'));
});
const complete=(tx:IDBTransaction)=>new Promise<void>((resolve,reject)=>{
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('Storage transaction aborted'));tx.onerror=()=>reject(tx.error??Error('Storage transaction failed'));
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
      opening.onblocked=()=>{blocked=true;reject(Error('Storage upgrade blocked'));};
      opening.onerror=()=>reject(Error('Storage unavailable'));
      opening.onsuccess=()=>{
        if(blocked){opening.result.close();return;}
        opening.result.onversionchange=()=>{opening.result.close();this.connection=null;};
        resolve(opening.result);
      };
    });
    return this.connection;
  }
  async read():Promise<Snapshot>{
    const db=await this.db();
    const tx=db.transaction('sealed','readonly');
    const done=complete(tx),store=tx.objectStore('sealed');
    const [meta,key,control,count]=await Promise.all([
      request<Meta|undefined>(store.get('meta')),request<CryptoKey|undefined>(store.get('key')),
      request<Sealed|undefined>(store.get('control')),request(store.count()),done,
    ]);
    if(count===0){
      const newKey=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      return {revision:0,key:newKey,state:initial()};
    }
    if(!meta||meta.schema!==1||!integer(meta.revision)||!key||key.extractable||key.algorithm.name!=='AES-GCM'||!control)throw Error('Storage integrity failure');
    let state=await unseal(key,'control',control);
    const legacy=record(state)&&state.schema===1&&keys(state,'schema rules consent status zone idle audio exclusions version generation nonce watermark cursor recent refs');
    const beforeReminder=record(state)&&state.schema===2&&keys(state,schema2Keys);
    if(legacy)state={...initial(),...state as object,schema:3,voice:'off',siteHumor:false};
    else if(beforeReminder)state={...state as object,schema:3,reminder:initial().reminder};
    if(!validState(state))throw Error('Unsupported or invalid control');
    const snapshot={revision:meta.revision,key,state};
    if(legacy){
      const days=state.cursor?await this.days(snapshot,[state.cursor.date]):{};
      for(const day of Object.values(days))day.partial=true;
      state.cursor=null;state.recent=[];state.generation++;
      await this.commit(snapshot,days,[]);
    }else if(beforeReminder)await this.commit(snapshot,{},[]);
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
    await Promise.all(ids.map(async(d,i)=>{
      const value=await unseal(snapshot.key,'day:'+snapshot.state.refs[d],records[i] as Sealed);
      if(!validDay(value,d))throw Error('Invalid day');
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
  async maintain(snapshot:Snapshot,today:string){
    const s=snapshot.state,first=addDates(today,-399);
    snapshot.today=today;
    snapshot.pending??={};
    if(s.archiveStart){
      const dates=Object.keys(s.refs).filter(d=>d>=s.archiveStart!&&d>=first&&d<today&&!s.summaryRefs[d]);
      const days=await this.days(snapshot,dates);
      for(const d of Object.values(days))snapshot.pending[d.date]=summarize(d);
    }
    const removed=prune(s,today);
    for(const [date,id] of Object.entries(s.summaryRefs))if(date<first){removed.push(id);delete s.summaryRefs[date];}
    return removed;
  }
  async commit(snapshot:Snapshot,days:Days,removed:string[],guard=()=>true){
    const {state,key,revision}=snapshot;
    const create=revision===0;
    for(const day of Object.values(days)){
      if(!validDay(day,day.date))throw Error('Invalid day');
      state.refs[day.date]??=crypto.randomUUID();
    }
    const pending=snapshot.pending??{};
    if(snapshot.today&&state.archiveStart){
      for(const day of Object.values(days))if(day.date>=state.archiveStart&&day.date>=addDates(snapshot.today,-399)&&day.date<snapshot.today)pending[day.date]=summarize(day);
    }
    const archived=await Promise.all(Object.values(pending).filter(d=>state.archiveStart&&d.date>=state.archiveStart).map(async d=>{
      if(!validSummary(d,d.date))throw Error('Invalid summary');
      const id=state.summaryRefs[d.date]??(state.summaryRefs[d.date]=crypto.randomUUID());
      return [id,await seal(key,'summary:'+id,d)] as const;
    }));
    if(!validState(state))throw Error('Invalid control');
    const entries=await Promise.all(Object.values(days).map(async d=>{
      const id=state.refs[d.date];return [id,await seal(key,'day:'+id,d)] as const;
    }));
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
      for(const id of removed)store.delete(id);
      for(const [id,value] of [...entries,...archived])store.put(value,id);
      store.put(control,'control');
      store.put({schema:1,revision:revision+1},'meta');
    };
    try{await done;}catch(error){
      if(cancelled)return false;
      if(stale)throw new StaleRevision('Stale revision');
      throw error;
    }
    snapshot.revision++;
    snapshot.pending={};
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
