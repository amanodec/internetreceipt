import {civilMinutes} from './core';
import {difference} from './insights';
import type { CharacterId } from './characters';
import type { Voice } from './core';
import { observation, personality, siteObservation, type Period } from './period';

export type PrintStyle = 'original' | 'midnight' | 'terminal';
export type Ratio = 'story' | 'portrait' | 'square';
export type Selection = {
  mode: 'receipt' | 'personality';
  names: string[];
  joke: string | null;
  observation: boolean;
  character: boolean;
};
export const emptySelection = (): Selection => ({mode:'receipt',names:[],joke:null,observation:false,character:true});
export const maxNames = (ratio:Ratio) => ratio==='square'?4:7;
export const highlights = (period:Period,excluded:readonly string[]=[]) => period.sites.filter(site=>!excluded.includes(site.key)).slice(0,3);
export function selectSite(selection:Selection,key:string,selected:boolean):Selection {
  return {...selection,names:selected?[...new Set([...selection.names,key])]:selection.names.filter(name=>name!==key),
    joke:!selected&&selection.joke===key?null:selection.joke};
}
export type PublicReceipt = {
  mode:'receipt'; period:Period['kind']; date:string; printDate:string;
  total:number; opens:number; closes:number; siteCount:number; visits:number; longest:number;
  rows:{key:string;ms:number}[]; hiddenMs:number; character?:CharacterId; observation?:string; joke?:string;
};
export type PublicPersonality = {mode:'personality'; character:CharacterId};
export function projectGuess(period:Period,minutes:number,zone:string,art=false){
  if(period.kind!=='day'||!period.total||!Number.isInteger(minutes)||minutes<0||minutes>civilMinutes(period.date,zone))throw Error('Invalid guess');
  const character=art?personality(period)?.id:undefined;
  return {mode:'guess' as const,guess:minutes*60000,total:period.total,ongoing:period.ongoing,
    difference:difference(period.total,minutes),...(character?{character}:{})};
}
export type PublicPrint = PublicReceipt | PublicPersonality | ReturnType<typeof projectGuess>;

export function project(period:Period,selection:Selection,ratio:Ratio,voice:Voice,siteHumor:boolean,excluded:string[]):PublicPrint {
  if(!period.total)throw Error('No recorded browsing time for this period.');
  const earned=personality(period)?.id;
  if(selection.mode==='personality'){
    if(!earned)throw Error('This period has no earned personality.');
    return {mode:'personality',character:earned};
  }
  const rows=period.sites.filter(site=>selection.names.includes(site.key)).map(({key,ms})=>({key,ms}));
  if(rows.length!==selection.names.length||rows.length>maxNames(ratio))throw Error('Review your website selections before printing.');
  const generic=selection.observation?observation(period,voice,false):null;
  const joke=selection.joke&&selection.names.includes(selection.joke)?siteObservation(period,voice,siteHumor,excluded,[selection.joke]):null;
  return {
    mode:'receipt',period:period.kind,date:period.date,
    printDate:(period.kind==='week'?`${period.date} – ${period.end}`:period.date)+(period.ongoing?' · so far':''),
    total:period.total,opens:period.opens,closes:period.closes,siteCount:period.sites.length,
    visits:period.visits,longest:period.longest,rows,hiddenMs:period.total-rows.reduce((sum,row)=>sum+row.ms,0),
    ...(selection.character&&earned?{character:earned}:{}),
    ...(generic?{observation:generic.text}:{}),...(joke?{joke:joke.text}:{}),
  };
}
export const filename=(model:PublicPrint)=>model.mode==='guess'?'internetreceipt-guess.png':model.mode==='personality'?'internetreceipt-personality.png':`internetreceipt-${model.date}-${model.period}.png`;
