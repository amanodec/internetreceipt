import { total, type Day } from './core';

export type DailySummary = {
  date:string; version:number; total:number; opens:number; closes:number; visits:number;
  siteCount:number; longest:number; blocks:number[]; partial:boolean;
};
export function summarize(day:Day):DailySummary {
  return {date:day.date,version:day.version,total:total(day),opens:day.opens,closes:day.closes,
    visits:Object.values(day.sites).reduce((sum,site)=>sum+site.visits,0),siteCount:Object.keys(day.sites).length,
    longest:day.longest,blocks:Array.from({length:6},(_,i)=>day.buckets.slice(i*16,(i+1)*16).reduce((sum,ms)=>sum+ms,0)),
    partial:day.partial||!day.coverage.every(Boolean)};
}
