import { useLayoutEffect, useRef, useState } from 'react';
import { Download, LockKeyhole, Share2 } from 'lucide-react';
import type { ValuationConfig, Voice } from './core';
import { characters } from './characters';
import { personality, observation, siteObservation, type Period } from './period';
import { emptySelection, filename, highlights, maxNames, project, selectSite, type PrintStyle, type PublicPrint, type Ratio, type Selection } from './projection';
import { dimensions, duration, renderPrint, styleLabel, type RenderedPrint } from './print';
import { browserDelivery, deliver, supportsShare, type DeliveryResult } from './delivery';

type Disclosure='numbers'|'highlights'|'choose';
type Preview=RenderedPrint&{key:string;url:string;file:File;align:boolean};
function usePreview(model:PublicPrint,style:PrintStyle,ratio:Ratio,disclosure:Disclosure){
  const [preview,setPreview]=useState<Preview>(),[failure,setFailure]=useState<{key:string;message:string}>(),[attempt,setAttempt]=useState(0);
  const key=JSON.stringify([model,style,ratio,disclosure,attempt]);
  const previous=useRef({style,ratio});
  useLayoutEffect(()=>{
    const align=style!==previous.current.style||ratio!==previous.current.ratio;
    previous.current={style,ratio};
    let alive=true,url:string|undefined;
    setPreview(undefined);setFailure(undefined);
    renderPrint(model,style,ratio).then(rendered=>{
      if(!alive)return;
      url=URL.createObjectURL(rendered.blob);
      const file=new File([rendered.blob],filename(model),{type:'image/png',lastModified:0});
      setPreview({...rendered,key,url,file,align});
    }).catch(error=>{if(alive)setFailure({key,message:error instanceof Error?error.message:'Could not render the PNG.'});});
    return()=>{alive=false;if(url)URL.revokeObjectURL(url);};
  },[key]);
  return {preview:preview?.key===key?preview:undefined,failure:failure?.key===key?failure.message:undefined,retry:()=>setAttempt(n=>n+1)};
}
function Choices<T extends string>({label,values,selected,onChange,disabled,format=false}:{
  label:string;values:readonly {value:T;label:string;detail?:string}[];selected:T;onChange:(value:T)=>void;disabled?:(value:T)=>boolean;format?:boolean;
}){
  return <fieldset className="choices"><legend>{label}</legend><div className={format?'format-choices':'choice-list'}>{values.map(item=><label key={item.value} className="choice">
    <input type="radio" name={label} checked={selected===item.value} onChange={()=>onChange(item.value)} disabled={disabled?.(item.value)}/>
    {format&&<span className={`format-miniature format-${item.value}`} aria-hidden="true"/>}
    {!format&&<span className={`style-chip stock-${item.value}`} aria-hidden="true">
      <svg width="32" height="38" viewBox="0 0 32 38" fill="none">
        <path d="M1 1H31V36L26 32L21 36L16 32L11 36L6 32L1 36Z" fill="var(--stock)" stroke="currentColor"/>
        <path d="M7 9H25M7 25H16M20 25H25" stroke="currentColor" strokeWidth="2"/>
        <path d="M7 15H25V20H7Z" fill="var(--print-key)"/>
      </svg>
    </span>}
    <span>{item.label}{item.detail&&<small>{item.detail}</small>}</span>
  </label>)}</div></fieldset>;
}
const styles=(Object.keys(styleLabel) as PrintStyle[]).map(value=>({value,label:styleLabel[value]}));
const ratios=[{value:'story',label:'Story',detail:'9:16 · status'},{value:'portrait',label:'Portrait',detail:'4:5 · feed'},{value:'square',label:'Square',detail:'1:1 · posts'}] as const;
const messages:Record<DeliveryResult,string>={
  saved:'Download requested.',shared:'Share chooser completed.',cancelled:'Sharing cancelled. Your preview is ready.',
  stale:'This preview expired. Refresh the receipt to continue.',unsupported:'Native image sharing is unavailable. Save PNG to share manually.',
  activation:'Please click Share image again to open the chooser.',failed:'Could not deliver the image. Try again or save a PNG.',
};
export function ShareEditor({period,initialMode,voice,siteHumor,exclusions,valuation,cutoff,validate,expire,back,backLabel='← Private receipt'}:{
  period:Period;initialMode:Selection['mode'];voice:Voice;siteHumor:boolean;exclusions:string[];valuation:ValuationConfig|null;cutoff:string;
  validate:(model:PublicPrint)=>Promise<boolean>;expire:()=>void;back:()=>void;backLabel?:string;
}){
  const earned=personality(period);
  const [selection,setSelection]=useState<Selection>(()=>({...emptySelection(),mode:initialMode}));
  const [disclosure,setDisclosure]=useState<Disclosure>('numbers'),[style,setStyle]=useState<PrintStyle>('original'),[ratio,setRatio]=useState<Ratio>('portrait');
  const [zoom,setZoom]=useState(false),[announcement,setAnnouncement]=useState(''),[pending,setPending]=useState(false),[nativeFailed,setNativeFailed]=useState(false);
  const [valuationAck,setValuationAck]=useState(false);
  const model=project(period,selection,ratio,voice,siteHumor,exclusions,valuation);
  const {preview,failure,retry}=usePreview(model,style,ratio,disclosure);
  const reviewed=useRef<Preview|undefined>(undefined),locked=useRef(false);
  // A change of reviewed pixels invalidates any in-flight delivery synchronously on commit.
  useLayoutEffect(()=>{reviewed.current=preview;return()=>{reviewed.current=undefined;};},[preview]);
  const shortlist=highlights(period,exclusions),count=model.mode==='receipt'?model.rows.length:0;
  const proposedJoke=siteObservation(period,voice,siteHumor,exclusions,selection.joke?[selection.joke]:selection.names);
  const generic=observation(period,voice,false);
  const native=!!preview&&!nativeFailed&&supportsShare(browserDelivery,preview.file);
  useLayoutEffect(()=>{setAnnouncement('');},[selection,style,ratio]);
  const clear=()=>{setSelection(s=>({...s,names:[],joke:null}));setAnnouncement('');};
  const setMode=(mode:Selection['mode'])=>{setSelection({...emptySelection(),mode});setDisclosure('numbers');setValuationAck(false);setAnnouncement('');};
  const chooseDisclosure=(next:Disclosure)=>{setDisclosure(next);clear();};
  const deliverImage=async(action:'save'|'share')=>{
    if(!preview||locked.current)return;
    locked.current=true;setPending(true);setAnnouncement('');
    const current=()=>reviewed.current===preview;
    try{
      const result=await deliver(action,preview.file,preview.url,browserDelivery,()=>validate(model),current);
      if(!current())return;
      if(result==='stale'){expire();return;}
      if(action==='share'&&(result==='unsupported'||result==='failed'))setNativeFailed(true);
      setAnnouncement(result==='failed'&&action==='save'?'Could not request the download. Check your browser’s download settings and try again.':messages[result]);
    }finally{locked.current=false;setPending(false);}
  };
  const suffix=model.mode==='personality'?'personality PNG':model.mode==='valuation'?'valuation PNG':count?`PNG with ${count} website${count===1?'':'s'}`:'PNG · 0 websites';
  const printModes:(Selection['mode'])[]=['receipt','personality',...(valuation?['valuation' as const]:[])];
  const needsAck=model.mode==='valuation'&&!valuationAck;
  return <section className="share-editor">
    <div className="editor-controls">
      <button className="text-btn share-back" onClick={back}>{backLabel}</button>
      <h1>Your print.</h1>
      <fieldset disabled={pending} aria-busy={pending||undefined} className="share-options">
        <legend className="sr-only">Share options</legend>
        <fieldset className="segmented mode-select"><legend className="sr-only">Print content</legend>{printModes.map(mode=><label key={mode}><input type="radio" name="print-mode" checked={selection.mode===mode} disabled={mode==='personality'&&!earned||mode==='valuation'&&!valuation} onChange={()=>setMode(mode)}/><span>{mode==='receipt'?'Receipt':mode==='personality'?'Personality only':'Hypothetical value'}</span></label>)}</fieldset>
        {model.mode==='receipt'?<>
          <fieldset className="disclosure"><legend>Website names</legend>{([{value:'numbers',label:'Numbers only'},{value:'highlights',label:'Highlights'},{value:'choose',label:'Choose websites'}] as const).map(item=><label className="choice" key={item.value}><input type="radio" name="disclosure" checked={disclosure===item.value} onChange={()=>chooseDisclosure(item.value)}/>{item.label}</label>)}
            <p className="quiet small">{count} website{count===1?'':'s'} visible. {model.hiddenMs?`${duration(model.hiddenMs)} hidden.`:'All recorded sites shown.'}</p>
            {disclosure==='highlights'&&<div className="name-options">{shortlist.length?<><p>Top sites by recorded time. Only included with your approval.</p><ul>{shortlist.map(site=><li key={site.key}><bdi>{site.key}</bdi></li>)}</ul><button className="button secondary" disabled={selection.names.length===shortlist.length} onClick={()=>setSelection(s=>({...s,names:shortlist.map(site=>site.key),joke:null}))}>{selection.names.length===shortlist.length?`${shortlist.length} highlights approved`:`Include these ${shortlist.length} site${shortlist.length===1?'':'s'}`}</button></>:<p>Your recorded sites are excluded from Highlights. You can choose websites individually.</p>}</div>}
            {disclosure==='choose'&&<div className="name-options"><p>Choose up to {maxNames(ratio)} names.</p><div className="site-options">{period.sites.map(site=><label className="choice" key={site.key}><input type="checkbox" checked={selection.names.includes(site.key)} disabled={!selection.names.includes(site.key)&&count>=maxNames(ratio)} onChange={e=>setSelection(s=>selectSite(s,site.key,e.target.checked))}/><bdi>{site.key}</bdi></label>)}</div></div>}
            {count>0&&<button className="text-btn" onClick={clear}>Hide all</button>}
          </fieldset>
          {(earned||generic||proposedJoke)&&<fieldset className="choices"><legend>Optional details</legend>
            {earned&&<><label className="choice"><input type="checkbox" checked={selection.character} onChange={e=>setSelection(s=>({...s,character:e.target.checked}))}/>Include my earned personality</label><p className="quiet small">The title may suggest a browsing habit.</p></>}
            {generic&&<label className="choice"><input type="checkbox" checked={selection.observation} onChange={e=>setSelection(s=>({...s,observation:e.target.checked}))}/><span>Playful observation<small>{generic.text}</small></span></label>}
            {proposedJoke&&<label className="choice joke-option"><input type="checkbox" checked={selection.joke===proposedJoke.key} onChange={e=>setSelection(s=>({...s,joke:e.target.checked?proposedJoke.key!:null}))}/><span>Include this site joke<small>{proposedJoke.text}</small></span></label>}
          </fieldset>}
        </>:model.mode==='valuation'?<div className="stack tight">
          <p className="editor-note"><LockKeyhole size={18}/>Prints only the hypothetical total, currency code, mandatory disclaimer, and brand footer. No hourly rate, browsing duration, date, or websites are included.</p>
          <label className="choice"><input type="checkbox" checked={valuationAck} onChange={e=>setValuationAck(e.target.checked)}/>I understand viewers see this amount and currency and could infer my rate if they know my browsing time.</label>
        </div>:<p className="editor-note"><LockKeyhole size={18}/>Only the illustration, title, fixed caption and wordmark print. The title may suggest a browsing habit.</p>}
        <Choices label="Style" values={styles} selected={style} onChange={setStyle}/>
        <Choices label="Size" values={ratios} selected={ratio} onChange={setRatio} disabled={value=>model.mode==='receipt'&&count>maxNames(value)} format/>
        {model.mode==='receipt'&&count<=4&&<p className="quiet small size-limit">Up to 7 names in Story or Portrait. Square fits 4.</p>}
        {model.mode==='receipt'&&count>4&&<p className="quiet small">Hide at least {count-4} website{count===5?'':'s'} to use Square.</p>}
      </fieldset>
      <div className="delivery-actions">
        <p className="proof-disclosure small" aria-live="polite"><LockKeyhole size={16} aria-hidden="true"/>{model.mode==='personality'?'Personality only · no dates or statistics':model.mode==='valuation'?'Hypothetical total only · no rate, duration, dates, or sites':`${count} website${count===1?'':'s'} visible${model.hiddenMs?` · Totals include ${duration(model.hiddenMs)} from hidden sites`:''}`}</p>
        {model.mode==='receipt'&&period.partial&&<p className="quiet small">Some time may be missing from this estimate.</p>}
        {native&&<button className="button primary save-btn" disabled={pending||!preview||needsAck} aria-busy={pending||undefined} onClick={()=>void deliverImage('share')}><Share2 size={19}/>Share image{model.mode==='receipt'&&count?` with ${count} website${count===1?'':'s'}`:''}</button>}
        <button className={`button ${native?'secondary':'primary'} save-btn`} disabled={pending||!preview||needsAck} aria-busy={pending||undefined} onClick={()=>void deliverImage('save')}><Download size={19}/>Save {suffix}</button>
        <p className="quiet small" aria-live="polite">{pending?'Preparing your image…':announcement|| (!preview?'':native?'Choose an app in the device’s share chooser.':'Save PNG, then upload the image in your chosen app.')}</p>
        <p className="quiet small">Saved images and images handed to another app remain outside extension control.</p>
      </div>
    </div>
    <div className="preview-region">
      <div className="preview-toolbar"><span>Preview only · {styleLabel[style]} · {dimensions[ratio].join(' × ')} px</span><button className="text-btn" aria-pressed={zoom} disabled={!preview} onClick={()=>setZoom(v=>!v)}>{zoom?'Fit preview':'Zoom preview'}</button></div>
      <div className={`preview-stage ${zoom&&preview?'zoomed':''} ratio-${ratio}`}>
        <div className="proof-frame" data-ready={!!preview} data-align={preview?.align||undefined}>
          <span className="proof-marks" aria-hidden="true"><i/><i/><i/><i/></span>
          {preview&&<img className="print-preview" src={preview.url} alt={model.mode==='personality'?`${characters[model.character].title} personality print. Text equivalent below.`:model.mode==='valuation'?'Hypothetical value print. Text equivalent below.':'Shareable receipt print. Text equivalent below.'}/>}
        </div>
        {!preview&&<div className="preview-placeholder" role={failure?'alert':'status'}>{failure?<><p>{failure}</p><button className="button secondary" onClick={retry}>Retry</button></>:'Preparing preview…'}</div>}
      </div>
      {model.mode==='receipt'&&<p className="preview-cutoff quiet">{period.coverage} · {cutoff}</p>}
      {preview&&<>{preview.notices.map(note=><p key={note} className="quiet small preview-cutoff">{note}</p>)}<details className="preview-equivalent"><summary>Printable content as text</summary><div className="print-equivalent">{preview.text.map((line,index)=><p key={index}>{line}</p>)}</div></details></>}
    </div>
  </section>;
}
