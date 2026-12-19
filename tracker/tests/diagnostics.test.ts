import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { Chromium, type BrowserPort, type Sample } from '../src/browser';
import { Coordinator } from '../src/coordinator';
import { initial, observe, total, type Days, type Observation } from '../src/core';
import { addDiagnosticIncident, addDiagnosticInterval, diagnosticExport, diagnosticReport, DIAGNOSTIC_BUDGET, incidentReasons, intervalReasons, newDiagnostics, validDiagnostics } from '../src/diagnostics';
import { validCommand, validResponse, previousReminderResponse } from '../src/protocol';
import { duration, exactDuration } from '../src/print';
import { Repository } from '../src/repository';

const t0=Date.UTC(2026,11,19,10);
const date='2026-12-19';
const sound={site:'canary-example.com',tab:7,window:1,sound:true};
const silent={...sound,sound:false};
function observation(at:number,idle:Observation['idle'],candidate:Observation['candidate'],hint:Observation['hint']={kind:'refresh'},lag=0):Observation{
  return {at:t0+at,end:t0+at+lag,idle,candidate,hint,nonce:'n'};
}
function setup(){
  const state=initial('UTC');state.status='on';state.consent=1;
  const baseline=structuredClone(state);
  state.diagnostics=newDiagnostics(t0);
  const days:Days={},expected:Days={};
  return {state,days,expected,step(o:Observation){observe(state,days,o);observe(baseline,expected,o);expect(days).toEqual(expected);
    const {diagnostics,...accounting}=state;expect(accounting).toEqual(baseline);}};
}
it('preserves all accepted intervals, including retrospective audio, and counts only settled disjoint durations',()=>{
  const {state,days,step}=setup();
  step(observation(0,'active',silent));
  step(observation(10_000,'idle',silent,{kind:'idle'}));
  step(observation(12_000,'idle',sound,{kind:'tab',tab:7,sound:true}));
  step(observation(14_000,'idle',sound,{kind:'tab',tab:7},50));
  expect(state.diagnostics!.days[date]?.intervals.SOUND_ONLY).toBeUndefined();
  step(observation(17_000,'idle',sound));
  expect(state.diagnostics!.days[date]?.intervals.SOUND_ONLY?.ms).toBe(5000);
  expect(state.diagnostics!.days[date]?.intervals.OBSERVATION_LATENCY).toBeUndefined();
  step(observation(28_000,'idle',silent,{kind:'tab',tab:7,sound:true}));
  step(observation(30_000,'idle',sound,{kind:'tab',tab:7,sound:true}));
  step(observation(33_000,'idle',silent,{kind:'tab',tab:7,sound:true}));
  step(observation(125_000,'active',silent));
  const last=observation(126_000,'active',silent);
  step(last);step(last);
  const d=state.diagnostics!.days[date]!;
  expect(d.intervals.ACTIVE?.ms).toBe(11_000);
  expect(d.intervals.SOUND_ONLY?.ms).toBe(16_000);
  expect(d.intervals.IDLE_NO_AUDIO?.ms).toBe(4000);
  expect(d.intervals.AUDIO_NOT_SUSTAINED?.ms).toBe(3000);
  expect(d.intervals.GAP_EXCEEDED?.ms).toBe(92_000);
  expect(d.incidents.AUDIO_CONFIRMED?.ms).toBe(5000);
  expect(d.incidents.AUDIO_QUALIFICATION_FAILED?.count).toBe(1);
  expect(total(days[date]!)).toBe(27_000);
  expect(Object.values(d.intervals).reduce((sum,v)=>sum+v.ms,0)).toBe(126_000);
  expect(JSON.stringify(state.diagnostics)).not.toContain(sound.site);
});

