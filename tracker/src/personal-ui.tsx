import {Itemization} from './site-controls';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, FileText, ReceiptText, TrendingUp, X } from 'lucide-react';
import { characters, type CharacterId } from './characters';
import { addDates } from './core';
import { dateText, hourLabel, monday, personality, personalityUnavailable, type Period } from './period';
import { SiteIcon } from './site-icon';
import { duration, exactDuration } from './print';
import type {RecoveredReceipt} from './recovery';
import { DAILY_REFLECTION_MAX, FOCUS_REFLECTION_MAX, normalizeMultiline, type FocusReflectionEntry } from './reflections';
import type { Response } from './protocol';
import type { ReactNode } from 'react';

function noteErrorText(error: string) {
  switch (error) {
    case 'quota': return 'Storage is full. Your draft is preserved—free space in Settings → Data & privacy and retry.';
    case 'limit': return 'Maximum reflections reached for this date. Your draft is preserved.';
    case 'stale': return 'This reflection was updated or removed elsewhere. Your draft is preserved.';
    case 'clock': return 'The system clock changed unexpectedly. Correct it and retry; your draft is preserved.';
    case 'invalid': return 'Could not save this reflection. Check the length and characters, then retry.';
    default: return 'Could not save right now. Your draft is preserved; try again.';
  }
}

const clockTime = (ms: number, zone: string) =>
  new Intl.DateTimeFormat('en', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);

export const Art=({id,style,className=''}:{id:CharacterId;style?:'original'|'midnight';className?:string})=><span className={`art ${className}`}>
  {style?<img src={`/assets/${id}-${style}.png`} alt={characters[id].alt}/>:<><img className="art-light" src={`/assets/${id}-original.png`} alt={characters[id].alt}/><img className="art-dark" src={`/assets/${id}-midnight.png`} alt={characters[id].alt}/></>}
