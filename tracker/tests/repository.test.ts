import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { Repository } from '../src/repository';
import { initial, newDay } from '../src/core';

it('seals data, commits atomically, rejects stale revisions and recovers by explicit reset', async () => {
  const name=crypto.randomUUID();
  const repo=new Repository(name);
  const first=await repo.read();
  expect(first.state.status).toBe('off');
  const day=newDay('2026-12-17',1);
  day.sites['canary-example.com']={ms:1000,visits:1};
  day.buckets[0]=1000; day.longest=1000;
  first.state.refs[day.date]=crypto.randomUUID();
  await repo.commit(first,{[day.date]:day},[]);
  const second=await new Repository(name).read();
  const stale={...first,revision:0};
  expect((await repo.days(second,[day.date]))[day.date]).toEqual(day);
  await expect(repo.commit(stale,{},[])).rejects.toThrow();
  await repo.reset();
  expect((await repo.read()).state).toEqual(initial());
});

function rawDatabase(name:string){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const r=indexedDB.open(name);
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
}
async function rawEdit(name:string,edit:(store:IDBObjectStore)=>void){
  const db=await rawDatabase(name);
  await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('sealed','readwrite');
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);
    edit(tx.objectStore('sealed'));
  });db.close();
}
it('does not commit an observation fenced during encryption and stores no plaintext site keys',async()=>{
  const name=crypto.randomUUID(),repo=new Repository(name);
  const snap=await repo.read();
  const d=newDay('2026-12-17',1);
  d.sites['canary-example.com']={ms:1000,visits:1};d.buckets[0]=1000;d.longest=1000;
  expect(await repo.commit(snap,{[d.date]:d},[],()=>false)).toBe(false);
  expect((await repo.read()).state.refs).toEqual({});
  await repo.commit(snap,{[d.date]:d},[]);
  const db=await rawDatabase(name);
  const values=await new Promise<unknown[]>((resolve,reject)=>{
    const r=db.transaction('sealed').objectStore('sealed').getAll();
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  db.close();
  expect(values).toHaveLength(4);
  const serialized=JSON.stringify(values,(key,value)=>value instanceof ArrayBuffer?new TextDecoder().decode(value):value);
  expect(serialized).not.toContain('canary-example.com');
  expect(snap.key.extractable).toBe(false);
});
it('fails closed on missing key, sealed corruption and unknown schema then resets explicitly',async()=>{
  for(const failure of ['key','control','schema']){
    const name=crypto.randomUUID(),repo=new Repository(name);
    const snapshot=await repo.read();
    await repo.commit(snapshot,{},[]);
    await rawEdit(name,store=>{
      if(failure==='key')store.delete('key');
      else if(failure==='control')store.put({iv:new Uint8Array(12),bytes:new ArrayBuffer(32)},'control');
      else store.put({schema:99,revision:1},'meta');
    });
    await expect(repo.read()).rejects.toThrow();
    await repo.reset();
    expect((await repo.read()).state.status).toBe('off');
  }
});

it('aborts a guarded write inside the revision transaction without changing the prior data',async()=>{
  const repo=new Repository(crypto.randomUUID());
  const initialSnapshot=await repo.read();
  await repo.commit(initialSnapshot,{},[]);
  const snap=await repo.read();
  const d=newDay('2026-12-17',1);
  d.sites['example.com']={ms:1000,visits:1};d.buckets[0]=1000;d.longest=1000;
  let checks=0;
  expect(await repo.commit(snap,{[d.date]:d},[],()=>++checks===1)).toBe(false);
  const restored=await repo.read();
  expect(restored.revision).toBe(initialSnapshot.revision);
  expect(restored.state.refs).toEqual({});
});

it('migrates encrypted schema one in place and preserves paused history',async()=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snapshot=await repo.read();
  snapshot.state.status='paused';snapshot.state.consent=1;
  const day=newDay('2026-12-17',1);day.sites['example.com']={ms:1000,visits:1};day.buckets[0]=1000;day.longest=1000;
  await repo.commit(snapshot,{[day.date]:day},[]);
  const {retention,archiveStart,summaryRefs,theme,voice,siteHumor,reminder,features,focus,valuation,reflectionRefs,hasSiteNotes,...prior}=snapshot.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},snapshot.key,new TextEncoder().encode(JSON.stringify({...prior,schema:1})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const migrated=await repo.read();
  expect(migrated.state).toMatchObject({schema:6,status:'paused',retention:90,archiveStart:null,summaryRefs:{},reflectionRefs:{},hasSiteNotes:false,voice:'off',siteHumor:false,valuation:null,focus:{badge:true,sound:false,session:null,slip:null}});
  expect((await repo.days(migrated,[day.date]))[day.date]).toEqual(day);
  expect((await repo.read()).revision).toBe(migrated.revision);
});

it('migrates an encrypted schema two control with the reminder disabled and preserves activity',async()=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snapshot=await repo.read();
  snapshot.state.status='paused';snapshot.state.consent=1;snapshot.state.generation=17;
  const day=newDay('2026-12-17',1);day.sites['example.com']={ms:1000,visits:1};day.buckets[0]=1000;
  await repo.commit(snapshot,{[day.date]:day},[]);
  const {reminder,features,focus,valuation,reflectionRefs,hasSiteNotes,...prior}=snapshot.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},snapshot.key,new TextEncoder().encode(JSON.stringify({...prior,schema:2})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const migrated=await repo.read();
  expect(migrated.state).toMatchObject({schema:6,status:'paused',generation:18,reminder:{enabled:false,minute:1320,lastDate:null},valuation:null,reflectionRefs:{},hasSiteNotes:false});
  expect((await repo.days(migrated,[day.date]))[day.date]).toEqual(day);
  expect((await repo.read()).revision).toBe(migrated.revision);
});

