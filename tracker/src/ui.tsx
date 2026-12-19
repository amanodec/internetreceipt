import { DiagnosticsPanel } from './diagnostics-ui';
import {SiteControls,SiteDirectory} from './site-controls';
import {FocusPage,FocusPreferences,compactFocusLabel} from './focus-ui';
import {playChime} from './chime';
import { Layers, Settings } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { addDates, total, type Day, type Retention, type Theme, type ValuationConfig, type Voice } from './core';
import { exclusionKey } from './site';
import { SelectControl } from './select-control';
import { duration } from './print';
import { ShareEditor } from './share';
import { ValuationPanel } from './valuation-ui';
import { ReminderSettings } from './reminder-settings';
import type { PublicPrint, Selection } from './projection';
import { SiteIcon } from './site-icon';
import { characters } from './characters';
import { dayComparison, foldPeriod, monday, observation, personality, personalityUnavailable, weekComparison, weeklyShift, type Period } from './period';
import { Action, Art, Brand, Overview, Paper, PeriodNav, RecoveredPaper, Weekly } from './personal-ui';
import { previousReminderResponse, validResponse, type Activity, type Command, type Report, type Response } from './protocol';

async function send(command:Command):Promise<Response>{
  let timeout:ReturnType<typeof setTimeout>|undefined;
  try{
    const message=chrome.runtime.sendMessage(command);
    const result:unknown=command.kind==='read'?await Promise.race([message,new Promise<Response>(resolve=>{
      timeout=setTimeout(()=>resolve({ok:false,error:'worker-unavailable'}),8000);
    })]):await message;
    if(validResponse(result))return result;
    if(command.kind==='read'||command.kind==='pause'){
      const previous=previousReminderResponse(result);
      if(previous)return {ok:true,report:previous,updatePending:true};
    }
    return {ok:false,error:'interrupted'};
  }catch{return {ok:false,error:'interrupted'};}finally{clearTimeout(timeout);}
}
const failure=(error:string)=>error==='stop-failed'?
  'Could not confirm that tracking stopped. Disable InternetReceipt in Brave’s extensions page, or retry Erase everything and stop.':
  error==='clock'?'The system clock changed unexpectedly. Correct it and retry.':
  error==='worker-unavailable'?'The background worker did not respond. Retry or reload the installed extension.':
  error==='stale'?'This preview expired. Create a fresh preview.':
  error==='quota'?'Storage is full. Delete older dates in Settings → Data & privacy and retry.':
  error==='limit'?'Maximum limit reached. Remove an existing note or reflection first.':
  error==='reminder-permission'?'Allow notifications in your browser and system settings to enable the reminder.':
  error==='reminder-failed'?'The reminder setting could not be updated. Try again.':
  error==='invalid'?'That change could not be applied. Check the input and retry.':
  'Tracking interrupted. Your data is unavailable. Retry or open Recovery settings.';
