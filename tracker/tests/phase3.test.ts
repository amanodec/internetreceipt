import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { initial, newDay, prune } from '../src/core';
import { Repository } from '../src/repository';
import { foldPeriod, monday, personality, observation } from '../src/period';

const date='2026-12-17';
function recorded(date:string){
  const d=newDay(date,1);
  d.sites={'example.com':{ms:1200000,visits:3},'example.org':{ms:600000,visits:2},'example.net':{ms:600000,visits:1}};
  d.buckets[48]=600000;d.buckets[49]=600000;d.buckets[50]=600000;d.buckets[51]=600000;
  d.coverage.fill(true);d.opens=31;d.longest=600000;
  return d;
}
it('folds weekly sites by union, sums visits, and keeps missing dates distinct',()=>{
  const d=recorded(date), other=recorded('2026-12-16');
  const p=foldPeriod('week',monday(date),date,[d,other],null,'UTC');
  expect(p.total).toBe(4800000);expect(p.sites.length).toBe(3);
  expect(p.sites[0]!.visits).toBe(6);expect(p.buckets.filter(x=>x===null)).toHaveLength(5);
  expect(personality(p)).toBeNull();
});
it('uses exact thresholds and suppresses voice while allowing recorded historical characters',()=>{
  const d=recorded(date),p=foldPeriod('day',date,date,[d],null,'UTC');
  expect(personality(p)?.id).toBe('collector');
  expect(observation(p,'off',true)).toBeNull();
  expect(observation({...p,activeOpens:29},'minimal',false)?.text).toContain('31');
  d.partial=true;expect(personality(foldPeriod('day',date,'2026-12-18',[d],null,'UTC'))?.id).toBe('collector');
});
it('honors configurable retention and seals prospective summaries independently',async()=>{
  const repo=new Repository(crypto.randomUUID()), snap=await repo.read();
  snap.state.retention=7;snap.state.archiveStart='2026-12-16';
  await repo.commit(snap,{'2026-12-15':recorded('2026-12-15'),'2026-12-16':recorded('2026-12-16')},[]);
  const next=await repo.read(); const removed=await repo.maintain(next,'2026-12-23');
  await repo.commit(next,{},removed);
  const after=await repo.read();expect(after.state.refs).toEqual({});
  expect(Object.keys(after.state.summaryRefs)).toEqual(['2026-12-16']);
  const summaries=await repo.summaries(after,['2026-12-16']);
  expect(summaries['2026-12-16']!.total).toBe(2400000);
  expect(JSON.stringify(summaries)).not.toContain('example');
  const ids=await repo.maintain(after,'2028-02-01');await repo.commit(after,{},ids);
  expect((await repo.read()).state.summaryRefs).toEqual({});
  const state=initial();state.retention=365;state.refs={'2026-01-01':'keep'};
  expect(prune(state,date)).toEqual([]);
});

it('starts the archive tomorrow, atomically deletes both versions, and never resurrects disabled dates',async()=>{
  const repo=new Repository(crypto.randomUUID());
  const state=await repo.read();state.state.archiveStart='2026-12-18';
  await repo.commit(state,{'2026-12-17':recorded('2026-12-17'),'2026-12-18':recorded('2026-12-18')},[]);
  const next=await repo.read();await repo.commit(next,{},await repo.maintain(next,'2026-12-19'));
  expect(Object.keys(next.state.summaryRefs)).toEqual(['2026-12-18']);
  const both=[next.state.refs['2026-12-18']!,next.state.summaryRefs['2026-12-18']!];
  delete next.state.refs['2026-12-18'];delete next.state.summaryRefs['2026-12-18'];
  await repo.commit(next,{},both);
  const after=await repo.read();await repo.commit(after,{},await repo.maintain(after,'2026-12-20'));
  expect(after.state.summaryRefs).toEqual({});
  after.state.archiveStart=null;await repo.commit(after,{},[]);
  after.state.archiveStart='2026-12-21';await repo.commit(after,{},[]);
  await repo.commit(after,{},await repo.maintain(after,'2026-12-22'));
  expect(after.state.summaryRefs).toEqual({});
});

it('applies all character thresholds in the approved priority order',()=>{
  const base=foldPeriod('day',date,date,[recorded(date)],null,'UTC');
  const common={...base,total:3600000,night:0,opens:1,activeOpens:1,longest:1000,visits:8,sites:[{key:'a.com',ms:1800000,visits:4},{key:'b.com',ms:1200000,visits:2},{key:'c.com',ms:600000,visits:2}]};
  expect(personality({...common,night:1440000,opens:50,activeOpens:50})?.id).toBe('owl');
  expect(personality({...common,opens:30,activeOpens:30})?.id).toBe('collector');
  expect(personality({...common,sites:[{...common.sites[0]!,ms:2340000},...common.sites.slice(1)]})?.id).toBe('rabbit');
  expect(personality(common)?.id).toBe('regular');
  expect(personality({...common,visits:7,longest:2700000})?.id).toBe('diver');
  const explorer=Array.from({length:10},(_,i)=>({key:`${i}.com`,ms:360000,visits:1}));
  expect(personality({...common,sites:explorer,visits:10})?.id).toBe('explorer');
  expect(personality({...common,sites:explorer.slice(0,6),visits:12})?.id).toBe('surfer');
  expect(personality({...common,visits:5})?.id).toBe('minimalist');
  expect(personality({...common,total:1799999})).toBeNull();
});

