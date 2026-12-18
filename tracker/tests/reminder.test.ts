import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { Coordinator } from '../src/coordinator';
import { Repository } from '../src/repository';
import { dateAt, newDay } from '../src/core';
import { ChromeReminder, nextReminder, reminderAt, type ReminderPort } from '../src/reminder';
import type { BrowserPort, Sample } from '../src/browser';

class TestBrowser implements BrowserPort {
  clock=Date.UTC(2026,11,17,12); permitted=false; nonceValue=crypto.randomUUID();
  now(){return this.clock;}
  async nonce(){return this.nonceValue;}
  async permit(){return this.permitted;}
  async latch(value:boolean){this.permitted=value;}
  async alarms(){}
  threshold(){}
  invalidate(){}
  async sample():Promise<Sample>{return {candidate:null,idle:'active',reason:'no-site'};}
}
class TestReminder implements ReminderPort {
  permission=false; scheduled:number|null=null; popups=0; attempts=0; shown=false; foreground=true;
  async allowed(){return this.permission;}
  async schedule(when:number|null){this.scheduled=when;}
  async indicator(show:boolean){this.shown=show;}
  async openPopup(_idle:number,current:()=>boolean){if(current()){this.attempts++;if(this.foreground)this.popups++;}}
  async revoke(){this.permission=false;}
}
async function setup(){
  const repo=new Repository(crypto.randomUUID()), browser=new TestBrowser(), reminder=new TestReminder();
  const opened:string[]=[];
  const coordinator=new Coordinator(repo,browser,async()=>false,async page=>{opened.push(page??'overview');},reminder);
  await coordinator.command({kind:'start',idle:180,audio:true,exclusions:[]});
  const snap=await repo.read();snap.state.zone='Asia/Kolkata';
  const date=dateAt(browser.clock,snap.state.zone), day=newDay(date,snap.state.version);
  day.sites={'example.com':{ms:60000,visits:1}};day.buckets[48]=60000;
  await repo.commit(snap,{[date]:day},[]);
  return {repo,browser,reminder,coordinator,opened,date};
}
it('uses 22:00 in the fixed reporting zone and recalculates the next civil date across DST',()=>{
  expect(reminderAt('2026-12-17',1320,'Asia/Kolkata')).toBe(Date.UTC(2026,11,17,16,30));
  expect(reminderAt('2026-03-07',1320,'America/New_York')).toBe(Date.UTC(2026,2,8,3));
  expect(reminderAt('2026-03-08',1320,'America/New_York')).toBe(Date.UTC(2026,2,9,2));
  expect(reminderAt('2026-03-08',150,'America/New_York')).toBeNull();
  expect(reminderAt('2026-11-01',90,'America/New_York')).toBe(Date.UTC(2026,10,1,5,30));
  expect(nextReminder(Date.UTC(2026,11,17,16,30),'Asia/Kolkata',1320,null)).toBe(Date.UTC(2026,11,18,16,30));
});
it('starts off, delivers once without notification permission, and acknowledges only the viewed date',async()=>{
  const {repo,browser,reminder,coordinator:c,opened,date}=await setup();
  expect((await repo.read()).state.reminder).toEqual({enabled:false,minute:1320,lastDate:null});
  expect(reminder.scheduled).toBeNull();
  expect((await c.command({kind:'reminder',enabled:true,minute:1320})).ok).toBe(true);
  const alarm=reminder.scheduled!;expect(alarm).toBe(Date.UTC(2026,11,17,16,30));
  browser.clock=alarm;await c.reminderAlarm(alarm);await c.reminderAlarm(alarm);
  expect(reminder.popups).toBe(1);expect((await repo.read()).state.reminder.lastDate).toBe(date);
  expect(reminder.shown).toBe(true);
  await c.command({kind:'open',page:'receipt'});expect(opened).toEqual(['reminder']);
  await c.command({kind:'receiptViewed',date:'2026-12-16'});expect(reminder.shown).toBe(true);
  await c.command({kind:'receiptViewed',date});expect(reminder.shown).toBe(false);
  expect((await repo.read()).state.features.reminderPending).toBeNull();
  await c.command({kind:'open',page:'receipt'});expect(opened).toEqual(['reminder','receipt']);
  await c.command({kind:'reminder',enabled:true,minute:1200});
  expect(reminder.scheduled).toBe(Date.UTC(2026,11,18,14,30));
  await c.command({kind:'reminder',enabled:false,minute:1200});expect(reminder.scheduled).toBeNull();
});
it('re-arms a future time on the same date for private testing, once per selected alarm',async()=>{
  const {repo,browser,reminder,coordinator:c,date}=await setup();
  await c.command({kind:'reminder',enabled:true,minute:1320});
  const first=reminder.scheduled!;
  browser.clock=first;
  await c.reminderAlarm(first);
  expect(reminder.popups).toBe(1);
  expect(reminder.shown).toBe(true);
  await c.command({kind:'reminder',enabled:true,minute:1330});
  const second=reminder.scheduled!;
  expect(second).toBe(first+10*60000);
  expect(reminder.shown).toBe(false);
  expect((await repo.read()).state.reminder.lastDate).toBeNull();
  await c.reminderAlarm(first);
  expect(reminder.popups).toBe(1);
  expect(reminder.scheduled).toBe(second);
  browser.clock=second;
  await c.reminderAlarm(second);
  await c.reminderAlarm(second);
  expect(reminder.popups).toBe(2);
  expect((await repo.read()).state.reminder.lastDate).toBe(date);
  await c.command({kind:'reminder',enabled:true,minute:1330});
  expect(reminder.scheduled).toBe(second+24*60*60000);
  await c.command({kind:'reminder',enabled:false,minute:1340});
  await c.command({kind:'reminder',enabled:true,minute:1340});
  expect(reminder.scheduled).toBe(second+10*60000);
});