const dateText=(date:string)=>new Intl.DateTimeFormat('en',{dateStyle:'long',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
const time=(ms:number,zone:string)=>new Intl.DateTimeFormat('en',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms);
const clock=(q:number)=>String(Math.floor(q/4)).padStart(2,'0')+':'+String(q%4*15).padStart(2,'0');
const activityDetail:Record<Activity,string|null>={
  active:null,
  audio:'Foreground sound is contributing.',
  idle:'Waiting for device activity.',
  'no-focus':'Browser focus could not be confirmed.',
  'no-site':null,
  excluded:'Current website is excluded.',
  locked:'Device is locked.',
  checking:'Last browsing check was inconclusive.',
};
const sorted=(day:Day|null)=>Object.entries(day?.sites??{}).sort(([a,x],[b,y])=>y.ms-x.ms||(a<b?-1:a>b?1:0));

function Button({children,onClick,primary=false,danger=false,disabled=false,type='button'}:{children:ReactNode;onClick?:()=>void;primary?:boolean;danger?:boolean;disabled?:boolean;type?:'button'|'submit'}){
  return <button type={type} className={'button '+(primary?'primary':danger?'danger':'secondary')} disabled={disabled} onClick={onClick}>{children}</button>;
}
function EstimateSettings({idle,audio,change,disabled}:{idle:number;audio:boolean;change:(i:number,a:boolean)=>void;disabled?:boolean}){
  return <fieldset disabled={disabled} className="estimate-settings">
    <label className="label">Stop after inactivity<SelectControl aria-label="Stop after inactivity" value={idle} onChange={e=>change(Number(e.target.value),audio)}>
      {[60,180,300,600].map(i=><option key={i} value={i}>{i/60} {i===60?'minute':'minutes'}</option>)}
    </SelectControl></label>
    <label className="check"><input type="checkbox" checked={audio} onChange={e=>change(idle,e.target.checked)}/> Continue while the foreground tab reports sustained unmuted sound</label>
    <p className="quiet small">Quiet reading and muted playback can be missed. Unattended sound can count. This is an estimate of browser activity.</p>
  </fieldset>;
}
function ExclusionInput({add,disabled}:{add:(key:string)=>void;disabled?:boolean}){
  const [value,setValue]=useState('');
  const key=exclusionKey(value);
  return <div className="stack tight">
    <form className="site-add" onSubmit={event=>{event.preventDefault();if(key&&!disabled){add(key);setValue('');}}}>
      <label className="label">Website hostname<input type="text" value={value} placeholder="example.com" spellCheck={false} autoComplete="off" maxLength={253} disabled={disabled} onChange={e=>setValue(e.target.value)} /></label>
      <button type="submit" className="button secondary" disabled={!key||disabled}>Add exclusion</button>
    </form>
    {value&&<p className="small quiet" aria-live="polite">{key?<>Exclude <bdi>{key}</bdi> and its subdomains.</>:'Enter a valid public hostname.'}</p>}
  </div>;
}
function Confirm({title,children,action,close,proceed}:{title:string;children:ReactNode;action:string;close:()=>void;proceed:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal();},[]);
  return <dialog ref={ref} onCancel={close} aria-labelledby="confirm-title">
    <h2 id="confirm-title">{title}</h2><div className="stack">{children}</div>
    <div className="actions"><button autoFocus className="secondary" onClick={close}>Cancel</button><Button danger onClick={proceed}>{action}</Button></div>
  </dialog>;
}
function Sites({day,limit}:{day:Day|null;limit?:number}){
  const all=sorted(day),shown=limit?all.slice(0,limit):all;
  const sum=day?total(day):0,remaining=all.slice(shown.length).reduce((n,[,s])=>n+s.ms,0);
  const [hovered,setHovered]=useState<string|null>(null),[focused,setFocused]=useState<string|null>(null);
  const segments=shown.map(([name,item],i)=>({key:name,name,ms:item.ms,color:String(i%3)}));
  if(remaining>0)segments.push({key:'other',name:'Other sites',ms:remaining,color:'other'});
  const active=segments.find(segment=>segment.key===(hovered??focused));
  const selectedIndex=active?segments.indexOf(active):-1;
  const midpoint=active?(segments.slice(0,selectedIndex).reduce((n,s)=>n+s.ms,0)+active.ms/2)/sum*100:0;
  const share=(ms:number)=>ms/sum<.01?'<1%':`${Math.round(ms/sum*100)}%`;
  const detail=(name:string,ms:number)=>`${name} · ${duration(ms)} · ${share(ms)}`;
  if(!sum)return <p className="quiet small">Your first line will appear after you browse a website.</p>;
  return <div className={limit?"contributors-block":"stack tight"}>
    {limit&&<div className="contributor-strip-shell">
      <div className="strip contributor-strip" role="group" aria-label="Share of estimated browsing time by website">
        {segments.map(segment=><button type="button" key={segment.key}
          className={`segment segment-${segment.color}${active&&active.key!==segment.key?' segment-muted':''}`}
          style={{flexGrow:segment.ms}} aria-label={detail(segment.name,segment.ms)}
          onPointerEnter={()=>setHovered(segment.key)} onPointerLeave={()=>setHovered(null)}
          onFocus={()=>setFocused(segment.key)} onBlur={()=>setFocused(null)}
          onClick={()=>setFocused(segment.key)} onKeyDown={e=>{if(e.key==='Escape'){setHovered(null);setFocused(null);}}}/>) }
      </div>
      {active&&<div className="contributor-tooltip" role="tooltip" style={{left:`clamp(124px, ${midpoint}%, calc(100% - 124px))`}}><bdi>{active.name}</bdi><strong>{duration(active.ms)} · {share(active.ms)}</strong></div>}
    </div>}
    <ul className="sites">{shown.map(([name,item],i)=><li key={name} className={limit&&active?.key===name?'contributor-active':undefined}
      onPointerEnter={limit?()=>setHovered(name):undefined} onPointerLeave={limit?()=>setHovered(null):undefined}>
      {limit&&<span className={`contributor-marker segment segment-${i%3}`} aria-hidden="true"/>}
      <SiteIcon name={name} index={i%3}/>
      <bdi title={name}>{name}</bdi><span className="mono">{duration(item.ms)}</span>
      {!limit&&<span className="quiet small site-detail">{Math.floor(item.ms/sum*100)}% · {item.visits} {item.visits===1?'visit':'visits'}</span>}
    </li>)}
    {remaining>0&&<li className={active?.key==='other'?'contributor-active':undefined} onPointerEnter={()=>setHovered('other')} onPointerLeave={()=>setHovered(null)}><span className="contributor-marker segment segment-other" aria-hidden="true"/><span className="monogram key-3" aria-hidden="true">{limit?<Layers size={15}/>: "…"}</span><span>Other sites</span><span className="mono">{duration(remaining)}</span></li>}</ul>
  </div>;
}
function Summary({report,popup}:{report:Report;popup:boolean}){
  const day=report.day;
  const diff=report.comparison;
  return <div className={popup?"popup-summary":"stack"}>
    <div className={popup?"popup-total":undefined}>
      <p className="overline">{day&&day.date!==report.today?dateText(day.date):'Today'} · estimated browsing time</p>
      <p className="hero-number">{day?duration(total(day)):'—'}</p>
      {report.status==='paused'&&<p className="quiet small">Recorded before pause</p>}
      {diff?<p className="quiet small">{duration(Math.abs(diff.delta))} {diff.delta<0?'less':diff.delta>0?'more':'change'} than yesterday · {clock(diff.from)}–{clock(diff.to)}</p>:<p className="quiet small">{!report.previousDays.length?'No previous period recorded.':'No comparable time window.'}{day?.partial?' · Partial coverage':''}</p>}
      {!popup&&day&&day.cutoff>0&&<p className="quiet small updated">Updated {time(day.cutoff,report.zone)}{!popup&&<> · {report.zone}</>}</p>}
    </div>
    <Sites day={day} limit={popup?3:undefined}/>
    {popup?<div className="popup-counts">
      <span><strong>{day?.opens??'—'}</strong> {day?.opens===1?'tab':'tabs'} opened</span>
      <span><strong>{day?Object.keys(day.sites).length:'—'}</strong> {day&&Object.keys(day.sites).length===1?'site':'sites'}</span>
    </div>:<div className="counts"><div><strong>{day?.opens??'—'}</strong><span>tabs opened</span></div><div><strong>{day?Object.keys(day.sites).length:'—'}</strong><span>sites visited</span></div></div>}
    {!popup&&<p className="small quiet tab-note">Tab counts include background and blank tabs. Restores can count.</p>}
    {!popup&&day&&<dl className="stats"><div><dt>Tabs closed</dt><dd>{day.closes}</dd></div><div><dt>Site visits</dt><dd>{Object.values(day.sites).reduce((n,s)=>n+s.visits,0)}</dd></div><div><dt>Longest stretch</dt><dd>{duration(day.longest)}</dd></div><div><dt>Sound-only time (included)</dt><dd>{duration(day.audio)}</dd></div></dl>}
  </div>;
}
type ShareSession={period:Period;report:Report;mode:Selection['mode'];token:number};
type Confirmation={title:string;message:string;action:string;command:Command};
const retentionOptions=[7,30,90,365] as const;
function RetentionSelect({value,change,disabled}:{value:Retention;change:(value:Retention)=>void;disabled?:boolean}){
  return <SelectControl aria-label="Detailed history" value={value} disabled={disabled} onChange={e=>change(Number(e.target.value) as Retention)}>{retentionOptions.map(n=><option key={n} value={n}>{n} days</option>)}</SelectControl>;
}
const settingsCategories=['Tracking','Website controls','Appearance & voice','Receipts & reminders','Data & privacy'] as const;
type SettingsCategory=typeof settingsCategories[number];
function SettingsLayout({panels,category,select}:{panels:Record<SettingsCategory,ReactNode>;category:SettingsCategory;select:(value:SettingsCategory)=>void}){
  return <section className="settings settings-page">
    <h1>Settings</h1>
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings categories">
        {settingsCategories.map(name=><button key={name} type="button" aria-current={category===name?'true':undefined} onClick={()=>select(name)}>{name}</button>)}
      </nav>
      <section className="settings-panel" aria-labelledby="settings-category-title">
        <h2 id="settings-category-title">{category}</h2>
        {panels[category]}
      </section>
    </div>
  </section>;
}
export function App({popup}:{popup:boolean}){
  const [site,manage]=useState<string|null>(null);
  const [report,setReport]=useState<Report|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true);
  const [view,setView]=useState<'overview'|'focus'|'receipt'|'settings'|'share'|'weekly'>(()=>['#settings','#sites'].includes(location.hash)?'settings':['#receipt','#direct','#guess','#reminder'].includes(location.hash)?'receipt':location.hash==='#weekly'?'weekly':location.hash==='#focus'?'focus':'overview');
  const [settingsCategory,setSettingsCategory]=useState<SettingsCategory>(location.hash==='#sites'?'Website controls':'Tracking');
  const initialReminder=useRef(!popup&&location.hash==='#reminder');
  const [remindedDate,setRemindedDate]=useState<string|null>(null);
  const [showSummary,setShowSummary]=useState(false);
  const [showRecorded,setShowRecorded]=useState(false);
  const [updatePending,setUpdatePending]=useState(false);
  const [notedSites,setNotedSites]=useState<Set<string>>(()=>new Set());
  const [selected,setSelected]=useState<string>(),[kind,setKind]=useState<Period['kind']>('day');
  const [notice,setNotice]=useState(''),[idle,setIdle]=useState(180),[audio,setAudio]=useState(true),[exclusions,setExclusions]=useState<string[]>([]);
  const [retention,setRetention]=useState<Retention>(90),[archive,setArchive]=useState(false),[declined,setDeclined]=useState(false);
  const [deleteDate,setDeleteDate]=useState(''),[confirm,setConfirm]=useState<Confirmation|null>(null);
  const [theme,setTheme]=useState<Theme>('system'),[systemDark,setSystemDark]=useState(()=>matchMedia('(prefers-color-scheme: dark)').matches);
  const [valuation,setValuation]=useState<ValuationConfig|null>(null);
  const [chimeNote,setChimeNote]=useState('');
  const [shareSession,setShareSession]=useState<(ShareSession&{valuation:ValuationConfig|null})|null>(null),shareRef=useRef<(ShareSession&{valuation:ValuationConfig|null})|null>(null);
  const token=useRef(0),readToken=useRef(0),mutating=useRef(false),claimedChime=useRef<string|null>(null);
  const siteRef=useRef<string|null>(null);
  siteRef.current=site;
  const clearPreview=useCallback(()=>{token.current++;shareRef.current=null;setShareSession(null);},[]);
  const accept=(r:Report)=>{setReport(r);setTheme(r.theme);};
  const load=useCallback(async(date?:string,periodKind:Period['kind']='day')=>{
    const id=++readToken.current;setBusy(true);setError('');
    const response=await send(date?periodKind==='week'?{kind:'read',date,week:true}:{kind:'read',date}:{kind:'read'});
    if(id!==readToken.current)return;
    if(response.ok&&response.report){
      setUpdatePending(response.updatePending===true);
      if(siteRef.current!==null&&(response.report.status==='off'||response.report.exclusions.includes(siteRef.current))){
        manage(null);
      }
      if(initialReminder.current){
        initialReminder.current=false;
        const pending=response.report.reminderPending;
        setRemindedDate(pending??response.report.today);
        if(pending&&pending!==response.report.today){setSelected(pending);return;}
      }
      accept(response.report);
    }
    else{manage(null);setReport(null);setError(failure(response.ok?'interrupted':response.error));clearPreview();}
    setBusy(false);
  },[clearPreview]);
  useEffect(()=>{
    const query=matchMedia('(prefers-color-scheme: dark)');const change=(e:MediaQueryListEvent)=>setSystemDark(e.matches);
    query.addEventListener('change',change);return()=>query.removeEventListener('change',change);
  },[]);
  useEffect(()=>{document.documentElement.dataset.theme=theme==='system'?(systemDark?'dark':'light'):theme;},[theme,systemDark]);
  useEffect(()=>{
    void load(selected,kind);
    const invalidate=(message:unknown)=>{
      const event=(message as {kind?:string}|null)?.kind;
      if(event==='invalidate'){clearPreview();if(!mutating.current)void load(selected,kind);}
      if(event==='reminderChanged'&&!mutating.current&&!shareRef.current)void load(selected,kind);
    };
    const focus=()=>{
      if(mutating.current)return;
      const session=shareRef.current;
      if(!session){void load(selected,kind);return;}
      void send({kind:'export',date:session.period.date,generation:session.report.generation,...(session.period.kind==='week'?{week:true as const}:{})}).then(response=>{
        if(shareRef.current===session&&(!response.ok||!response.numbers)){clearPreview();void load(selected,kind);}
      });
    };
    chrome.runtime.onMessage.addListener(invalidate);window.addEventListener('focus',focus);
    return()=>{chrome.runtime.onMessage.removeListener(invalidate);window.removeEventListener('focus',focus);readToken.current++;clearPreview();};
  },[load,selected,kind,clearPreview]);
  useEffect(()=>{if(view==='weekly'&&kind==='day'&&report){setReport(null);setSelected(addDates(monday(report.today),-7));setKind('week');}},[view,kind,report]);
  useEffect(()=>{
    if(popup||view!=='overview'||!report||report.status==='off'||updatePending||typeof chrome==='undefined'||!chrome.runtime?.sendMessage){
      setNotedSites(new Set());
      return;
    }
    let live=true;
    void chrome.runtime.sendMessage({kind:'sites',key:''}).then(r=>{
      if(!live)return;
      if(validResponse(r)&&r.ok&&r.directory){
        setNotedSites(new Set(r.directory.sites.filter(s=>s.note!==null).map(s=>s.key)));
      }
    }).catch(()=>{});
    return()=>{live=false;};
  },[popup,view,report?.revision,report?.status,updatePending]);
  async function act(command:Command):Promise<boolean>{
    if(mutating.current||updatePending&&command.kind!=='pause')return false;
    mutating.current=true;readToken.current++;setBusy(true);setError('');setNotice('');clearPreview();
    const response=await send(command);
    if(response.ok){
      if(command.kind==='reset'){setSelected(undefined);setKind('day');setView('overview');setDeclined(false);setIdle(180);setAudio(true);setExclusions([]);setRetention(90);setArchive(false);setDeleteDate('');setRemindedDate(null);manage(null);if(response.report)accept(response.report);}
      else{
        if(command.kind==='rule')setNotice(command.minutes||command.ask?'Site controls saved.':'Rule removed.');
        if(command.kind==='delete')setNotice('Date deleted.');
        if(command.kind==='pause')setNotice('Tracking paused.');
        if(command.kind==='start'||command.kind==='resume'){setNotice('Visit a website, then open the toolbar icon to see your first line.');setDeclined(false);}
        if(command.kind==='retention'&&response.report&&selected&&selected<addDates(response.report.today,1-response.report.retention)){setSelected(undefined);setKind('day');accept(response.report);}
        else await load(selected,kind);
        if(command.kind==='start')requestAnimationFrame(()=>window.scrollTo(0,0));
      }
    }else if(command.kind==='rule'&&['invalid','stale'].includes(response.error)){
      setNotice('The rule was not saved. Check today’s time, exclusions and the 500-site limit, then reopen Site controls.');
      await load(selected,kind);
    }else if(command.kind==='focusStart'){
      setNotice(failure(response.error));
    }else{setReport(null);setError(failure(response.error));}
    mutating.current=false;setBusy(false);
    return response.ok;
  }
  async function saveNote(command:Extract<Command,{kind:'reflectionSet'|'focusReflect'|'focusReflectionSet'|'siteNoteSet'}>):Promise<Response>{
    if(mutating.current||updatePending)return {ok:false,error:'interrupted'};
    mutating.current=true;readToken.current++;setNotice('');setError('');clearPreview();
    try{
      const response=await send(command);
      if(response.ok){
        if(command.kind==='siteNoteSet')setNotice(command.text.trim()?'Private note saved.':'Private note cleared.');
        if((command.kind==='reflectionSet'||command.kind==='focusReflectionSet')&&response.report&&kind==='day'&&(selected??response.report.today)===command.date){
          accept(response.report);
        }else{
          await load(selected,kind);
        }
      }
      return response;
    }finally{
      mutating.current=false;
    }
  }
  async function saveSiteCommand(command:Command):Promise<Response>{
    if(command.kind==='siteNoteSet')return saveNote(command);
    if(mutating.current||updatePending)return {ok:false,error:'interrupted'};
    mutating.current=true;readToken.current++;setNotice('');setError('');clearPreview();
    try{
      const response=await send(command);
      if(response.ok){
        if(command.kind==='rule')setNotice(command.minutes||command.ask?'Site controls saved.':'Rule removed.');
        await load(selected,kind);
      }
      return response;
    }finally{
      mutating.current=false;
    }
  }
  async function changeReminder(enabled:boolean,minute:number){
    if(mutating.current||updatePending)return;
    mutating.current=true;readToken.current++;setBusy(true);setNotice('');setError('');
    try{
      const response=await send({kind:'reminder',enabled,minute});
      if(response.ok&&response.report){accept(response.report);setNotice(enabled?'Receipt reminder settings saved.':'Receipt reminder is off.');}
      else{

        setNotice(failure(response.ok?'reminder-failed':response.error));
        await load(selected,kind);
      }
    }catch{setNotice('The reminder setting could not be updated. Try again.');}
    finally{mutating.current=false;setBusy(false);}
  }
  async function changeAlerts(){
    if(!report||updatePending)return;
    try{
      if(!report.alerts&&!await chrome.permissions.request({permissions:['notifications']})){
        setNotice('Permission declined. Notices still appear inside InternetReceipt.');return;
      }
      const r=await send({kind:'alerts',enabled:!report.alerts});
      if(r.ok&&r.report)accept(r.report);
      setNotice(r.ok?'Budget alert settings saved.':'Alerts unavailable. Notices still appear inside InternetReceipt.');
    }catch{setNotice('Alerts unavailable. Notices still appear inside InternetReceipt.');}
  }
  async function open(page?:'settings'|'overview'|'receipt'|'weekly'|'focus'){
    const response=await send(page?{kind:'open',page}:{kind:'open'});if(!response.ok)setError(failure(response.error));
  }
  async function loadFocusList(){
    const response=await send({kind:'focusList'});
    return response.ok?response.focusList??[]:null;
  }
  async function saveValuation(config:ValuationConfig|null){
    if(mutating.current||updatePending)return;
    mutating.current=true;readToken.current++;setBusy(true);setNotice('');setError('');clearPreview();
    try{
      const response=await send({kind:'valuationSet',config});
      if(response.ok){
        setValuation(response.valuation??null);
        await load(selected,kind);
      }else{setNotice(failure(response.error));}
    }finally{mutating.current=false;setBusy(false);}
  }
  useEffect(()=>{
    if(popup||!report||!report.valuationEnabled){setValuation(null);return;}
    if(view!=='receipt'&&view!=='share')return;
    let live=true;
    void send({kind:'valuationRead'}).then(r=>{if(live&&r.ok)setValuation(r.valuation??null);});
    return()=>{live=false;};
  },[popup,view,report?.valuationEnabled,report?.revision]);
  const date=selected??report?.today??'';
  const day=report?.periodDays.find(d=>d.date===date);
  const comparison=report?(kind==='week'?weekComparison(report.periodDays,report.previousDays,date,report.today,report.cutoff,report.zone):dayComparison(day,report.previousDays[0],date===report.today?report.cutoff:96,report.zone)):null;
  const recovery=kind==='day'&&report?.recovery?.date===date?report.recovery:null;
  const period=report&&date?foldPeriod(kind,date,report.today,report.periodDays,comparison??(report.previousDays.length?'No matching complete, comparable time window.':'No previous period recorded.'),report.zone):null;
  useEffect(()=>{
    if(popup||view!=='receipt'||busy||!report||updatePending||kind!=='day'||report.reminderPending!==date)return;
    if(document.visibilityState==='visible'&&document.hasFocus())void send({kind:'receiptViewed',date});
  },[popup,view,busy,report,kind,date,updatePending]);
  useEffect(()=>{
    if(popup||view!=='focus'||busy||!report||updatePending||!report.focus.completion)return;
    if(document.visibilityState==='visible'&&document.hasFocus())void send({kind:'focusViewed'});
  },[popup,view,busy,report,updatePending]);
  useEffect(()=>{
    const c=report?.focus.completion;
    if(!c||!c.chimePending||!report?.focus.sound||c.delayed||report.activity==='locked'||claimedChime.current===c.id)return;
    claimedChime.current=c.id;
    let live=true;
    void send({kind:'focusChime',id:c.id}).then(async res=>{
      if(!res.ok||!res.chime)return;
      const played=await playChime();
      if(live&&played==='unavailable'){
        setChimeNote(c.phase==='break'?'Break finished. Audio playback was blocked here.':'Audio playback was blocked here; your completion receipt is shown.');
      }
    });
    return()=>{live=false;};
  },[report?.focus.completion?.id,report?.focus.completion?.chimePending,report?.focus.sound,report?.activity]);
  const earned=period?personality(period):null;
  const previous=period&&report?foldPeriod(kind,addDates(period.date,kind==='week'?-7:-1),report.today,report.previousDays,null,report.zone):undefined;
  const copy=period&&report?observation(period,report.voice,report.siteHumor,report.exclusions,previous)?.text??null:null;
  const navigate=(next:typeof view)=>{setShowRecorded(false);clearPreview();setNotice('');setError('');setView(next);window.scrollTo(0,0);};
  function manageSite(key:string){
    if(key){manage(key);return;}
    setSettingsCategory('Website controls');navigate('settings');
  }
  function changePeriod(next:Period['kind'],value:string){
    if(next===kind&&value===date)return;
    setShowRecorded(false);clearPreview();setReport(null);setKind(next);setSelected(next==='day'&&value===report?.today?undefined:value);
  }
  function wrapped(){if(!report)return;navigate('weekly');changePeriod('week',kind==='week'&&period&&!period.ongoing?period.date:addDates(monday(report.today),-7));}
  function makePreview(mode:Selection['mode']='receipt'){
    if(updatePending||!report||!period?.total||mode==='personality'&&!earned||mode==='valuation'&&!valuation||mutating.current)return;
    clearPreview();setNotice('');setError('');setView('share');
    const session={period,report,mode,valuation,token:token.current};
    shareRef.current=session;setShareSession(session);window.scrollTo(0,0);
  }
  async function validatePreview(session:ShareSession&{valuation:ValuationConfig|null},model:PublicPrint){
    if(shareRef.current!==session||token.current!==session.token||mutating.current)return false;
    const character=model.mode==='receipt'||model.mode==='personality'?model.character:undefined;
    const response=await send({kind:'export',date:session.period.date,generation:session.report.generation,
      ...(session.period.kind==='week'?{week:true as const}:{}),...(character?{includeCharacter:true as const}:{})});
    if(shareRef.current!==session||token.current!==session.token||mutating.current||!response.ok||!response.numbers||response.numbers.character!==character)return false;
    if(model.mode==='valuation'){
      const v=await send({kind:'valuationRead'});
      if(!v.ok||!v.valuation||v.valuation.currency!==session.valuation?.currency||v.valuation.minorRate!==session.valuation?.minorRate)return false;
    }
    return true;
  }
  const reset=()=>setConfirm({title:'Erase everything and stop?',action:'Erase everything and stop',message:'All local dates, reflections, private site notes, any recovered receipt, active Focus session, both histories, exclusions, settings, encryption key and consent will be erased. Tracking stays off until you start again. Saved and shared PNGs remain.',command:{kind:'reset'}});
  const eraseDate=(date:string)=>setConfirm({title:'Delete this date?',action:'Delete date',message:`Delete ${dateText(date)} from detailed history, any saved Daily or Focus reflections, tracking diagnostics, any recovered receipt and the numbers archive. Deleting a date spanned by a Focus session or receipt also cancels that timer and discards its slip. Saved rules and private site notes remain. Deleting today also resets budgets, visits and grants. New activity today can appear again if tracking is on. Saved and shared PNGs remain.`,command:{kind:'delete',date}});
  const changeRetention=(days:Retention)=>{if(!report)return;const first=addDates(report.today,1-days);const lost=report.dates.filter(d=>d<first).length;if(days<report.retention)setConfirm({title:'Shorten detailed history?',action:'Change retention',message:`${lost} retained ${lost===1?'date':'dates'} before ${dateText(first)} will be permanently removed. Any separately enabled numbers archive keeps its own limit.`,command:{kind:'retention',days}});else void act({kind:'retention',days});};
  const changeArchive=(enabled:boolean)=>{if(enabled)void act({kind:'archive',enabled});else setConfirm({title:'Delete the numbers archive?',action:'Delete archive',message:'All archived daily figures will be erased. Re-enabling begins on the following reporting date.',command:{kind:'archive',enabled}});};
  const exclude=(key:string)=>setConfirm({title:'Exclude this website?',action:'Exclude website',message:`Future time and visits to ${key} and its subdomains will be excluded. Any rule, private note, live decision and Focus list entry for this group will be removed. Earlier records and pooled tab counts remain.`,command:{kind:'exclude',key}});
  const status=report?.status,statusText=status==='on'?'Tracking on':status==='paused'?'Paused':status==='off'?'Off':error?'Tracking interrupted':'Updating';
  const first=report?addDates(report.today,1-report.retention):'';
  const deletable=report?[...new Set([...report.dates,...report.archiveDates,...report.focusDates,...report.reflectionDates,...(report.diagnosticDates??[])])].sort().reverse():[];
  const deleteSelected=deletable.includes(deleteDate)?deleteDate:deletable[0]??'';
  const nudge=popup&&!!report?.reminderPending&&status==='on';
  const focusCompletion=popup&&report&&!report.focus.session?report.focus.completion:null;
  const focusSlip=report?.focus.slip??null;
  const popupStatusRow=<div className="status-row"><span className={'status '+(status==='on'?'active':status==='paused'?'paused':'')}><span aria-hidden="true" className="status-dot"/>{statusText}</span>{(!nudge||showSummary)&&report?.day?.cutoff?<span className="small quiet popup-updated">Updated {time(report.day.cutoff,report.zone)}</span>:null}{status==='on'||status==='paused'?<button type="button" className="text-button" disabled={mutating.current||updatePending&&status==='paused'} onClick={()=>void act({kind:status==='on'?'pause':'resume'})}>{status==='on'?'Pause':'Resume'}</button>:null}</div>;
  const pageActivity=report?.activity&&activityDetail[report.activity]?<p className="small quiet activity-detail">{activityDetail[report.activity]}</p>:null;
  const feedback=<>{updatePending&&<p className="small quiet" role="status">Your saved receipt is available. InternetReceipt’s background update is pending. Reload the installed extension or quit and reopen Brave. Keep the same folder and profile.</p>}{report?.guardProblem&&<p className="alert" role="alert">Site prompts unavailable. Save a rule in Website controls to retry.</p>}{notice&&<p role="status" className="small quiet">{notice}</p>}{error&&<section className="stack alert" role="alert"><p>{error}</p><p className="small quiet">Keep InternetReceipt installed. Removing the extension can erase its saved receipts.</p><div className="actions"><Button disabled={busy} onClick={()=>void load(selected,kind)}>Retry</Button>{popup?<Button onClick={()=>void open('settings')}>Recovery settings</Button>:<><Button disabled={busy} onClick={()=>void act({kind:'pause'})}>Stop tracking</Button><Button danger disabled={busy} onClick={reset}>Erase everything and stop</Button></>}</div></section>}{!report&&!error&&<p className="quiet" role="status">Updating…</p>}</>;
  const popupFocus=report?.focus.session?compactFocusLabel(report.focus.session):focusCompletion?(focusCompletion.phase==='break'?'Break done':'Focus done'):'Focus';
  if(popup)return <main className="popup"><header className="popup-header"><Brand onClick={()=>void open('overview')}/><div className="popup-header-actions">{status!=='off'&&<button className="text-btn popup-focus-link" onClick={()=>void open('focus')}>{focusCompletion&&<span className="popup-focus-dot" aria-hidden="true"/>}{popupFocus}</button>}<button className="icon-btn" aria-label="Open settings" title="Settings" onClick={()=>void open('settings')}><Settings size={20}/></button></div></header>{popupStatusRow}{feedback}
    {status==='off'?<section className="stack"><h1>Your internet, itemized.</h1><p>See a private estimate of where your browsing time goes.</p><Button primary onClick={()=>void open()}>Set up InternetReceipt ↗</Button></section>:report&&<section className="popup-content">
      {nudge&&<div className="receipt-nudge" role="status"><span className="receipt-nudge-dot" aria-hidden="true"/><div><strong>Your daily receipt is ready.</strong><p className="small quiet">{report.reminderPending!==report.today?dateText(report.reminderPending!):'Take a moment to see where your internet time went.'}</p></div></div>}
      {focusCompletion&&<section className="focus-nudge stack tight" role="status" aria-label={focusCompletion.phase==='break'?'Break complete':'Focus session ended'}>
        <div className="focus-nudge-head">
          <Art id="diver" />
          <div className="focus-nudge-copy">
            <div className="focus-nudge-meta">
              <span className="sample-stamp">{focusCompletion.phase==='break'?'Break complete':'Focus complete'}</span>
              {focusCompletion.delayed&&<span className="quiet small">While away</span>}
            </div>
            <strong>{focusCompletion.phase==='break'?'Break ended.':focusSlip?`${duration(focusSlip.elapsedMs)} focused.`:'Focus session ended.'}</strong>
            {focusCompletion.phase==='focus'?<>
              {report.voice!=='off'&&<p className="small">Back at the surface.</p>}
              {focusSlip&&<p className="small quiet mono">{focusSlip.browsingMs===null?'Browsing unavailable':focusSlip.browsingMs===0?'No browsing recorded':`${duration(focusSlip.browsingMs)} browsing`}{focusSlip.blocks>0?` · ${focusSlip.blocks} blocked`:''}</p>}
            </>:<p className="small quiet">Ready to start another Focus session when you are.</p>}
          </div>
        </div>
        {chimeNote&&<p className="small quiet">{chimeNote}</p>}
        <div className="focus-nudge-actions">
          {focusCompletion.phase==='focus'
            ?(focusSlip&&focusSlip.breakMs>0&&!focusSlip.breakUsed
              ?<button type="button" className="button primary" disabled={busy} onClick={()=>void act({kind:'focusBreak'})}>Start {duration(focusSlip.breakMs)} break</button>
              :<Action disabled={busy} onClick={async()=>{await act({kind:'focusAcknowledge'});await open('focus');}}>View Focus receipt</Action>)
            :<Action disabled={busy} onClick={async()=>{await act({kind:'focusAcknowledge'});await open('focus');}}>Start another Focus</Action>}
          <div className="focus-nudge-links">
            {focusCompletion.phase==='focus'&&focusSlip&&focusSlip.breakMs>0&&!focusSlip.breakUsed&&<button type="button" className="text-btn" disabled={busy} onClick={async()=>{await act({kind:'focusAcknowledge'});await open('focus');}}>View receipt</button>}
            {focusCompletion.phase==='break'&&focusSlip&&<button type="button" className="text-btn" disabled={busy} onClick={async()=>{await act({kind:'focusAcknowledge'});await open('focus');}}>View receipt</button>}
            <button type="button" className="text-btn" disabled={busy} onClick={()=>void act({kind:'focusAcknowledge'})}>Dismiss</button>
          </div>
        </div>
      </section>}
      {(!nudge||showSummary)&&<><Summary report={report} popup/>{!busy&&report.reachedSite&&<p className="popup-budget" role="status"><bdi>{report.reachedSite}</bdi> · Daily budget reached</p>}
      {(earned||copy)&&<div className="popup-character">{earned&&<Art id={earned.id}/>}<div>{earned&&<h2>{characters[earned.id].title}</h2>}{copy&&<p>{copy}</p>}</div></div>}
      {!earned&&period&&period.total>0&&<button className="text-btn personality-status" onClick={()=>void open('overview')}>Why no personality for this period?</button>}</>}
      <Action disabled={busy} onClick={()=>void open('receipt')}>View receipt</Action>{nudge&&!showSummary&&<button className="text-btn nudge-summary" onClick={()=>setShowSummary(true)}>Show today’s summary</button>}</section>}</main>;
  return <><header className="page-header"><Brand onClick={()=>navigate('overview')}/>{report&&status!=='off'&&<nav aria-label="Main navigation">{(['overview','focus','receipt','settings'] as const).map(page=><button key={page} aria-current={view===page||page==='receipt'&&view==='share'?'page':undefined} onClick={()=>navigate(page)}>{page[0]!.toUpperCase()+page.slice(1)}</button>)}</nav>}{report&&status!=='off'?<div className="header-status"><span className={'status '+(status==='on'?'active':status==='paused'?'paused':'')}><span aria-hidden="true" className="status-dot"/>{statusText}</span>{(status==='on'||status==='paused')&&<button type="button" className="text-button" disabled={mutating.current||updatePending&&status==='paused'} onClick={()=>void act({kind:status==='on'?'pause':'resume'})}>{status==='on'?'Pause':'Resume'}</button>}</div>:error?<div className="header-status"><span className="status paused"><span aria-hidden="true" className="status-dot"/>{statusText}</span></div>:<span className="quiet mono small private-marker">Private · On this device</span>}</header><main className="page-shell" id="main">{pageActivity}{feedback}
    {report&&status==='off'&&!updatePending&&(declined?<section className="deferred"><h1>Come back whenever.</h1><p>Tracking is off. Start when you’re ready.</p><Button primary onClick={()=>setDeclined(false)}>Set up InternetReceipt</Button></section>:<section className="welcome consent-welcome"><div className="welcome-copy stack"><h1>Your internet,<br/><span>itemized.</span></h1><p className="lede">See where your browsing time goes. Keep the full receipt private.</p><section className="stack disclosure"><h2>Before you start</h2><p>After you start, InternetReceipt reads the committed address of the active tab in your focused regular browser window and keeps only its grouped site name. It estimates time from focus, device activity and foreground sound flags. It never records audio or measures attention.</p><p>Brave may say “Read your browsing history.” InternetReceipt does not look up past visits or track private windows. It counts tab openings and closures, including background and blank tabs, without saving addresses.</p><p>Details stay encrypted on this profile. The key is kept in the same profile, and anyone using it may see your receipts. No account, network or automatic sharing. Local observations and characters use recorded totals. Optional site jokes use reviewed exact website names and can be disabled in Settings. Website icons come only from the browser’s local icon cache. You choose which details appear in a saved or shared PNG. If you hand the image to a native share target, that app may store or publish it.</p><p>The toolbar icon shows today’s estimated time on the current website by default, visible to anyone looking at your toolbar. Turn it off in Settings. Optional site controls can select a private tab. Rules stay local until removed.</p><p>Reporting zone <strong>{Intl.DateTimeFormat().resolvedOptions().timeZone}</strong>. Reset to change it. Pause, exclude sites or erase data at any time.</p></section>
      <EstimateSettings idle={idle} audio={audio} change={(i,a)=>{setIdle(i);setAudio(a);}} disabled={busy}/><label className="setting-row">Detailed history<RetentionSelect value={retention} change={setRetention} disabled={busy}/></label><div className="stack tight"><label className="check"><input type="checkbox" checked={archive} onChange={e=>setArchive(e.target.checked)}/>Keep my year in numbers</label><p className="small quiet">Optional 400-day daily totals without site names, starting the next reporting date. These figures can reveal routines.</p></div>{exclusions.length>0&&<div className="exclusion-list">{exclusions.map(key=><div className="exclusion" key={key}><bdi>{key}</bdi><button type="button" className="text-button" onClick={()=>setExclusions(exclusions.filter(v=>v!==key))}>Remove</button></div>)}</div>}<ExclusionInput disabled={busy} add={key=>setExclusions([...new Set([...exclusions,key])])}/><div className="welcome-actions"><Button primary disabled={busy} onClick={()=>void act({kind:'start',idle,audio,exclusions,retention,archive})}>Start tracking</Button><button className="text-btn" onClick={()=>setDeclined(true)}>Maybe later</button></div></div><article className="welcome-print paper"><div className="paper-wordmark">InternetReceipt</div><div className="dashed"/><Art id="collector" style="original"/><h2>The Tab Collector</h2><p>{characters.collector.caption}</p><span className="sample-stamp">Fictional sample</span></article></section>)}
    {report&&status!=='off'&&view==='settings'&&!updatePending&&<SettingsLayout category={settingsCategory} select={setSettingsCategory} panels={{
      'Tracking':<section className="settings-group stack">
        <h3>Time estimate</h3><p>Reporting zone <strong>{report.zone}</strong>. Reset to change it.</p>
        <EstimateSettings idle={report.idle} audio={report.audio} disabled={busy} change={(i,a)=>void act({kind:'estimate',idle:i,audio:a})}/>
      </section>,
      'Website controls':<>
        <section className="settings-group stack"><h3>Time budgets and visits</h3><SiteDirectory report={report} disabled={busy} edit={manage}/>
          {report.gentle&&<><p className="quiet small">Gentle notices appear inside InternetReceipt. Optional silent system alerts say “A time budget has been reached.” They can appear on the lock screen.</p><Button disabled={busy} onClick={()=>void changeAlerts()}>{report.alerts?'Disable':'Enable'} Gentle alerts</Button></>}
        </section>
        <section className="settings-group stack"><h3>Excluded websites</h3><p className="quiet small">Stops future time and visits for the grouped site and removes its saved rules or private notes. Earlier records remain; pooled tab counts still include excluded sites.</p>{report.exclusions.length>0?<div className="exclusion-list">{report.exclusions.map(key=><div className="exclusion" key={key}><bdi>{key}</bdi><button type="button" className="text-button" disabled={busy} onClick={()=>void act({kind:'include',key})}>Remove</button></div>)}</div>:<p className="quiet small">No excluded websites yet.</p>}<ExclusionInput add={key=>exclude(key)} disabled={busy}/></section>
      </>,
      'Appearance & voice':<>
        <section className="settings-group stack"><h3>Appearance</h3><label className="setting-row">Theme<SelectControl aria-label="Theme" value={report.theme} disabled={busy} onChange={e=>void act({kind:'preferences',theme:e.target.value as Theme,voice:report.voice,siteHumor:report.siteHumor})}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></SelectControl></label><p className="quiet small">Website icons use the browser’s local cache. Unavailable icons use monograms.</p></section>
        <section className="settings-group stack"><h3>Voice</h3><label className="setting-row">Observations<SelectControl aria-label="Observations" value={report.voice} disabled={busy} onChange={e=>void act({kind:'preferences',theme:report.theme,voice:e.target.value as Voice,siteHumor:report.siteHumor})}><option value="funny">Funny</option><option value="wholesome">Wholesome</option><option value="minimal">Minimal</option><option value="off">Off</option></SelectControl></label><label className="choice setting-row"><input type="checkbox" checked={report.siteHumor} disabled={busy} onChange={e=>void act({kind:'preferences',theme:report.theme,voice:report.voice,siteHumor:e.target.checked})}/>Site-specific humor</label><p className="quiet small">Uses only reviewed exact site names and your locally recorded time.</p></section>
        <section className="settings-group stack"><h3>Toolbar</h3><label className="check"><input type="checkbox" checked={report.badge} disabled={busy} onChange={e=>void act({kind:'badgePreference',enabled:e.target.checked})}/>Show current website’s time on the toolbar icon</label><p className="quiet small">Shows an estimate of today’s total for the current website, including earlier visits. The number may be visible to anyone looking at your toolbar.</p></section>
        <FocusPreferences report={report} busy={busy} act={act}/>
      </>,
      'Receipts & reminders':<>
        <ReminderSettings enabled={report.reminderEnabled} minute={report.reminderMinute} available={report.reminderAvailable} paused={report.status==='paused'} zone={report.zone} busy={busy} change={(enabled,minute)=>void changeReminder(enabled,minute)}/>
        {report.valuationEnabled&&<section className="settings-group stack"><h3>Time valuation</h3><p className="quiet small">Hypothetical value calculation is active on your private receipts.</p><div className="actions"><Button onClick={()=>navigate('receipt')}>View in receipt</Button><Button danger disabled={busy} onClick={()=>void saveValuation(null)}>Turn off valuation</Button></div></section>}
      </>,
      'Data & privacy':<>
        <DiagnosticsPanel key={report.generation} send={send} paused={report.status==='paused'} onDates={dates=>setReport(previous=>previous?{...previous,diagnosticDates:dates}:previous)}/>
        {report.recovery&&<section className="settings-group stack"><h3>Recovered receipt</h3><p>Attached for {dateText(report.recovery.date)}.</p><Button onClick={()=>{changePeriod('day',report.recovery!.date);navigate('receipt');}}>View recovered receipt</Button></section>}
        <section className="settings-group stack"><h3>History</h3><label className="setting-row">Detailed history<RetentionSelect value={report.retention} change={changeRetention} disabled={busy}/></label><p className="quiet small">Reporting dates including today. Cleanup may wait until Brave is open.</p><label className="choice setting-row"><input type="checkbox" checked={!!report.archiveStart} disabled={busy} onChange={e=>changeArchive(e.target.checked)}/>Keep my year in numbers</label><p className="quiet small">{report.archiveStart?`Starts ${dateText(report.archiveStart)}. ${report.archiveDates.length} archived dates.`:'Off. Begins on the next reporting date if enabled.'} Up to 400 dates of daily figures without website names. These can reveal routines.</p></section>
        <section className="settings-group stack"><h3>Delete data</h3>{deletable.length>0&&<><label className="label delete-picker">Delete a date<SelectControl aria-label="Delete a date" value={deleteSelected} onChange={e=>setDeleteDate(e.target.value)}>{deletable.map(d=><option key={d} value={d}>{dateText(d)}{report.dates.includes(d)?'':report.archiveDates.includes(d)?' · numbers archive':report.focusDates.includes(d)?' · Focus timer':report.reflectionDates.includes(d)?' · reflections':' · diagnostics'}</option>)}</SelectControl></label><Button danger disabled={busy} onClick={()=>eraseDate(deleteSelected)}>Delete date</Button></>}<p className="quiet small">Encrypted records, reflections, private site notes and their non-extractable key stay in this profile. Removing InternetReceipt can erase them. Update by reloading in the same folder and profile. Anyone with access to the unlocked profile can view the private receipt. Clearing browser history is separate. Saved and shared images remain outside extension control.</p><Button danger disabled={busy} onClick={reset}>Erase everything and stop</Button></section>
      </>
    }}/>}
    {report&&status!=='off'&&view==='focus'&&!updatePending&&<FocusPage report={report} busy={busy} act={act} loadList={loadFocusList} refresh={async()=>{await load(selected,kind);}} onOpenDaily={d=>{changePeriod('day',d);navigate('receipt');}} onReflect={(slipId,text)=>saveNote({kind:'focusReflect',slipId,text})} updatePending={updatePending} chimeNote={chimeNote}/>}
    {report&&status!=='off'&&site!==null&&<SiteControls key={site} site={site} report={report} close={()=>manage(null)} save={saveSiteCommand}/>}
    {report&&status!=='off'&&period&&view==='overview'&&<section className="overview"><div className="page-heading"><h1>Overview</h1><PeriodNav period={period} today={report.today} first={first} change={changePeriod}/><p className="quiet">{period.coverage} · {report.zone}{period.days.some(d=>d.cutoff>0)&&<> · Updated {time(Math.max(...period.days.map(d=>d.cutoff)),report.zone)}</>}</p></div>{recovery&&<section className="stack overview-notice"><p>A recovered estimate is available for this date.</p><Button onClick={()=>navigate('receipt')}>View recovered receipt</Button></section>}<Overview manage={manageSite} key={`${period.kind}-${period.date}`} period={period} copy={copy} receipt={()=>navigate('receipt')} wrapped={wrapped} inspect={d=>{if(d>=first&&d<=report.today)changePeriod('day',d);}} exclude={exclude} exclusions={report.exclusions} notedSites={notedSites} sharePersonality={()=>makePreview('personality')} recapReady={report.recapReady} today={report.today} first={first} cutoff={report.cutoff}/></section>}
    {report&&status!=='off'&&period&&view==='receipt'&&<section className="private-view"><div className="private-layout"><div className="private-head"><h1>Private receipt</h1><PeriodNav period={period} today={report.today} first={first} change={changePeriod}/><div className="private-meta quiet small"><span>{recovery&&!showRecorded?'Recovered from Brave history':period.coverage}</span><span>{report.zone}{(!recovery||showRecorded)&&period.days.some(d=>d.cutoff>0)&&<> · Updated {time(Math.max(...period.days.map(d=>d.cutoff)),report.zone)}</>}</span></div></div><div className="private-receipt-col">{recovery&&!showRecorded?<RecoveredPaper receipt={recovery}/>:<Paper period={period} copy={copy} reflection={report.reflection} focusReflections={report.focusReflections} canReflect={!updatePending&&kind==='day'&&date>=first&&date<=report.today} updatePending={updatePending} reminderHint={!popup&&kind==='day'&&remindedDate===date&&report.reflection===null} zone={report.zone} onSaveReflection={(d,text)=>saveNote({kind:'reflectionSet',date:d,text})} onSaveFocusReflection={(d,id,text)=>saveNote({kind:'focusReflectionSet',date:d,id,text})}/>}</div><aside className="private-actions">{recovery&&!showRecorded?<><span className="sample-stamp">Private · Recovered</span><h2>Recovered receipt</h2><p>Saved from Brave history after reinstalling. The figures are approximate and may overlap with recorded activity.</p><Action secondary onClick={()=>setShowRecorded(true)}>Show recorded receipt</Action><Button danger disabled={busy} onClick={()=>eraseDate(period.date)}>Delete this date</Button></>:<>{recovery&&<Button onClick={()=>setShowRecorded(false)}>Show recovered receipt</Button>}<span className="sample-stamp">Private</span><h2>Keep a little piece of your internet.</h2><p>Website names start hidden. Choose exactly what appears in the image.</p>{!earned&&<p className="quiet small">{personalityUnavailable(period)}</p>}<Action disabled={busy||!period.total} onClick={()=>makePreview()}>Make a shareable receipt</Action>{earned&&<Action secondary disabled={busy} onClick={()=>makePreview('personality')}>Share personality</Action>}{report.focus.slip&&report.focus.slip.dates.some(d=>d>=period.date&&d<=period.end)&&<Button onClick={()=>navigate('focus')}>Latest Focus receipt ({duration(report.focus.slip.elapsedMs)})</Button>}{kind==='day'&&(period.recordedDates>0||!!report.reflection||report.focusReflections.length>0)&&<Button danger disabled={busy} onClick={()=>eraseDate(period.date)}>Delete this date</Button>}<p className="quiet small">Review the actual image before saving or sharing.</p><ValuationPanel period={period} valuation={valuation} busy={busy} save={saveValuation} share={()=>makePreview('valuation')}/></>}</aside></div></section>}
    {report&&status!=='off'&&period&&view==='weekly'&&kind==='week'&&<Weekly key={period.date} period={period} copy={copy} shift={weeklyShift(period,report.previousDays,report.zone)} exit={()=>navigate('overview')} receipt={()=>navigate('receipt')} share={()=>makePreview()} sharePersonality={()=>makePreview('personality')}/>}
    {report&&status!=='off'&&view==='share'&&(shareSession?<ShareEditor key={shareSession.token} period={shareSession.period} initialMode={shareSession.mode} voice={shareSession.report.voice} siteHumor={shareSession.report.siteHumor} exclusions={shareSession.report.exclusions} valuation={shareSession.valuation} cutoff={`Recorded through ${time(Math.max(...shareSession.period.days.map(d=>d.cutoff)),shareSession.report.zone)} (${shareSession.report.zone})`} validate={model=>validatePreview(shareSession,model)} expire={()=>{clearPreview();setNotice('This preview expired. Create a fresh preview.');}} back={()=>navigate('receipt')}/>:<section className="stack"><h1>Preview expired</h1><p>Review a fresh image with your current records and settings.</p><Button disabled={busy||!period?.total} primary onClick={()=>makePreview()}>Refresh preview</Button><Button onClick={()=>navigate('receipt')}>Private receipt</Button></section>)}
    {confirm&&<Confirm title={confirm.title} action={confirm.action} close={()=>setConfirm(null)} proceed={()=>{const command=confirm.command;setConfirm(null);void act(command);}}><p>{confirm.message}</p></Confirm>}
  </main></>;
}
