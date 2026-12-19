import type { Candidate, Idle } from './core';
import { canonicalSite } from './site';
import type { IntervalReason } from './diagnostics';

type CandidateCheck = (
  | {candidate:Candidate;reason?:never}
  | {candidate:null;reason:'no-site'|'checking'}
) & {diagnosticReason?:IntervalReason};
export type Sample = {idle:Idle;diagnosticReason?:IntervalReason} & (
  | CandidateCheck
  | {candidate:null;reason:'no-focus'|'locked'}
);
export class UnstableObservation extends Error {}
export interface BrowserPort {
  now():number;
  monotonic?():number;
  clockHold?():Promise<number|null>;
  setClockHold?(wall:number|null):Promise<void>;
  nonce():Promise<string>;
  permit():Promise<boolean>;
  latch(value:boolean):Promise<void>;
  alarms(tracking:boolean,retained:boolean):Promise<void>;
  sample(idle:number,diagnostics?:boolean):Promise<Sample>;
  threshold(idle:number):void;
  invalidate():void;
  reminderChanged?():void;
  clearSession?():Promise<void>;
}
export const CHECKPOINT='checkpoint';
export const MAINTENANCE='maintenance';
export class Chromium implements BrowserPort {
  private regular=new Map<number,number>();
  private pendingRemovals=new Map<number,number>();
  private selfTabs=new Set<number>();
  private sessionLoad:Promise<void>|null=null;
  private sessionLoaded=false;
  private access:Promise<unknown>=Promise.resolve();
  initialize(){
    this.access=Promise.all([chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'}),chrome.storage.session.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})]);
    return this.access;
  }
  private loadSession(){
    return this.sessionLoad??=(async()=>{
      try{
        await this.access;
        const stored=await chrome.storage?.session?.get(['selfTabs','regularWindows']);
        if(Array.isArray(stored?.selfTabs)){
          for(const id of stored.selfTabs)if(typeof id==='number'&&Number.isInteger(id)&&id>=0)this.selfTabs.add(id);
        }
        if(Array.isArray(stored?.regularWindows)){
          for(const id of stored.regularWindows)if(typeof id==='number'&&Number.isInteger(id)&&id>=0&&!this.regular.has(id))this.regular.set(id,Infinity);
        }
        let removed=false;
        for(const [id,until] of this.pendingRemovals){
          if(this.regular.has(id)){this.regular.set(id,until);removed=true;}
        }
        this.pendingRemovals.clear();
        if(removed)await this.saveRegular();
      }catch{}finally{this.sessionLoaded=true;}
    })();
  }
  private async saveSelfTabs(){
    try{
      await this.access;
      const list=[...this.selfTabs].slice(-64);
      if(list.length)await chrome.storage?.session?.set({selfTabs:list});
      else await chrome.storage?.session?.remove('selfTabs');
    }catch{}
  }
  private async saveRegular(){
    try{
      await this.access;
      const list=[...this.regular.entries()].filter(([,until])=>until===Infinity).map(([id])=>id).slice(-64);
      if(list.length)await chrome.storage?.session?.set({regularWindows:list});
      else await chrome.storage?.session?.remove('regularWindows');
    }catch{}
  }
  async clearSession(){
    await this.sessionLoad;
    this.selfTabs.clear();this.regular.clear();this.pendingRemovals.clear();this.sessionLoaded=false;this.sessionLoad=null;
    try{await this.access;await chrome.storage?.session?.remove(['selfTabs','regularWindows','clockHold']);}catch{}
  }
  now(){return Date.now();}
  monotonic(){return performance.now();}
  async clockHold(){
    await this.access;
    const {clockHold}=await chrome.storage.session.get('clockHold');
    return typeof clockHold==='number'&&Number.isSafeInteger(clockHold)&&clockHold>=0?clockHold:null;
  }
  async setClockHold(wall:number|null){
    await this.access;
    if(wall===null)await chrome.storage.session.remove('clockHold');
    else await chrome.storage.session.set({clockHold:wall});
  }
  async nonce(){
    await this.access;
    const {nonce}=await chrome.storage.session.get('nonce');
    if(typeof nonce==='string'&&/^[a-f0-9-]{36}$/.test(nonce))return nonce;
    const fresh=crypto.randomUUID();
    await chrome.storage.session.set({nonce:fresh});return fresh;
  }
  async permit(){await this.access;return (await chrome.storage.local.get('permit')).permit===true;}
  async latch(permit:boolean){await chrome.storage.local.set({permit});}
  threshold(idle:number){chrome.idle.setDetectionInterval(idle);}
  async alarms(tracking:boolean,retained:boolean){
    for(const [name,enabled,period] of [[CHECKPOINT,tracking,1],[MAINTENANCE,retained&&!tracking,1440]] as const){
      const existing=await chrome.alarms.get(name);
      if(enabled){
        if(!existing||existing.periodInMinutes!==period){
          if(existing)await chrome.alarms.clear(name);
          await chrome.alarms.create(name,{periodInMinutes:period});
        }
      }else if(existing)await chrome.alarms.clear(name);
    }
  }
  invalidate(){void chrome.runtime.sendMessage({kind:'invalidate'}).catch(()=>{});}
  reminderChanged(){void chrome.runtime.sendMessage({kind:'reminderChanged'}).catch(()=>{});}
  async open(page?:'settings'|'overview'|'receipt'|'weekly'|'reminder'|'focus'){
    await this.loadSession();
    const tab=await chrome.tabs.create({url:chrome.runtime.getURL(page?'options.html#'+page:'options.html')});
    if(tab.id!==undefined&&!this.selfTabs.has(tab.id)){
      this.selfTabs.add(tab.id);
      await this.saveSelfTabs();
    }
  }
  removedWindow(id:number){
    const until=Date.now()+180000;
    if(!this.sessionLoaded)this.pendingRemovals.set(id,until);
    if(this.regular.has(id)){this.regular.set(id,until);void this.saveRegular();}
  }
  async regularTab(windowId:number,tabId:number,incognito:boolean|undefined,created:boolean){
    await this.loadSession();
    if(incognito||this.selfTabs.has(tabId)){
      if(!created&&this.selfTabs.delete(tabId))await this.saveSelfTabs();
      return false;
    }
    try{
      const win=await chrome.windows.get(windowId);
      const eligible=win.type==='normal'&&win.incognito===false;
      const had=this.regular.get(windowId)===Infinity;
      if(eligible){this.regular.set(windowId,Infinity);if(!had)void this.saveRegular();}
      else if(this.regular.delete(windowId)&&had)void this.saveRegular();
      return eligible;
    }catch{
      return !created&&(this.regular.get(windowId)??0)>=Date.now();
    }
  }
  private async focus(detail?:(reason:IntervalReason)=>void){
    await this.loadSession();
    const windows=await chrome.windows.getAll({populate:false});
    let changed=false;
    for(const win of windows)if(win.id!==undefined&&win.type==='normal'&&win.incognito===false){
      if(this.regular.get(win.id)!==Infinity)changed=true;
      this.regular.set(win.id,Infinity);
    }
    for(const [id,until] of this.regular)if(until<Date.now()){this.regular.delete(id);changed=true;}
    if(changed)void this.saveRegular();
    const focused=windows.filter(win=>win.focused);
    const w=focused[0];
    if(detail){
      if(focused.length>1)detail('UNSTABLE_OBSERVATION');
      else if(w&&w.incognito===false&&w.type!==undefined&&w.type!=='normal')detail('UNSUPPORTED_WINDOW');
      else if(w&&w.incognito!==true&&(w.type===undefined||w.incognito===undefined||w.state===undefined||
        typeof w.id!=='number'||!Number.isInteger(w.id)||w.id<0))detail('UNSTABLE_OBSERVATION');
    }
    return focused.length===1&&w&&w.type==='normal'&&w.incognito===false&&(w.state==='normal'||w.state==='maximized'||w.state==='fullscreen')&&typeof w.id==='number'&&Number.isInteger(w.id)&&w.id>=0?w.id:null;
  }
  private async candidate(windowId:number,diagnostics=false):Promise<CandidateCheck>{
    const tabs=await chrome.tabs.query({windowId,active:true});
    if(tabs.length!==1)return {candidate:null,reason:'checking'};
    const tab=tabs[0];
    if(!tab||tab.incognito!==false||tab.discarded!==false||typeof tab.id!=='number'||!Number.isInteger(tab.id)||tab.id<0||tab.windowId!==windowId||!tab.active||!tab.url)return {candidate:null,reason:'checking'};
    const site=canonicalSite(tab.url);
    const diagnosticReason:IntervalReason|undefined=diagnostics?
      tab.mutedInfo?.muted===true?'TAB_MUTED':
      tab.audible===undefined||tab.audible===true&&tab.mutedInfo?.muted!==false?'AUDIO_STATE_UNKNOWN':undefined:undefined;
    const sound=tab.audible===true&&tab.mutedInfo?.muted===false;
    return site?{candidate:{site,tab:tab.id,window:windowId,sound},...(diagnosticReason?{diagnosticReason}:{})}:{candidate:null,reason:'no-site',...(diagnostics?{diagnosticReason:'NO_SITE' as const}:{})};
  }
  async sample(idle:number,diagnostics=false):Promise<Sample>{
    const state=await chrome.idle.queryState(idle);
    if(state!=='active'&&state!=='idle'&&state!=='locked')return {candidate:null,idle:'active',reason:'checking'};
    if(state==='locked')return {candidate:null,idle:'locked',reason:'locked'};
    let diagnosticReason:IntervalReason='NO_FOREGROUND';
    const windowId=await this.focus(diagnostics?reason=>{diagnosticReason=reason;}:undefined);
    if(windowId===null)return {candidate:null,idle:state,reason:'no-focus',...(diagnostics?{diagnosticReason}:{})};
    const candidate=await this.candidate(windowId,diagnostics);
    const secondWindow=await this.focus();
    const second=secondWindow===windowId?await this.candidate(windowId,diagnostics):null;
    const secondIdle=await chrome.idle.queryState(idle);
    const sameOwner=secondWindow===windowId&&state===secondIdle&&candidate.reason===second?.reason&&
      candidate.candidate?.site===second?.candidate?.site&&candidate.candidate?.tab===second?.candidate?.tab&&candidate.candidate?.window===second?.candidate?.window;
    if(!sameOwner)throw new UnstableObservation('Unstable observation');
    return {...(second??candidate),idle:state};
  }
}
