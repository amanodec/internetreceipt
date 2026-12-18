import {useEffect,useRef,useState} from 'react';
import {civilMinutes} from './core';
import {difference} from './insights';
import {personality,type Period} from './period';
import {Art} from './personal-ui';
import {duration} from './print';
import {ShareEditor} from './share';
import {validResponse,type Report} from './protocol';

export function Guess({period:p,report:r,leave}:{period:Period;report:Report;leave:()=>void}){
  const [hours,h]=useState('0'),[minutes,m]=useState('0'),[result,reveal]=useState<number>(),[sharing,share]=useState(false);
  const [expired,expire]=useState(false),heading=useRef<HTMLHeadingElement>(null);
  const max=civilMinutes(p.date,r.zone),value=Number(hours)*60+Number(minutes);
  const valid=[hours,minutes].every(v=>/^\d+$/.test(v))&&Number(minutes)<60&&value<=max;
  const earned=personality(p),delta=difference(p.total,result??0);
  const cutoff=new Intl.DateTimeFormat('en',{timeZone:r.zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(p.days[0]!.cutoff)+' · '+r.zone;
  useEffect(()=>{heading.current?.focus();},[result,sharing,expired]);
  const validate=async(character?:string)=>{
    const response=await chrome.runtime.sendMessage({kind:'export',generation:r.generation,date:p.date,...(character?{includeCharacter:true}:{})}).catch(()=>null);
    return validResponse(response)&&response.ok&&!!response.numbers&&response.numbers.character===character&&response.numbers.total>=p.total;
  };
  if(expired)return <section className="slip stack"><h1 tabIndex={-1} ref={heading}>This snapshot expired</h1><button onClick={leave}>See receipt</button></section>;
  if(sharing&&result!==undefined)return <ShareEditor guess={{minutes:result,zone:r.zone}} initialMode="receipt" period={p} voice={r.voice} siteHumor={false} exclusions={[]} cutoff={'Recorded through '+cutoff} validate={model=>validate(model.character)} expire={()=>expire(true)} back={()=>share(false)}/>;
  const comment=r.voice==='funny'?'The clock kept the receipt.':r.voice==='wholesome'?'A little pause to look back.':null;
  return <section className="slip stack">
    <div className="paper-wordmark">InternetReceipt</div><div className="dashed"/>
    <p className="small mono">{p.label}{p.ongoing?' · so far':''}<br/>{p.coverage} · {cutoff}</p>
    {result===undefined?<><h1 tabIndex={-1} ref={heading}>How long do you think you browsed?</h1>
      <p className="quiet small">A snapshot for this round. Your guess disappears when you leave.</p>
      <div className="guess-input">{(['Hours','Minutes'] as const).map((label,i)=><label className="label" key={label}>{label}<input type="number" min="0" max={i?59:Math.floor(max/60)} step="1" value={i?minutes:hours} onChange={e=>(i?m:h)(e.target.value)}/></label>)}</div>
      <input type="range" aria-label="Guess in minutes" aria-valuetext={duration((valid?value:0)*60000)} min="0" max={max} value={valid?value:0} onChange={e=>{const n=Number(e.target.value);h(String(Math.floor(n/60)));m(String(n%60));}}/>
      {!valid&&<p role="alert">Use whole hours and 0–59 minutes, up to {duration(max*60000)}.</p>}
      <button className="primary" disabled={!valid} onClick={async()=>{if(await validate())reveal(value);else expire(true);}}>Reveal</button>
      <button onClick={leave}>Skip, show receipt</button></>:<>
      <span aria-hidden={!earned}><Art id={earned?.id??'minimalist'}/></span>
      <p className="mono">Your guess · {duration(result*60000)}<br/>Estimated time · {duration(p.total)}</p>
      <h1 tabIndex={-1} ref={heading}>{delta.ms?duration(delta.ms)+' '+delta.direction:'Same time'}</h1>
      {comment&&<p>{comment}</p>}<button className="primary" onClick={leave}>See receipt</button>
      <button onClick={()=>share(true)}>Share result</button>
    </>}
  </section>;
}
