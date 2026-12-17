import { addDates, compare, offsetChanges, total, type Day, type Voice } from './core';
import type { CharacterId } from './characters';
import { duration } from './print';

export type Period = {
  kind:'day'|'week'; date:string; end:string; label:string; printDate:string; total:number;
  opens:number; closes:number; longest:number; audio:number; sites:{key:string;ms:number;visits:number}[];
  buckets:(number|null)[]; comparison:string; coverage:string; activeDates:number; activeOpens:number; recordedDates:number;
  ongoing:boolean; partial:boolean; night:number; visits:number; days:Day[];
};
export const monday=(date:string)=>addDates(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7));
export const dateText=(date:string)=>new Intl.DateTimeFormat('en',{dateStyle:'long',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
const clock=(q:number)=>String(Math.floor(q/4)).padStart(2,'0')+':'+String(q%4*15).padStart(2,'0');
export const hourLabel=(hour:number)=>`${clock(hour*4)}–${clock(((hour+1)%24)*4)}`;
const difference=(ms:number)=>ms===0?'Same estimated time':`${duration(Math.abs(ms))} ${ms<0?'less':'more'}`;
const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
const complete=(day:Day|undefined,zone:string)=>!!day&&day.coverage.every(Boolean)&&!day.partial&&!offsetChanges(day.date,zone);
export function weekComparison(current:Day[],previous:Day[],start:string,today:string,cutoff:number,zone:string){
  let delta=0;const versions=new Set<number>();
  for(let i=0;i<7;i++){
    const date=addDates(start,i);if(date>today)break;
    const day=current.find(d=>d.date===date),prior=previous.find(d=>d.date===addDates(date,-7));
    if(!day||!prior)return null;
    versions.add(day.version);versions.add(prior.version);
    if(versions.size!==1)return null;
    if(date===today){
      const matched=compare(day,prior,cutoff,zone);
      if(!matched)return null;
      delta+=matched.delta;return `${difference(delta)} vs last week · ${i?`${i} complete ${i===1?'day':'days'} + `:''}${clock(matched.from)}–${clock(matched.to)}`;
    }
    if(!complete(day,zone)||!complete(prior,zone))return null;
    delta+=total(day)-total(prior);
  }
  return `${difference(delta)} vs previous week`;
}
export function foldPeriod(kind:Period['kind'],date:string,today:string,days:Day[],comparison:string|null,zone:string):Period{
  const end=kind==='week'?addDates(date,6):date;
  const included=days.filter(d=>d.date>=date&&d.date<=end&&d.date<=today);
  const current=included.find(d=>d.date===date);
  const grouped=new Map<string,{key:string;ms:number;visits:number}>();
  for(const day of included)for(const [key,site] of Object.entries(day.sites)){
    const item=grouped.get(key)??{key,ms:0,visits:0};item.ms+=site.ms;item.visits+=site.visits;grouped.set(key,item);
  }
  const sites=[...grouped.values()].sort((a,b)=>b.ms-a.ms||(a.key<b.key?-1:1));
  const buckets=kind==='day'?Array.from({length:24},(_,i)=>current&&(current.coverage.slice(i*4,i*4+4).some(Boolean)||current.buckets.slice(i*4,i*4+4).some(Boolean))?sum(current.buckets.slice(i*4,i*4+4)):null):
    Array.from({length:7},(_,i)=>{const day=included.find(d=>d.date===addDates(date,i));return day?total(day):null;});
  const ongoing=end>=today;
  const expected=kind==='day'?1:Array.from({length:7},(_,i)=>addDates(date,i)).filter(d=>d<=today).length;
  const partial=included.length<expected||included.some(d=>d.date===today?d.partial:!complete(d,zone))||new Set(included.map(d=>d.version)).size>1;
  const label=kind==='day'?dateText(date):new Intl.DateTimeFormat('en',{dateStyle:'long',timeZone:'UTC'}).formatRange(new Date(date+'T00:00:00Z'),new Date(end+'T00:00:00Z'));
  const recordedDates=included.length,activeDates=included.filter(d=>total(d)>0).length;
  const coverage=!recordedDates?'No record':`${kind==='week'?`${recordedDates} of ${expected} dates recorded · `:''}${ongoing?'In progress':partial?'Partial coverage':'Complete coverage'}${ongoing&&partial?' · Some time may be missing':''}`;
  return {kind,date,end,label,printDate:label+(ongoing?' · so far':''),total:sum(sites.map(s=>s.ms)),opens:sum(included.map(d=>d.opens)),closes:sum(included.map(d=>d.closes)),longest:Math.max(0,...included.map(d=>d.longest)),audio:sum(included.map(d=>d.audio)),sites,buckets,comparison:comparison??'No comparable period yet',coverage,activeDates,activeOpens:sum(included.filter(d=>total(d)>0).map(d=>d.opens)),recordedDates,ongoing,partial,night:sum(included.map(d=>sum(d.buckets.slice(0,20))+sum(d.buckets.slice(88)))),visits:sum(sites.map(s=>s.visits)),days:included};
}
export function dayComparison(day:Day|undefined,prior:Day|undefined,cutoff:number,zone:string){
  if(!day||!prior)return null;
  const matched=compare(day,prior,cutoff,zone);
  return matched?`${difference(matched.delta)} vs yesterday · ${clock(matched.from)}–${clock(matched.to)}`:null;
}
function personalityEligibility(p:Period):string|null{
  if(!p.activeDates)return 'No browsing time is recorded for this period.';
  const missing:string[]=[];
  if(p.total<1800000)missing.push(`30 min (${duration(p.total)} recorded)`);
  if(p.sites.length<3)missing.push(`3 sites (${p.sites.length} recorded)`);
  if(p.visits<5)missing.push(`5 site visits (${p.visits} recorded)`);
  if(p.kind==='week'&&p.activeDates<3)missing.push(`3 active dates (${p.activeDates} recorded)`);
  if(missing.length)return `Personality eligibility requires ${missing.join(', ')}.`;
  if(!p.ongoing&&p.partial)return 'This past period has incomplete coverage, so a personality cannot be assigned reliably.';
  if(p.ongoing&&!p.days.some(d=>d.coverage.some(Boolean)))return 'There is no complete 15-minute observation window for this period yet.';
  if(p.ongoing&&p.kind==='week'&&p.days.slice(0,-1).some(d=>d.partial||!d.coverage.every(Boolean)))return 'Some earlier dates this week have incomplete coverage.';
  return null;
}
export function personalityUnavailable(p:Period):string{
  return personalityEligibility(p)??'This period meets the minimum requirements, and none of the eight personality patterns matches its recorded activity.';
}
export function personality(p:Period):{id:CharacterId;evidence:string}|null{
  const n=p.sites.length,v=p.visits,hours=p.total/3600000;
  if(personalityEligibility(p))return null;
  const count=p.ongoing?' so far':'';
  if(p.night/p.total>=.4)return {id:'owl',evidence:`${Math.floor(p.night/p.total*100)}% of recorded time between 22:00 and 05:00${count}.`};
  if(p.activeOpens/p.activeDates>=30)return {id:'collector',evidence:`${p.activeOpens} tabs opened across ${p.activeDates} active ${p.activeDates===1?'date':'dates'}${count}.`};
  if(p.sites[0]!.ms/p.total>=.65)return {id:'rabbit',evidence:`${Math.floor(p.sites[0]!.ms/p.total*100)}% of recorded time on one site${count}.`};
  const regular=Math.max(...p.sites.map(s=>s.visits));
  if(v>=8&&regular/v>=.5)return {id:'regular',evidence:`${regular} of ${v} site visits were to one site${count}.`};
  if(p.longest>=2700000)return {id:'diver',evidence:`A ${duration(p.longest)} continuous stretch${count}.`};
  if(n>=10&&n/v>=.7)return {id:'explorer',evidence:`${n} different sites across ${v} visits${count}.`};
  if(n>=6&&v/hours>=12)return {id:'surfer',evidence:`${v} visits across ${n} sites${count}.`};
  if(n<=4&&v/hours<=6)return {id:'minimalist',evidence:`${n} sites and ${v} visits in ${duration(p.total)}${count}.`};
  return null;
}
// Reviewed exact canonical keys only. Every line refers to a recorded duration, never content.
const catalogue:Record<string,string>={
  'youtube.com':'YouTube','github.com':'GitHub','wikipedia.org':'Wikipedia','reddit.com':'Reddit',
  'figma.com':'Figma','spotify.com':'Spotify','google.com':'Google','notion.so':'Notion',
  'stackoverflow.com':'Stack Overflow','apple.com':'Apple','mozilla.org':'Mozilla','archive.org':'Internet Archive',
  'canva.com':'Canva','adobe.com':'Adobe','npmjs.com':'npm','duolingo.com':'Duolingo',
};
export const reviewedSite = (key:string) => Object.hasOwn(catalogue,key);
export type ObservationCopy={text:string;key?:string;fact:'site'|'tabs'|'count'};
export function siteObservation(p:Period,voice:Voice,siteHumor:boolean,excluded:string[],approved?:readonly string[]):ObservationCopy|null{
  if(!siteHumor||voice!=='funny'||p.total<300000)return null;
  const site=p.sites.find(s=>reviewedSite(s.key)&&s.ms>=3600000&&!excluded.includes(s.key)&&(!approved||approved.includes(s.key)));
  if(!site)return null;
  const name=catalogue[site.key];
  const variant=Math.floor(Date.parse(p.date)/86400000)%3;
  return {fact:'site',key:site.key,text:[`${name} owes you a loyalty card.`,`Your receipt has a whole section for ${name}.`,`${name} made quite a line on this receipt.`][variant]!};
}
export function observation(p:Period,voice:Voice,siteHumor:boolean,excluded:string[]=[],previous?:Period):ObservationCopy|null{
  if(voice==='off'||p.total<300000)return null;
  const variant=Math.floor(Date.parse(p.date)/86400000)%3;
  const choices:ObservationCopy[]=[];
  const site=siteObservation(p,voice,siteHumor,excluded);
  if(site)choices.push(site);
  if(p.opens>=12&&personality(p)?.id!=='collector'){
    const n=p.opens;
    choices.push({fact:'tabs',text:({funny:[`${n} tabs. The tab bar has switched to fine print.`,`${n} tabs opened. Quite the collection.`,`${n} tabs and a very busy tab bar.`],wholesome:[`${n} tabs and room for curiosity.`,`${n} tabs opened along the way.`,`${n} little openings to explore.`],minimal:[`${n} tabs opened.`,`Opened ${n} tabs.`,`Tab openings: ${n}.`]})[voice][variant]!});
  }
  const n=p.sites.length,label=n===1?'site':'sites';
  choices.push({fact:'count',text:({funny:[`${n} ${label} on this little receipt.`,`${n} ${label}. The internet fits on paper.`,`${n} ${label} made the itemized list.`],wholesome:[`${n} ${label} along the way.`,`${n} ${label} in your browsing record.`,`${n} ${label} in your own little corner of the web.`],minimal:[`${n} ${label} visited.`,`Recorded time across ${n} ${label}.`,`${n} distinct ${label}.`]})[voice][variant]!});
  const prior=previous?observation(previous,voice,siteHumor,excluded):null;
  return choices.find(choice=>choice.fact!==prior?.fact)??choices[0]!;
}

export function weeklyShift(p:Period,previous:Day[],zone:string){
  if(p.kind!=='week'||p.ongoing||p.partial||!weekComparison(p.days,previous,p.date,addDates(p.end,1),96,zone))return null;
  const prior=foldPeriod('week',addDates(p.date,-7),p.date,previous,null,zone);
  for(const [index,site] of p.sites.slice(0,3).entries()){
    const old=prior.sites.findIndex(s=>s.key===site.key);
    if(old>=0&&old!==index)return `${site.key} moved from #${old+1} to #${index+1} among recorded sites.`;
  }
  return null;
}
