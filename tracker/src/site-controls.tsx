import {useEffect,useState} from 'react';
import { PendingStatus, useModalDialog } from './interaction';
import {exclusionKey} from './site';
import {MINUTE,modes,validMinutes,type Directory,type Listing,type Mode,type Note} from './policy';
import {duration} from './print';
import {SITE_NOTE_MAX, normalizeSingleLine} from './reflections';
import {validResponse,type Command,type Report,type Response} from './protocol';

function siteSaveErrorText(error:string){
  switch(error){
    case 'quota':return 'Storage is full. Your draft is preserved; free space in Settings → Data & privacy and retry.';
    case 'limit':return 'You have reached the 500-note limit. Remove another note first; your draft is preserved.';
    case 'stale':return 'Today’s controls or generation changed. Your draft is preserved; reopen Site controls or retry.';
    case 'clock':return 'The system clock changed unexpectedly. Correct it and retry; your draft is preserved.';
    case 'invalid':return 'Could not save right now. Check the inputs and exclusions; your draft is preserved.';
    default:return 'Could not save right now. Your draft is preserved; try again.';
  }
}

function previewNote(text:string){
  return text.length>60?text.slice(0,59)+'…':text;
}

export function Itemization({note:n}:{note?:Note}){
  if(!n)return null;
  const extra=n.evaluated-n.base;
  return <small className="itemization">
    {!!n.base&&<>Budget {duration(n.base)}{n.changed?' · changed':''}{n.frozen?' · at removal':''} · {extra>0?duration(extra)+' over':extra===0?'reached':n.reached?'limit reached earlier':duration(-extra)+' left'}</>}
    {!!n.grants&&<span>All grants today · {n.grants} × 5m allocated · {duration(n.used)} used (included)</span>}
    {!!n.renewals&&<span>Visit extended × {n.renewals} · {duration(n.added)} allocated</span>}
  </small>;
}
type Props={report:Report;close:()=>void;save:(c:Command)=>Promise<Response>};

function useDirectory(key:string,revision=0){
  const [directory,set]=useState<Directory|null>(),[attempt,retry]=useState(0);
  useEffect(()=>{
    let live=true;
    chrome.runtime.sendMessage({kind:'sites',key}).then(r=>{
      if(live)set(validResponse(r)&&r.ok&&r.directory?r.directory:null);
    }).catch(()=>{if(live)set(null);});
    return()=>{live=false;};
  },[key,revision,attempt]);
  return {directory,retry:()=>{set(undefined);retry(value=>value+1);}};
}

export function SiteDirectory({report,disabled,edit}:{report:Report;disabled:boolean;edit:(key:string)=>void}){
  const {directory,retry}=useDirectory('',report.revision);
  const [host,input]=useState(''),key=exclusionKey(host);
  const excluded=!!key&&report.exclusions.includes(key);
  return <div className="site-directory stack tight">
    {directory===null?<div className="stack tight"><p role="alert">Could not load website controls.</p><button className="secondary" onClick={retry}>Retry</button></div>:!directory?<p className="quiet" role="status">Loading websites…</p>:
      directory.sites.length?<ul className="rule-list" aria-label="Configured websites">{directory.sites.map(r=><li key={r.key}>
        <button type="button" className="rule-row" aria-label={'Edit controls for '+r.key} aria-describedby={'rule-summary-'+r.key} disabled={disabled} aria-busy={disabled||undefined} onClick={()=>edit(r.key)}>
          <span className="rule-details"><bdi>{r.key}</bdi><span id={'rule-summary-'+r.key} className="rule-summary small quiet">{r.minutes?duration(r.minutes*MINUTE)+' daily budget · '+r.mode:''}{r.minutes&&r.ask?' · ':''}{r.ask?'Ask when I visit':''}{r.note?<>{(r.minutes||r.ask)?' · ':'Note · '}<span dir="auto">“{previewNote(r.note)}”</span></>:''}</span></span>
          <span className="rule-edit" aria-hidden="true">Edit</span>
        </button>
      </li>)}</ul>:<p className="quiet">No website controls yet.</p>}
    <form className="site-add" onSubmit={event=>{event.preventDefault();if(key&&!excluded&&!disabled&&directory){input('');edit(key);}}}>
      <label className="label">Add a website<input data-modal-return="site-directory" value={host} maxLength={253} autoComplete="off" spellCheck={false} disabled={disabled} aria-busy={disabled||undefined} onChange={e=>input(e.target.value)} placeholder="example.com"/></label>
      <button type="submit" className="secondary" disabled={!key||excluded||disabled||!directory} aria-busy={disabled||undefined}>Configure</button>
    </form>
    {host&&<p className="quiet small" aria-live="polite">{excluded?'This website is excluded.':!key?'Enter a valid public hostname.':<>Controls apply to <bdi>{key}</bdi> and its subdomains.</>}</p>}
  </div>;
}

