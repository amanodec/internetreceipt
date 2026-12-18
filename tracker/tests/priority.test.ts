import {it,expect} from 'vitest';
import {initial,newDay,observe,total,addDates,civilMinutes} from '../src/core';
import {edit,decision,answer,advance,deadline} from '../src/policy';


const key='example.com',date='2026-12-17',minute=60000;
function setup(mode:'Mindful'|'Gentle'|'Strict'='Mindful',ask=false){
  const s=initial(),d=newDay(date,1);
  s.status='on';s.consent=1;
  d.sites[key]={ms:3590000,visits:1};d.buckets[0]=3590000;
  edit(s.features,key,{mode,minutes:60,ask},date,d);
  return {s,d,r:s.features.rules[key]!};
}
it('preserves the base trace, overshoot, single grant, used subset and midnight reset',()=>{
  const {s,d,r}=setup(),days={[date]:d},start=Date.parse(date+'T23:57:40Z');
  const sample=(delta:number)=>observe(s,days,{at:start+delta,end:start+delta,candidate:{site:key,tab:1,window:1,sound:false},idle:'active',nonce:'test',hint:{kind:'refresh'}});
  sample(0);sample(20000);
  expect(total(d)).toBe(3610000);
  expect(decision(r,total(d))).toBe('Mindful');
  expect(answer(r,d,key,'Mindful',5,start+20000)).toBe(true);
  expect(answer(r,d,key,'Mindful',5,start+20000)).toBe(false);
  expect(r.limit).toBe(3910000);
  sample(80000);sample(140000);
  expect(d.notes?.[key]).toMatchObject({grants:1,used:120000,evaluated:3730000,base:3600000});
  expect(r.limit).toBe(3600000);
});
it('merges simultaneous expiry, respects blocking priority and quiet return',()=>{
  for(const mode of ['Strict','Mindful','Gentle'] as const){
    const {s,d,r}=setup(mode,true);
    d.sites[key]!.ms=57*minute;
    expect(answer(r,d,key,'entry',5,0)).toBe(true);
    expect(deadline(r,total(d))).toBe(3*minute);
    expect(decision(r,60*minute)).toBe(mode==='Gentle'?null:mode);
    expect(decision(r,62*minute)).toBe(mode==='Gentle'?'expiry':mode);
    advance(s.features,date,2*minute,key);
    advance(s.features,date,6*minute,key);
    expect(decision(r,59*minute)).toBe(null);
    advance(s.features,date,11*minute,key);
    expect(decision(r,59*minute)).toBe('entry');
  }
});
it('replays duplicate, out-of-order and long gaps without changing baseline totals',()=>{
  const replay=(enabled:boolean)=>{
    const {s,d}=setup();if(!enabled)s.features.rules={};
    let at=Date.parse(date+'T12:00Z');
    for(let i=0;i<180;i++){
      at+=[0,1500,90000,91000,-10,8000][i%6]!;
      observe(s,{[date]:d},{at,end:at,candidate:{site:key,tab:i%3,window:1,sound:true},nonce:'a',hint:{kind:'activate',window:1},idle:i%9?'active':'idle'});
    }
    const {notes,...base}=d;return base;
  };
  expect(replay(true)).toEqual(replay(false));
});
it('preserves grants across an unchanged save and freezes on removal',()=>{
  const {s,d,r}=setup();
  d.sites[key]!.ms=3600000;
  expect(answer(r,d,key,'Mindful',5,0)).toBe(true);
  const f=s.features;
  edit(f,key,{mode:'Mindful',minutes:60,ask:true},date,d);
  expect(f.rules[key]!.limit).toBe(3900000);
  edit(f,key,{mode:'Strict',minutes:80,ask:false},date,d);
  expect(d.notes![key]).toMatchObject({changed:true,reached:true,grants:1,base:4800000});
  edit(f,key,{mode:'Strict',minutes:0,ask:false},date,d);
  expect(f.rules[key]).toBeUndefined();
  expect(d.notes![key]!.evaluated).toBe(3600000);
});
import {arbitrate} from '../src/policy';
it('merges Gentle, rejects forged grants, and distinguishes renewal from usage',()=>{
  const {s,d,r}=setup('Gentle',true),f=s.features;
  f.alerts=true;
  expect(answer(r,d,key,'entry',1,0)).toBe(true);
  d.sites[key]!.ms+=minute;
  expect(arbitrate(f,d,{site:key,tab:2,window:3})).toBe(false);
  expect(f.pending).toMatchObject({inline:true,action:'expiry'});
  expect(answer(r,d,key,'expiry',1441,minute)).toBe(false);
  expect(answer(r,d,key,'expiry',15,minute)).toBe(true);
  expect(d.notes![key]).toMatchObject({renewals:1,added:900000,used:0});
  expect(decision(r,total(d)+900000)).toBe('expiry');
  d.sites[key]!.ms+=900000;
  expect(answer(r,d,key,'expiry',0,900000)).toBe(true);
  expect(decision(r,total(d)+10000000)).toBe(null);
});

it('restarts quiet-return decisions on lock or nonce change but preserves allowances',()=>{
  for(const event of ['locked','restart','idle']){
    const {s,d,r}=setup('Mindful',true);
    const start=Date.parse(date+'T10:00Z');
    s.nonce='a';d.sites[key]!.ms=3600000;
    answer(r,d,key,'Mindful',5,start);
    observe(s,{[date]:d},{at:start+1000,end:start+1000,candidate:null,idle:event==='locked'?'locked':'idle',hint:{kind:'idle'},nonce:event==='restart'?'b':'a'});
    expect(!!r.choice).toBe(event==='idle');
    expect(r.limit).toBe(3900000);
  }
});
it('never puts a departing budget over a different site',()=>{
  const {s,d}=setup('Strict',true);
  d.sites[key]!.ms+=10000;
  arbitrate(s.features,d,{site:'example.net',tab:7,window:1});
  expect(s.features.pending).toBeNull();
  arbitrate(s.features,d,{site:key,tab:8,window:2});
  expect(s.features.pending).toMatchObject({action:'Strict',source:8,window:2});
});
it('plans a single notice per actual revision, including when the switch changes',()=>{
  const {s,d}=setup('Gentle');
  const f=s.features;f.alerts=true;
  d.sites[key]!.ms+=10000;
  expect(arbitrate(f,d,null)).toBe(true);
  edit(f,key,{mode:'Gentle',minutes:60,ask:true},date,d);
  expect(arbitrate(f,d,null)).toBe(false);
  expect(f.rules[key]?.noticed).toBe(true);
});
