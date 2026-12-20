import {useEffect,useRef,useState} from 'react';
import {Art} from './personal-ui';
import { PendingStatus } from './interaction';
import {duration} from './print';
import {MINUTE,validMinutes,type Slip} from './policy';
import {validResponse} from './protocol';

export function Intervention(){
  const [slip,set]=useState<Slip>(),[busy,wait]=useState(false);
  const [finished,finish]=useState(false),[confirmEnd,setConfirmEnd]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    window.addEventListener('hashchange',()=>location.reload(),{once:true});
    let seq=0;
    const hide=()=>{seq++;set(undefined);setConfirmEnd(false);};
    const read=async()=>{
      if(document.hidden||!document.hasFocus()){hide();return;}
      const token=++seq;set(undefined);setConfirmEnd(false);
      const r=await chrome.runtime.sendMessage({kind:'slip'}).catch(()=>null);
      if(seq!==token)return;
      const s=validResponse(r)&&r.ok?r.slip:undefined;
      if(s)finish(false);
      setConfirmEnd(false);
      set(s);
      if(s)document.documentElement.dataset.theme=s.theme==='system'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):s.theme;
    };
    const listener=(m:{kind:string})=>{
      if(m.kind==='invalidate'){hide();finish(false);}
      if(m.kind==='slipChanged'||m.kind==='invalidate')void read();
    };
    window.addEventListener('focus',read);window.addEventListener('blur',hide);
    document.addEventListener('visibilitychange',read);chrome.runtime.onMessage.addListener(listener);void read();
    return()=>{seq++;window.removeEventListener('focus',read);window.removeEventListener('blur',hide);document.removeEventListener('visibilitychange',read);chrome.runtime.onMessage.removeListener(listener);};
  },[]);
  useEffect(()=>{if(slip)heading.current?.focus();},[slip?.id]);
  async function respond(minutes:number|null){
    if(!slip||busy)return;
    wait(true);
    const result=await chrome.runtime.sendMessage({kind:'answer',id:slip.id,minutes}).catch(()=>null);
    wait(false);set(undefined);
    if(minutes===null&&result?.ok){
      if(slip.action==='Strict')location.replace('options.html#overview');
      else if(slip.action==='Focus')location.replace('options.html#focus');
      else finish(true);
    }
  }
  const s=slip;
  const visit=s?.action==='entry'||s?.action==='expiry';
  const focus=s?.action==='Focus';
  return <main className="slip stack"><PendingStatus pending={busy}>Updating visit…</PendingStatus>
    <div className="paper-wordmark">InternetReceipt</div><div className="dashed"/>
    {!s?<><h1>{finished?'Visit finished':'This visit has changed'}</h1><a href="options.html#overview">Back to overview</a></>:<>
      <span aria-hidden="true"><Art id={focus?'diver':'rabbit'}/></span>
      <h1 tabIndex={-1} ref={heading}>{focus?'Focus session active':visit?s.action==='entry'?'How long this visit?':'Your visit timer is up':'Daily budget reached'}</h1>
      <strong className="mono"><bdi>{s.key}</bdi></strong>
      {focus?<p className="quiet small">{s.focusMode==='open'?`Open-ended · ${duration(s.focusElapsed??0)} elapsed`:`${duration(s.focusRemaining??0)} remaining · ${duration(s.focusElapsed??0)} elapsed`}</p>:
      <><p>{duration(s.used)} today{!!s.minutes&&<> · {duration(s.minutes*MINUTE)} daily budget</>}</p>
      {s.inline&&<p>Gentle budget reached today.</p>}
      {!visit&&s.grants>0&&<p>All grants today · {s.grants} × 5m</p>}
      {!visit&&<p className="quiet small">Resets {s.reset} at midnight · {s.zone}</p>}</>}
      {s.voice!=='off'&&<p>{focus?'Back to what you set aside.':s.action==='entry'?'A little room for curiosity.':'A good place for a bookmark.'}</p>}
      <div className="dashed"/>
      {focus?<>
        <button className="primary" disabled={busy} aria-busy={busy||undefined} onClick={()=>void respond(null)}>Return to focus</button>
        <p className="quiet small">Closes the blocked tab if it still matches.</p>
        {!confirmEnd?<button disabled={busy} aria-busy={busy||undefined} onClick={()=>setConfirmEnd(true)}>End session</button>:
        <div className="stack tight" role="group" aria-label="Confirm ending focus session">
          <p className="small">End this Focus session now?</p>
          <div className="actions"><button disabled={busy} aria-busy={busy||undefined} onClick={()=>setConfirmEnd(false)}>Keep focusing</button><button className="danger" disabled={busy} aria-busy={busy||undefined} onClick={()=>void respond(0)}>Confirm end session</button></div>
        </div>}
      </>:visit?<Visit key={s.id} s={s} busy={busy} choose={n=>void respond(n)}/>:s.action==='Strict'?<><button className="primary" disabled={busy} aria-busy={busy||undefined} onClick={()=>void respond(null)}>Back to overview</button><a href="options.html#sites">Manage rule</a></>:
      <><button disabled={busy} aria-busy={busy||undefined} onClick={()=>void respond(null)}>I’m done</button><button disabled={busy} aria-busy={busy||undefined} onClick={()=>void respond(5)}>Add 5 minutes</button></>}
      <a href="options.html#settings">Settings and pause</a>
    </>}
  </main>;
}

function Visit({s,busy,choose}:{s:Slip;busy:boolean;choose:(n:number|null)=>void}){
  const expired=s.action==='expiry';
  const [editing,edit]=useState(!expired),[pick,select]=useState(5),[value,input]=useState('');
  const minutes=pick||Number(value),valid=validMinutes(minutes)&&!!(pick||/^\d+$/.test(value));
  const left=s.limit-s.used;
  return <>
    {expired&&<p>{duration(s.intended)} intended · {duration(s.consumed)} recorded this visit</p>}
    {expired&&<button disabled={busy} aria-busy={busy||undefined} onClick={()=>choose(null)}>Finish visit</button>}
    {s.limit>0&&<p className="quiet small">{duration(left)} of your budget left. {left<(editing?minutes:5)*MINUTE?'Your budget interrupts first.':'Skipping does not change the budget.'}</p>}
    {editing?<><fieldset className="visit-options"><legend>Visit duration</legend>{[5,15,30,0].map(n=><label key={n}><input type="radio" name="duration" checked={pick===n} onChange={()=>select(n)}/>{n?n+' min':'Custom'}</label>)}</fieldset>
      <p className="quiet small">Counts time on this site while tracking. Pauses when you switch away.</p>
      {!pick&&<label className="label">Whole minutes (1–1,440)<input type="number" min="1" max="1440" value={value} onChange={e=>input(e.target.value)}/></label>}
      <button className="primary" disabled={!valid||busy} aria-busy={busy||undefined} onClick={()=>choose(minutes)}>{expired?'Renew timer':'Start timer'}</button></>:
      <><button disabled={busy} aria-busy={busy||undefined} onClick={()=>choose(5)}>Add 5 minutes</button><button onClick={()=>edit(true)}>Choose time</button></>}
    <button disabled={busy} aria-busy={busy||undefined} onClick={()=>choose(0)}>{expired?'Continue without timer':'Skip timer'}</button>
  </>;
}
