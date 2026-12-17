import { defineBackground } from 'wxt/utils/define-background';
import { Chromium, CHECKPOINT, MAINTENANCE } from '../src/browser';
import { Coordinator } from '../src/coordinator';
import { Repository } from '../src/repository';
import { validCommand } from '../src/protocol';
import { ChromeReminder, REMINDER_ALARM, REMINDER_NOTIFICATION } from '../src/reminder';

export default defineBackground(() => {
  const port=new Chromium();
  const coordinator=new Coordinator(new Repository(),port,life=>port.regularTab(life.window,life.tab,life.incognito,life.event==='open'),page=>port.open(page),new ChromeReminder());
  const refresh=()=>{void coordinator.event({kind:'refresh'});};
  chrome.runtime.onInstalled.addListener(details=>{
    refresh();
    if(details.reason==='install')void coordinator.command({kind:'open'});
  });
  chrome.runtime.onStartup.addListener(refresh);
  chrome.alarms.onAlarm.addListener(alarm=>{
    if(alarm.name===CHECKPOINT)refresh();
    if(alarm.name===MAINTENANCE)void coordinator.maintenance();
    if(alarm.name===REMINDER_ALARM)void coordinator.reminderAlarm(alarm.scheduledTime);
  });
  const clickReminder=(id:string)=>{if(id===REMINDER_NOTIFICATION)void coordinator.reminderClicked();};
  const registerNotificationClick=()=>{
    if(chrome.notifications?.onClicked&&!chrome.notifications.onClicked.hasListener(clickReminder))chrome.notifications.onClicked.addListener(clickReminder);
  };
  registerNotificationClick();
  chrome.permissions.onAdded.addListener(permissions=>{if(permissions.permissions?.includes('notifications'))registerNotificationClick();});
  chrome.permissions.onRemoved.addListener(permissions=>{if(permissions.permissions?.includes('notifications'))void coordinator.reminderPermissionLost();});
  chrome.tabs.onActivated.addListener(({windowId})=>{void coordinator.event({kind:'activate',window:windowId});});
  chrome.tabs.onUpdated.addListener((id,change)=>{
    if(['url','status','discarded','audible','mutedInfo'].some(key=>Object.hasOwn(change,key)))void coordinator.event({kind:'tab',tab:id});
  });
  chrome.tabs.onCreated.addListener(tab=>{
    if(tab.id!==undefined)void coordinator.event({kind:'refresh'},undefined,undefined,{window:tab.windowId,tab:tab.id,event:'open',incognito:tab.incognito});
  });
  chrome.tabs.onRemoved.addListener((tab,info)=>{
    void coordinator.event({kind:'tab',tab},undefined,undefined,{window:info.windowId,tab,event:'close'});
  });
  chrome.tabs.onAttached.addListener(()=>{void coordinator.event({kind:'uncertain'});});
  chrome.tabs.onDetached.addListener(()=>{void coordinator.event({kind:'uncertain'});});
  chrome.tabs.onReplaced.addListener(()=>{void coordinator.event({kind:'uncertain'});});
  chrome.windows.onCreated.addListener(()=>{void coordinator.event({kind:'refresh'});});
  chrome.windows.onRemoved.addListener(id=>{port.removedWindow(id);void coordinator.event({kind:'window',window:id});});
  chrome.windows.onFocusChanged.addListener(id=>{void coordinator.event({kind:'focus'},undefined,id===chrome.windows.WINDOW_ID_NONE);});
  chrome.idle.onStateChanged.addListener(state=>{void coordinator.event({kind:'idle'},state);});
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    const allowed=sender.id===chrome.runtime.id&&(sender.frameId===0||sender.frameId===undefined)&&
      sender.origin===chrome.runtime.getURL('').replace(/\/$/,'')&&
      [chrome.runtime.getURL('popup.html'),chrome.runtime.getURL('options.html'),chrome.runtime.getURL('options.html#settings'),chrome.runtime.getURL('options.html#overview'),chrome.runtime.getURL('options.html#receipt'),chrome.runtime.getURL('options.html#weekly')].includes(sender.url??'');
    if(!allowed||!validCommand(message))return false;
    void coordinator.command(message).then(respond,()=>respond({ok:false,error:'interrupted'}));
    return true;
  });
  // Registration above is synchronous. Restrict both storage areas before any ordinary work.
  void port.initialize().then(refresh,()=>{void coordinator.command({kind:'pause'});});
});
