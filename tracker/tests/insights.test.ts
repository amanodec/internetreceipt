import {it,expect} from 'vitest';
import {initial,newDay,observe,total,addDates,civilMinutes} from '../src/core';
import {edit,decision,answer,advance,deadline} from '../src/policy';
import {difference,inflation} from '../src/insights';

const key='example.com',date='2026-12-17',minute=60000;
it('compares raw guesses and actual civil day bounds',()=>{
  expect(difference(347*minute,200)).toEqual({ms:147*minute,direction:'more'});
  expect(difference(30000,1)).toEqual({ms:30000,direction:'less'});
  expect(difference(minute,1)).toEqual({ms:0,direction:'same'});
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
import {projectGuess,filename} from '../src/projection';
import {foldPeriod} from '../src/period';
it('projects only the frozen guess allowlist and rejects oversized input',()=>{
  const d=newDay(date,1);d.sites[key]={ms:30000,visits:1};
  const p=foldPeriod('day',date,date,[d],null,'UTC');
  const model=projectGuess(p,1,'UTC');
  expect(model).toEqual({mode:'guess',ongoing:true,total:30000,guess:60000,difference:{ms:30000,direction:'less'}});
  expect(filename(model)).toBe('internetreceipt-guess.png');
  expect(()=>projectGuess(p,1441,'UTC')).toThrow();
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
