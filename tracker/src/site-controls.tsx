import {useEffect,useRef,useState} from 'react';
import {exclusionKey} from './site';
import {MINUTE,modes,validMinutes,type Directory,type Listing,type Mode,type Note} from './policy';
import {duration} from './print';
import {validResponse,type Command,type Report} from './protocol';

export function Itemization({note:n}:{note?:Note}){
  if(!n)return null;
  const extra=n.evaluated-n.base;
  return <small className="itemization">
    {!!n.base&&<>Budget {duration(n.base)}{n.changed?' · changed':''}{n.frozen?' · at removal':''} · {extra>0?duration(extra)+' over':extra===0?'reached':n.reached?'limit reached earlier':duration(-extra)+' left'}</>}
    {!!n.grants&&<span>All grants today · {n.grants} × 5m allocated · {duration(n.used)} used (included)</span>}
    {!!n.renewals&&<span>Visit extended × {n.renewals} · {duration(n.added)} allocated</span>}
  </small>;
}
type Props={report:Report;close:()=>void;save:(c:Command)=>void};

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
        <button type="button" className="rule-row" aria-label={'Edit controls for '+r.key} aria-describedby={'rule-summary-'+r.key} disabled={disabled} onClick={()=>edit(r.key)}>
          <span className="rule-details"><bdi>{r.key}</bdi><span id={'rule-summary-'+r.key} className="rule-summary small quiet">{r.minutes?duration(r.minutes*MINUTE)+' daily budget · '+r.mode:''}{r.minutes&&r.ask?' · ':''}{r.ask?'Ask when I visit':''}</span></span>
          <span className="rule-edit" aria-hidden="true">Edit</span>
        </button>
      </li>)}</ul>:<p className="quiet">No website controls yet.</p>}
    <form className="site-add" onSubmit={event=>{event.preventDefault();if(key&&!excluded&&!disabled&&directory){input('');edit(key);}}}>
      <label className="label">Add a website<input value={host} maxLength={253} autoComplete="off" spellCheck={false} disabled={disabled} onChange={e=>input(e.target.value)} placeholder="example.com"/></label>
      <button type="submit" className="secondary" disabled={!key||excluded||disabled||!directory}>Configure</button>
    </form>
    {host&&<p className="quiet small" aria-live="polite">{excluded?'This website is excluded.':!key?'Enter a valid public hostname.':<>Controls apply to <bdi>{key}</bdi> and its subdomains.</>}</p>}
  </div>;
}

export function SiteControls({site,report,close,save}:Props&{site:string}){
  const {directory,retry}=useDirectory(site);
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const dialog=ref.current!;dialog.showModal();return()=>dialog.close();},[]);
  return <dialog className="controls stack" aria-labelledby="controls-title" ref={ref} onCancel={close}>
    <header><h2 id="controls-title">Site controls</h2><button autoFocus className="text-btn" onClick={close}>Cancel</button></header>
    {directory===null?<><p role="alert">Could not load these controls.</p><button className="secondary" onClick={retry}>Retry</button></>:!directory?<p role="status">Updating…</p>:directory.sites[0]?
      <Editor row={directory.sites[0]} directory={directory} report={report} save={save}/>:<p role="alert">This website is unavailable.</p>}
  </dialog>;
}
function Editor({row,directory,report,save}:Omit<Props,'close'>&{row:Listing;directory:Directory}){
  const [budget,toggle]=useState(!!row.minutes),[value,change]=useState(String(row.minutes||60));
  const [mode,choose]=useState<Mode>(row.mode),[ask,setAsk]=useState(row.ask),[confirm,ack]=useState(false);
  const minutes=budget?Number(value):0,valid=!budget||/^\d+$/.test(value)&&validMinutes(minutes);
  const changed=minutes!==row.minutes||mode!==row.mode;
  const limit=changed?minutes*MINUTE:row.limit,left=limit-row.used;
  const exhausted=budget&&valid&&changed&&left<=0;
  const submit=(remove=false)=>save({kind:'rule',date:directory.date,generation:directory.generation,key:row.key,
    minutes:remove?0:minutes,mode,ask:!remove&&ask,confirm});
  return <div className="stack" onChangeCapture={e=>{if((e.target as HTMLInputElement).name!=='confirm')ack(false);}}>
    <div><h2><bdi>{row.key}</bdi></h2><p className="quiet small">Today · {directory.date} · {report.zone}{directory.partial?' · Partial coverage':''}</p></div>
    <div className="stack tight"><strong className="mono">{duration(row.used)} recorded{valid&&budget&&<> of {duration(limit)} · {left===0?'reached':duration(Math.abs(left))+(left>0?' left':' over')}</>}</strong>
    {valid&&budget&&<progress aria-label="Daily time used" max={limit} value={Math.min(limit,row.used)}/>}</div>
    {!changed&&row.limit>row.minutes*MINUTE&&<p className="small quiet">Base {duration(row.minutes*MINUTE)} · includes the current grant and any late detection.</p>}
    <label className="check"><input type="checkbox" checked={budget} onChange={e=>toggle(e.target.checked)}/>Daily time budget</label>
    {budget&&<><label className="label">Whole minutes per day<input type="number" min="1" max="1440" step="1" value={value} onChange={e=>change(e.target.value)}/></label>
      {!valid&&<p role="alert">Choose 1 to 1,440 whole minutes.</p>}
      <fieldset className="stack tight"><legend>When time is up</legend>{modes.map(m=><label className="check" key={m}><input type="radio" name="mode" checked={mode===m} onChange={()=>choose(m)}/>{m}</label>)}</fieldset>
      <p className="small">{mode==='Gentle'?'Keep browsing. See a notice when you open InternetReceipt on this site. Optional system alerts are in Settings.':mode==='Mindful'?'Stop here or add five recorded minutes at a time.':'A slip interrupts foreground use until tomorrow. No extra minutes on the slip.'}</p></>}
    <label className="check"><input type="checkbox" checked={ask} onChange={e=>setAsk(e.target.checked)}/>Ask when I visit</label>
    {ask&&<p className="small">Choose a timer or skip. The timer counts browsing time on this site and pauses when you switch away. Return within five minutes to keep your choice. A blocking budget can interrupt first.</p>}
    <p className="small quiet">All regular tabs and shared subdomains. Earlier time today counts. Budget changes end unused grants.</p>
    <p className="small quiet">Prompts select a private tab and may arrive late. Sites can load, stay open or play sound. Others in this profile may see the switch and saved rules. Pause tracking or remove the rule anytime.</p>
    {report.status==='paused'&&<p>Paused. Rules take effect when you resume.</p>}
    {exhausted&&<label className="check"><input name="confirm" type="checkbox" checked={confirm} onChange={e=>ack(e.target.checked)}/>Already reached today. {mode==='Gentle'?'Count this as today’s notice.':'Interrupt on next use.'}</label>}
    <div className="actions"><button className="primary" disabled={!valid||exhausted&&!confirm||!budget&&!ask&&!row.ask&&!row.minutes} onClick={()=>submit()}>Save</button>
      {!!(row.minutes||row.ask)&&<button className="text-btn" onClick={()=>submit(true)}>Remove rule</button>}</div>
  </div>;
}
