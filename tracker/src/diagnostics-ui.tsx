import { useEffect, useRef, useState } from 'react';
import { PendingStatus } from './interaction';
import { diagnosticExport, creditedReasons, excludedReasons, unverifiedReasons, incidentReasons, type DiagnosticDay, type DiagnosticReport, type IntervalReason } from './diagnostics';
import { exactDuration } from './print';
import type { Command, Response } from './protocol';

const labels:Record<IntervalReason,string>={
  ACTIVE:'Active mode',SOUND_ONLY:'Sound-only',IDLE_NO_AUDIO:'Idle without sound',AUDIO_DISABLED:'Idle with sound continuation off',
  TAB_MUTED:'Muted tab while idle',AUDIO_NOT_SUSTAINED:'Sound qualification did not complete',NO_FOREGROUND:'No eligible foreground',
  UNSUPPORTED_WINDOW:'Unsupported window type',NO_SITE:'Unsupported website',EXCLUDED:'Excluded website',LOCKED:'Locked',
  AUDIO_STATE_UNKNOWN:'Unknown audio state',AUDIO_UNCONFIRMED:'Sound episode could not be confirmed',UNSTABLE_OBSERVATION:'Unstable observation',UNEXPLAINED_TRANSITION:'Unexplained transition',
  SAMPLE_TIMEOUT:'Observation exceeded two seconds',SAMPLE_FAILED:'Observation failed',GAP_EXCEEDED:'Gap exceeded 90 seconds',
  CLOCK_DISCONTINUITY:'Clock discontinuity',OBSERVATION_LATENCY:'Observation latency',NO_ANCHOR:'No diagnostic anchor',
};
function ReasonTable({title,reasons,day}:{title:string;reasons:readonly IntervalReason[];day:DiagnosticDay}){
  const rows=reasons.flatMap(reason=>day.intervals[reason]?[{reason,...day.intervals[reason]!}]:[]);
  const ms=rows.reduce((total,row)=>total+row.ms,0);
  return <section className="stack"><h4>{title} · {exactDuration(ms)}</h4>{rows.length>0&&<table className="data-table diagnostics-table"><thead><tr><th>Reason</th><th>Duration</th><th>Segments</th></tr></thead><tbody>{rows.map(row=><tr key={row.reason}><td>{labels[row.reason]}</td><td>{exactDuration(row.ms)}</td><td>{row.count}</td></tr>)}</tbody></table>}</section>;
}
function save(report:DiagnosticReport){
  const url=URL.createObjectURL(new Blob([JSON.stringify(diagnosticExport(report),null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='internetreceipt-tracking-diagnostics-'+report.build+'.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function DiagnosticsPanel({send,paused,onDates}:{send:(command:Command)=>Promise<Response>;paused:boolean;onDates:(dates:string[])=>void}){
  const [report,setReport]=useState<DiagnosticReport|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[feedback,setFeedback]=useState('');
  const requestId=useRef(0);
  async function request(command:Command,exportFile=false){
    const id=++requestId.current;
    setBusy(true);setError('');setFeedback('');
    const result=await send(command);
    if(id!==requestId.current)return;
    setBusy(false);
    if(!result.ok||!result.diagnostics){setError('Diagnostics could not be loaded or saved. Try again.');return;}
    setReport(result.diagnostics);
    onDates(Object.keys(result.diagnostics.days).sort().reverse());
    if(exportFile&&result.diagnostics.enabled){save(result.diagnostics);setFeedback('JSON download requested.');}
    else setFeedback(command.kind==='diagnosticsClear'?'Diagnostics cleared.':command.kind==='diagnosticsSet'?(result.diagnostics.enabled?'Diagnostics enabled.':'Diagnostics disabled and erased.'):'Report refreshed.');
  }
  useEffect(()=>{void request({kind:'diagnosticsRead'});return()=>{requestId.current++;};},[]);
  const days=Object.entries(report?.days??{}).sort(([a],[b])=>b.localeCompare(a));
  return <section className="settings-group stack">
    <h3>Tracking diagnostics</h3><PendingStatus pending={busy&&!report}>Loading diagnostics…</PendingStatus>
    <p className="quiet small">Optional local accounting aggregates. No website names, page content or event history. Encrypted for up to seven reporting days. Disabling clears the report. Export saves an unencrypted aggregate JSON file outside the extension.</p>
    <label className="check"><input type="checkbox" checked={report?.enabled??false} disabled={busy||!report} aria-busy={busy||undefined} onChange={event=>void request({kind:'diagnosticsSet',enabled:event.target.checked})}/>Collect tracking diagnostics</label>
    <p className="quiet small writing-status" role="status">{feedback}</p>
    {error&&<p role="alert">{error}</p>}
    {!report&&error&&<button className="button secondary" disabled={busy} aria-busy={busy||undefined} onClick={()=>void request({kind:'diagnosticsRead'})}>Retry</button>}
    {report&&<p className="quiet small mono">Build {report.build}{paused?' · Tracking paused':''}<PendingStatus pending={busy} className=""> · Updating diagnostics…</PendingStatus></p>}
    {report?.enabled&&<>
      <p className="quiet small">Retained snapshot since enabling or clearing. Unknown intervals represent missing evidence, not measured browsing. Pending audio is included only once its outcome is settled. Checkpoint and audio-confirmation metrics overlap interval totals.</p>
      <div className="actions">
        <button className="button secondary" disabled={busy} aria-busy={busy||undefined} onClick={()=>void request({kind:'diagnosticsRead'})}>Refresh report</button>
        <button className="button secondary" disabled={busy} aria-busy={busy||undefined} onClick={()=>void request({kind:'diagnosticsRead'},true)}>Export JSON</button>
        <button className="button secondary" disabled={busy} aria-busy={busy||undefined} onClick={()=>void request({kind:'diagnosticsClear'})}>Clear diagnostics</button>
      </div>
      <p className="quiet small">Export saves an unencrypted JSON file outside this profile.</p>
      <p className="quiet small">Current settings: {report.settings.idleSeconds/60} min inactivity · Sound continuation {report.settings.soundEnabled?'on':'off'}. Settings may have changed during collection.</p>
      {!days.length&&<p className="quiet small">No settled observations yet.</p>}
      {days.map(([date,day],i)=><details key={date} open={i===0?true:undefined}><summary>{date}</summary><div className="stack">
        <ReasonTable title="Credited" reasons={creditedReasons} day={day}/>
        <ReasonTable title="Intentionally uncredited" reasons={excludedReasons} day={day}/>
        <ReasonTable title="Unverified" reasons={unverifiedReasons} day={day}/>
        <h4>Observation metrics</h4>
        <table className="data-table diagnostics-table"><thead><tr><th>Event</th><th>Count</th><th>Total duration</th><th>Maximum</th></tr></thead><tbody>{incidentReasons.flatMap(reason=>{
          const metric=day.incidents[reason];return metric?[<tr key={reason}><td>{reason==='CHECKPOINT'?'Checkpoint delivery delay':reason.replaceAll('_',' ').toLowerCase()}</td><td>{metric.count}</td><td>{exactDuration(metric.ms)}</td><td>{exactDuration(metric.maxMs)}</td></tr>]:[];
        })}</tbody></table>
      </div></details>)}
    </>}
  </section>;
}
