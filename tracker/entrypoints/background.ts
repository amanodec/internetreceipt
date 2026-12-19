import { ChromeBadge, FocusBadge, ToolbarBadge } from '../src/badge';
import { ChromeGuard, route, WAKE } from '../src/guard';
import { GENTLE } from '../src/reminder';
import { defineBackground } from 'wxt/utils/define-background';
import { Chromium, CHECKPOINT, MAINTENANCE } from '../src/browser';
import { Coordinator } from '../src/coordinator';
import { Repository } from '../src/repository';
import { validCommand } from '../src/protocol';
import { ChromeReminder, REMINDER_ALARM } from '../src/reminder';

export default defineBackground(() => {
  const port=new Chromium();
  const reminder=new ChromeReminder(idle=>port.sample(idle));
  const display=new ChromeBadge(()=>reminder.title());
  const coordinator:Coordinator=new Coordinator(new Repository(),port,life=>port.regularTab(life.window,life.tab,life.incognito,life.event==='open'),page=>port.open(page),reminder,new ChromeGuard(idle=>port.sample(idle)),new ToolbarBadge(port,display,()=>coordinator.recoverBadge(),()=>coordinator.holdNoFocus()),new FocusBadge(()=>port.now(),display,()=>void coordinator.deadlineAlarm(port.now())));
  const refresh=():void=>{void coordinator.event({kind:'refresh'});};
  chrome.runtime.onInstalled.addListener(details=>{
    refresh();
    if(details.reason==='install')void coordinator.command({kind:'open'});
  });
  chrome.runtime.onStartup.addListener(refresh);
  chrome.alarms.onAlarm.addListener(alarm=>{
    if(alarm.name===WAKE)void coordinator.deadlineAlarm(alarm.scheduledTime);
    if(alarm.name===CHECKPOINT)void coordinator.event({kind:'refresh'},undefined,undefined,undefined,undefined,false,alarm.scheduledTime);
    if(alarm.name===MAINTENANCE)void coordinator.maintenance();
    if(alarm.name===REMINDER_ALARM)void coordinator.reminderAlarm(alarm.scheduledTime);
  });
  const clickReminder=(id:string)=>{if(id===GENTLE)void coordinator.gentleClicked();};
  const registerNotificationClick=()=>{
    if(chrome.notifications?.onClicked&&!chrome.notifications.onClicked.hasListener(clickReminder))chrome.notifications.onClicked.addListener(clickReminder);
  };
  registerNotificationClick();
  chrome.permissions.onAdded.addListener(permissions=>{if(permissions.permissions?.includes('notifications'))registerNotificationClick();});
  chrome.permissions.onRemoved.addListener(permissions=>{if(permissions.permissions?.includes('notifications'))void coordinator.gentlePermissionLost();});
  chrome.tabs.onActivated.addListener(({windowId,tabId})=>{void coordinator.event({kind:'activate',window:windowId,tab:tabId});});
  chrome.tabs.onUpdated.addListener((id,change,tab)=>{
    const nav=Object.hasOwn(change,'url')||change.discarded===true;
    const sound=Object.hasOwn(change,'audible')||Object.hasOwn(change,'mutedInfo');
    if(nav||sound||Object.hasOwn(change,'status')){
      const hint={kind:'tab' as const,tab:id,...(nav?{nav:true}:{}),...(sound?{sound:true}:{})};
      const invalidTab=Object.hasOwn(change,'url')||change.status==='loading'?id:undefined;
      if(tab?.active===false)void coordinator.event(hint,undefined,undefined,undefined,invalidTab,true);
      else void coordinator.event(hint,undefined,undefined,undefined,invalidTab);
    }
  });
  chrome.tabs.onCreated.addListener(tab=>{
    if(tab.id!==undefined)void coordinator.event({kind:'refresh'},undefined,undefined,{window:tab.windowId,tab:tab.id,event:'open',incognito:tab.incognito});
  });
  chrome.tabs.onRemoved.addListener((tab,info)=>{
    void coordinator.event({kind:'tab',tab},undefined,undefined,{window:info.windowId,tab,event:'close'},tab);
  });
  chrome.tabs.onAttached.addListener(()=>{void coordinator.event({kind:'uncertain'});});
  chrome.tabs.onDetached.addListener(()=>{void coordinator.event({kind:'uncertain'});});
  chrome.tabs.onReplaced.addListener(()=>{void coordinator.event({kind:'uncertain'});});
  chrome.windows.onCreated.addListener(()=>{void coordinator.event({kind:'refresh'});});
  chrome.windows.onRemoved.addListener(id=>{port.removedWindow(id);void coordinator.event({kind:'window',window:id});});
  chrome.windows.onFocusChanged.addListener(id=>{void coordinator.event({kind:'focus'},undefined,id===chrome.windows.WINDOW_ID_NONE);});
  chrome.idle.onStateChanged.addListener(state=>{void coordinator.event({kind:'idle'},state);});
  chrome.runtime.onConnect.addListener(connection=>{
    const sender=connection.sender;
    if(connection.name==='popup-lifecycle'&&sender?.id===chrome.runtime.id&&sender.url===chrome.runtime.getURL('popup.html')&&
      sender.origin===chrome.runtime.getURL('').replace(/\/$/,'')&&(sender.frameId===0||sender.frameId===undefined)){
      coordinator.popupOpened();
      let closed=false;
      connection.onDisconnect.addListener(()=>{if(closed)return;closed=true;coordinator.popupClosed(true);});
    }
  });
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    const slip=sender.url===chrome.runtime.getURL(route);
    const allowed=sender.id===chrome.runtime.id&&(sender.frameId===0||sender.frameId===undefined)&&
      sender.origin===chrome.runtime.getURL('').replace(/\/$/,'')&&
      (slip||[chrome.runtime.getURL('options.html#guess'),chrome.runtime.getURL('options.html#direct'),chrome.runtime.getURL('options.html#sites'),chrome.runtime.getURL('popup.html'),chrome.runtime.getURL('options.html'),chrome.runtime.getURL('options.html#settings'),chrome.runtime.getURL('options.html#overview'),chrome.runtime.getURL('options.html#receipt'),chrome.runtime.getURL('options.html#reminder'),chrome.runtime.getURL('options.html#weekly'),chrome.runtime.getURL('options.html#focus')].includes(sender.url??''));
    if(!allowed||!validCommand(message))return false;
    if(slip!==(message.kind==='slip'||message.kind==='answer'))return false;
    const popup=sender.url===chrome.runtime.getURL('popup.html');
    if(popup&&!['read','open','pause','resume','popupClosed','focusBreak','focusAcknowledge','focusChime'].includes(message.kind)||message.kind==='popupClosed'&&!popup)return false;
    const source=sender.tab?.id!==undefined&&sender.documentId?{tab:sender.tab.id,window:sender.tab.windowId,document:sender.documentId}:undefined;
    void coordinator.command(message,source,popup?'popup':'options').then(respond,()=>respond({ok:false,error:'interrupted'}));
    return true;
  });
  // Registration above is synchronous. Restrict both storage areas before any ordinary work.
  void port.initialize().then(refresh,()=>{void coordinator.command({kind:'pause'});});
});
