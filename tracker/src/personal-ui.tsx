import { PeriodPicker } from './period-picker';
import {Itemization} from './site-controls';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { characters, type CharacterId } from './characters';
import { addDates } from './core';
import { dateText, hourLabel, monday, personality, personalityUnavailable, type Period } from './period';
import { SiteIcon } from './site-icon';
import { duration, exactDuration } from './print';
import type {RecoveredReceipt} from './recovery';
import { DAILY_REFLECTION_MAX, FOCUS_REFLECTION_MAX, normalizeMultiline, type FocusReflectionEntry } from './reflections';
import type { Response } from './protocol';
import type { ReactNode } from 'react';
import { Button, PendingStatus, useWritingFocus } from './interaction';

function noteErrorText(error: string) {
  switch (error) {
    case 'quota': return 'Storage is full. Your draft is preserved; free space in Settings → Data & privacy and retry.';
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
export const Brand=({onClick,pending=false}:{onClick:()=>void;pending?:boolean})=><button className="brand brand-link" aria-label="InternetReceipt · Overview" title="Overview" disabled={pending} aria-busy={pending||undefined} onClick={onClick}><img src="/assets/icon-48.png" alt=""/>InternetReceipt</button>;
export const Action=({children,onClick,secondary=false,disabled=false,pending=false}:{children:ReactNode;onClick:()=>void;secondary?:boolean;disabled?:boolean;pending?:boolean})=><Button primary={!secondary} disabled={disabled} pending={pending} onClick={onClick}>{children}<ArrowUpRight size={18} aria-hidden="true"/></Button>;
export function PeriodNav({period,today,first,change}:{period:Period;today:string;first:string;change:(kind:Period['kind'],date:string)=>void}){
  const step=period.kind==='week'?7:1,lower=period.kind==='week'?monday(first):first,upper=period.kind==='week'?monday(today):today;
  return <div className="period-nav">
    <fieldset className="segmented"><legend className="sr-only">Reporting period</legend>{(['day','week'] as const).map(kind=><label key={kind}><input type="radio" name="period" checked={period.kind===kind} onChange={()=>change(kind,kind==='week'?monday(period.date):period.date===monday(today)?today:period.date<first?first:period.date)}/><span>{kind==='day'?'Day':'Week'}</span></label>)}</fieldset>
    <div className="date-row">
      <div className="date-stepper">
        <button className="icon-btn" aria-label={`Previous period: ${dateText(addDates(period.date,-step))}`} disabled={period.date<=lower} onClick={()=>change(period.kind,addDates(period.date,-step))}><ChevronLeft size={20}/></button>
        <PeriodPicker period={period} first={first} today={today} change={change}/>
        <button className="icon-btn" aria-label={`Next period: ${dateText(addDates(period.date,step))}`} disabled={period.date>=upper} onClick={()=>change(period.kind,addDates(period.date,step))}><ChevronRight size={20}/></button>
      </div>
      <button className="text-btn" onClick={()=>change('day',today)}>Today</button>
    </div>
    <span className="week-range quiet small mono" aria-hidden={period.kind==='day'||undefined}>{period.kind==='week'?period.label:'\u00a0'}</span>
  </div>;
}
export function Paper({
  period,
  copy,
  pending = false,
  pendingHeight,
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
  pending?:boolean;
  pendingHeight?:number;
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
  const periodIdentity=`${period.kind}:${period.date}`;
  const activePeriodKey=useRef({key:periodIdentity,epoch:0});
  if(activePeriodKey.current.key!==periodIdentity)activePeriodKey.current={key:periodIdentity,epoch:activePeriodKey.current.epoch+1};
  const [dailyStatus,setDailyStatus]=useState('');
  const [focusStatus,setFocusStatus]=useState<{id:string;message:string}|null>(null);
  const scope=useWritingFocus(editingDaily?'daily':editingFocusId,dailyStatus?'daily':focusStatus?.id??null,!pending);

  useEffect(()=>{
    setEditingDaily(false);setDailyDraft('');setDailyError('');setDailyStatus('');
    setEditingFocusId(null);setFocusDraft('');setFocusError(null);setFocusStatus(null);
    setDailySaving(false);setFocusSaving(false);
  },[period.kind,period.date]);
  useEffect(()=>{
    if(pending){
      setEditingDaily(false);setDailyDraft('');setDailyError('');setDailyStatus('');
      setEditingFocusId(null);setFocusDraft('');setFocusError(null);setFocusStatus(null);
    }
  },[pending]);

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
    const key=activePeriodKey.current.epoch;
    setDailySaving(true);setDailyError('');setDailyStatus('');
    const res=await onSaveReflection(period.date,text);
    if(activePeriodKey.current.epoch!==key)return;
    setDailySaving(false);
    if(res.ok){setEditingDaily(false);setDailyDraft('');setDailyStatus(check===null?'Deleted':'✓ Saved');}
    else setDailyError(noteErrorText(res.error));
  };

  const saveFocusEntry=async(id:string,text:string)=>{
    if(!onSaveFocusReflection||focusSaving||updatePending)return;
    const check=normalizeMultiline(text,FOCUS_REFLECTION_MAX);
    if(check===undefined){setFocusError({id,message:'Enter up to 400 plain-text characters without control characters.'});return;}
    const key=activePeriodKey.current.epoch;
    setFocusSaving(true);setFocusError(null);setFocusStatus(null);
    const res=await onSaveFocusReflection(period.date,id,text);
    if(activePeriodKey.current.epoch!==key)return;
    setFocusSaving(false);
    if(res.ok){setEditingFocusId(null);setFocusDraft('');setFocusStatus({id,message:check===null?'Deleted':'✓ Saved'});}
    else setFocusError({id,message:noteErrorText(res.error)});
  };

  const showReflectionsSection=isDay&&(canReflect||reflection!==null||focusReflections.length>0);

  if(pending)return <article className="paper paper-pending" aria-label="Private receipt" aria-busy="true" style={{minHeight:pendingHeight}}>
    <div className="paper-wordmark">InternetReceipt</div>
    <div className="paper-meta"><span className="sample-stamp">Private</span><span>{period.printDate}</span></div>
    <div className="dashed"/>
    <div className="paper-pending-body" aria-hidden="true"><span/><span/><span/></div>
    <div className="dashed"/><div className="paper-total"><span>EST. TIME</span><strong>--</strong></div>
    <div className="paper-counts"><span>-- tabs opened</span><span>-- sites</span></div>
    <div className="dashed"/><p className="paper-footer">Thanks for browsing.</p>
  </article>;

  return <article ref={scope} className="paper" aria-label="Private receipt"><PendingStatus pending={dailySaving||focusSaving}>Saving reflection…</PendingStatus><div className="paper-wordmark">InternetReceipt</div><div className="paper-meta"><span className="sample-stamp">Private</span><span>{period.printDate}</span></div><div className="dashed"/>
    <div className="paper-items">{period.sites.length?period.sites.map(site=><div key={site.key}><span><bdi>{site.key}</bdi>{period.kind==='day'&&<Itemization note={period.days[0]?.notes?.[site.key]}/>}</span><strong>{duration(site.ms)}</strong></div>):<p>{period.ongoing&&!period.total?'Your first receipt will begin taking shape as you browse.':period.recordedDates?'No recorded browsing time.':'No record for this period.'}</p>}</div><div className="dashed"/>
    <div className="paper-total"><span>EST. TIME</span><strong>{period.recordedDates?duration(period.total):'--'}</strong></div><div className="paper-counts"><span>{period.recordedDates?period.opens:'--'} tabs opened</span><span>{period.recordedDates?period.sites.length:'--'} sites</span></div>
    {period.recordedDates>0&&<dl className="stats paper-stats"><div><dt>Tabs closed</dt><dd>{period.closes}</dd></div><div><dt>Site visits</dt><dd>{period.visits}</dd></div><div><dt>Longest stretch</dt><dd>{duration(period.longest)}</dd></div><div><dt>Sound-only time (included)</dt><dd>{duration(period.audio)}</dd></div></dl>}
    {earned&&char&&<><Art id={earned.id} style="original" className="paper-art"/><h2>{char.title}</h2><p className="paper-evidence">{earned.evidence}</p></>}{copy&&<p className="paper-joke">{copy}</p>}
    {showReflectionsSection&&<>
      <div className="dashed"/>
      <section className="paper-reflections" aria-label="Reflections">
        {editingDaily?<>
          <div className="paper-reflection-head"><label className="paper-section-label" htmlFor="daily-reflection">Reflection <span className="paper-writing-optional">optional</span></label></div>
          <textarea
            id="daily-reflection"
            className="paper-textarea"
            aria-label="Daily reflection"
            dir="auto"
            rows={3}
            maxLength={DAILY_REFLECTION_MAX}
            disabled={dailySaving||focusSaving||editingFocusId!==null||updatePending} aria-busy={dailySaving||undefined}
            value={dailyDraft}
            placeholder="A note about today…"
            onChange={e=>setDailyDraft(e.target.value)}
            onKeyDown={e=>{
              if(e.nativeEvent.isComposing)return;
              if(e.key==='Escape'){e.preventDefault();setEditingDaily(false);setDailyError('');}
              if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();void saveDaily(dailyDraft);}
            }}
          />
          <div className="paper-reflection-bar">
            <span className="paper-small">{dailyCount} / {DAILY_REFLECTION_MAX}</span>
            <div className="paper-reflection-actions">
              <button type="button" className="text-btn paper-text-btn" disabled={dailySaving} aria-busy={dailySaving||undefined} onClick={()=>{setEditingDaily(false);setDailyError('');}}>Cancel</button>
              <button type="button" className="text-btn paper-text-btn paper-save-btn" disabled={dailySaving||updatePending||!dailyValid} aria-busy={dailySaving||undefined} onClick={()=>void saveDaily(dailyDraft)}>Save</button>
            </div>
          </div>
          {dailyError&&<p role="alert" className="paper-small reflection-error">{dailyError}</p>}
        </>:reflection?<>
          <div className="paper-reflection-head">
            <span className="paper-section-label">REFLECTION</span>
            {canReflect&&onSaveReflection&&<div className="paper-reflection-actions">
              <button type="button" data-writing-return="daily" className="text-btn paper-text-btn" disabled={dailySaving||focusSaving||editingFocusId!==null||updatePending} aria-busy={dailySaving||undefined} onClick={()=>{setDailyDraft(reflection);setDailyError('');setDailyStatus('');setFocusStatus(null);setEditingDaily(true);}}>Edit</button>
              <button type="button" className="text-btn paper-text-btn" disabled={dailySaving||focusSaving||editingFocusId!==null||updatePending} aria-busy={dailySaving||undefined} onClick={()=>void saveDaily('')}>Delete</button>
            </div>}
          </div>
          <p className="paper-reflection-text" dir="auto">{reflection}</p>
          {dailyError&&<p role="alert" className="paper-small reflection-error">{dailyError}</p>}
        </>:canReflect&&onSaveReflection&&<div className="paper-reflection-empty">
          {reminderHint&&<p className="paper-small reflection-hint">Take a moment to note why today went the way it did (optional)</p>}
          <button type="button" data-writing-return="daily" className="text-btn paper-text-btn" disabled={editingFocusId!==null||updatePending} onClick={()=>{setDailyDraft('');setDailyError('');setDailyStatus('');setFocusStatus(null);setEditingDaily(true);}}>+ Add a reflection</button>
        </div>}

        <p className="paper-small writing-status" role="status">{dailyStatus}</p>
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
                disabled={focusSaving||updatePending} aria-busy={focusSaving||undefined}
                value={focusDraft}
                onChange={e=>setFocusDraft(e.target.value)}
                onKeyDown={e=>{
                  if(e.nativeEvent.isComposing)return;
              if(e.key==='Escape'){e.preventDefault();setEditingFocusId(null);setFocusError(null);}
                  if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();void saveFocusEntry(entry.id,focusDraft);}
                }}
              />
              <div className="paper-reflection-bar">
                <span className="paper-small">{focusCount} / {FOCUS_REFLECTION_MAX}</span>
                <div className="paper-reflection-actions">
                  <button type="button" className="text-btn paper-text-btn" disabled={focusSaving} aria-busy={focusSaving||undefined} onClick={()=>{setEditingFocusId(null);setFocusError(null);}}>Cancel</button>
                  <button type="button" className="text-btn paper-text-btn paper-save-btn" disabled={focusSaving||updatePending||!focusValid} aria-busy={focusSaving||undefined} onClick={()=>void saveFocusEntry(entry.id,focusDraft)}>Save</button>
                </div>
              </div>
            </div>:entry.reflection?<div className="paper-focus-field">
              <span className="paper-focus-label">Accomplishment</span>
              <p className="paper-reflection-text" dir="auto">{entry.reflection}</p>
            </div>:null}
            {canReflect&&onSaveFocusReflection&&editingFocusId!==entry.id&&<div className="paper-reflection-actions paper-focus-actions">
              <button type="button" data-writing-return={entry.id} className="text-btn paper-text-btn" disabled={focusSaving||dailySaving||editingDaily||editingFocusId!==null||updatePending} aria-busy={focusSaving||undefined} onClick={()=>{setFocusDraft(entry.reflection);setFocusError(null);setFocusStatus(null);setDailyStatus('');setEditingFocusId(entry.id);}}>Edit</button>
              <button type="button" className="text-btn paper-text-btn" disabled={focusSaving||dailySaving||editingDaily||editingFocusId!==null||updatePending} aria-busy={focusSaving||undefined} onClick={()=>void saveFocusEntry(entry.id,'')}>Delete</button>
            </div>}
            <p className="paper-small writing-status" role="status">{focusStatus?.id===entry.id?focusStatus.message:''}</p>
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
      <tbody>{receipt.rows.map(row=><tr key={row.key}><th scope="row"><bdi>{row.key}</bdi></th><td>{row.visits}</td><td>{row.foreground??'--'}</td><td>{row.estimate??'--'}</td></tr>)}</tbody>
    </table>
    <div className="dashed"/>
    <div className="paper-total"><span>Reported foreground</span><strong>{receipt.foreground??'--'}</strong></div>
    <div className="paper-total"><span>Other estimate</span><strong>{receipt.estimate??'--'}</strong></div>
    <div className="paper-counts"><span>{receipt.rows.reduce((sum,row)=>sum+row.visits,0)} history visits</span><span>{receipt.rows.length} sites</span></div>
    <div className="dashed"/>
    <p className="paper-small">Reconstructed from browser history. Other estimates use navigation gaps capped at three minutes. The time columns can overlap. Idle, tab switches and sound activity may be missing.</p>
    <p className="paper-footer">Your internet, itemized.</p>
  </article>;
}
export function Overview({manage,period,copy,receipt,wrapped,inspect,exclude,exclusions,notedSites,sharePersonality,recapReady,today,first,cutoff,markedDay,pending=false,pendingHeight}:{manage:(key:string)=>void;period:Period;copy:string|null;receipt:()=>void;wrapped:()=>void;inspect:(date:string)=>void;exclude:(key:string)=>void;exclusions:string[];notedSites?:Set<string>;sharePersonality:()=>void;recapReady:boolean;today:string;first:string;cutoff:number;markedDay?:string|null;pending?:boolean;pendingHeight?:number}){
  const earned=personality(period);const char=earned?characters[earned.id]:null;
  const ticks=period.kind==='day'?['00','06','12','18']:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const maximum=Math.max(period.kind==='day'?3600000:14400000,...period.buckets.map(v=>v??0));
  const label=(i:number)=>period.kind==='day'?hourLabel(i):`${ticks[i]} ${dateText(addDates(period.date,i))}`;
  const [all,setAll]=useState(false);
  const [hoveredBar,setHoveredBar]=useState<number|null>(null),[focusedBar,setFocusedBar]=useState<number|null>(null);
  const [inspectionSource,setInspectionSource]=useState<'pointer'|'keyboard'>('pointer');
  const activeHour=inspectionSource==='keyboard'?(focusedBar??hoveredBar):(hoveredBar??focusedBar);
  const setActiveHour=(value:number|null)=>{setHoveredBar(value);if(value!==null)setInspectionSource('pointer');};
  useEffect(()=>{setAll(false);setHoveredBar(null);setFocusedBar(null);},[period.kind,period.date]);
  const missing=(i:number)=>period.kind==='week'?(addDates(period.date,i)>today?'Future':addDates(period.date,i)<first?'Detail expired':'No record'):period.date===today&&i>Math.floor(cutoff/4)?'Future':'No record';
  const firstRunEmpty=period.ongoing&&period.total===0&&period.sites.length===0;
  return <div className="overview-grid" aria-busy={pending||undefined} inert={pending||undefined} style={{minHeight:pending?pendingHeight:undefined}}><div className="overview-main">
    <section className="overview-total"><p className="overline">Estimated browsing time</p><h2 className="hero-number">{period.recordedDates?duration(period.total):'--'}</h2><p className="mono comparison">{firstRunEmpty?'First receipt starting: browse any website to begin.':period.comparison}</p>{firstRunEmpty&&<div className="empty-receipt-state"><p className="empty-receipt-title">Your first receipt is waiting for its first line.</p><p className="quiet small">Browse any website in a regular window; estimated time and top sites appear here automatically. Come back later today to see your rhythm and earn your first character.</p></div>}</section>
    <section className="chart-section"><h2>{period.kind==='day'?'Time of day':'Your week'}</h2><div className="plot-shell"><div className="plot-scale"><span>{duration(maximum)}</span><span>{duration(maximum/2)}</span><span>0m</span></div><div className="plot-body"><div className="plot" aria-label="Estimated browsing time chart">
      {period.buckets.map((value,i)=>{const date=addDates(period.date,i);const unavailable=period.kind==='week'&&(date>today||date<first);return <button key={i} type="button" className={`plot-column ${period.kind==='day'?'hour-column':''} ${value===null?'missing-bar':''}`} aria-label={`${period.kind==='week'?dateText(date):label(i)}: ${value===null?missing(i):duration(value)}`} aria-describedby={activeHour===i?'chart-readout':undefined} disabled={unavailable}
        onPointerEnter={()=>setActiveHour(i)} onPointerLeave={()=>setActiveHour(null)} onFocus={()=>{setFocusedBar(i);setInspectionSource('keyboard');}} onBlur={()=>setFocusedBar(null)} onClick={()=>period.kind==='week'?inspect(date):setActiveHour(i)} onKeyDown={e=>{if(e.key==='Escape'){setHoveredBar(null);setFocusedBar(null);}}}><span style={{height:`${(value??0)/maximum*100}%`}}/></button>;})}
      </div><div role="status" id="chart-readout" className="chart-readout">{activeHour!==null&&<><strong>{period.kind==='week'?new Intl.DateTimeFormat('en',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(addDates(period.date,activeHour)+'T00:00:00Z')):hourLabel(activeHour)}</strong><span>{period.buckets[activeHour]==null?missing(activeHour):`${exactDuration(period.buckets[activeHour]!)} browsing`}</span></>}</div><div className={`plot-ticks ticks-${period.kind}`}>{ticks.map((tick,i)=><span key={tick} className={period.kind==='week'&&addDates(period.date,i)===markedDay?'marked-weekday':undefined}>{tick}</span>)}</div></div></div><details><summary>View time table</summary><table className="data-table"><thead><tr><th>{period.kind==='day'?'Hour':'Day'}</th><th>Estimated time</th></tr></thead><tbody>{period.buckets.map((value,i)=><tr key={i}><td>{label(i)}</td><td>{value===null?missing(i):exactDuration(value)}</td></tr>)}</tbody></table></details></section>
    <section className="sites-section"><div className="section-title"><h2>Sites</h2><button className="text-btn" data-modal-return="confirmation" onClick={()=>manage('')}>Manage sites</button><span className="quiet">{period.recordedDates?`${period.sites.length} websites · ${period.visits} visits`:'No record'}</span></div>{period.sites.length?<table className="data-table site-table"><thead><tr><th>Website</th><th>Time</th><th>Share</th><th>Visits</th></tr></thead><tbody>{period.sites.slice(0,all?undefined:5).map(site=>{const hasNote=!!notedSites?.has(site.key);return <tr key={site.key}><td><SiteIcon name={site.key}/><button className="site-name" aria-label={'Site controls for '+site.key+(hasNote?' (has private note)':'')} disabled={exclusions.includes(site.key)} onClick={()=>manage(site.key)}><bdi>{site.key}</bdi></button>{hasNote&&<span className="site-note-hint" title="Has private note" aria-hidden="true"><FileText size={13}/></span>}<button className="exclude-site" aria-label={`Exclude ${site.key} and subdomains`} disabled={exclusions.includes(site.key)} onClick={()=>exclude(site.key)}>{exclusions.includes(site.key)?'Excluded':'Exclude'}</button></td><td>{exactDuration(site.ms)}</td><td>{Math.floor(site.ms/period.total*100)}%</td><td>{site.visits}</td></tr>;})}</tbody></table>:<p className="quiet">{period.ongoing?'Visit a website to create your first line.':'No recorded websites for this period.'}</p>}{period.sites.length>5&&<button className="text-btn" onClick={()=>setAll(!all)}>{all?'Show fewer':'Show all websites'}</button>}</section>
  </div><aside className="overview-aside"><Action onClick={receipt}>View receipt</Action><div className="aside-facts">{[[period.opens,'Tabs opened'],[period.sites.length,'Sites visited'],[period.closes,'Tabs closed'],[duration(period.longest),'Longest stretch']].map(([value,name])=><div key={name}><strong>{period.recordedDates?value:'--'}</strong><span>{name}</span></div>)}</div>
    <div className="aside-character">{char&&earned?<><Art id={earned.id}/><h2>{char.title}</h2><p>{earned.evidence}</p><Action secondary onClick={sharePersonality}>Share personality</Action></>:<><h2>Your browsing personality</h2><p className="quiet">{personalityUnavailable(period)}</p></>}{copy&&<p className="aside-observation">{copy}</p>}</div><Action secondary onClick={wrapped}>{recapReady?'Last week’s recap is ready':'Weekly Wrapped'}</Action><details><summary>Exact recorded time</summary>{period.recordedDates?<dl className="stats"><div><dt>Total</dt><dd>{exactDuration(period.total)}</dd></div><div><dt>Active-mode time</dt><dd>{exactDuration(period.total-period.audio)}</dd></div><div><dt>Sound-only time (included)</dt><dd>{exactDuration(period.audio)}</dd></div></dl>:<p className="quiet">No recorded time for this period.</p>}</details><details><summary>About this estimate</summary><p>Sound-only time included: {duration(period.audio)}. Quiet reading and muted playback can be missed. Unattended sound can count. Tabs include background and blank tabs, and restores can count. Site visits count returns to a group, including after breaks.</p></details></aside></div>;
}
export { Weekly } from './weekly-scenes';
