import { useEffect, useState } from 'react';

const timeValue=(minute:number)=>`${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
function parseTime(value:string){
  const [hours,minutes]=value.split(':').map(Number);
  return /^\d{2}:\d{2}$/.test(value)&&hours!<24&&minutes!<60?hours!*60+minutes!:null;
}

export function ReminderSettings({enabled,minute,available,paused,zone,busy,change}:{
  enabled:boolean;minute:number;available:boolean;paused:boolean;zone:string;busy:boolean;
  change:(enabled:boolean,minute:number)=>void;
}){
  const [time,setTime]=useState(timeValue(minute));
  useEffect(()=>setTime(timeValue(minute)),[minute]);
  const selected=parseTime(time),changed=selected!==null&&selected!==minute;
  return <section className="settings-group stack reminder-settings">
    <h3>Receipt reminder</h3>
    <p>At the time you choose, an orange dot marks your receipt until you view it. InternetReceipt can also open a small toolbar popup once when you’re actively browsing.</p>
    <label className="label reminder-time">Reminder time<input type="time" value={time} onChange={event=>setTime(event.target.value)} disabled={busy} aria-busy={busy||undefined} required/></label>
    <p className="quiet small">Reporting time zone {zone}. Reminders need recorded browsing time while tracking is on. For testing, save a new future time to receive another reminder today. Pin InternetReceipt to keep the dot visible.</p>
    <p className="quiet small reminder-draft" role="status">{changed?`Unsaved time: ${time}. Saved schedule: ${timeValue(minute)}${enabled?'':' (off)'}.`:selected===null?'Choose a valid reminder time.':`Saved time: ${timeValue(minute)} · ${zone}`}</p>
    <div className="actions">
      <button className="button secondary" disabled={busy||selected===null} aria-busy={busy||undefined} onClick={()=>change(!enabled,selected!)}>{enabled?'Disable reminder':'Enable reminder'}</button>
      {changed&&<button className="button secondary" disabled={busy} aria-busy={busy||undefined} onClick={()=>change(enabled,selected!)}>Save time</button>}
    </div>
    <p className="quiet small" role="status">{!enabled?'Off. Enable to get a reminder in your toolbar.':paused?'Enabled. Reminders resume when tracking resumes.':available?`Enabled for ${timeValue(minute)} every day with activity.`:'Reminder unavailable. Try saving the reminder settings again.'}</p>
  </section>;
}