it('clears the reminder on pause and reset, and repairs it on resume independently of permission',async()=>{
  const {repo,browser,reminder,coordinator:c}=await setup();reminder.permission=true;
  await c.command({kind:'reminder',enabled:true,minute:1320});const alarm=reminder.scheduled!;
  await c.command({kind:'pause'});expect(reminder.scheduled).toBeNull();
  browser.clock=alarm;await c.reminderAlarm(alarm);expect(reminder.popups).toBe(0);
  await c.command({kind:'resume'});expect(reminder.scheduled).toBe(Date.UTC(2026,11,18,16,30));
  reminder.permission=false;await c.gentlePermissionLost();expect(reminder.scheduled).toBe(Date.UTC(2026,11,18,16,30));
  expect((await repo.read()).state.reminder.enabled).toBe(true);
  reminder.permission=true;await c.command({kind:'reminder',enabled:true,minute:1320});
  await c.command({kind:'reset'});expect(reminder.scheduled).toBeNull();
  expect((await repo.read()).state.reminder).toEqual({enabled:false,minute:1320,lastDate:null});
});
it('skips stale alarms, missing activity and deletion racing with notification preparation',async()=>{
  const {repo,browser,reminder,coordinator:c,date}=await setup();reminder.permission=true;
  await c.command({kind:'reminder',enabled:true,minute:1320});const first=reminder.scheduled!;
  browser.clock=first+30*60000;await c.reminderAlarm(first);expect(reminder.popups).toBe(0);
  // Another date has no recorded activity.
  browser.clock=reminder.scheduled!;await c.reminderAlarm(browser.clock);expect(reminder.popups).toBe(0);
  browser.clock=Date.UTC(2026,11,17,12);
  const snap=await repo.read();snap.state.reminder.lastDate=null;snap.state.watermark=browser.clock;
  await repo.commit(snap,{},[]);
  await c.command({kind:'reminder',enabled:true,minute:1320});browser.clock=reminder.scheduled!;
  let entered!:()=>void,release!:()=>void;
  const ready=new Promise<void>(r=>entered=r),wait=new Promise<void>(r=>release=r);
  const original=repo.days.bind(repo);
  repo.days=async(...args)=>{entered();await wait;return original(...args);};
  const notify=c.reminderAlarm(browser.clock);await ready;
  const erase=c.command({kind:'delete',date});release();await notify;await erase;
  expect(reminder.popups).toBe(0);
});

it.each([true,false])('keeps Gentle notification permission independent, daily reminder first disable %s',async first=>{
  const {repo,reminder,coordinator:c,date,opened}=await setup();
  const generation=(await repo.read()).state.generation;
  const rule={kind:'rule',key:'example.com',mode:'Gentle',minutes:1,date,generation,confirm:false,ask:false} as const;
  expect((await c.command(rule)).ok).toBe(false);
  expect((await c.command({...rule,confirm:true})).ok).toBe(true);
  expect((await repo.read()).state.features.rules[rule.key]?.noticed).toBe(true);
  expect((await c.command({kind:'alerts',enabled:true})).ok).toBe(false);
  reminder.permission=true;
  await c.command({kind:'reminder',enabled:true,minute:1320});
  await c.command({kind:'alerts',enabled:true});
  await c.gentleClicked();expect(opened).toEqual(['overview']);
  const off=()=>c.command({kind:'reminder',enabled:false,minute:1320});
  const remove=async()=>c.command({...rule,generation:(await repo.read()).state.generation,minutes:0});
  await (first?off():remove());expect(reminder.permission).toBe(first);
  await (first?remove():off());expect(reminder.permission).toBe(false);
});

