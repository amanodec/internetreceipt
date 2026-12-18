export function difference(recorded:number,minutes:number){
  const delta=recorded-minutes*60000;
  return {ms:Math.abs(delta),direction:delta>0?'more':delta<0?'less':'same'} as const;
}

import {addDates,offsetChanges,total,type Day} from './core';

export function inflation(days:Day[],today:string,zone:string,version:number,excluded:string[],site?:string){
  const dates=Array.from({length:14},(_,i)=>addDates(today,-1-i));
  const counted:string[]=[],incomplete:string[]=[],omitted:{date:string;reason:string}[]=[];
  const sites=new Set<string>();
  let sum=0,positive=0;
  for(const date of dates){
    const day=days.find(d=>d.date===date);
    const reason=!day?'No retained detail':!total(day)?'No recorded time':
      day.mixed||day.version!==version||day.mixed===undefined&&(day.partial||!day.coverage.every(Boolean))?'Different or uncertain settings':
      day.coverage.filter(Boolean).length<4?'Under four covered quarters':offsetChanges(date,zone)?'Clock transition':'';
    if(day)for(const key of Object.keys(day.sites))if(!excluded.includes(key))sites.add(key);
    if(reason||!day){omitted.push({date,reason});continue;}
    counted.push(date);
    if(day.partial||!day.coverage.every(Boolean))incomplete.push(date);
    const ms=site?(day.sites[site]?.ms??0):total(day);
    sum+=ms;if(ms)positive++;
  }
  const n=counted.length,mean=n?sum/n:0;
  const estimate=n>=5&&(!site||sites.has(site)&&positive>=3)?{
    mean,month:Math.round(sum*365/(n*12*3600000)),year:Math.round(sum*365/(n*86400000))
  }:null;
  return {counted,incomplete,omitted,positive,sites:[...sites].sort(),estimate};
}
export type Scenario=ReturnType<typeof inflation>;
