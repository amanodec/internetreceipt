import { addDates, dateAt, localMinuteEpoch } from './core';

export const GENTLE='gentle-budget';
export const REMINDER_ALARM='receipt-reminder';
export const REMINDER_NOTIFICATION='receipt-reminder';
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
  notify():Promise<void>;
  clear():Promise<void>;
  revoke():Promise<void>;
}

export class ChromeReminder implements ReminderPort {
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
  async notify(){
    await chrome.notifications.create(REMINDER_NOTIFICATION,{
      type:'basic',title:'InternetReceipt',message:'Your internet receipt is ready.',
      iconUrl:chrome.runtime.getURL('assets/icon-128.png'),silent:true,
    });
  }
  async revoke(){
    if(await chrome.permissions.contains({permissions:['notifications']}))await chrome.permissions.remove({permissions:['notifications']});
  }
  async clear(){
    if(await chrome.permissions.contains({permissions:['notifications']})&&chrome.notifications?.clear)
      await chrome.notifications.clear(REMINDER_NOTIFICATION);
  }
}
