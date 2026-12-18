import { useEffect, useState } from 'react';

const timeValue=(minute:number)=>`${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
function parseTime(value:string){
  const [hours,minutes]=value.split(':').map(Number);
  return /^\d{2}:\d{2}$/.test(value)&&hours!<24&&minutes!<60?hours!*60+minutes!:null;
}

export function ReminderSettings({enabled,minute,available,paused,zone,busy,change}:{
  enabled:boolean;minute:number;available:boolean;paused:boolean;zone:string;busy:boolean;
  change:(enabled:boolean,minute:number,requestPermission:boolean)=>void;
}){
  const [time,setTime]=useState(timeValue(minute));
  useEffect(()=>setTime(timeValue(minute)),[minute]);
  const selected=parseTime(time),changed=selected!==null&&selected!==minute;
  return <section className="settings-group stack reminder-settings">
    <h3>Receipt reminder</h3>
    <p>A quiet daily reminder to check your receipt at the time you choose. The notification contains no website names or statistics.</p>
    <label className="label reminder-time">Reminder time<input type="time" value={time} onChange={event=>setTime(event.target.value)} disabled={busy} required/></label>
    <p className="quiet small">Reporting time zone {zone}. Reminders are sent only on days with recorded browsing time, while tracking is on.</p>
    <div className="actions">
      <button className="button secondary" disabled={busy||selected===null} onClick={()=>change(!enabled,selected!,!enabled)}>{enabled?'Disable reminder':'Enable reminder'}</button>
      {changed&&<button className="button secondary" disabled={busy} onClick={()=>change(enabled,selected!,false)}>Save time</button>}
    </div>
    <p className="quiet small" role="status">{!enabled?'Off. Enable to allow browser notifications.':paused?'Enabled. Reminders resume when tracking resumes.':available?`Enabled for ${timeValue(minute)} every day with activity.`:'Reminder unavailable. Check your browser and system notification settings.'}</p>
  </section>;
}
