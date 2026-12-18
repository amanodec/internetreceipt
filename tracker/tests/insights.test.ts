import {it,expect} from 'vitest';
import {newDay,addDates,civilMinutes} from '../src/core';
import {inflation} from '../src/insights';

const key='example.com',date='2026-12-17',minute=60000;
it('handles actual civil day bounds',()=>{
  expect(civilMinutes('2026-03-08','America/New_York')).toBe(1380);
  expect(civilMinutes('2026-11-01','America/New_York')).toBe(1500);
});
it('uses the same five dates, including recorded site zeros',()=>{
  const days=Array.from({length:5},(_,i)=>{
    const d=newDay(addDates(date,-1-i),1);
    d.coverage.fill(true,0,4);
    if(i<3)d.sites[key]={ms:30*minute,visits:1};
    d.sites['example.org']={ms:(i<3?60:90)*minute,visits:1};
    return d;
  });
  const project=(site?:string)=>inflation(days,date,'UTC',1,[],site);
  expect(project().estimate).toEqual({mean:90*minute,month:46,year:23});
  expect(project(key).estimate?.mean).toBe(18*minute);
  days.pop();expect(project().estimate).toBeNull();expect(project(key).estimate).toBeNull();
});
it('suppresses mixed and uncertain legacy dates, keeps small projections positive in the display range',()=>{
  const days=Array.from({length:8},(_,i)=>{
    const d=newDay(addDates(date,-1-i),1);d.sites[key]={visits:1,ms:1000};d.coverage.fill(true,0,4);return d;
  });
  days[0]!.mixed=true;delete days[1]!.mixed;days[2]!.version=2;
  const result=inflation(days,date,'UTC',1,[key]);
  expect(result.counted).toHaveLength(5);expect(result.sites).toEqual([]);
  expect(result.estimate).toEqual({mean:1000,month:0,year:0});
  expect(inflation(days,date,'UTC',1,[key],key).estimate).toBeNull();
  days[4]!.coverage[3]=false;
  expect(inflation(days,date,'UTC',1,[]).estimate).toBeNull();
});