export function SiteControls({site,report,close,save}:Props&{site:string}){
  const {directory,retry}=useDirectory(site);
  const ref=useModalDialog('[data-modal-return="site-directory"]');
  return <dialog className="controls stack" aria-labelledby="controls-title" ref={ref} onCancel={close}>
    <header><h2 id="controls-title">Site controls</h2><button autoFocus className="text-btn" onClick={close}>Cancel</button></header>
    {directory===null?<><p role="alert">Could not load these controls.</p><button className="secondary" onClick={retry}>Retry</button></>:!directory?<p role="status">Updating…</p>:directory.sites[0]?
      <Editor row={directory.sites[0]} directory={directory} report={report} close={close} save={save}/>:<p role="alert">This website is unavailable.</p>}
  </dialog>;
}
const modeHelp:Record<Mode,string>={
  Gentle:'Keep browsing. See a notice when you open InternetReceipt on this site. Optional system alerts are in Settings.',
  Mindful:'Stop here or add five recorded minutes at a time.',
  Strict:'A slip interrupts foreground use until tomorrow. No extra minutes on the slip.',
};
function Editor({row,directory,report,close,save}:Props&{row:Listing;directory:Directory}){
  const [budget,toggle]=useState(!!row.minutes),[value,change]=useState(String(row.minutes||60));
  const [mode,choose]=useState<Mode>(row.mode),[ask,setAsk]=useState(row.ask),[confirm,ack]=useState(false);
  const [noteDraft,setNoteDraft]=useState(row.note??'');
  const [saving,setSaving]=useState(false),[saveError,setSaveError]=useState('');
  const [savedNote,setSavedNote]=useState(row.note);
  const minutes=budget?Number(value):0,valid=!budget||/^\d+$/.test(value)&&validMinutes(minutes);
  const changed=minutes!==row.minutes||mode!==row.mode;
  const limit=changed?minutes*MINUTE:row.limit,left=limit-row.used;
  const exhausted=budget&&valid&&changed&&left<=0;
  const normalizedNote=normalizeSingleLine(noteDraft,SITE_NOTE_MAX);
  const noteValid=normalizedNote!==undefined;
  const noteCount=normalizedNote===null?0:(normalizedNote?.length??noteDraft.length);
  const noteChanged=noteValid&&normalizedNote!==savedNote;
  const ruleChanged=minutes!==row.minutes||(budget&&mode!==row.mode)||ask!==row.ask;

  const submit=async(remove=false)=>{
    if(saving)return;
    setSaveError('');
    if(remove){
      setSaving(true);
      const res=await save({kind:'rule',date:directory.date,generation:directory.generation,key:row.key,
        minutes:0,mode,ask:false,confirm});
      setSaving(false);
      if(res.ok)close();
      else setSaveError(siteSaveErrorText(res.error));
      return;
    }
    if(!noteValid){setSaveError('Enter up to 240 characters without control characters.');return;}
    setSaving(true);
    if(noteChanged){
      const noteRes=await save({kind:'siteNoteSet',key:row.key,text:noteDraft});
      if(!noteRes.ok){
        setSaving(false);
        setSaveError(siteSaveErrorText(noteRes.error));
        return;
      }
    }
    if(noteChanged)setSavedNote(normalizedNote??null);
    if(ruleChanged){
      const ruleRes=await save({kind:'rule',date:directory.date,generation:directory.generation,key:row.key,
        minutes,mode,ask,confirm});
      if(!ruleRes.ok){
        setSaving(false);
        setSaveError((noteChanged?"Note saved. The rule couldn’t be saved. ":'')+siteSaveErrorText(ruleRes.error));
        return;
      }
    }
    setSaving(false);
    close();
  };

  return <div className="stack" onChangeCapture={e=>{const n=(e.target as HTMLInputElement).name;if(n!=='confirm'&&n!=='site-note')ack(false);}}>
    <PendingStatus pending={saving}>Saving website controls…</PendingStatus>
    <div className="stack tight"><h2><bdi>{row.key}</bdi></h2><p className="quiet small">Today · {directory.date} · {report.zone}{directory.partial?' · Partial coverage':''}</p></div>
    <div className="stack tight"><strong className="mono">{duration(row.used)} recorded{valid&&budget&&<> of {duration(limit)} · {left===0?'reached':duration(Math.abs(left))+(left>0?' left':' over')}</>}</strong>
    {valid&&budget&&<progress aria-label="Daily time used" max={limit} value={Math.min(limit,row.used)}/>}</div>
    {!changed&&row.limit>row.minutes*MINUTE&&<p className="small quiet">Base {duration(row.minutes*MINUTE)} · includes the current grant and any late detection.</p>}
    <label className="check"><input type="checkbox" checked={budget} disabled={saving} aria-busy={saving||undefined} onChange={e=>toggle(e.target.checked)}/>Daily time budget</label>
    {budget&&<><label className="label">Whole minutes per day<input type="number" min="1" max="1440" step="1" value={value} disabled={saving} aria-busy={saving||undefined} onChange={e=>change(e.target.value)}/></label>
      {!valid&&<p role="alert">Choose 1 to 1,440 whole minutes.</p>}
      <fieldset className="stack tight"><legend>When time is up</legend>{modes.map(m=><label className="check" key={m}><input type="radio" name="mode" checked={mode===m} disabled={saving} aria-busy={saving||undefined} onChange={()=>choose(m)}/>{m}</label>)}</fieldset>
      <div className="small mode-help">{modes.map(m=><p key={m} data-current={m===mode||undefined} aria-hidden={m!==mode||undefined}>{modeHelp[m]}</p>)}</div></>}
    <label className="check"><input type="checkbox" checked={ask} disabled={saving} aria-busy={saving||undefined} onChange={e=>setAsk(e.target.checked)}/>Ask when I visit</label>
    {ask&&<p className="small">Choose a timer or skip. The timer counts browsing time on this site and pauses when you switch away. Return within five minutes to keep your choice. A blocking budget can interrupt first.</p>}
    <label className="label site-private-note">
      <span>Private note <span className="quiet small">(optional)</span></span>
      <input
        type="text"
        name="site-note"
        maxLength={SITE_NOTE_MAX}
        value={noteDraft}
        dir="auto"
        autoComplete="off"
        disabled={saving} aria-busy={saving||undefined}
        placeholder="e.g., Mainly used for educational content"
        onChange={e=>{setNoteDraft(e.target.value);setSaveError('');}}
      />
      <span className="quiet small mono">{noteCount} / {SITE_NOTE_MAX} · Stays in this profile only.</span>
    </label>
    <p className="small quiet">All regular tabs and shared subdomains. Earlier time today counts. Budget changes end unused grants.</p>
    <p className="small quiet">Prompts select a private tab and may arrive late. Sites can load, stay open or play sound. Others in this profile may see the switch and saved rules or notes. Pause tracking, clear the note or remove the rule anytime.</p>
    {report.status==='paused'&&<p>Paused. Rules take effect when you resume.</p>}
    {exhausted&&<label className="check"><input name="confirm" type="checkbox" checked={confirm} disabled={saving} aria-busy={saving||undefined} onChange={e=>ack(e.target.checked)}/>Already reached today. {mode==='Gentle'?'Count this as today’s notice.':'Interrupt on next use.'}</label>}
    {saveError&&<p role="alert" className="small">{saveError}</p>}
    <div className="actions"><button className="primary" disabled={saving||!valid||!noteValid||exhausted&&!confirm||!budget&&!ask&&!row.ask&&!row.minutes&&!noteChanged&&row.note===null} aria-busy={saving||undefined} onClick={()=>void submit()}>Save</button>
      {!!(row.minutes||row.ask)&&<button className="text-btn" disabled={saving} aria-busy={saving||undefined} onClick={()=>void submit(true)}>Remove rule</button>}</div>
    {!!(row.minutes||row.ask)&&<p className="small quiet">Removing the rule keeps your private note.</p>}
  </div>;
}