it.each(['off','on','paused'] as const)('upgrades v3 %s with no new consent and preserves reminder',async status=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snap=await repo.read();
  snap.state.status=status;snap.state.consent=status==='off'?0:1;
  snap.state.reminder={enabled:status!=='off',minute:1280,lastDate:'2026-12-16'};
  await repo.commit(snap,{},[]);
  const {features,focus,valuation,reflectionRefs,hasSiteNotes,...old}=snap.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control')},snap.key,new TextEncoder().encode(JSON.stringify({...old,schema:3})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  expect((await repo.read()).state).toEqual({...old,focus,valuation,reflectionRefs,hasSiteNotes,schema:6,generation:1,features:{...features,legacyReminderCleanup:true,badge:status!=='off'}});
});

it('refuses extra private fields, unconfigured choices and invalid used amounts',async()=>{
  const repo=new Repository(crypto.randomUUID()),snap=await repo.read(),d=newDay('2026-12-18',1);
  d.sites['example.org']={ms:1000,visits:1};d.buckets[0]=1000;
  d.notes={'example.org':{frozen:false,base:60000,evaluated:1000,changed:false,reached:false,grants:0,used:1,renewals:0,added:0}};
  await expect(repo.commit(snap,{[d.date]:d},[])).rejects.toThrow('Invalid day');
  delete d.notes;
  Object.assign(snap.state.features,{extra:'secret'});
  await expect(repo.commit(snap,{},[])).rejects.toThrow('Invalid control');
});

it.each([1,2,3] as const)('migrates feature version %s without losing existing data',async version=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snapshot=await repo.read();
  snapshot.state.status='paused';snapshot.state.consent=1;
  snapshot.state.reminder={enabled:true,minute:1280,lastDate:'2026-12-16'};
  snapshot.state.features.rules['example.com']={minutes:30,mode:'Gentle',ask:true,revision:1,limit:1800000,noticed:false,choice:null};
  const day=newDay('2026-12-17',1);day.sites['example.com']={ms:1000,visits:1};day.buckets[0]=1000;
  await repo.commit(snapshot,{[day.date]:day},[]);
  const {badge,reminderPending,legacyReminderCleanup,...old}=snapshot.state.features;
  const legacy={...old,version,...(version<3?{guess:true}:{}),...(version>1?{badge:false}:{})};
  const {focus,valuation,reflectionRefs,hasSiteNotes,...v4Base}=snapshot.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},snapshot.key,new TextEncoder().encode(JSON.stringify({...v4Base,schema:4,features:legacy})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const upgraded=await repo.read();
  expect(upgraded.state).toEqual({...snapshot.state,generation:snapshot.state.generation+1,features:{...old,version:4,reminderPending:null,legacyReminderCleanup:true,badge:version===1}});
  expect((await repo.days(upgraded,[day.date]))[day.date]).toEqual(day);
  expect(upgraded.revision).toBe(snapshot.revision+1);
  expect((await repo.read()).revision).toBe(upgraded.revision);
});