</span>;
export const Brand=({onClick}:{onClick:()=>void})=><button className="brand brand-link" onClick={onClick}><img src="/assets/icon-48.png" alt=""/>InternetReceipt</button>;
export const Action=({children,onClick,secondary=false,disabled=false}:{children:ReactNode;onClick:()=>void;secondary?:boolean;disabled?:boolean})=><button className={`button ${secondary?'secondary':'primary'}`} disabled={disabled} onClick={onClick}>{children}<ArrowUpRight size={18} aria-hidden="true"/></button>;
export function PeriodNav({period,today,first,change}:{period:Period;today:string;first:string;change:(kind:Period['kind'],date:string)=>void}){
  const step=period.kind==='week'?7:1,lower=period.kind==='week'?monday(first):first,upper=period.kind==='week'?monday(today):today;
  return <div className="period-nav">
    <fieldset className="segmented"><legend className="sr-only">Reporting period</legend>{(['day','week'] as const).map(kind=><label key={kind}><input type="radio" name="period" checked={period.kind===kind} onChange={()=>change(kind,kind==='week'?monday(period.date):period.date===monday(today)?today:period.date<first?first:period.date)}/><span>{kind==='day'?'Day':'Week'}</span></label>)}</fieldset>
    <div className="date-row">
      <div className="date-stepper">
        <button className="icon-btn" aria-label={`Previous period: ${dateText(addDates(period.date,-step))}`} disabled={period.date<=lower} onClick={()=>change(period.kind,addDates(period.date,-step))}><ChevronLeft size={20}/></button>
        <label className="date-picker"><span className="sr-only">Reporting date</span><input type="date" min={first} max={today} value={period.date<first?first:period.date} onChange={e=>{const d=e.target.value;if(d>=first&&d<=today)change(period.kind,period.kind==='week'?monday(d):d);}}/></label>
        <button className="icon-btn" aria-label={`Next period: ${dateText(addDates(period.date,step))}`} disabled={period.date>=upper} onClick={()=>change(period.kind,addDates(period.date,step))}><ChevronRight size={20}/></button>
      </div>
      <button className="text-btn" onClick={()=>change('day',today)}>Today</button>
    </div>
    {period.kind==='week'&&<span className="week-range quiet small mono">{period.label}</span>}
  </div>;
}
export function Paper({
  period,
  copy,
  reflection = null,
  focusReflections = [],
  canReflect = false,
  updatePending = false,
  reminderHint = false,
  zone = 'UTC',
  onSaveReflection,
  onSaveFocusReflection,
}:{
  period:Period;
  copy:string|null;
  reflection?:string|null;
  focusReflections?:FocusReflectionEntry[];
  canReflect?:boolean;
  updatePending?:boolean;
  reminderHint?:boolean;
  zone?:string;
  onSaveReflection?:(date:string,text:string)=>Promise<Response>;
  onSaveFocusReflection?:(date:string,id:string,text:string)=>Promise<Response>;
}){
  const earned=personality(period),char=earned?characters[earned.id]:null;
  const isDay=period.kind==='day';
  const [editingDaily,setEditingDaily]=useState(false);
  const [dailyDraft,setDailyDraft]=useState('');
  const [dailySaving,setDailySaving]=useState(false);
  const [dailyError,setDailyError]=useState('');
  const [editingFocusId,setEditingFocusId]=useState<string|null>(null);
  const [focusDraft,setFocusDraft]=useState('');
  const [focusSaving,setFocusSaving]=useState(false);
  const [focusError,setFocusError]=useState<{id:string;message:string}|null>(null);
  const activePeriodKey=useRef(`${period.kind}:${period.date}`);

  useEffect(()=>{
    const nextKey=`${period.kind}:${period.date}`;
    if(activePeriodKey.current!==nextKey){
      activePeriodKey.current=nextKey;
      setEditingDaily(false);setDailyDraft('');setDailyError('');
      setEditingFocusId(null);setFocusDraft('');setFocusError(null);
    }
  },[period.kind,period.date]);

  const normalizedDaily=normalizeMultiline(dailyDraft,DAILY_REFLECTION_MAX);
  const dailyValid=normalizedDaily!==undefined;
  const dailyCount=normalizedDaily===null?0:(normalizedDaily?.length??dailyDraft.length);

  const normalizedFocus=normalizeMultiline(focusDraft,FOCUS_REFLECTION_MAX);
  const focusValid=normalizedFocus!==undefined;
  const focusCount=normalizedFocus===null?0:(normalizedFocus?.length??focusDraft.length);

  const saveDaily=async(text:string)=>{
    if(!onSaveReflection||dailySaving||updatePending)return;
    const check=normalizeMultiline(text,DAILY_REFLECTION_MAX);
    if(check===undefined){setDailyError('Enter up to 500 plain-text characters without control characters.');return;}
    setDailySaving(true);setDailyError('');
    const res=await onSaveReflection(period.date,text);
    setDailySaving(false);
    if(res.ok){setEditingDaily(false);setDailyDraft('');}
    else setDailyError(noteErrorText(res.error));
  };

  const saveFocusEntry=async(id:string,text:string)=>{
    if(!onSaveFocusReflection||focusSaving||updatePending)return;
    const check=normalizeMultiline(text,FOCUS_REFLECTION_MAX);
    if(check===undefined){setFocusError({id,message:'Enter up to 400 plain-text characters without control characters.'});return;}
    setFocusSaving(true);setFocusError(null);
    const res=await onSaveFocusReflection(period.date,id,text);
    setFocusSaving(false);
    if(res.ok){setEditingFocusId(null);setFocusDraft('');}
    else setFocusError({id,message:noteErrorText(res.error)});
  };

  const showReflectionsSection=isDay&&(canReflect||reflection!==null||focusReflections.length>0);

  return <article className="paper" aria-label="Private receipt"><div className="paper-wordmark">InternetReceipt</div><div className="paper-meta"><span className="sample-stamp">Private</span><span>{period.printDate}</span></div><div className="dashed"/>
    <div className="paper-items">{period.sites.length?period.sites.map(site=><div key={site.key}><span><bdi>{site.key}</bdi>{period.kind==='day'&&<Itemization note={period.days[0]?.notes?.[site.key]}/>}</span><strong>{duration(site.ms)}</strong></div>):<p>{period.recordedDates?'No recorded browsing time.':'No record for this period.'}</p>}</div><div className="dashed"/>
    <div className="paper-total"><span>EST. TIME</span><strong>{period.recordedDates?duration(period.total):'—'}</strong></div><div className="paper-counts"><span>{period.recordedDates?period.opens:'—'} tabs opened</span><span>{period.recordedDates?period.sites.length:'—'} sites</span></div>
    {period.recordedDates>0&&<dl className="stats paper-stats"><div><dt>Tabs closed</dt><dd>{period.closes}</dd></div><div><dt>Site visits</dt><dd>{period.visits}</dd></div><div><dt>Longest stretch</dt><dd>{duration(period.longest)}</dd></div><div><dt>Sound-only time (included)</dt><dd>{duration(period.audio)}</dd></div></dl>}
    {earned&&char&&<><Art id={earned.id} style="original" className="paper-art"/><h2>{char.title}</h2><p className="paper-evidence">{earned.evidence}</p></>}{copy&&<p className="paper-joke">{copy}</p>}
    {showReflectionsSection&&<>
      <div className="dashed"/>
      <section className="paper-reflections" aria-label="Reflections">
        {editingDaily?<>
          <div className="paper-reflection-head"><span className="paper-section-label">REFLECTION</span></div>
          <textarea
            className="paper-textarea"
            aria-label="Daily reflection"
            dir="auto"
            rows={3}
            maxLength={DAILY_REFLECTION_MAX}
            disabled={dailySaving||updatePending}
            value={dailyDraft}
            placeholder="Note why today went the way it did (optional)"
            onChange={e=>setDailyDraft(e.target.value)}
            onKeyDown={e=>{
              if(e.key==='Escape'){e.preventDefault();setEditingDaily(false);setDailyError('');}
              if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();void saveDaily(dailyDraft);}
            }}
          />
          <div className="paper-reflection-bar">
            <span className="paper-small">{dailyCount} / {DAILY_REFLECTION_MAX}</span>
            <div className="paper-reflection-actions">
              <button type="button" className="text-btn paper-text-btn" disabled={dailySaving} onClick={()=>{setEditingDaily(false);setDailyError('');}}>Cancel</button>
              <button type="button" className="text-btn paper-text-btn paper-save-btn" disabled={dailySaving||updatePending||!dailyValid} onClick={()=>void saveDaily(dailyDraft)}>Save</button>
            </div>
          </div>
          {dailyError&&<p role="alert" className="paper-small reflection-error">{dailyError}</p>}
        </>:reflection?<>
          <div className="paper-reflection-head">
            <span className="paper-section-label">REFLECTION</span>
            {canReflect&&onSaveReflection&&<div className="paper-reflection-actions">
              <button type="button" className="text-btn paper-text-btn" disabled={dailySaving||updatePending} onClick={()=>{setDailyDraft(reflection);setDailyError('');setEditingDaily(true);}}>Edit</button>
              <button type="button" className="text-btn paper-text-btn" disabled={dailySaving||updatePending} onClick={()=>void saveDaily('')}>Delete</button>
            </div>}
          </div>
          <p className="paper-reflection-text" dir="auto">{reflection}</p>
          {dailyError&&<p role="alert" className="paper-small reflection-error">{dailyError}</p>}
        </>:canReflect&&onSaveReflection&&<div className="paper-reflection-empty">
          {reminderHint&&<p className="paper-small reflection-hint">Take a moment to note why today went the way it did (optional)</p>}
          <button type="button" className="text-btn paper-text-btn" disabled={updatePending} onClick={()=>{setDailyDraft('');setDailyError('');setEditingDaily(true);}}>+ Add a reflection</button>
        </div>}

        {focusReflections.length>0&&<div className="paper-focus-reflections">
          <div className="paper-reflection-head"><span className="paper-section-label">FOCUS REFLECTIONS</span></div>
          {focusReflections.map(entry=><div key={entry.id} className="paper-focus-entry">
            <div className="paper-focus-meta">
              <span className="paper-focus-duration">{entry.mode==='open'?`${duration(entry.elapsedMs)} open focus`:`${duration(entry.elapsedMs)} focus`}</span>
              <time className="paper-focus-time">{clockTime(entry.finishedAt,zone)}</time>
            </div>
            {entry.intention&&<div className="paper-focus-field">
              <span className="paper-focus-label">Intention</span>
              <p className="paper-reflection-text" dir="auto">{entry.intention}</p>
            </div>}
            {editingFocusId===entry.id?<div className="paper-focus-field">
              <label className="paper-focus-label" htmlFor={`focus-reflection-${entry.id}`}>Accomplishment</label>
              <textarea
                id={`focus-reflection-${entry.id}`}
                className="paper-textarea"
                dir="auto"
                rows={2}
                maxLength={FOCUS_REFLECTION_MAX}
                disabled={focusSaving||updatePending}
                value={focusDraft}
                onChange={e=>setFocusDraft(e.target.value)}
                onKeyDown={e=>{
                  if(e.key==='Escape'){e.preventDefault();setEditingFocusId(null);setFocusError(null);}
                  if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();void saveFocusEntry(entry.id,focusDraft);}
                }}
              />
              <div className="paper-reflection-bar">
                <span className="paper-small">{focusCount} / {FOCUS_REFLECTION_MAX}</span>
                <div className="paper-reflection-actions">
                  <button type="button" className="text-btn paper-text-btn" disabled={focusSaving} onClick={()=>{setEditingFocusId(null);setFocusError(null);}}>Cancel</button>
                  <button type="button" className="text-btn paper-text-btn paper-save-btn" disabled={focusSaving||updatePending||!focusValid} onClick={()=>void saveFocusEntry(entry.id,focusDraft)}>Save</button>
                </div>
              </div>
            </div>:entry.reflection?<div className="paper-focus-field">
              <span className="paper-focus-label">Accomplishment</span>
              <p className="paper-reflection-text" dir="auto">{entry.reflection}</p>
            </div>:null}
            {canReflect&&onSaveFocusReflection&&editingFocusId!==entry.id&&<div className="paper-reflection-actions paper-focus-actions">
              <button type="button" className="text-btn paper-text-btn" disabled={focusSaving||updatePending} onClick={()=>{setFocusDraft(entry.reflection);setFocusError(null);setEditingFocusId(entry.id);}}>Edit</button>
              <button type="button" className="text-btn paper-text-btn" disabled={focusSaving||updatePending} onClick={()=>void saveFocusEntry(entry.id,'')}>Delete</button>
            </div>}
            {focusError?.id===entry.id&&<p role="alert" className="paper-small reflection-error">{focusError.message}</p>}
          </div>)}
        </div>}
      </section>
    </>}
    <div className="dashed"/><p className="paper-footer">Thanks for browsing.</p><p className="paper-small">{period.coverage}</p></article>;
}
export function RecoveredPaper({receipt}:{receipt:RecoveredReceipt}){
  return <article className="paper recovery-paper" aria-label="Recovered private receipt">
    <div className="paper-wordmark">InternetReceipt</div>
    <div className="paper-meta"><span className="sample-stamp">Recovered estimate</span><span>{dateText(receipt.date)}</span></div>
    <div className="dashed"/>
    <table className="recovery-table"><thead><tr><th scope="col">Website</th><th scope="col">Visits</th><th scope="col">Foreground</th><th scope="col">Other est.</th></tr></thead>
      <tbody>{receipt.rows.map(row=><tr key={row.key}><th scope="row"><bdi>{row.key}</bdi></th><td>{row.visits}</td><td>{row.foreground??'—'}</td><td>{row.estimate??'—'}</td></tr>)}</tbody>
    </table>
    <div className="dashed"/>
    <div className="paper-total"><span>Reported foreground</span><strong>{receipt.foreground??'—'}</strong></div>
    <div className="paper-total"><span>Other estimate</span><strong>{receipt.estimate??'—'}</strong></div>
    <div className="paper-counts"><span>{receipt.rows.reduce((sum,row)=>sum+row.visits,0)} history visits</span><span>{receipt.rows.length} sites</span></div>
    <div className="dashed"/>
    <p className="paper-small">Reconstructed from Brave history. Other estimates use navigation gaps capped at three minutes. The time columns can overlap. Idle, tab switches and sound activity may be missing.</p>
    <p className="paper-footer">Your internet, itemized.</p>
  </article>;
}
export function Overview({manage,period,copy,receipt,wrapped,inspect,exclude,exclusions,notedSites,sharePersonality,recapReady,today,first,cutoff}:{manage:(key:string)=>void;period:Period;copy:string|null;receipt:()=>void;wrapped:()=>void;inspect:(date:string)=>void;exclude:(key:string)=>void;exclusions:string[];notedSites?:Set<string>;sharePersonality:()=>void;recapReady:boolean;today:string;first:string;cutoff:number}){
  const earned=personality(period);const char=earned?characters[earned.id]:null;
  const ticks=period.kind==='day'?['00','06','12','18']:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const maximum=Math.max(period.kind==='day'?3600000:14400000,...period.buckets.map(v=>v??0));
  const label=(i:number)=>period.kind==='day'?hourLabel(i):ticks[i];
  const [all,setAll]=useState(false);
  const [activeHour,setActiveHour]=useState<number|null>(null);
  const missing=(i:number)=>period.kind==='week'?(addDates(period.date,i)>today?'Future':addDates(period.date,i)<first?'Detail expired':'No record'):period.date===today&&i>Math.floor(cutoff/4)?'Future':'No record';
  return <div className="overview-grid"><div className="overview-main">
    <section className="overview-total"><p className="overline">Estimated browsing time</p><h2 className="hero-number">{period.recordedDates?duration(period.total):'—'}</h2><p className="mono comparison">{period.comparison}</p></section>
    <section className="chart-section"><h2>{period.kind==='day'?'Time of day':'Your week'}</h2><div className="plot-shell"><div className="plot-scale"><span>{duration(maximum)}</span><span>{duration(maximum/2)}</span><span>0m</span></div><div className="plot-body"><div className="plot" aria-label="Estimated browsing time chart">
      {period.buckets.map((value,i)=>period.kind==='week'?<button key={i} className={`plot-column ${value===null?'missing-bar':''}`} aria-label={`${dateText(addDates(period.date,i))}: ${value===null?missing(i):duration(value)}`} title={value===null?missing(i):duration(value)} disabled={addDates(period.date,i)>today||addDates(period.date,i)<first} onClick={()=>inspect(addDates(period.date,i))}><span style={{height:`${(value??0)/maximum*100}%`}}/></button>:<button key={i} type="button" className={`plot-column hour-column ${value===null?'missing-bar':''}`} aria-label={`${label(i)}: ${value===null?missing(i):duration(value)}`} aria-describedby={activeHour===i?'hour-tooltip':undefined} onPointerEnter={()=>setActiveHour(i)} onPointerLeave={()=>setActiveHour(null)} onFocus={()=>setActiveHour(i)} onBlur={()=>setActiveHour(null)} onClick={()=>setActiveHour(i)} onKeyDown={e=>{if(e.key==='Escape')setActiveHour(null);}}><span style={{height:`${(value??0)/maximum*100}%`}}/></button>)}
      </div>{period.kind==='day'&&activeHour!==null&&<div role="tooltip" id="hour-tooltip" className="hour-tooltip" style={{left:`clamp(77px, ${(activeHour+.5)/24*100}%, calc(100% - 77px))`}}><strong>{hourLabel(activeHour)}</strong><span>{period.buckets[activeHour]==null?missing(activeHour):`${duration(period.buckets[activeHour]!)} browsing`}</span></div>}<div className={`plot-ticks ticks-${period.kind}`}>{ticks.map(tick=><span key={tick}>{tick}</span>)}</div></div></div><details><summary>View time table</summary><table className="data-table"><thead><tr><th>{period.kind==='day'?'Hour':'Day'}</th><th>Estimated time</th></tr></thead><tbody>{period.buckets.map((value,i)=><tr key={i}><td>{label(i)}</td><td>{value===null?missing(i):exactDuration(value)}</td></tr>)}</tbody></table></details></section>
    <section className="sites-section"><div className="section-title"><h2>Sites</h2><button className="text-btn" onClick={()=>manage('')}>Manage sites</button><span className="quiet">{period.recordedDates?`${period.sites.length} websites · ${period.visits} visits`:'No record'}</span></div>{period.sites.length?<table className="data-table site-table"><thead><tr><th>Website</th><th>Time</th><th>Share</th><th>Visits</th></tr></thead><tbody>{period.sites.slice(0,all?undefined:5).map(site=>{const hasNote=!!notedSites?.has(site.key);return <tr key={site.key}><td><SiteIcon name={site.key}/><button className="site-name" aria-label={'Site controls for '+site.key+(hasNote?' (has private note)':'')} disabled={exclusions.includes(site.key)} onClick={()=>manage(site.key)}><bdi>{site.key}</bdi></button>{hasNote&&<span className="site-note-hint" title="Has private note" aria-hidden="true"><FileText size={13}/></span>}<button className="exclude-site" aria-label={`Exclude ${site.key} and subdomains`} disabled={exclusions.includes(site.key)} onClick={()=>exclude(site.key)}>{exclusions.includes(site.key)?'Excluded':'Exclude'}</button></td><td>{exactDuration(site.ms)}</td><td>{Math.floor(site.ms/period.total*100)}%</td><td>{site.visits}</td></tr>;})}</tbody></table>:<p className="quiet">{period.ongoing?'Visit a website to create your first line.':'No recorded websites for this period.'}</p>}{period.sites.length>5&&<button className="text-btn" onClick={()=>setAll(!all)}>{all?'Show fewer':'Show all websites'}</button>}</section>
  </div><aside className="overview-aside"><Action onClick={receipt}>View receipt</Action><div className="aside-facts">{[[period.opens,'Tabs opened'],[period.sites.length,'Sites visited'],[period.closes,'Tabs closed'],[duration(period.longest),'Longest stretch']].map(([value,name])=><div key={name}><strong>{period.recordedDates?value:'—'}</strong><span>{name}</span></div>)}</div>
    <div className="aside-character">{char&&earned?<><Art id={earned.id}/><h2>{char.title}</h2><p>{earned.evidence}</p><Action secondary onClick={sharePersonality}>Share personality</Action></>:<><h2>Your browsing personality</h2><p className="quiet">{personalityUnavailable(period)}</p></>}{copy&&<p className="aside-observation">{copy}</p>}</div><Action secondary onClick={wrapped}>{recapReady?'Last week’s recap is ready':'Weekly Wrapped'}</Action><details><summary>Exact recorded time</summary>{period.recordedDates?<dl className="stats"><div><dt>Total</dt><dd>{exactDuration(period.total)}</dd></div><div><dt>Active-mode time</dt><dd>{exactDuration(period.total-period.audio)}</dd></div><div><dt>Sound-only time (included)</dt><dd>{exactDuration(period.audio)}</dd></div></dl>:<p className="quiet">No recorded time for this period.</p>}</details><details><summary>About this estimate</summary><p>Sound-only time included: {duration(period.audio)}. Quiet reading and muted playback can be missed. Unattended sound can count. Tabs include background and blank tabs, and restores can count. Site visits count returns to a group, including after breaks.</p></details></aside></div>;
}
export function Weekly({period,exit,receipt,share,sharePersonality,copy,shift}:{period:Period;exit:()=>void;receipt:()=>void;share:()=>void;sharePersonality:()=>void;copy:string|null;shift:string|null}){
  const [scene,setScene]=useState(0);const earned=personality(period),char=earned?characters[earned.id]:null;
  const advance=(delta:number)=>setScene(i=>Math.min(3,Math.max(0,i+delta)));
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;if(e.key==='ArrowLeft'){e.preventDefault();advance(-1);}if(e.key==='ArrowRight'){e.preventDefault();advance(1);}if(e.key==='Escape')exit();};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[exit]);
  if(period.ongoing||period.activeDates<3)return <section className="stack"><h1>Weekly Wrapped</h1><p>{period.label}</p><p>A recap needs a completed Monday–Sunday period with at least three recorded browsing dates.</p><Action onClick={receipt}>View weekly receipt</Action></section>;
  return <section className="weekly-wrap"><div className="section-title"><h1>Weekly Wrapped</h1><button className="icon-btn" aria-label="Exit Weekly Wrapped" onClick={exit}><X size={22}/></button></div><article className={`weekly-scene scene-${scene}`}><div className="progress" aria-label={`Scene ${scene+1} of 4`}>{[0,1,2,3].map(i=><span key={i} className={i<=scene?'filled':''}/>)}</div><p className="mono scene-count">0{scene+1} / 04</p>
    {scene===0&&<div className="scene-body"><h2>Your week<br/>online.</h2><p className="mono">{period.label}</p><strong className="weekly-total">{duration(period.total)}</strong><p className="mono">Estimated browsing time</p><div className="week-slip"><ReceiptText size={110} strokeWidth={1.2}/></div><p className="scene-note">{period.comparison}</p><p className="mono small">{period.coverage}</p></div>}
    {scene===1&&<div className="scene-body"><h2>Your<br/>regulars.</h2><ol className="regulars">{period.sites.slice(0,3).map((site,i)=><li key={site.key}><span>0{i+1}</span><bdi>{site.key}</bdi></li>)}</ol><>{shift&&<TrendingUp className="shift-art" size={105} strokeWidth={2.5}/>}</><p className="scene-note">{shift??`${duration(period.sites[0]!.ms)} on your leading site.`}</p></div>}
    {scene===2&&<div className="scene-body">{char&&earned?<><h2>{char.title}</h2><p className="mono">{earned.evidence}</p><Art id={char.id} style="midnight"/><p className="scene-note">{char.caption}</p><Action secondary onClick={sharePersonality}>Share personality</Action></>:<><h2>A week in numbers.</h2><strong className="weekly-total">{period.opens}</strong><p>Tabs opened</p><p className="scene-note">{period.sites.length} sites across {period.activeDates} active dates.</p></>}</div>}
    {scene===3&&<div className="scene-body"><div className="weekly-mini-paper paper"><div className="paper-wordmark">InternetReceipt</div><p className="sample-stamp">Private</p><p className="mono">{period.label}</p><div className="dashed"/><strong>{duration(period.total)}</strong><div className="dashed"/><p>{period.opens} tabs opened</p><p>{period.sites.length} sites</p>{copy&&<p>{copy}</p>}<div className="dashed"/><p>{period.coverage}</p></div><Action onClick={receipt}>View receipt</Action><Action onClick={share} secondary>Make a shareable receipt</Action>{earned&&<Action onClick={sharePersonality} secondary>Share personality</Action>}</div>}
    <div className="weekly-navigation"><button className="button secondary" disabled={scene===0} onClick={()=>advance(-1)}><ArrowLeft size={17}/>Back</button><button className="button secondary" disabled={scene===3} onClick={()=>advance(1)}>Next<ArrowRight size={17}/></button></div></article><p className="quiet small centered">{period.coverage}</p></section>;
}
