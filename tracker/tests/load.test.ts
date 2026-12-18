import 'fake-indexeddb/auto';
import {it,expect} from 'vitest';
import {addDates,newDay,observe} from '../src/core';
import {Repository} from '../src/repository';
import {arbitrate,edit} from '../src/policy';
import {inflation} from '../src/insights';

it('keeps 500 controls, a full archive and a bounded 14-day projection separate',async()=>{
  const repo=new Repository(crypto.randomUUID()),snap=await repo.read();
  const s=snap.state,date='2026-12-18',at=Date.parse(date+'T12:00Z');
  Object.assign(s,{status:'on',consent:1,retention:365,archiveStart:addDates(date,-399),nonce:crypto.randomUUID()});
  const key=(i:number)=>'site'+i+'.com';
  for(let i=0;i<500;i++)edit(s.features,key(i),{minutes:60,ask:false,mode:'Gentle'},date);
  const days=Object.fromEntries(Array.from({length:365},(_,i)=>{
    const d=newDay(addDates(date,-i),1);
    for(let j=0;j<250;j++)d.sites[key(j)]={ms:1000,visits:1};
    d.coverage.fill(true);d.buckets[0]=250000;
    return [d.date,d];
  }));
  snap.today=date;
  snap.pending=Object.fromEntries(Array.from({length:35},(_,i)=>{
    const day=addDates(date,-365-i);
    return [day,{date:day,version:1,total:0,opens:0,closes:0,visits:0,siteCount:0,longest:0,blocks:[0,0,0,0,0,0],partial:true}];
  }));
  await repo.commit(snap,days,[]);
  const read=await repo.read();
  expect(Object.keys(read.state.refs)).toHaveLength(365);
  expect(Object.keys(read.state.summaryRefs)).toHaveLength(399);
  const range=Array.from({length:14},(_,i)=>addDates(date,-1-i));
  const d=await repo.days(read,range);
  expect(inflation(Object.values(d),date,'UTC',1,[]).counted).toHaveLength(14);
  expect(JSON.stringify(await repo.summaries(read,range))).not.toContain('.com');
  for(let i=0;i<500;i++){
    const candidate={site:key(i%250),tab:i,window:1,sound:false};
    observe(s,days,{at:at+i*10,end:at+i*10,candidate,idle:'active',hint:{kind:'activate',window:1},nonce:s.nonce});
    expect(arbitrate(s.features,days[date],candidate)).toBe(false);
  }
  expect(Object.keys(s.features.rules)).toHaveLength(500);
},30000);
