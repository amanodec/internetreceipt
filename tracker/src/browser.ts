import type { Candidate, Idle } from './core';
import { canonicalSite } from './site';

type CandidateCheck =
  | {candidate:Candidate;reason?:never}
  | {candidate:null;reason:'no-site'|'checking'};
export type Sample = {idle:Idle} & (
  | CandidateCheck
  | {candidate:null;reason:'no-focus'|'locked'}
);
export interface BrowserPort {
  now():number;
  nonce():Promise<string>;
  permit():Promise<boolean>;
  latch(value:boolean):Promise<void>;
  alarms(tracking:boolean,retained:boolean):Promise<void>;
  sample(idle:number):Promise<Sample>;
  threshold(idle:number):void;
  invalidate():void;
  reminderChanged?():void;
}
export const CHECKPOINT='checkpoint';
export const MAINTENANCE='maintenance';
export class Chromium implements BrowserPort {
  private regular=new Map<number,number>();
  private selfTabs=new Set<number>();
  private access:Promise<unknown>=Promise.resolve();
  initialize(){
    this.access=Promise.all([chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'}),chrome.storage.session.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})]);
    return this.access;
  }
  now(){return Date.now();}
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
      if(enabled){
        if(!await chrome.alarms.get(name))await chrome.alarms.create(name,{periodInMinutes:period});
      }else await chrome.alarms.clear(name);
    }
  }
  invalidate(){void chrome.runtime.sendMessage({kind:'invalidate'}).catch(()=>{});}
  reminderChanged(){void chrome.runtime.sendMessage({kind:'reminderChanged'}).catch(()=>{});}
  async open(page?:'settings'|'overview'|'receipt'|'weekly'|'reminder'|'focus'){
    const tab=await chrome.tabs.create({url:chrome.runtime.getURL(page?'options.html#'+page:'options.html')});
    if(tab.id!==undefined)this.selfTabs.add(tab.id);
  }
  removedWindow(id:number){
    if(this.regular.has(id))this.regular.set(id,Date.now()+180000);
  }
  async regularTab(windowId:number,tabId:number,incognito:boolean|undefined,created:boolean){
    if(incognito||this.selfTabs.has(tabId)){
      if(!created)this.selfTabs.delete(tabId);
      return false;
    }
    try{
      const win=await chrome.windows.get(windowId);
      const eligible=win.type==='normal'&&win.incognito===false;
      if(eligible)this.regular.set(windowId,Infinity);
      else this.regular.delete(windowId);
      return eligible;
    }catch{
      return !created&&(this.regular.get(windowId)??0)>=Date.now();
    }
  }
  private async focus(){
    const windows=await chrome.windows.getAll({populate:false});
    for(const win of windows)if(win.id!==undefined&&win.type==='normal'&&win.incognito===false)this.regular.set(win.id,Infinity);
    for(const [id,until] of this.regular)if(until<Date.now())this.regular.delete(id);
    const focused=windows.filter(win=>win.focused);
    const w=focused[0];
    return focused.length===1&&w&&w.type==='normal'&&w.incognito===false&&w.state!=='minimized'&&w.id!==undefined?w.id:null;
  }
  private async candidate(windowId:number):Promise<CandidateCheck>{
    const tabs=await chrome.tabs.query({windowId,active:true});
    if(tabs.length!==1)return {candidate:null,reason:'checking'};
    const tab=tabs[0];
    if(!tab||tab.incognito!==false||tab.discarded!==false||tab.id===undefined||!tab.active||!tab.url)return {candidate:null,reason:'checking'};
    const site=canonicalSite(tab.url);
    return site?{candidate:{site,tab:tab.id,window:windowId,sound:tab.audible===true&&tab.mutedInfo?.muted===false}}:{candidate:null,reason:'no-site'};
  }
  async sample(idle:number):Promise<Sample>{
    const state=await chrome.idle.queryState(idle);
    if(state==='locked')return {candidate:null,idle:'locked',reason:'locked'};
    const windowId=await this.focus();
    if(windowId===null)return {candidate:null,idle:state,reason:'no-focus'};
    const candidate=await this.candidate(windowId);
    const secondWindow=await this.focus();
    const second=secondWindow===windowId?await this.candidate(windowId):null;
    const secondIdle=await chrome.idle.queryState(idle);
    if(secondWindow!==windowId||JSON.stringify(candidate)!==JSON.stringify(second)||state!==secondIdle)throw Error('Unstable observation');
    return {...candidate,idle:state};
  }
}