it('keeps a background nudge across worker recreation and a later reporting date, until the receipt is viewed',async()=>{
  const {repo,browser,reminder,coordinator:c,date}=await setup();
  reminder.foreground=false;
  expect((await c.command({kind:'reminder',enabled:true,minute:1320})).ok).toBe(true);
  browser.clock=reminder.scheduled!;
  await c.reminderAlarm(browser.clock);
  expect(reminder.shown).toBe(true);expect(reminder.popups).toBe(0);
  expect((await repo.read()).state.features.reminderPending).toBe(date);
  const restarted=new TestReminder(),worker=new Coordinator(repo,browser,async()=>false,async()=>{},restarted);
  await worker.event({kind:'refresh'});
  expect(restarted.shown).toBe(true);expect(restarted.attempts).toBe(0);
  browser.clock=restarted.scheduled!;await worker.reminderAlarm(browser.clock);
  expect(restarted.shown).toBe(true);expect(restarted.popups).toBe(0);
  await worker.command({kind:'delete',date});
  expect(restarted.shown).toBe(false);
  expect((await repo.read()).state.features.reminderPending).toBeNull();
});

it('clears a delivered nudge on disable, time change and pause without replaying the day',async()=>{
  for(const command of [{kind:'pause'},{kind:'reminder',enabled:false,minute:1320},{kind:'reminder',enabled:true,minute:1200}] as const){
    const {repo,browser,reminder,coordinator:c,date}=await setup();
    await c.command({kind:'reminder',enabled:true,minute:1320});
    const alarm=reminder.scheduled!;browser.clock=alarm;await c.reminderAlarm(alarm);
    expect(reminder.shown).toBe(true);
    await c.command(command);
    expect(reminder.shown).toBe(false);
    expect((await repo.read()).state.features.reminderPending).toBeNull();
    expect((await repo.read()).state.reminder.lastDate).toBe(date);
    await c.reminderAlarm(alarm);expect(reminder.popups).toBe(1);
  }
});


it('keeps the icon independent of the duration badge and opens only a verified foreground popup',async()=>{
  const setIcon=vi.fn(async()=>{}),setTitle=vi.fn(async()=>{}),openPopup=vi.fn(async()=>{});
  let contexts:unknown[]=[];
  let sample:Sample={candidate:{site:'example.com',tab:1,window:2,sound:false},idle:'active'};
  const chromeMock={action:{setIcon,setTitle,openPopup},runtime:{ContextType:{POPUP:'POPUP'},getContexts:async()=>contexts}};
  vi.stubGlobal('chrome',chromeMock);
  try{
    const reminder=new ChromeReminder(async()=>sample);
    await reminder.indicator(true);await reminder.indicator(true);
    expect(setIcon).toHaveBeenCalledTimes(1);
    expect(setIcon).toHaveBeenLastCalledWith({path:{16:'assets/icon-reminder-16.png',32:'assets/icon-reminder-32.png',48:'assets/icon-reminder-48.png',128:'assets/icon-reminder-128.png'}});
    await reminder.openPopup(180,()=>true);expect(openPopup).toHaveBeenLastCalledWith({windowId:2});
    contexts=[{}];await reminder.openPopup(180,()=>true);
    contexts=[];sample={candidate:null,idle:'active',reason:'no-focus'};await reminder.openPopup(180,()=>true);
    sample={candidate:null,idle:'locked',reason:'locked'};await reminder.openPopup(180,()=>true);
    await reminder.openPopup(180,()=>false);
    Object.assign(chromeMock.action,{openPopup:undefined});await reminder.openPopup(180,()=>true);
    expect(openPopup).toHaveBeenCalledTimes(1);
    await reminder.indicator(false);
    expect(setIcon).toHaveBeenLastCalledWith({path:{16:'assets/icon-16.png',32:'assets/icon-32.png',48:'assets/icon-48.png',128:'assets/icon-128.png'}});
  }finally{vi.unstubAllGlobals();}
});


it.each([false,true])('retires the legacy reminder grant only when Gentle is not opted in (%s)',async alerts=>{
  const {repo,reminder,coordinator:c,date}=await setup();
  reminder.permission=true;
  const snap=await repo.read();snap.state.features.legacyReminderCleanup=true;
  snap.state.reminder.enabled=true;
  if(alerts){
    snap.state.features.rules['example.com']={mode:'Gentle',minutes:5,ask:false,revision:1,limit:300000,noticed:false,choice:null};
    snap.state.features.alerts=true;
  }
  await repo.commit(snap,{},[]);
  await c.command({kind:'read'});
  const state=(await repo.read()).state;
  expect(state.features.legacyReminderCleanup).toBe(false);
  expect(state.reminder.enabled).toBe(true);expect(state.features.alerts).toBe(alerts);
  expect(reminder.permission).toBe(alerts);expect(reminder.scheduled).not.toBeNull();
});