it('uses only exact catalogue names and falls back when site humor is off',()=>{
  const p=foldPeriod('day',date,date,[recorded(date)],null,'UTC');
  const known={...p,total:3600000,sites:[{key:'youtube.com',ms:3600000,visits:3}]};
  expect(observation(known,'funny',true)?.key).toBe('youtube.com');
  expect(observation(known,'funny',false)?.key).toBeUndefined();
  expect(observation({...known,sites:[{...known.sites[0]!,key:'youtube-example.com'}]},'funny',true)?.key).toBeUndefined();
});

it('compares weeks only with compatible complete preceding dates and the current common window',async()=>{
  const {weekComparison}=await import('../src/period');
  const monday='2026-12-14';const today=recorded(monday), prior=recorded('2026-12-07');
  today.coverage.fill(false);prior.coverage.fill(false);today.coverage[48]=true;prior.coverage[48]=true;
  expect(weekComparison([today],[prior],monday,monday,49,'UTC')).toContain('12:00–12:15');
  expect(weekComparison([today],[prior],monday,'2026-12-15',49,'UTC')).toBeNull();
  prior.version=2;expect(weekComparison([today],[prior],monday,monday,49,'UTC')).toBeNull();
});

it('counts today inside each rolling detail window and the 400-date summary window',async()=>{
  const {addDates}=await import('../src/core');
  for(const days of [7,30,90,365] as const){
    const state=initial();state.retention=days;
    state.refs={[addDates(date,1-days)]:'keep',[addDates(date,-days)]:'expire'};
    expect(prune(state,date)).toEqual(['expire']);expect(Object.values(state.refs)).toEqual(['keep']);
  }
  const repo=new Repository(crypto.randomUUID()),snap=await repo.read();snap.state.archiveStart=addDates(date,-500);
  await repo.commit(snap,{[addDates(date,-399)]:recorded(addDates(date,-399)),[addDates(date,-400)]:recorded(addDates(date,-400))},[]);
  await repo.commit(snap,{},await repo.maintain(snap,date));
  expect(Object.keys(snap.state.summaryRefs)).toEqual([addDates(date,-399)]);
  await repo.commit(snap,{},await repo.maintain(snap,addDates(date,1)));
  expect(snap.state.summaryRefs).toEqual({});
});

it('labels each hour by its actual range, including the midnight boundary',async()=>{
  const {hourLabel}=await import('../src/period');
  expect(hourLabel(0)).toBe('00:00–01:00');
  expect(hourLabel(17)).toBe('17:00–18:00');
  expect(hourLabel(23)).toBe('23:00–00:00');
});

it('uses only normalized canonical domain roots and standard aliases for cached icons',async()=>{
  const {iconRoots}=await import('../src/site-icon');
  expect(iconRoots('youtube.com')).toEqual(['https://youtube.com/','https://www.youtube.com/','http://youtube.com/','http://www.youtube.com/']);
  for(const invalid of ['www.youtube.com','youtube.com/watch','youtube.com?secret=1','http://youtube.com','127.0.0.1','localhost'])expect(iconRoots(invalid)).toEqual([]);
});

it('explains missing personalities in plain language using aggregate thresholds',async()=>{
  const {personalityUnavailable}=await import('../src/period');
  const day=recorded(date),period=foldPeriod('day',date,date,[day],null,'UTC');
  expect(personalityUnavailable({...period,total:600000})).toContain('30 min');
  expect(personalityUnavailable({...period,visits:4})).toContain('5 site visits');
  expect(personality({...period,ongoing:false,partial:true})?.id).toBe('collector');
  const uncovered={...period,days:[{...day,coverage:Array(96).fill(false)}]};
  expect(personality(uncovered)?.id).toBe('collector');
  const unmatched={...period,activeOpens:1,visits:6,longest:600000,sites:period.sites.map(site=>({...site,visits:2}))};
  expect(personality(unmatched)).toBeNull();
  expect(personalityUnavailable(unmatched)).toBe('Your browsing style is still taking shape.');
  expect(personality(period)?.id).toBe('collector');
});


it('earns a personality from synthetic recorded activity even with no comparable quarters',async()=>{
  const {dayComparison}=await import('../src/period');
  const synthetic=(date:string)=>{
    const day=newDay(date,1);
    [12,6,5,4,3,3,3,2].forEach((minutes,index)=>{day.sites[`site${index}.com`]={ms:minutes*60000,visits:8-index%4};});
    day.buckets.splice(64,4,480000,600000,600000,600000);day.partial=true;day.opens=8;day.longest=180000;
    return day;
  };
  const d=synthetic(date),prior=synthetic('2026-12-16'),earlier=synthetic('2026-12-15');
  expect(personality(foldPeriod('day',date,date,[d],null,'UTC'))?.id).toBe('surfer');
  expect(personality(foldPeriod('day',date,'2026-12-18',[d],null,'UTC'))?.id).toBe('surfer');
  expect(personality(foldPeriod('week',monday(date),date,[earlier,prior,d],null,'UTC'))?.id).toBe('surfer');
  expect(personality(foldPeriod('week',monday(date),'2026-12-22',[earlier,prior,d],null,'UTC'))?.id).toBe('surfer');
  expect(dayComparison(d,prior,68,'UTC')).toBeNull();
});
