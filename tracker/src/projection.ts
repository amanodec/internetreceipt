import type { CharacterId } from './characters';
import type { ValuationConfig, ValuationCurrency, Voice } from './core';
import { quantizeFingerprint, type FingerprintVector } from './fingerprint';
import { observation, personality, siteObservation, type Period } from './period';
import { evaluatePeriod } from './valuation';

export type PrintStyle = 'original' | 'midnight' | 'terminal';
export type Ratio = 'story' | 'portrait' | 'square';
export type Selection = {
  mode: 'receipt' | 'personality' | 'fingerprint' | 'valuation';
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
export type PublicFingerprint = {mode:'fingerprint'; vector:FingerprintVector};
export type PublicValuation = {mode:'valuation'; currency:ValuationCurrency; formattedTotal:string; ongoing:boolean};
export type PublicPrint = PublicReceipt | PublicPersonality | PublicFingerprint | PublicValuation;

export function project(period:Period,selection:Selection,ratio:Ratio,voice:Voice,siteHumor:boolean,excluded:string[],valuation?:ValuationConfig|null):PublicPrint {
  if(!period.total)throw Error('No recorded browsing time for this period.');
  const earned=personality(period)?.id;
  if(selection.mode==='personality'){
    if(!earned)throw Error('This period has no earned personality.');
    return {mode:'personality',character:earned};
  }
  if(selection.mode==='fingerprint'){
    const vector=quantizeFingerprint(period);
    if(!vector)throw Error('This week is not eligible for a fingerprint.');
    return {mode:'fingerprint',vector};
  }
  if(selection.mode==='valuation'){
    if(!valuation)throw Error('Enable Time Valuation with a rate first.');
    const evaluated=evaluatePeriod(period,valuation);
    return {mode:'valuation',currency:evaluated.currency,formattedTotal:evaluated.totalFormatted,ongoing:period.ongoing};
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
export const filename=(model:PublicPrint)=>model.mode==='personality'?'internetreceipt-personality.png':model.mode==='fingerprint'?'internetreceipt-fingerprint.png':model.mode==='valuation'?'internetreceipt-valuation.png':`internetreceipt-${model.date}-${model.period}.png`;
