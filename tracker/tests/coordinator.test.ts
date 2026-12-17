import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { Coordinator } from '../src/coordinator';
import { Repository } from '../src/repository';
import type { BrowserPort, Sample } from '../src/browser';
import { total } from '../src/core';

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
  expect((await new Coordinator(repo,browser).command({kind:'read'})).ok).toBe(false);
  expect(browser.queries).toBe(before);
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
  expect(browser.queries).toBe(before);expect(browser.permitted).toBe(false);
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
  const unearned=await c.command({...base,includeCharacter:true});expect(unearned.ok&&unearned.numbers?.character).toBeUndefined();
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