it('recovers an early feature-version-four reminder record missing the later cleanup flag',async()=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snapshot=await repo.read();
  const day=newDay('2026-12-18',1);day.sites['example.com']={ms:1000,visits:1};day.buckets[0]=1000;
  snapshot.state.status='on';snapshot.state.consent=1;
  snapshot.state.reminder={enabled:true,minute:1300,lastDate:day.date};
  snapshot.state.features.reminderPending=day.date;
  await repo.commit(snapshot,{[day.date]:day},[]);
  const {legacyReminderCleanup,...earlyFeatures}=snapshot.state.features;
  const {focus,valuation,reflectionRefs,hasSiteNotes,...v4Base}=snapshot.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},snapshot.key,new TextEncoder().encode(JSON.stringify({...v4Base,schema:4,features:earlyFeatures})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const recovered=await repo.read();
  expect(recovered.state.features.reminderPending).toBe(day.date);
  expect(recovered.state.features.legacyReminderCleanup).toBe(true);
  expect(recovered.state.reminder).toEqual(snapshot.state.reminder);
  expect((await repo.days(recovered,[day.date]))[day.date]).toEqual(day);
});

it.each(['off','on','paused'] as const)('upgrades v4 %s to v5 preserving rules, badge, reminder and cursor-break',async status=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snapshot=await repo.read();
  snapshot.state.status=status;snapshot.state.consent=status==='off'?0:1;
  if(status!=='off'){
    snapshot.state.features.badge=true;
    snapshot.state.features.rules['example.com']={minutes:30,mode:'Strict',ask:true,revision:1,limit:1800000,noticed:false,choice:null};
    snapshot.state.reminder={enabled:true,minute:1320,lastDate:'2026-12-17'};
  }
  const day=newDay('2026-12-18',1);day.sites['example.com']={ms:120000,visits:1};day.buckets[0]=120000;
  await repo.commit(snapshot,{[day.date]:day},[]);
  const {focus,valuation,reflectionRefs,hasSiteNotes,...v4State}=snapshot.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},snapshot.key,new TextEncoder().encode(JSON.stringify({...v4State,schema:4})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const migrated=await repo.read();
  expect(migrated.state).toMatchObject({schema:6,status,valuation:null,reflectionRefs:{},hasSiteNotes:false,focus:{badge:true,sound:false,session:null,slip:null},reminder:snapshot.state.reminder});
  expect(migrated.state.features.rules).toEqual(snapshot.state.features.rules);
  expect((await repo.days(migrated,[day.date]))[day.date]).toEqual(day);
});

it('upgrades an earlier 4-key schema-5 focus state in place without losing an active slip or session',async()=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snapshot=await repo.read();
  snapshot.state.status='paused';snapshot.state.consent=1;
  const slipId=crypto.randomUUID();
  const slip={id:slipId,finishedAt:1797590000000,mode:'timed' as const,plannedMs:1500000,elapsedMs:1500000,early:false,delayed:false,browsingMs:null,audioMs:null,opens:null,blocks:0,partial:false,breakMs:300000,breakUsed:false,dates:['2026-12-18'],intention:null,reflection:null};
  snapshot.state.focus.slip=slip;
  await repo.commit(snapshot,{},[]);
  const {autoOpen,completion,...legacyFocus}=snapshot.state.focus;
  const {intention,reflection,...legacySlip}=slip;
  const {reflectionRefs,hasSiteNotes,...v5State}=snapshot.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},snapshot.key,new TextEncoder().encode(JSON.stringify({...v5State,schema:5,focus:{...legacyFocus,slip:legacySlip}})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const upgraded=await repo.read();
  expect(upgraded.state.focus).toEqual({...legacyFocus,autoOpen:true,completion:null});
  expect((await repo.read()).revision).toBe(upgraded.revision);
});

it('migrates an active legacy cursor without replaying it or losing committed totals', async () => {
  const name=crypto.randomUUID(),repo=new Repository(name),snapshot=await repo.read();
  const clock=Date.UTC(2026,11,19,9),today='2026-12-19';
  const state=snapshot.state;
  state.consent=1;state.status='on';state.zone='UTC';state.nonce=crypto.randomUUID();state.watermark=clock;
  const day=newDay(today,state.version);
  day.sites['example.com']={ms:10000,visits:1};day.buckets[36]=10000;day.longest=10000;
  day.partial=false;
  await repo.commit(snapshot,{[today]:day},[]);
  const legacyCursor={end:clock,candidate:{site:'example.com',window:1,tab:2,sound:false},mode:'active',
    soundSince:null,date:today,stretch:10000,visited:true,coverageStart:clock-10000};
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},
    snapshot.key,new TextEncoder().encode(JSON.stringify({...state,cursor:legacyCursor,recent:[{key:'open:2',at:clock}]})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const migrated=await repo.read();
  expect(migrated.revision).toBe(snapshot.revision+1);
  expect(migrated.state).toMatchObject({status:'on',watermark:clock,cursor:null,recent:[],nonce:state.nonce});
  expect((await repo.days(migrated,[today]))[today]).toMatchObject({partial:true,sites:day.sites,buckets:day.buckets});
  expect((await repo.read()).revision).toBe(migrated.revision);
});