it('classifies uncertain observations separately from a short sound episode and clips an opt-in boundary',()=>{
  const {state,step}=setup();
  step(observation(0,'idle',sound));
  step(observation(6000,'idle',silent,{kind:'tab',tab:7,sound:true}));
  expect(state.diagnostics!.days[date]!.intervals.AUDIO_UNCONFIRMED?.ms).toBe(6000);
  step(observation(7000,'active',silent,{kind:'idle'}));
  state.diagnostics=newDiagnostics(t0+7500);
  step({...observation(9000,'locked',null,{kind:'uncertain'},250),diagnosticReason:'UNSTABLE_OBSERVATION'});
  const d=state.diagnostics!.days[date]!;
  expect(d.intervals.UNSTABLE_OBSERVATION?.ms).toBe(1500);
  expect(d.intervals.OBSERVATION_LATENCY?.ms).toBe(250);
  expect(d.incidents.UNSTABLE_OBSERVATION?.count).toBe(1);
  step(observation(10_000,'active',silent));
  expect(d.intervals.ACTIVE).toBeUndefined();
});

it('uses only existing browser reads for diagnostic flags',async()=>{
  const w={id:1,type:'normal',incognito:false,state:'normal',focused:true};
  const tab={id:7,windowId:1,active:true,incognito:false,discarded:false,audible:true,mutedInfo:{muted:true},url:'https://canary-example.com/'};
  const query=vi.fn().mockResolvedValue([tab]),windows=vi.fn().mockResolvedValue([w]),idle=vi.fn().mockResolvedValue('idle');
  vi.stubGlobal('chrome',{idle:{queryState:idle},windows:{getAll:windows},tabs:{query}});
  try{
    const port=new Chromium();
    const plain=await port.sample(180);
    const calls=[query.mock.calls.length,windows.mock.calls.length,idle.mock.calls.length];
    const detailed=await port.sample(180,true);
    expect(detailed).toEqual({...plain,diagnosticReason:'TAB_MUTED'});
    expect([query.mock.calls.length,windows.mock.calls.length,idle.mock.calls.length]).toEqual(calls.map(n=>n*2));
    windows.mockResolvedValue([{...w,type:'popup'}]);
    expect(await port.sample(180,true)).toMatchObject({candidate:null,reason:'no-focus',diagnosticReason:'UNSUPPORTED_WINDOW'});
  }finally{vi.unstubAllGlobals();}
});

class Port implements BrowserPort{
  wall=t0; enabled=false; queries=0; nonceValue=crypto.randomUUID();
  now(){return this.wall;} async nonce(){return this.nonceValue;}
  async permit(){return this.enabled;} async latch(v:boolean){this.enabled=v;}
  async alarms(){} threshold(){} invalidate(){}
  async sample():Promise<Sample>{this.queries++;return {idle:'active',candidate:silent};}
}
it('isolates opt-in, read/export snapshots, clearing, pause, date erasure and reset from sampling',async()=>{
  const repo=new Repository(crypto.randomUUID()),port=new Port(),coord=new Coordinator(repo,port,async()=>true);
  const command=(c:Parameters<Coordinator['command']>[0])=>coord.command(c,undefined,'options');
  expect((await command({kind:'start',idle:180,audio:true,exclusions:[]})).ok).toBe(true);
  expect((await repo.read()).state.diagnostics).toBeUndefined();
  const before=port.queries;
  expect(await coord.command({kind:'diagnosticsSet',enabled:true})).toEqual({ok:false,error:'invalid'});
  expect((await command({kind:'diagnosticsSet',enabled:true})).ok).toBe(true);
  expect(port.queries).toBe(before);
  port.wall+=15_000;
  await coord.event({kind:'refresh'},undefined,undefined,undefined,undefined,false,port.wall-2000);
  const response=await command({kind:'diagnosticsRead'});
  expect(response.ok&&response.diagnostics?.days[date]?.intervals.ACTIVE?.ms).toBe(15_000);
  expect(response.ok&&response.diagnostics?.days[date]?.incidents.CHECKPOINT?.ms).toBe(2000);
  expect(validResponse(response)).toBe(true);
  expect(JSON.stringify(response)).not.toContain(sound.site);
  expect(port.queries).toBe(before+1);
  expect((await command({kind:'pause'})).ok).toBe(true);
  const paused=structuredClone((await repo.read()).state.diagnostics);
  const pausedQueries=port.queries;port.wall+=60000;
  await coord.event({kind:'refresh'},undefined,undefined,undefined,undefined,false,port.wall-1000);
  expect((await repo.read()).state.diagnostics).toEqual(paused);
  expect(port.queries).toBe(pausedQueries);
  const popup=await coord.command({kind:'read'});
  expect(popup.ok&&popup.report?.diagnosticDates).toBeUndefined();
  expect((await command({kind:'delete',date})).ok).toBe(true);
  expect((await repo.read()).state.diagnostics?.days).toEqual({});
  expect((await command({kind:'diagnosticsClear'})).ok).toBe(true);
  expect((await repo.read()).state.diagnostics?.since).toBe(port.wall);
  expect((await command({kind:'diagnosticsSet',enabled:false})).ok).toBe(true);
  expect((await repo.read()).state.diagnostics).toBeUndefined();
  await command({kind:'diagnosticsSet',enabled:true});
  await command({kind:'reset'});
  expect((await repo.read()).state.diagnostics).toBeUndefined();
});

