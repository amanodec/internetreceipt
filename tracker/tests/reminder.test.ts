import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { Coordinator } from '../src/coordinator';
import { Repository } from '../src/repository';
import { dateAt, newDay } from '../src/core';
import { nextReminder, reminderAt, type ReminderPort } from '../src/reminder';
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
  permission=false; scheduled:number|null=null; notifications=0; clears=0;
  async allowed(){return this.permission;}
  async schedule(when:number|null){this.scheduled=when;}
  async notify(){this.notifications++;}
  async clear(){this.clears++;}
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
it('starts off, requires granted permission, delivers once per date, opens only a local receipt, and changes time',async()=>{
  const {repo,browser,reminder,coordinator:c,opened,date}=await setup();
  expect((await repo.read()).state.reminder).toEqual({enabled:false,minute:1320,lastDate:null});
  expect(reminder.scheduled).toBeNull();
  expect((await c.command({kind:'reminder',enabled:true,minute:1320})).ok).toBe(false);
  reminder.permission=true;
  expect((await c.command({kind:'reminder',enabled:true,minute:1320})).ok).toBe(true);
  const alarm=reminder.scheduled!;expect(alarm).toBe(Date.UTC(2026,11,17,16,30));
  browser.clock=alarm;await c.reminderAlarm(alarm);await c.reminderAlarm(alarm);
  expect(reminder.notifications).toBe(1);expect((await repo.read()).state.reminder.lastDate).toBe(date);
  await c.reminderClicked();expect(opened).toEqual(['receipt']);
  await c.command({kind:'reminder',enabled:true,minute:1200});
  expect(reminder.scheduled).toBe(Date.UTC(2026,11,18,14,30));
  await c.command({kind:'reminder',enabled:false,minute:1200});expect(reminder.scheduled).toBeNull();
});
it('clears pending reminder on pause, repairs it on resume, permission removal and reset',async()=>{
  const {repo,browser,reminder,coordinator:c}=await setup();reminder.permission=true;
  await c.command({kind:'reminder',enabled:true,minute:1320});const alarm=reminder.scheduled!;
  await c.command({kind:'pause'});expect(reminder.scheduled).toBeNull();
  browser.clock=alarm;await c.reminderAlarm(alarm);expect(reminder.notifications).toBe(0);
  await c.command({kind:'resume'});expect(reminder.scheduled).toBe(Date.UTC(2026,11,18,16,30));
  reminder.permission=false;await c.reminderPermissionLost();expect(reminder.scheduled).toBeNull();
  expect((await repo.read()).state.reminder.enabled).toBe(false);
  reminder.permission=true;await c.command({kind:'reminder',enabled:true,minute:1320});
  await c.command({kind:'reset'});expect(reminder.scheduled).toBeNull();
  expect((await repo.read()).state.reminder).toEqual({enabled:false,minute:1320,lastDate:null});
});
it('skips stale alarms, missing activity and deletion racing with notification preparation',async()=>{
  const {repo,browser,reminder,coordinator:c,date}=await setup();reminder.permission=true;
  await c.command({kind:'reminder',enabled:true,minute:1320});const first=reminder.scheduled!;
  browser.clock=first+30*60000;await c.reminderAlarm(first);expect(reminder.notifications).toBe(0);
  // Another date has no recorded activity.
  browser.clock=reminder.scheduled!;await c.reminderAlarm(browser.clock);expect(reminder.notifications).toBe(0);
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
  expect(reminder.notifications).toBe(0);
});

it.each([true,false])('keeps independent notification consumers, reminder first disable %s',async first=>{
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
  await (first?off():remove());expect(reminder.permission).toBe(true);
  await (first?remove():off());expect(reminder.permission).toBe(false);
});
