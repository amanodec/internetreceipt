import { addDates, dateAt, localMinuteEpoch } from './core';
import type { Sample } from './browser';

export const GENTLE='gentle-budget';
export const REMINDER_ALARM='receipt-reminder';
export const REMINDER_LATE_LIMIT=15*60000;
export const validReminderMinute=(minute:unknown):minute is number=>Number.isInteger(minute)&&Number(minute)>=0&&Number(minute)<1440;
export const reminderAt=localMinuteEpoch;

export function nextReminder(now:number,zone:string,minute:number,lastDate:string|null):number|null {
  const today=dateAt(now,zone);
  for(let i=0;i<4;i++){
    const date=addDates(today,i);
    if(date===lastDate)continue;
    const when=reminderAt(date,minute,zone);
    if(when!==null&&when>now)return when;
  }
  return null;
}

export interface ReminderPort {
  allowed():Promise<boolean>;
  schedule(when:number|null,preserveDue?:number):Promise<void>;
  gentle?(show:boolean):Promise<void>;
  indicator(show:boolean,title?:string):Promise<void>;
  openPopup(idle:number,current:()=>boolean|Promise<boolean>):Promise<void>;
  clearLegacy?():Promise<void>;
  revoke():Promise<void>;
}

export class ChromeReminder implements ReminderPort {
  private shown:boolean|undefined;
  private shownTitle:string|undefined;
  constructor(private sample:(idle:number)=>Promise<Sample>){}
  title(){return this.shown?(this.shownTitle??'InternetReceipt · Daily receipt ready'):'InternetReceipt';}
  async allowed(){
    try{
      return await chrome.permissions.contains({permissions:['notifications']})&&
        typeof chrome.notifications?.getPermissionLevel==='function'&&await chrome.notifications.getPermissionLevel()==='granted';
    }catch{return false;}
  }
  async schedule(when:number|null,preserveDue?:number){
    const current=await chrome.alarms.get(REMINDER_ALARM);
    if(when===null){if(current)await chrome.alarms.clear(REMINDER_ALARM);}
    else if(current?.scheduledTime!==when&&(!current||current.scheduledTime!==preserveDue))await chrome.alarms.create(REMINDER_ALARM,{when});
  }
  async gentle(show:boolean){
    if(show)await chrome.notifications.create(GENTLE,{type:'basic',title:'InternetReceipt',message:'A time budget has been reached.',iconUrl:chrome.runtime.getURL('assets/icon-128.png'),silent:true});
    else if(chrome.notifications?.clear)await chrome.notifications.clear(GENTLE);
  }
  async indicator(show:boolean,title?:string){
    const nextTitle=show?(title??'InternetReceipt · Daily receipt ready'):'InternetReceipt';
    if(this.shown===show&&this.shownTitle===nextTitle)return;
    const path=Object.fromEntries([16,32,48,128].map(size=>[size,`assets/icon-${show?'reminder-':''}${size}.png`]));
    await chrome.action.setIcon({path});
    await chrome.action.setTitle({title:nextTitle});
    this.shown=show;
    this.shownTitle=nextTitle;
  }
  async openPopup(idle:number,current:()=>boolean|Promise<boolean>){
    if(typeof chrome.action.openPopup!=='function'||!await current())return;
    // Never select a window or move a tab. Only a freshly verified active website
    // may receive an automatic popup; the durable indicator is the fallback.
    const contexts=await chrome.runtime.getContexts({contextTypes:[chrome.runtime.ContextType.POPUP]});
    if(contexts.length||!await current())return;
    const sample=await this.sample(idle);
    if(sample.idle==='active'&&sample.candidate&&await current())await chrome.action.openPopup({windowId:sample.candidate.window});
  }
  async revoke(){
    if(await chrome.permissions.contains({permissions:['notifications']})&&!await chrome.permissions.remove({permissions:['notifications']}))throw Error('Notification grant could not be removed');
  }
  async clearLegacy(){
    if(await chrome.permissions.contains({permissions:['notifications']})&&chrome.notifications?.clear)
      await chrome.notifications.clear(REMINDER_ALARM);
  }
}