it('retains at most seven daily aggregates within budget, validates codes and seals updates atomically',async()=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snap=await repo.read();
  snap.state.consent=1;snap.state.status='paused';snap.state.diagnostics=newDiagnostics(t0);
  const d=snap.state.diagnostics;
  for(let day=1;day<=8;day++){
    const key='2026-12-'+String(day).padStart(2,'0');
    for(const reason of intervalReasons)addDiagnosticInterval(d,key,reason,1_000_000);
    for(const reason of incidentReasons)addDiagnosticIncident(d,key,reason,1_000_000);
  }
  expect(Object.keys(d.days)).toHaveLength(7);
  expect(JSON.stringify(d).length).toBeLessThan(DIAGNOSTIC_BUDGET);
  const largest=structuredClone(d);
  for(const day of Object.values(largest.days))for(const metric of [...Object.values(day.intervals),...Object.values(day.incidents)]){
    metric.count=metric.ms=metric.maxMs=Number.MAX_SAFE_INTEGER;
  }
  expect(validDiagnostics(largest)).toBe(true);
  expect(JSON.stringify(largest).length).toBeLessThan(DIAGNOSTIC_BUDGET);
  const exported=diagnosticExport(diagnosticReport(d,180,true));
  expect(exported.reasonGroups.intentionallyUncredited).toContain('TAB_MUTED');
  expect(exported.reasonGroups.unverified).toContain('GAP_EXCEEDED');
  expect(exported.reasonGroups.credited).toContain('SOUND_ONLY');
  expect(validDiagnostics(d)).toBe(true);
  expect(validDiagnostics({...d,site:sound.site})).toBe(false);
  expect(validCommand({kind:'diagnosticsSet',enabled:true,site:sound.site})).toBe(false);
  expect(validResponse({ok:true,diagnostics:{...diagnosticReport(d,180,true),site:sound.site}})).toBe(false);
  expect(await repo.commit(snap,{},[],()=>false)).toBe(false);
  expect((await repo.read()).state.diagnostics).toBeUndefined();
  await repo.commit(snap,{},[]);
  const stale=await repo.read(),latest=await repo.read();
  await repo.maintain(latest,'2026-12-13',Date.UTC(2026,11,13));
  expect(Object.keys(latest.state.diagnostics!.days)).toEqual(['2026-12-07','2026-12-08']);
  await repo.commit(latest,{},[]);
  await expect(repo.commit(stale,{},[])).rejects.toThrow();
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const raw=await new Promise<unknown[]>((resolve,reject)=>{const r=db.transaction('sealed').objectStore('sealed').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  db.close();
  expect(JSON.stringify(raw,(_,value)=>value instanceof ArrayBuffer?new TextDecoder().decode(value):value)).not.toContain('AUDIO_NOT_SUSTAINED');
  expect((await repo.read()).state.diagnostics?.days).toEqual(latest.state.diagnostics?.days);
});

it('keeps receipt formatting and offers exact private durations',()=>{
  expect(duration(1_199_820)).toBe('19 min');
  expect(exactDuration(1_199_820)).toBe('19m 59.820s');
  expect(exactDuration(3_600_001)).toBe('1h 00m 00.001s');
  expect(exactDuration(0)).toBe('0s');
  expect(previousReminderResponse({ok:true,report:{workerProtocol:7}})).toBeNull();
});
