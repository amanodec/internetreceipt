import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { Coordinator } from '../src/coordinator';
import { Repository } from '../src/repository';
import type { BrowserPort, Sample } from '../src/browser';
import { total } from '../src/core';
import { previousReminderResponse, validCommand, validResponse } from '../src/protocol';

class FakeBrowser implements BrowserPort {
  clock=Date.UTC(2026,11,17,10);
  marker=crypto.randomUUID();
  permitted=false;
  queries=0;
  alarm=false;
  invalidations=0;
  next:Sample={candidate:{site:'example.com',tab:1,window:1,sound:false},idle:'active'};
  waitForSample:Promise<void>|null=null;
  now(){return this.clock;}
  async nonce(){return this.marker;}
  async permit(){return this.permitted;}
  async latch(value:boolean){this.permitted=value;}
  async alarms(enabled:boolean){this.alarm=enabled;}
  async sample(){this.queries++;await this.waitForSample;return this.next;}
  threshold(){}
  invalidate(){this.invalidations++;}
}
const setup=()=>{
  const repo=new Repository(crypto.randomUUID()),browser=new FakeBrowser();
  const coordinator=new Coordinator(repo,browser);
  return {repo,browser,coordinator};
};
it('does not sample before consent, recreates worker and fences exclusion and deletion',async()=>{
  const {repo,browser,coordinator:c}=setup();
  await c.event({kind:'refresh'});
  expect(browser.queries).toBe(0);expect(browser.alarm).toBe(false);
  expect((await c.command({kind:'start',idle:180,audio:true,exclusions:[]})).ok).toBe(true);
  browser.clock+=20000;
  const resumed=new Coordinator(repo,browser);
  const read=await resumed.command({kind:'read'});
  expect(read.ok&&read.report?.day&&total(read.report.day)).toBe(20000);
  const generation=read.ok?read.report!.generation:-1;
  expect((await resumed.command({kind:'exclude',key:'example.com'})).ok).toBe(true);
  browser.clock+=20000;
  const noMore=await resumed.command({kind:'read'});
  expect(noMore.ok&&noMore.report?.day&&total(noMore.report.day)).toBe(20000);
  expect(await resumed.command({kind:'export',date:'2026-12-17',generation})).toEqual({ok:false,error:'stale'});
  expect((await resumed.command({kind:'delete',date:'2026-12-17'})).ok).toBe(true);
  const after=await resumed.command({kind:'read'});
  expect(after.ok&&after.report?.day&&total(after.report.day)||0).toBe(0);
  expect((await resumed.command({kind:'reset'})).ok).toBe(true);
  expect(browser.permitted).toBe(false);expect(browser.alarm).toBe(false);
  const persisted=await new Coordinator(repo,browser).command({kind:'read'});
  expect(persisted.ok&&persisted.report?.status).toBe('off');
});
it('fences an in-flight sample immediately on pause and never replays it',async()=>{
  const {repo,browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=20000;
  let release!:()=>void;
  browser.waitForSample=new Promise<void>(r=>{release=r;});
  const query=c.event({kind:'refresh'});
  while(browser.queries<2)await new Promise(r=>setTimeout(r,1));
  const pause=c.command({kind:'pause'});
  expect(browser.permitted).toBe(false);
  release();await query;
  const result=await pause;
  expect(result.ok&&result.report?.status).toBe('paused');
  browser.waitForSample=null;browser.clock+=40000;
  const before=browser.queries;
  await new Coordinator(repo,browser).command({kind:'read'});
  expect(browser.queries).toBe(before);
  const read=await c.command({kind:'resume'});
  expect(read.ok&&read.report?.status).toBe('on');
  browser.clock+=10000;
  const end=await c.command({kind:'read'});
  expect(end.ok&&end.report?.day&&total(end.report.day)).toBe(10000);
});
it('drops continuity after browser restart and a missing latch', async()=>{
  const {repo,browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=60000;browser.marker=crypto.randomUUID();
  const fresh=new Coordinator(repo,browser);await fresh.command({kind:'read'});
  browser.clock+=20000;const read=await fresh.command({kind:'read'});
  expect(read.ok&&read.report?.day&&total(read.report.day)).toBe(20000);
  browser.permitted=false;
  const before=browser.queries;
  const recovered=new Coordinator(repo,browser);
  const paused=await recovered.command({kind:'read'});
  expect(paused.ok&&paused.report?.status).toBe('paused');
  expect(paused.ok&&paused.report?.day&&total(paused.report.day)).toBe(20000);
  expect(browser.queries).toBe(before);expect(browser.permitted).toBe(false);
  expect((await repo.read()).state.cursor).toBeNull();
  browser.clock+=30000;await recovered.command({kind:'resume'});
  browser.clock+=10000;const later=await recovered.command({kind:'read'});
  expect(later.ok&&later.report?.day&&total(later.report.day)).toBe(30000);
});

it('reports a failed durable latch write and persists the independent paused state',async()=>{
  const {repo,browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.latch=async()=>{throw Error('Injected stop latch failure');};
  expect(await c.command({kind:'pause'})).toEqual({ok:false,error:'stop-failed'});
  expect((await repo.read()).state.status).toBe('paused');
  const before=browser.queries;
  await new Coordinator(repo,browser).command({kind:'read'});
  expect(browser.queries).toBe(before);
});

it('retries a simulated quota failure with a fresh anchor and no replay',async()=>{
  const {repo,browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  const commit=repo.commit.bind(repo);
  let failed=false;
  repo.commit=async(...args)=>{
    if(!failed){failed=true;throw new DOMException('Synthetic quota','QuotaExceededError');}
    return commit(...args);
  };
  browser.clock+=20000;await c.event({kind:'refresh'});
  browser.clock+=10000;const read=await c.command({kind:'read'});
  expect(read.ok&&read.report?.day&&total(read.report.day)).toBe(10000);
});

it('freezes and reports a clock rollback without sampling or showing possibly expired records',async()=>{
  const {browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  const before=browser.queries;
  browser.clock-=1000;
  expect(await c.command({kind:'read'})).toEqual({ok:false,error:'clock'});
  expect(browser.queries).toBe(before);expect(browser.permitted).toBe(true);
  browser.clock+=2000;
  const recovered=await c.command({kind:'read'});
  expect(recovered.ok&&recovered.report?.status).toBe('on');
  expect((recovered.ok&&recovered.report?.day?.sites['example.com']?.ms)||0).toBe(0);
});

it('keeps enabled status and explains lost focus without adding an uncertain interval',async()=>{
  const {browser,coordinator:c}=setup();
  const active=await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  expect(active.ok&&active.report?.activity).toBe('active');
  browser.clock+=20000;
  await c.command({kind:'read'});
  const site=browser.next;
  browser.clock+=10000;
  browser.next={candidate:null,idle:'active',reason:'no-focus'};
  const unfocused=await c.command({kind:'read'});
  expect(unfocused.ok&&unfocused.report?.status).toBe('on');
  expect(unfocused.ok&&unfocused.report?.activity).toBe('no-focus');
  expect(unfocused.ok&&unfocused.report?.day&&total(unfocused.report.day)).toBe(20000);
  browser.clock+=15000;
  browser.next=site;
  const returned=await c.command({kind:'read'});
  expect(returned.ok&&returned.report?.activity).toBe('active');
  browser.clock+=10000;
  const later=await c.command({kind:'read'});
  expect(later.ok&&later.report?.day&&total(later.report.day)).toBe(30000);
});

it('distinguishes idle, excluded, no eligible site, locked and paused observations',async()=>{
  const {browser,coordinator:c}=setup();
  const site=browser.next;
  await c.command({kind:'start',idle:180,audio:false,exclusions:[]});
  browser.next={...site,idle:'idle'};
  await c.event({kind:'idle'},'idle');
  const idle=await c.command({kind:'read'});
  expect(idle.ok&&idle.report?.activity).toBe('idle');
  browser.next=site;
  const excluded=await c.command({kind:'exclude',key:'example.com'});
  expect(excluded.ok&&excluded.report?.activity).toBe('excluded');
  browser.next={candidate:null,idle:'active',reason:'no-site'};
  const noSite=await c.command({kind:'read'});
  expect(noSite.ok&&noSite.report?.activity).toBe('no-site');
  browser.next={candidate:null,idle:'locked',reason:'locked'};
  const locked=await c.command({kind:'read'});
  expect(locked.ok&&locked.report?.activity).toBe('locked');
  const paused=await c.command({kind:'pause'});
  expect(paused.ok&&paused.report?.activity).toBeNull();
});

it('takes one fresh sample after a transient read uncertainty without replaying the lost interval',async()=>{
  const {browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  const sample=browser.sample.bind(browser);
  let attempts=0;
  browser.sample=async()=>{
    attempts++;
    if(attempts===1)throw Error('Synthetic unstable foreground');
    return sample();
  };
  browser.clock+=20000;
  const recovered=await c.command({kind:'read'});
  expect(attempts).toBe(2);
  expect(recovered.ok&&recovered.report?.activity).toBe('active');
  expect(recovered.ok&&recovered.report?.day&&total(recovered.report.day)||0).toBe(0);
  browser.clock+=10000;
  const later=await c.command({kind:'read'});
  expect(later.ok&&later.report?.day&&total(later.report.day)).toBe(10000);
});

it('archives prospectively across worker recreation, deletes both histories, and disables without backfill',async()=>{
  const {repo,browser,coordinator:c}=setup();
  const response=await c.command({kind:'start',idle:180,audio:true,exclusions:[],retention:7,archive:true});
  expect(response.ok&&response.report?.archiveStart).toBe('2026-12-18');
  browser.clock+=20000;await c.command({kind:'read'});
  browser.clock+=86400000;const recreated=new Coordinator(repo,browser);
  await recreated.command({kind:'read'});browser.clock+=20000;await recreated.command({kind:'read'});
  browser.clock+=86400000;await recreated.command({kind:'read'});
  let snap=await repo.read();expect(Object.keys(snap.state.summaryRefs)).toEqual(['2026-12-18']);
  expect((await repo.summaries(snap,['2026-12-18']))['2026-12-18']?.total).toBe(20000);
  await recreated.command({kind:'delete',date:'2026-12-18'});snap=await repo.read();
  expect(snap.state.refs['2026-12-18']).toBeUndefined();expect(snap.state.summaryRefs).toEqual({});
  browser.clock+=20000;await recreated.command({kind:'read'});
  browser.clock+=86400000;await recreated.command({kind:'read'});
  expect(Object.keys((await repo.read()).state.summaryRefs)).toEqual(['2026-12-19']);
  await recreated.command({kind:'archive',enabled:false});
  expect((await repo.read()).state.summaryRefs).toEqual({});
  const again=await recreated.command({kind:'archive',enabled:true});
  expect(again.ok&&again.report?.archiveStart).toBe('2026-12-21');
  expect((await repo.read()).state.summaryRefs).toEqual({});
  const paused=await recreated.command({kind:'pause'});expect(paused.ok).toBe(true);
  browser.clock+=8*86400000;await recreated.maintenance();
  expect((await repo.read()).state.refs).toEqual({});
});

it('exports only an earned character ID when requested, with no site details or evidence',async()=>{
  const {repo,coordinator:c}=setup();
  const {newDay}=await import('../src/core');
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  await c.command({kind:'pause'});
  const snap=await repo.read();
  const day=newDay('2026-12-17',snap.state.version);
  day.sites={'example.com':{ms:1200000,visits:3},'example.org':{ms:600000,visits:2},'example.net':{ms:600000,visits:1}};
  day.buckets[48]=600000;day.buckets[49]=600000;day.buckets[50]=600000;day.buckets[51]=600000;
  day.coverage.fill(true);day.opens=31;day.longest=600000;
  await repo.commit(snap,{[day.date]:day},[]);
  const base={kind:'export' as const,date:day.date,generation:snap.state.generation};
  const plain=await c.command(base);expect(plain.ok&&plain.numbers?.character).toBeUndefined();
  const illustrated=await c.command({...base,includeCharacter:true});
  expect(illustrated.ok&&illustrated.numbers?.character).toBe('collector');
  expect(JSON.stringify(illustrated)).not.toMatch(/example|evidence/);
  day.partial=true;day.coverage.fill(false);await repo.commit(snap,{[day.date]:day},[]);
  const partial=await c.command({...base,includeCharacter:true});expect(partial.ok&&partial.numbers?.character).toBe('collector');
});

it('rejects export authorization when a deletion is queued during its report read',async()=>{
  const {repo,browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=20000;
  const read=await c.command({kind:'read'});
  expect(read.ok&&read.report?.day&&total(read.report.day)).toBe(20000);
  const base={kind:'export' as const,date:'2026-12-17',generation:read.ok?read.report!.generation:-1};
  const original=repo.days.bind(repo);
  let entered!:()=>void,release!:()=>void;
  const ready=new Promise<void>(r=>{entered=r;}),wait=new Promise<void>(r=>{release=r;});
  repo.days=async (...args)=>{entered();await wait;return original(...args);};
  const exportCheck=c.command(base);
  await ready;
  const erase=c.command({kind:'delete',date:base.date});
  release();
  expect(await exportCheck).toEqual({ok:false,error:'stale'});
  expect((await erase).ok).toBe(true);
});

it('fences a decision by source, document, nonce and single use across a worker restart',async()=>{
  const {repo,browser}=setup();
  const document=crypto.randomUUID(),sender={tab:2,window:1,document};
  let returns=0;
  const adapter={schedule:async()=>{},prepare:async()=>2,document:async()=>document,active:async()=>true,
    show:async()=>{},changed(){},resume:async()=>{returns++;}};
  const coordinator=()=>new Coordinator(repo,browser,undefined,undefined,undefined,adapter);
  const c=coordinator();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=60000;
  const read=await c.command({kind:'read'});
  if(!read.ok||!read.report)throw Error();
  const {today:date,generation}=read.report;
  const key='example.com';
  await c.command({kind:'rule',key,minutes:1,mode:'Mindful',ask:true,confirm:true,date,generation});
  const resume=coordinator(),slip=await resume.command({kind:'slip'},sender);
  if(!slip.ok||!slip.slip)throw Error('No slip');
  const action={kind:'answer',id:slip.slip.id,minutes:5} as const;
  expect((await resume.command(action,{...sender,document:crypto.randomUUID()})).ok).toBe(false);
  expect((await resume.command({...action,minutes:0},sender)).ok).toBe(false);
  const results=await Promise.all([resume.command(action,sender),resume.command(action,sender)]);
  expect(results.map(r=>r.ok)).toEqual([true,false]);expect(returns).toBe(1);
  const snap=await repo.read();
  expect(snap.state.features.rules[key]?.limit).toBe(360000);
  expect((await repo.days(snap,[date]))[date]?.notes?.[key]?.grants).toBe(1);
  await resume.command({kind:'delete',date});
  expect((await repo.read()).state.features.rules[key]).toMatchObject({limit:60000,choice:null});
  await resume.command({kind:'exclude',key});
  expect((await repo.read()).state.features.rules).toEqual({});
  expect((await resume.command(action,sender)).ok).toBe(false);
});

it('reports a Gentle limit only for the currently verified site and retains its receipt annotation',async()=>{
  const {browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=60000;
  const initial=await c.command({kind:'read'});
  if(!initial.ok||!initial.report)throw Error('Missing report');
  const {today:date,generation}=initial.report;
  await c.command({kind:'rule',key:'example.com',minutes:1,mode:'Gentle',ask:false,confirm:true,date,generation});
  const read=async()=>{
    const result=await c.command({kind:'read'});
    if(!result.ok||!result.report)throw Error('Missing report');
    return result.report;
  };
  expect((await read()).reachedSite).toBe('example.com');
  browser.next={candidate:{site:'example.org',tab:2,window:1,sound:false},idle:'active'};
  await c.event({kind:'activate',window:1,tab:2});
  const other=await read();
  expect(other.reachedSite).toBeNull();
  expect(other.day?.notes?.['example.com']?.reached).toBe(true);
  browser.next={candidate:{site:'example.com',tab:1,window:1,sound:false},idle:'active'};
  await c.event({kind:'activate',window:1,tab:1});
  expect((await read()).reachedSite).toBe('example.com');
  browser.next={candidate:null,idle:'active',reason:'no-focus'};
  await c.event({kind:'focus'});
  expect((await read()).reachedSite).toBeNull();
  await c.command({kind:'pause'});
  expect((await read()).reachedSite).toBeNull();
});

it('enables the badge on first tracking consent and respects an explicit disable through pause, resume and restart',async()=>{
  const {repo,browser,coordinator:c}=setup();
  const before=await c.command({kind:'read'});
  expect(before.ok&&before.report?.badge).toBe(false);
  const started=await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  expect(started.ok&&started.report?.badge).toBe(true);
  const disabled=await c.command({kind:'badgePreference',enabled:false});
  expect(disabled.ok&&disabled.report?.badge).toBe(false);
  await c.command({kind:'pause'});
  const restarted=new Coordinator(repo,browser);
  const resumed=await restarted.command({kind:'resume'});
  expect(resumed.ok&&resumed.report?.badge).toBe(false);
  const reset=await restarted.command({kind:'reset'});
  expect(reset.ok&&reset.report?.badge).toBe(false);
  const activatedAgain=await restarted.command({kind:'start',idle:180,audio:true,exclusions:[]});
  expect(activatedAgain.ok&&activatedAgain.report?.badge).toBe(true);
});

it('recovers a badge after popup dismissal without an activation event and stops retrying while paused',async()=>{
  const {repo,browser}=setup();
  const {ToolbarBadge}=await import('../src/badge');
  let text:string|null=null;
  const badge=new ToolbarBadge(browser,{paint:async view=>{text=view?.text??null;}});
  const c=new Coordinator(repo,browser,undefined,undefined,undefined,undefined,badge);
  const waitFor=async(predicate:()=>boolean)=>{
    for(let i=0;i<80;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,20));}
    throw Error('Badge did not settle');
  };
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=60000;await c.command({kind:'read'});
  await waitFor(()=>text==='1m');
  browser.clock+=1000;browser.next={candidate:null,idle:'active',reason:'no-focus'};
  await c.event({kind:'focus'},undefined,true);
  await waitFor(()=>text===null);
  // No new Chrome activation or focus event arrives when the native popup closes.
  // The first recovery sample can still see the popover's transient focus state.
  expect(await c.command({kind:'popupClosed'})).toEqual({ok:true});
  const first=browser.queries;
  await waitFor(()=>browser.queries>first);
  browser.clock+=5000;
  browser.next={candidate:{site:'example.com',tab:1,window:1,sound:false},idle:'active'};
  await waitFor(()=>text==='1m');
  const snap=await repo.read();
  const days=await repo.days(snap,Object.keys(snap.state.refs));
  expect(Object.values(days).reduce((ms,d)=>ms+total(d),0)).toBe(61000);
  c.recoverBadge();
  await c.command({kind:'pause'});
  const before=browser.queries;
  await new Promise(resolve=>setTimeout(resolve,650));
  expect(browser.queries).toBe(before);expect(text).toBeNull();
  await badge.clear();
});

it('keeps the toolbar badge steady without flicker when the toolbar popup opens and closes',async()=>{
  const {repo,browser}=setup();
  const {ToolbarBadge}=await import('../src/badge');
  const paints:(string|null)[]=[];
  const badge=new ToolbarBadge(browser,{paint:async view=>{paints.push(view?.text??null);}});
  const c=new Coordinator(repo,browser,undefined,undefined,undefined,undefined,badge);
  const waitFor=async(predicate:()=>boolean)=>{
    for(let i=0;i<80;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,20));}
    throw Error('Badge did not settle');
  };
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=60000;await c.command({kind:'read'});
  await waitFor(()=>paints.at(-1)==='1m');
  const beforePopup=paints.length;

  // Clicking the toolbar icon blurs the browser window slightly before popup-lifecycle connects.
  browser.clock+=1000;browser.next={candidate:null,idle:'active',reason:'no-focus'};
  await c.event({kind:'focus'},undefined,true);
  c.popupOpened();
  browser.clock+=2000;
  await c.command({kind:'read'});
  await new Promise(resolve=>setTimeout(resolve,260));
  expect(paints.slice(beforePopup)).toEqual([]);

  // Popup closes back onto the active site without blinking off; pause still clears immediately.
  browser.next={candidate:{site:'example.com',tab:1,window:1,sound:false},idle:'active'};
  c.popupClosed(true);
  await new Promise(resolve=>setTimeout(resolve,180));
  expect(paints.slice(beforePopup)).toEqual([]);
  const snap=await repo.read();
  const days=await repo.days(snap,Object.keys(snap.state.refs));
  expect(Object.values(days).reduce((ms,d)=>ms+total(d),0)).toBe(61000);
  await c.command({kind:'pause'});
  await waitFor(()=>paints.at(-1)===null);
});


it('recognizes only a valid earlier reminder report, keeping the current protocol strict',async()=>{
  const {browser,coordinator:c}=setup();
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  browser.clock+=10000;
  const current=await c.command({kind:'read'});
  expect(validResponse(current)).toBe(true);
  if(!current.ok||!current.report)throw Error('Synthetic report missing');
  const {workerProtocol,reminderPending,...older}=current.report;
  const old={ok:true,report:older};
  expect(validResponse(old)).toBe(false);
  expect(previousReminderResponse(old)).toEqual({...current.report,reminderPending:null});
  expect(previousReminderResponse({ok:true,report:{...older,reminderPending:'2026-12-17'}})?.reminderPending).toBe('2026-12-17');
  expect(previousReminderResponse({ok:true,report:{...older,day:{...older.day,sites:{invalid:{ms:-1,visits:1}}}}})).toBeNull();
  expect(previousReminderResponse({ok:true,report:{...older,workerProtocol:99}})).toBeNull();
});

it('preserves a saved recovery after importer removal and erases it with the date', async()=>{
  const {repo,browser,coordinator:c}=setup();
  const recovery={version:1 as const,date:'2026-12-17',zone:'Asia/Calcutta',foreground:'2m',estimate:'3m',
    rows:[{key:'example.com',visits:2,foreground:'2m',estimate:'3m'}]};
  await c.command({kind:'start',idle:180,audio:true,exclusions:[]});
  const zone=(await repo.read()).state.zone;
  recovery.zone=zone;
  browser.clock+=60000;
  await c.command({kind:'read'});
  const before=await c.command({kind:'read'});
  expect(before.ok&&before.report?.day&&total(before.report.day)).toBe(60000);
  // Fixture for the already attached, encrypted record written by 0.5.10.
  const saved=await repo.read();saved.recovery=recovery;
  await repo.commit(saved,{},[]);
  const loaded=await new Coordinator(repo,browser).command({kind:'read'});
  expect(loaded.ok&&loaded.report?.recovery).toEqual(recovery);
  expect(loaded.ok&&loaded.report?.day&&total(loaded.report.day)).toBe(60000);
  if(!loaded.ok||!loaded.report)throw Error('Synthetic recovery missing');
  const stale={ok:true,report:{...loaded.report,workerProtocol:3}};
  expect(validResponse(stale)).toBe(false);
  expect(previousReminderResponse(stale)?.recovery).toEqual(recovery);
  expect(previousReminderResponse({ok:true,report:{...loaded.report,workerProtocol:3,recovery:{...recovery,rows:[]}}})).toBeNull();
  expect(validCommand({kind:'importRecovery',recovery})).toBe(false);
  const removed=await c.command({kind:'delete',date:recovery.date});
  expect(removed.ok&&removed.report?.recovery).toBeNull();
});
