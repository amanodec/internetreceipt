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
  const {retention,archiveStart,summaryRefs,theme,voice,siteHumor,reminder,...prior}=snapshot.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},snapshot.key,new TextEncoder().encode(JSON.stringify({...prior,schema:1})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const migrated=await repo.read();
  expect(migrated.state).toMatchObject({schema:3,status:'paused',retention:90,archiveStart:null,summaryRefs:{},voice:'off',siteHumor:false});
  expect((await repo.days(migrated,[day.date]))[day.date]).toEqual(day);
  expect((await repo.read()).revision).toBe(migrated.revision);
});

it('migrates an encrypted schema two control with the reminder disabled and preserves activity',async()=>{
  const name=crypto.randomUUID(),repo=new Repository(name),snapshot=await repo.read();
  snapshot.state.status='paused';snapshot.state.consent=1;snapshot.state.generation=17;
  const day=newDay('2026-12-17',1);day.sites['example.com']={ms:1000,visits:1};day.buckets[0]=1000;
  await repo.commit(snapshot,{[day.date]:day},[]);
  const {reminder,...prior}=snapshot.state;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('InternetReceipt:1:control'),tagLength:128},snapshot.key,new TextEncoder().encode(JSON.stringify({...prior,schema:2})));
  await rawEdit(name,store=>store.put({iv,bytes},'control'));
  const migrated=await repo.read();
  expect(migrated.state).toMatchObject({schema:3,status:'paused',generation:17,reminder:{enabled:false,minute:1320,lastDate:null}});
  expect((await repo.days(migrated,[day.date]))[day.date]).toEqual(day);
  expect((await repo.read()).revision).toBe(migrated.revision);
});
