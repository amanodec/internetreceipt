import { foldPeriod, personality } from './period';
import { addDates, compare, count, dateAt, observe, quarterAt, stop, total, type Days, type Hint, type Idle, type State } from './core';
import type { BrowserPort, Sample } from './browser';
import { Repository, StaleRevision } from './repository';
import { exclusionKey } from './site';
import type { Activity, Command, Report, Response } from './protocol';
import { nextReminder, reminderAt, REMINDER_LATE_LIMIT, type ReminderPort } from './reminder';

class ClockRollback extends Error {}
type Snapshot=Awaited<ReturnType<Repository['read']>>;
type Life={window:number;tab:number;event:'open'|'close';incognito?:boolean};
type Signal={at:number;sequence:number;fence:number;hint:Hint;forceIdle?:Idle;forceBlur?:boolean;life?:Life};
export class Coordinator {
  private tail:Promise<unknown>=Promise.resolve();
  private sequence=0;
  private fence=0;
  private blocked=false;
  private failedReads=0;
  private reminderFence=0;
  private reminderCleared=false;
  private reminderProblem=false;
  private lastReminderSync:number|null=null;
  // Non-sensitive, volatile explanation of the most recent committed observation.
  private activity:Activity='checking';
  private load:Promise<void>|null=null;
  constructor(private repo:Repository,private port:BrowserPort,
    private regularTab:(life:Life)=>Promise<boolean> = async()=>false,
    private openPage:(page?:'settings'|'overview'|'receipt'|'weekly')=>Promise<void> = async()=>{},private reminder?:ReminderPort){}
  private queue<T>(action:()=>Promise<T>):Promise<T>{
    const work=this.tail.then(action,action);
    this.tail=work.catch(()=>{});
    return work;
  }
  private async trusted(){
    if(!this.load)this.load=(async()=>{
      // Chrome storage access levels are enforced in the packaged worker as well.
      await this.port.nonce();
    })();
    await this.load;
  }
  private capture(hint:Hint,forceIdle?:Idle,forceBlur?:boolean,life?:Life):Signal{
    if(hint.kind!=='refresh')this.sequence++;
    return {at:this.port.now(),sequence:this.sequence,fence:this.fence,hint,forceIdle,forceBlur,life};
  }
  event(hint:Hint,forceIdle?:Idle,forceBlur?:boolean,life?:Life){
    const signal=this.capture(hint,forceIdle,forceBlur,life);
    return this.queue(async()=>{
      try{await this.reconcileWithRetry(signal);}catch{await this.fault();}
    });
  }
  maintenance(){
    return this.queue(async()=>{
      try{
        const snap=await this.repo.read();
        const now=this.port.now();
        if(now<snap.state.watermark)throw new ClockRollback('Clock rollback');
        const removed=await this.repo.maintain(snap,dateAt(now,snap.state.zone));
        if(removed.length||Object.keys(snap.pending??{}).length){snap.state.generation++;await this.repo.commit(snap,{},removed);this.port.invalidate();}
        const enabled=!this.blocked&&snap.state.status==='on'&&await this.port.permit();
        await this.port.alarms(enabled,Object.keys(snap.state.refs).length+Object.keys(snap.state.summaryRefs).length>0);
        await this.syncReminder(snap.state,enabled);
      }catch{await this.fault();}
    });
  }
  private async clearReminder(force=false){
    if(!this.reminder||this.reminderCleared&&!force)return;
    try{
      await this.reminder.schedule(null);
      await this.reminder.clear();
      this.reminderCleared=true;this.lastReminderSync=null;
    }catch{this.reminderProblem=true;}
  }
  private async reminderAllowed(){
    try{return !!this.reminder&&await this.reminder.allowed();}catch{return false;}
  }
  private async syncReminder(state:State,tracking:boolean){
    if(!this.reminder)return;
    if(!state.reminder.enabled||!tracking){await this.clearReminder();return;}
    if(!await this.reminderAllowed()){
      this.reminderProblem=true;await this.clearReminder();return;
    }
    try{
      const now=this.port.now(),today=dateAt(now,state.zone),plan=state.reminder;
      const due=reminderAt(today,plan.minute,state.zone);
      const preserve=due!==null&&plan.lastDate!==today&&now>=due&&now-due<=REMINDER_LATE_LIMIT?due:undefined;
      this.reminderCleared=false;
      await this.reminder.schedule(nextReminder(now,state.zone,plan.minute,plan.lastDate),preserve);
      this.reminderProblem=false;this.lastReminderSync=now;
    }catch{this.reminderProblem=true;}
  }
  reminderAlarm(scheduledTime:number):Promise<void>{
    const fence=this.fence,reminderFence=this.reminderFence;
    const current=()=>fence===this.fence&&reminderFence===this.reminderFence&&!this.blocked;
    return this.queue(async()=>{
      try{
        if(!this.reminder||!current())return;
        const snap=await this.repo.read(),state=snap.state,plan=state.reminder;
        const now=this.port.now(),today=dateAt(now,state.zone);
        const tracking=state.status==='on'&&await this.port.permit();
        if(!tracking||!plan.enabled||!await this.reminderAllowed()){await this.clearReminder(true);return;}
        // A stale alarm, sleep gap, changed time or duplicate cannot disclose a receipt.
        if(now>=state.watermark&&scheduledTime===reminderAt(today,plan.minute,state.zone)&&now>=scheduledTime&&now-scheduledTime<=REMINDER_LATE_LIMIT&&plan.lastDate!==today&&current()){
          const day=(await this.repo.days(snap,[today]))[today];
          plan.lastDate=today; // Commit the attempt before handing anything to the OS.
          if(!await this.repo.commit(snap,{},[],current))return;
          if(day&&total(day)>0&&await this.port.permit()&&await this.reminderAllowed()&&current())await this.reminder.notify();
        }
        if(current())await this.syncReminder(state,tracking);
      }catch{this.reminderProblem=true;await this.clearReminder(true);}
    });
  }
  reminderPermissionLost():Promise<void>{
    this.reminderFence++;
    return this.queue(async()=>{
      await this.clearReminder(true);
      try{
        const snap=await this.repo.read();
        if(snap.state.reminder.enabled){snap.state.reminder.enabled=false;await this.repo.commit(snap,{},[]);this.port.invalidate();}
      }catch{this.reminderProblem=true;}
    });
  }
  reminderClicked():Promise<void>{
    return this.queue(async()=>{
      try{
        const snap=await this.repo.read();
        if(snap.state.reminder.enabled&&snap.state.status==='on'&&await this.port.permit()&&await this.reminderAllowed())await this.openPage('receipt');
        await this.reminder?.clear();
      }catch{this.reminderProblem=true;}
    });
  }
  private async fault(){
    const changed=!this.blocked;
    this.blocked=true;this.fence++;this.reminderFence++;this.activity='checking';
    await Promise.allSettled([this.port.latch(false),this.port.alarms(false,true),this.clearReminder(true)]);
    if(changed)this.port.invalidate();
  }
  private async dates(snap:Snapshot,at:number,end:number,extra:string[]=[]){
    const {state}=snap;
    const dates=[dateAt(at,state.zone),dateAt(end,state.zone),...extra];
    if(state.cursor)dates.push(state.cursor.date);
    return this.repo.days(snap,dates);
  }
  private async reconcileWithRetry(signal:Signal):Promise<Activity|null>{
    try{return await this.reconcile(signal);}catch(error){
      if(signal.fence!==this.fence)return null;
      if(error instanceof StaleRevision)return this.reconcile(this.capture({kind:'refresh'}));
      if(error instanceof DOMException&&error.name==='QuotaExceededError'){
        const snap=await this.repo.read();
        const now=this.port.now(),today=dateAt(now,snap.state.zone);
        const days=await this.dates(snap,now,now);
        stop(snap.state,days);this.activity='checking';
        const removed=await this.repo.maintain(snap,today);
        for(const d of Object.keys(days))if(d<addDates(today,1-snap.state.retention))delete days[d];
        await this.repo.commit(snap,days,removed,()=>signal.fence===this.fence);
        return this.reconcile(this.capture({kind:'refresh'}));
      }
      throw error;
    }
  }
  private async reconcile(signal:Signal):Promise<Activity|null>{
    await this.trusted();
    const snap=await this.repo.read(),state=snap.state;
    const now=this.port.now();
    if(now<state.watermark)throw new ClockRollback('Clock rollback');
    const today=dateAt(now,state.zone);
    const removed=await this.repo.maintain(snap,today);
    if(removed.length)state.generation++;
    const permit=await this.port.permit();
    const enabled=!this.blocked&&permit&&state.status==='on';
    await this.port.alarms(enabled,Object.keys(state.refs).length+Object.keys(state.summaryRefs).length+Object.keys(snap.pending??{}).length>0);
    if(!enabled){
      await this.clearReminder();
      if(removed.length||Object.keys(snap.pending??{}).length){await this.repo.commit(snap,{},removed);this.port.invalidate();}
      if(permit&&state.status!=='on')await this.port.latch(false);
      return null;
    }
    if(signal.fence!==this.fence)return null;
    this.port.threshold(state.idle);
    const nonce=await this.port.nonce();
    const days=await this.dates(snap,signal.at,now);
    if(signal.life){
      const life=signal.life;
      const regular=await this.regularTab(life);
      signal.hint={kind:'life',event:life.event,tab:life.tab,regular};
    }
    // Signal time is captured before storage and browser reads. Overtaken reads are discarded.
    const sample:Sample|null=signal.forceIdle==='locked'?{candidate:null,idle:'locked',reason:'locked'}:
      signal.forceBlur?{candidate:null,idle:'active',reason:'no-focus'}:await this.port.sample(state.idle).catch(()=>null);
    const end=this.port.now();
    if(signal.fence!==this.fence||this.blocked||!await this.port.permit())return null;
    const raced=signal.sequence!==this.sequence||!sample||sample.reason==='checking'||signal.hint.kind==='uncertain'||end-signal.at>2000||end<signal.at;
    let activity=this.activity;
    if(end<state.watermark)throw new ClockRollback('Clock rollback');
    if(signal.at<(state.cursor?.end??0)){
      if(state.nonce===nonce&&end-signal.at<=180000)count(state,days,{at:signal.at,end:signal.at,candidate:null,idle:'locked',hint:signal.hint,nonce});
    }else if(raced){
      if(signal.hint.kind==='life'&&signal.hint.regular){
        // Anonymous lifecycle counts remain independent of the failed foreground read.
        if(state.nonce===nonce)count(state,days,{at:signal.at,end:signal.at,candidate:null,idle:'locked',hint:signal.hint,nonce});
      }
      observe(state,days,{at:Math.max(signal.at,state.cursor?.end??0),end,candidate:null,idle:'locked',hint:{kind:'uncertain'},nonce});
      activity='checking';
    }else{
      const endDate=dateAt(end,state.zone);
      if(!days[endDate]&&state.refs[endDate])Object.assign(days,await this.repo.days(snap,[endDate]));
      observe(state,days,{at:signal.at,end,candidate:sample.candidate,idle:sample.idle,hint:signal.hint,nonce});
      activity=sample.idle==='locked'?'locked':sample.candidate===null?sample.reason:
        state.exclusions.includes(sample.candidate.site)?'excluded':
        state.cursor?.mode==='active'?'active':state.cursor?.mode==='audio'?'audio':
        sample.idle==='idle'?'idle':'checking';
    }
    if(signal.fence!==this.fence||this.blocked)return null;
    for(const date of Object.keys(days))if(date<addDates(today,1-snap.state.retention))delete days[date];
    const committed=await this.repo.commit(snap,days,removed,()=>signal.fence===this.fence&&!this.blocked);
    if(!committed||signal.fence!==this.fence)return null;
    this.activity=activity;
    // Repair an enabled reminder on worker load and at most once per minute of normal sampling.
    if(state.reminder.enabled&&(this.lastReminderSync===null||end-this.lastReminderSync>=60000||end<this.lastReminderSync))await this.syncReminder(state,true);
    if(removed.length)this.port.invalidate();
    this.failedReads=sample?0:this.failedReads+1;
    if(this.failedReads>=3)throw Error('Observation failed');
    return activity;
  }
  command(command:Command):Promise<Response>{
    const stops=command.kind==='pause'||command.kind==='reset';
    const changes=stops||['start','resume','exclude','include','estimate','delete','retention','archive','preferences'].includes(command.kind);
    if(changes){this.fence++;this.sequence++;this.activity='checking';this.port.invalidate();}
    if(command.kind==='reminder'||stops||command.kind==='delete')this.reminderFence++;
    const reminderFence=this.reminderFence;
    // Begin the independent durable stop immediately, even if a sample is in flight.
    const latch=stops?this.port.latch(false).then(()=>true,()=>false):null;
    const fence=this.fence;
    return this.queue(async()=>{
      try{
        if(command.kind==='reset'){
          await latch;
          await this.repo.reset();
          await this.port.latch(false);
          await this.port.alarms(false,false);
          await this.clearReminder(true);
          await this.reminder?.revoke().catch(()=>{});
          this.blocked=false;this.port.invalidate();
          return {ok:true,report:await this.report()};
        }
        if(command.kind==='reminder'){
          if(!this.reminder)return {ok:false,error:'reminder-failed'};
          const snap=await this.repo.read(),state=snap.state;
          if(!state.consent||reminderFence!==this.reminderFence)return {ok:false,error:'invalid'};
          if(command.enabled&&!await this.reminderAllowed())return {ok:false,error:'reminder-permission'};
          state.reminder={...state.reminder,enabled:command.enabled,minute:command.minute};
          if(!await this.repo.commit(snap,{},[],()=>reminderFence===this.reminderFence))return {ok:false,error:'reminder-failed'};
          if(command.enabled)await this.syncReminder(state,state.status==='on'&&!this.blocked&&await this.port.permit());
          else{await this.clearReminder(true);await this.reminder.revoke().catch(()=>{});}
          this.port.invalidate();
          return {ok:true,report:await this.report()};
        }
        if(command.kind==='open'){await this.openPage(command.page);return {ok:true};}
        if(command.kind==='read'){
          const signal=this.capture({kind:'refresh'});
          const activity=await this.reconcileWithRetry(signal);
          // Give transient focus changes one fresh, foreground-verified observation.
          // The prior uncertain interval stays discarded; this never replays it.
          if((activity==='checking'||activity==='no-focus')&&signal.fence===this.fence)
            await this.reconcileWithRetry(this.capture({kind:'refresh'}));
          return {ok:true,report:await this.report(command.date,command.week)};
        }
        if(command.kind==='export'){
          const report=await this.report(command.date,command.week);
          if(fence!==this.fence||report.status==='off'||report.generation!==command.generation)return {ok:false,error:'stale'};
          const days=report.periodDays;
          const ms=days.reduce((n,d)=>n+total(d),0);
          if(!ms)return {ok:false,error:'stale'};
          const end=command.week?addDates(command.date,6):undefined;
          const character=command.includeCharacter?personality(foldPeriod(command.week?'week':'day',command.date,report.today,days,null,report.zone))?.id:undefined;
          const expected=command.week?Array.from({length:7},(_,i)=>addDates(command.date,i)).filter(d=>d<=report.today).length:1;
          return {ok:true,numbers:{date:command.date,end,...(character?{character}:{}),cutoff:Math.max(...days.map(d=>d.cutoff)),
            partial:days.length<expected||days.some(d=>d.partial||d.date<report.today&&!d.coverage.every(Boolean)),total:ms,
            opens:days.reduce((n,d)=>n+d.opens,0),closes:days.reduce((n,d)=>n+d.closes,0),
            siteCount:new Set(days.flatMap(d=>Object.keys(d.sites))).size,visits:days.reduce((n,d)=>n+Object.values(d.sites).reduce((v,s)=>v+s.visits,0),0),longest:Math.max(...days.map(d=>d.longest))}};
        }
        const snap=await this.repo.read(),state=snap.state,now=this.port.now();
        if(now<state.watermark&&command.kind!=='pause')return {ok:false,error:'clock'};
        const days=await this.dates(snap,now,now);
        const removed=await this.repo.maintain(snap,dateAt(now,state.zone));
        if(command.kind==='pause'){
          const first=await latch;
          stop(state,days);
          if(state.consent)state.status='paused';
          for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          if(state.consent||Object.keys(state.refs).length)await this.repo.commit(snap,days,removed);
          const second=await this.port.latch(false).then(()=>true,()=>false);
          await this.port.alarms(false,Object.keys(state.refs).length+Object.keys(state.summaryRefs).length+Object.keys(snap.pending??{}).length>0);
          await this.clearReminder(true);
          this.blocked=!(first||second);
          if(this.blocked)return {ok:false,error:'stop-failed'};
          if(fence===this.fence)this.fence++;
        } else if(command.kind==='start'||command.kind==='resume'){
          if(fence!==this.fence||command.kind==='start'&&state.status!=='off'||command.kind==='resume'&&state.consent!==1)return {ok:false,error:'invalid'};
          await this.port.latch(false);
          stop(state,days);
          if(command.kind==='start'){
            const keys=command.exclusions.map(exclusionKey);
            if(keys.some(k=>!k))return {ok:false,error:'invalid'};
            state.zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
            state.consent=1;state.idle=command.idle;state.audio=command.audio;state.voice='funny';state.siteHumor=true;
            state.exclusions=[...new Set(keys as string[])];
            state.retention=command.retention??90;
            state.archiveStart=command.archive?addDates(dateAt(now,state.zone),1):null;
          }
          state.status='on';state.nonce=await this.port.nonce();state.watermark=now;
          for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          await this.repo.commit(snap,days,removed);
          if(fence!==this.fence)return {ok:false,error:'interrupted'};
          await this.port.latch(true);
          if(fence!==this.fence){await this.port.latch(false);return {ok:false,error:'interrupted'};}
          this.fence++;
          this.blocked=false;this.failedReads=0;
          await this.reconcile(this.capture({kind:'refresh'}));
        }else{
          if(!state.consent)return {ok:false,error:'invalid'};
          if(command.kind==='retention'){
            state.retention=command.days;
            removed.push(...await this.repo.maintain(snap,dateAt(now,state.zone)));
            state.generation++;
          }else if(command.kind==='archive'){
            if(command.enabled){state.archiveStart??=addDates(dateAt(now,state.zone),1);}
            else{removed.push(...Object.values(state.summaryRefs));state.summaryRefs={};state.archiveStart=null;snap.pending={};}
            state.generation++;
          }else if(command.kind==='preferences'){
            state.theme=command.theme;state.voice=command.voice;state.siteHumor=command.siteHumor;state.generation++;
          }else if(command.kind==='delete'){
            const id=state.refs[command.date];
            if(id)removed.push(id);
            delete state.refs[command.date];delete days[command.date];
            const summaryId=state.summaryRefs[command.date];if(summaryId)removed.push(summaryId);
            delete state.summaryRefs[command.date];if(snap.pending)delete snap.pending[command.date];
            stop(state,days);
            delete days[command.date];
            if(command.date===dateAt(now,state.zone))await this.reminder?.clear().catch(()=>{});
          }else{
            if(command.kind==='exclude'||command.kind==='include'){
              const key=exclusionKey(command.key);
              if(!key||key!==command.key)return {ok:false,error:'invalid'};
              if(command.kind==='exclude'){
                if(state.exclusions.length>=500)return {ok:false,error:'invalid'};
                state.exclusions=[...new Set([...state.exclusions,key])];
              }else state.exclusions=state.exclusions.filter(k=>k!==key);
            }else if(command.kind==='estimate'){
              state.idle=command.idle;state.audio=command.audio;
            }
            stop(state,days);state.version++;
          }
          for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          await this.repo.commit(snap,days,removed);
          if(fence===this.fence){
            this.fence++;
            if(state.status==='on'&&await this.port.permit())await this.reconcile(this.capture({kind:'refresh'}));
          }
        }
        this.port.invalidate();
        return {ok:true,report:await this.report()};
      }catch(error){
        if(command.kind==='reminder'){this.reminderProblem=true;await this.clearReminder(true);return {ok:false,error:'reminder-failed'};}
        await this.fault();
        return {ok:false,error:error instanceof ClockRollback?'clock':stops?'stop-failed':'interrupted'};
      }
    });
  }
  private async report(requested?:string,week=false):Promise<Report>{
    const snap=await this.repo.read(),s=snap.state;
    const now=this.port.now();
    if(now<s.watermark)throw new ClockRollback('Clock rollback');
    const today=dateAt(now,s.zone), date=requested??today;
    const removed=await this.repo.maintain(snap,today);
    if(removed.length||Object.keys(snap.pending??{}).length){s.generation++;await this.repo.commit(snap,{},removed);this.port.invalidate();}
    const permit=await this.port.permit();
    if(this.blocked||s.status==='on'&&!permit)throw Error('Tracking interrupted');
    const start=week?addDates(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7)):date;
    const current=Array.from({length:week?7:1},(_,i)=>addDates(start,i));
    const previous=current.map(d=>addDates(d,week?-7:-1));
    const recapStart=addDates(today,-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7)-7);
    const recapDates=Array.from({length:7},(_,i)=>addDates(recapStart,i));
    const day=await this.repo.days(snap,[...current,...previous,date,addDates(date,-1),...recapDates]);
    const d=day[date]??null,y=day[addDates(date,-1)];
    return {status:s.status,zone:s.zone,idle:s.idle,audio:s.audio,exclusions:s.exclusions,
      today,dates:Object.keys(s.refs).sort().reverse(),day:d,retention:s.retention,archiveStart:s.archiveStart,archiveDates:Object.keys(s.summaryRefs).sort().reverse(),theme:s.theme,voice:s.voice,siteHumor:s.siteHumor,periodDays:current.flatMap(d=>day[d]?[day[d]]:[]),previousDays:previous.flatMap(d=>day[d]?[day[d]]:[]),cutoff:quarterAt(now,s.zone),recapReady:recapDates.filter(d=>day[d]&&total(day[d]!)>0).length>=3,revision:snap.revision,generation:s.generation,
      comparison:d&&y?compare(d,y,date===today?quarterAt(now,s.zone):96,s.zone):null,
      reminderEnabled:s.reminder.enabled,reminderMinute:s.reminder.minute,reminderAvailable:s.reminder.enabled&&!this.reminderProblem&&await this.reminderAllowed(),
      activity:s.status==='on'?this.activity:null};
  }
}
