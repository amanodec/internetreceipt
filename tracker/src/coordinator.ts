import { civilBounds } from './core';
import { answer, arbitrate, clearVisits, deadline, decision, edit, hasGentle, rollover, MINUTE } from './policy';
import {
  acknowledgeFocusCompletion,
  cancelFocus,
  deleteFocusDate,
  dismissFocusSlip,
  excludeFromFocus,
  finishFocus,
  focusAllowsSite,
  focusBadgeView,
  focusElapsedAt,
  focusRemainingAt,
  pauseFocus,
  reconcileFocus,
  resumeFocus,
  startBreak,
  startFocus,
  stopAttributionOnTrackingPause,
} from './focus';
import type { GuardPort } from './guard';
import type { FocusBadge, ToolbarBadge } from './badge';
import { foldPeriod, personality } from './period';
import { addDates, compare, count, dateAt, observe, quarterAt, stop, total, type Days, type Hint, type Idle, type State } from './core';
import type { BrowserPort, Sample } from './browser';
import { Repository, StaleRevision } from './repository';
import { exclusionKey } from './site';
import { REPORT_PROTOCOL, type Activity, type Command, type FocusReport, type Report, type Response } from './protocol';
import { nextReminder, reminderAt, REMINDER_LATE_LIMIT, type ReminderPort } from './reminder';

class GuardCommitError extends Error {}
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
  private alertFence=0;
  private reminderCleared=false;
  private reminderProblem=false;
  private lastReminderSync:number|null=null;
  // Non-sensitive, volatile explanation of the most recent committed observation.
  private activity:Activity='checking';
  private load:Promise<void>|null=null;
  constructor(private repo:Repository,private port:BrowserPort,
    private regularTab:(life:Life)=>Promise<boolean> = async()=>false,
    private openPage:(page?:'settings'|'overview'|'receipt'|'weekly'|'reminder'|'focus')=>Promise<void> = async()=>{},private reminder?:ReminderPort,private guard?:GuardPort,private badge?:ToolbarBadge,private focusBadge?:FocusBadge){}
  private guardFailures=0;
  private targetEpoch=0;
  private boundSource?:number;
  private wake:number|null|undefined;
  private mayHaveHelpers=true;
  private badgeRecovery:ReturnType<typeof setTimeout>|undefined;
  private badgeRecoveryEpoch=0;
  private blurClear:ReturnType<typeof setTimeout>|undefined;
  private blurEpoch=0;
  private blurSettled=false;
  private popupPorts=0;
  private postPopupGrace=false;
  private focusTimer:ReturnType<typeof setTimeout>|undefined;
  private cancelFocusTimer(){
    clearTimeout(this.focusTimer);this.focusTimer=undefined;
  }
  private syncFocusTimer(state:State){
    this.cancelFocusTimer();
    const fs=state.focus.session;
    if(state.consent!==1||this.blocked||!fs||fs.paused||fs.deadline===null)return;
    const deadlineAt=fs.deadline,delay=deadlineAt-this.port.now();
    if(delay>90_000)return;
    this.focusTimer=setTimeout(()=>{
      this.focusTimer=undefined;
      if(!this.blocked&&this.port.now()>=deadlineAt)void this.deadlineAlarm(this.port.now());
    },Math.max(1,delay));
  }
  private cancelBadgeRecovery(){
    this.badgeRecoveryEpoch++;clearTimeout(this.badgeRecovery);this.badgeRecovery=undefined;
  }
  private cancelBlurGrace(){
    this.blurEpoch++;clearTimeout(this.blurClear);this.blurClear=undefined;
  }
  private armBlurGrace(){
    if(this.blurClear||this.blurSettled||this.popupPorts>0)return;
    const epoch=++this.blurEpoch,fence=this.fence;
    this.blurClear=setTimeout(()=>{
      this.blurClear=undefined;
      if(epoch!==this.blurEpoch||fence!==this.fence||this.blocked||this.popupPorts>0||this.postPopupGrace)return;
      this.blurSettled=true;
      void this.badge?.clear();
    },220);
  }
  popupOpened(){
    this.popupPorts++;
    this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;
    this.cancelBadgeRecovery();
    this.badge?.hold();
  }
  popupClosed(fromPort=true){
    this.popupPorts=fromPort?Math.max(0,this.popupPorts-1):0;
    if(this.popupPorts===0){
      if(!this.blocked){this.postPopupGrace=true;this.badge?.hold();}
      this.recoverBadge();
    }
  }
  holdNoFocus(){
    if(this.blocked)return false;
    if(this.popupPorts>0||this.postPopupGrace||this.blurClear!==undefined)return true;
    if(!this.blurSettled){this.armBlurGrace();return true;}
    return false;
  }
  // Toolbar popovers can close without a tab activation or a window focus event.
  // Reuse the ordinary reconciler after a short settle and at most one retry.
  recoverBadge(){
    if(!this.badge)return;
    this.cancelBadgeRecovery();
    const epoch=this.badgeRecoveryEpoch,fence=this.fence;
    const current=()=>epoch===this.badgeRecoveryEpoch&&fence===this.fence&&!this.blocked;
    const schedule=(delay:number,retry:boolean)=>{
      this.badgeRecovery=setTimeout(()=>{
        this.badgeRecovery=undefined;
        if(!current()){this.postPopupGrace=false;return;}
        void this.queue(async()=>{
          try{
            if(!current()){this.postPopupGrace=false;return;}
            if(!await this.port.permit()){this.postPopupGrace=false;this.cancelBlurGrace();void this.badge?.clear();return;}
            if(!current()){this.postPopupGrace=false;return;}
            const {state}=await this.read();
            if(!current()||state.status!=='on'||!state.features.badge||state.focus.session&&state.focus.badge){
              this.postPopupGrace=false;return;
            }
            const activity=await this.reconcileWithRetry(this.capture({kind:'refresh'}),true,retry);
            if(retry&&current()&&(activity==='checking'||activity==='no-focus'))schedule(400,false);
            else this.postPopupGrace=false;
          }catch{this.postPopupGrace=false;if(current())await this.fault();}
        });
      },delay);
    };
    schedule(120,true);
  }
  private async cancelEffects(){
    this.wake=null;this.guard?.changed();
    this.cancelFocusTimer();
    this.cancelBadgeRecovery();this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;void this.badge?.clear();
    await this.guard?.schedule(null);
    await this.reminder?.gentle?.(false).catch(()=>{});
  }
  private retained(state:State,snap:Snapshot){
    return Object.keys(state.refs).length+Object.keys(state.summaryRefs).length+Object.keys(snap.pending??{}).length>0||!!snap.recovery||!!state.focus.session||!!state.focus.slip||!!state.focus.completion;
  }
  private async syncToolbarIndicator(state?:State){
    if(!this.reminder)return;
    const reminderDue=!!state&&state.status==='on'&&!this.blocked&&state.reminder.enabled&&state.features.reminderPending!==null;
    const completion=state&&state.consent===1&&!this.blocked&&state.focus.session===null?state.focus.completion:null;
    const focusDue=completion!==null;
    const show=reminderDue||focusDue;
    let title='InternetReceipt';
    if(reminderDue&&focusDue){
      title=completion.phase==='break'?'InternetReceipt · Break complete & daily receipt ready':'InternetReceipt · Focus & daily receipt ready';
    }else if(reminderDue){
      title='InternetReceipt · Daily receipt ready';
    }else if(focusDue){
      title=completion.phase==='break'?'InternetReceipt · Break complete':'InternetReceipt · Focus complete';
    }
    try{await this.reminder.indicator(show,title);}catch{}
  }
  private prepareFocusCompletion(state:State,outcome:{completed:'focus'|'break'|null;delayed:boolean},restarted:boolean,activity:Activity|null){
    const c=state.focus.completion;
    if(!c)return false;
    let dirty=!!outcome.completed;
    if(restarted&&(!c.delayed||!c.popupAttempted||c.chimePending)){
      c.delayed=true;c.popupAttempted=true;c.chimePending=false;
      if(c.phase==='focus'&&state.focus.slip?.id===c.id)state.focus.slip.delayed=true;
      dirty=true;
    }
    if((c.delayed||activity==='locked')&&c.chimePending){
      c.chimePending=false;dirty=true;
    }
    return dirty;
  }
  private claimFocusPopup(state:State,activity:Activity|null){
    const c=state.focus.completion;
    if(!c||c.popupAttempted)return false;
    const shouldOpen=!c.delayed&&state.focus.autoOpen&&!state.features.pending&&this.popupPorts===0&&activity!=='locked'&&!!this.reminder;
    c.popupAttempted=true;
    return shouldOpen;
  }
  private syncFocusBadge(state:State){
    if(state.consent===1&&state.focus.session&&state.focus.badge){
      this.cancelBadgeRecovery();this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;
      void this.badge?.clear();
      void this.focusBadge?.update(state.focus.session);
      return true;
    }
    void this.focusBadge?.clear();
    return false;
  }
  private async plan(state:State,days:Days){
    if(!this.guard)return;
    const f=state.features,c=state.cursor;
    const candidates:number[]=[];
    if(state.status==='on'){
      if(f.pending&&f.date)candidates.push(civilBounds(f.date,state.zone).next);
      if(c?.candidate&&c.mode!=='none'){
        const k=c.candidate.site,r=f.rules[k];
        const left=r?deadline(r,days[c.date]?.sites[k]?.ms??0):null;
        if(left!==null)candidates.push(Math.min(c.end+left,civilBounds(c.date,state.zone).next));
      }
    }
    const fs=state.focus.session;
    if(state.consent===1&&fs&&!fs.paused){
      if(fs.deadline!==null)candidates.push(fs.deadline);
      if(state.focus.badge){
        const next=focusBadgeView(fs,this.port.now()).nextBoundaryMs;
        if(next!==null)candidates.push(next);
      }
    }
    const when=candidates.length?Math.min(...candidates):null;
    if(when!==null||this.wake!==null)await this.guard.schedule(when);
    this.wake=when;
    this.syncFocusTimer(state);
  }
  deadlineAlarm(scheduled:number){
    if(scheduled>this.port.now()+1000)return;
    return this.event({kind:'refresh'});
  }
  gentleClicked(){
    return this.queue(async()=>{
      const {state}=await this.read();
      if(state.features.alerts&&state.status==='on'&&await this.port.permit()&&await this.gentleAllowed())await this.openPage('overview');
      await this.reminder?.gentle?.(false);
    }).catch(()=>{});
  }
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
  event(hint:Hint,forceIdle?:Idle,forceBlur?:boolean,life?:Life,invalidTab?:number){
    if(hint.kind==='activate'||hint.kind==='focus'||hint.kind==='uncertain'||invalidTab!==undefined&&invalidTab===this.boundSource||forceIdle)this.targetEpoch++;
    if(forceIdle==='locked'){
      this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=true;void this.badge?.clear();
    }else if(hint.kind==='activate'&&hint.tab!==this.badge?.tab||hint.kind==='tab'&&life?.event==='close'&&hint.tab===this.badge?.tab){
      this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;void this.badge?.clear();
    }else if(forceBlur){
      this.badge?.hold();
      if(this.popupPorts===0&&!this.postPopupGrace&&!this.blurSettled)this.armBlurGrace();
    }else if(hint.kind==='focus'||hint.kind==='uncertain'||hint.kind==='idle'||forceIdle){
      this.badge?.hold();
    }
    const signal=this.capture(hint,forceIdle,forceBlur,life);
    return this.queue(async()=>{
      try{
        if(forceIdle==='locked'||this.mayHaveHelpers&&(invalidTab!==undefined||hint.kind==='uncertain'||hint.kind==='activate'||hint.kind==='focus')){
          const snap=await this.read(),f=snap.state.features,b=f.pending;
          this.mayHaveHelpers=!!b||!!Object.keys(f.helpers).length;
          let dirty=false;
          if(b&&(invalidTab===b.source||life?.event==='close'&&invalidTab===f.helpers[b.window]||hint.kind==='uncertain'||hint.kind==='focus'||forceIdle==='locked'||
            hint.kind==='activate'&&(hint.window!==b.window||hint.tab!==f.helpers[b.window]))){
            f.pending=null;dirty=true;this.guard?.changed();
          }
          if(forceIdle==='locked'){clearVisits(f);dirty=snap.state.status==='on';}
          if(invalidTab!==undefined)for(const [w,t] of Object.entries(f.helpers))if(t===invalidTab&&life?.event==='close'){signal.life=undefined;delete f.helpers[w];dirty=true;}
          if(dirty)await this.repo.commit(snap,{},[]);
        }
        await this.reconcileWithRetry(signal);
      }catch{await this.fault();}
    });
  }
  maintenance(){
    return this.queue(async()=>{
      try{
        const snap=await this.read();
        const now=this.port.now();
        if(now<snap.state.watermark)throw new ClockRollback('Clock rollback');
        if(snap.state.focus.session&&now<snap.state.focus.session.watermark)throw new ClockRollback('Clock rollback');
        const removed=await this.repo.maintain(snap,dateAt(now,snap.state.zone),now);
        const nonce=snap.state.consent===1?await this.port.nonce():snap.state.nonce;
        const restarted=snap.state.consent===1&&snap.state.nonce!==nonce;
        if(restarted)snap.state.nonce=nonce;
        const beforeDates=snap.state.focus.session?.dates.length??0;
        const focusOut=snap.state.consent===1?reconcileFocus(snap.state.focus,now,snap.state.zone):{completed:null,delayed:false};
        const focusPrep=this.prepareFocusCompletion(snap.state,focusOut,restarted,null);
        const shouldOpenFocusPopup=this.claimFocusPopup(snap.state,null);
        const focusChanged=!!focusOut.completed||focusPrep||shouldOpenFocusPopup||(snap.state.focus.session?.dates.length??0)!==beforeDates;
        if(removed.length||focusChanged||restarted||Object.keys(snap.pending??{}).length){snap.state.generation++;await this.repo.commit(snap,{},removed);this.port.invalidate();}
        const enabled=!this.blocked&&snap.state.status==='on'&&await this.port.permit();
        await this.port.alarms(enabled,this.retained(snap.state,snap));
        this.syncFocusBadge(snap.state);
        await this.plan(snap.state,{}).catch(()=>{});
        await this.syncReminder(snap.state,enabled);
        await this.syncToolbarIndicator(snap.state);
        if(shouldOpenFocusPopup&&this.reminder&&!this.blocked){
          const epoch=this.targetEpoch;
          await this.reminder.openPopup(snap.state.idle,()=>!this.blocked&&epoch===this.targetEpoch).catch(()=>{});
        }
      }catch{await this.fault();}
    });
  }
  private async clearReminder(force=false,state?:State){
    if(!this.reminder)return;
    if(!this.reminderCleared||force){
      try{
        await this.reminder.schedule(null);
        this.reminderCleared=true;this.lastReminderSync=null;
      }catch{this.reminderProblem=true;}
    }
    await this.syncToolbarIndicator(state);
  }
  private async gentleAllowed(){
    try{return !!this.reminder&&await this.reminder.allowed();}catch{return false;}
  }
  private async syncReminder(state:State,tracking:boolean){
    if(!this.reminder)return;
    if(!state.reminder.enabled||!tracking){await this.clearReminder(false,state);return;}
    try{
      const now=this.port.now(),today=dateAt(now,state.zone),plan=state.reminder;
      const due=reminderAt(today,plan.minute,state.zone);
      const preserve=due!==null&&plan.lastDate!==today&&now>=due&&now-due<=REMINDER_LATE_LIMIT?due:undefined;
      this.reminderCleared=false;
      await this.reminder.schedule(nextReminder(now,state.zone,plan.minute,plan.lastDate),preserve);
      await this.syncToolbarIndicator(state);
      this.reminderProblem=false;this.lastReminderSync=now;
    }catch{this.reminderProblem=true;}
  }
  reminderAlarm(scheduledTime:number):Promise<void>{
    const reminderFence=this.reminderFence;
    const current=()=>reminderFence===this.reminderFence&&!this.blocked;
    return this.queue(async()=>{
      try{
        if(!this.reminder||!current())return;
        const snap=await this.read(),state=snap.state,plan=state.reminder;
        const now=this.port.now(),today=dateAt(now,state.zone);
        const tracking=state.status==='on'&&await this.port.permit();
        if(!tracking||!plan.enabled){await this.clearReminder(true);return;}
        // A stale alarm, sleep gap, changed time or duplicate cannot disclose a receipt.
        if(now>=state.watermark&&scheduledTime===reminderAt(today,plan.minute,state.zone)&&now>=scheduledTime&&now-scheduledTime<=REMINDER_LATE_LIMIT&&plan.lastDate!==today&&current()){
          const day=(await this.repo.days(snap,[today]))[today];
          plan.lastDate=today;
          const ready=!!day&&total(day)>0;
          if(ready)state.features.reminderPending=today;
          // Persist the daily attempt and the indicator before any popup effect.
          if(!await this.repo.commit(snap,{},[],current)||!current())return;
          await this.syncReminder(state,tracking);
          if(ready&&current()){
            this.port.reminderChanged?.();
            const epoch=this.targetEpoch;
            if(!state.features.pending&&await this.port.permit()&&current())
              await this.reminder.openPopup(state.idle,()=>current()&&epoch===this.targetEpoch&&dateAt(this.port.now(),state.zone)===today).catch(()=>{});
          }
        }else if(current())await this.syncReminder(state,tracking);
      }catch{this.reminderProblem=true;await this.clearReminder(true);}
    });
  }
  gentlePermissionLost():Promise<void>{
    this.alertFence++;
    return this.queue(async()=>{
      await this.reminder?.gentle?.(false).catch(()=>{});
      try{
        const snap=await this.read();
        if(snap.state.features.alerts){snap.state.features.alerts=false;await this.repo.commit(snap,{},[]);this.port.invalidate();}
      }catch{await this.fault();}
    });
  }
  private async read():Promise<Snapshot>{
    const snap=await this.repo.read(),f=snap.state.features;
    // A migrated profile may restart between the sealed upgrade and effect cleanup.
    // Keep the flag until the obsolete notice and unused grant have been retired.
    if(f.legacyReminderCleanup&&this.reminder){
      try{
        await this.reminder.clearLegacy?.();
        if(!f.alerts)await this.reminder.revoke();
        f.legacyReminderCleanup=false;
        await this.repo.commit(snap,{},[]);
      }catch{f.legacyReminderCleanup=true;}
    }
    return snap;
  }
  private async fault(){
    const changed=!this.blocked;
    this.blocked=true;this.fence++;this.reminderFence++;this.alertFence++;this.activity='checking';
    await Promise.allSettled([this.port.latch(false),this.port.alarms(false,true),this.cancelEffects(),this.clearReminder(true)]);
    if(changed)this.port.invalidate();
  }
  private async dates(snap:Snapshot,at:number,end:number,extra:string[]=[]){
    const {state}=snap;
    const dates=[dateAt(at,state.zone),dateAt(end,state.zone),...extra];
    if(state.cursor)dates.push(state.cursor.date);
    return this.repo.days(snap,dates);
  }
  private async reconcileWithRetry(signal:Signal,recoveringBadge=false,recoveryRetry=false):Promise<Activity|null>{
    try{return await this.reconcile(signal,recoveringBadge,recoveryRetry);}catch(error){
      if(signal.fence!==this.fence)return null;
      if(error instanceof StaleRevision)return this.reconcile(this.capture({kind:'refresh'}),recoveringBadge,recoveryRetry);
      if(error instanceof DOMException&&error.name==='QuotaExceededError'){
        const snap=await this.read();
        const now=this.port.now(),today=dateAt(now,snap.state.zone);
        const days=await this.dates(snap,now,now);
        stop(snap.state,days);this.activity='checking';
        const removed=await this.repo.maintain(snap,today);
        for(const d of Object.keys(days))if(d<addDates(today,1-snap.state.retention))delete days[d];
        await this.repo.commit(snap,days,removed,()=>signal.fence===this.fence);
        return this.reconcile(this.capture({kind:'refresh'}),recoveringBadge,recoveryRetry);
      }
      throw error;
    }
  }
  private async reconcile(signal:Signal,recoveringBadge=false,recoveryRetry=false):Promise<Activity|null>{
    await this.trusted();
    const snap=await this.read(),state=snap.state;
    this.mayHaveHelpers=!!state.features.pending||!!Object.keys(state.features.helpers).length;
    const now=this.port.now();
    if(now<state.watermark)throw new ClockRollback('Clock rollback');
    if(state.focus.session&&now<state.focus.session.watermark)throw new ClockRollback('Clock rollback');
    const today=dateAt(now,state.zone);
    const removed=await this.repo.maintain(snap,today,now);
    if(removed.length)state.generation++;
    const permit=await this.port.permit();
    const enabled=!this.blocked&&permit&&state.status==='on';
    if(!enabled){
      this.cancelBadgeRecovery();this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;void this.badge?.clear();
      const nonce=!this.blocked&&state.consent===1?await this.port.nonce():state.nonce;
      const restarted=!this.blocked&&state.consent===1&&state.nonce!==nonce;
      if(restarted)state.nonce=nonce;
      const beforeDates=state.focus.session?.dates.length??0;
      const focusOut=!this.blocked&&state.consent===1&&state.status==='paused'?reconcileFocus(state.focus,now,state.zone):{completed:null,delayed:false};
      const focusPrep=this.prepareFocusCompletion(state,focusOut,restarted,null);
      const shouldOpenFocusPopup=!this.blocked&&state.consent===1&&state.status==='paused'&&this.claimFocusPopup(state,null);
      const focusChanged=!!focusOut.completed||focusPrep||shouldOpenFocusPopup||(state.focus.session?.dates.length??0)!==beforeDates;
      // An interrupted update or a durable stop may leave the authenticated
      // control marked on after the independent permit has already been closed.
      // Reconcile to paused only with readable state and an unchanged stop fence.
      if(!permit&&state.status==='on'&&signal.fence===this.fence){
        const days=await this.dates(snap,now,now);
        stop(state,days);clearVisits(state.features);state.features.reminderPending=null;state.status='paused';
        stopAttributionOnTrackingPause(state.focus,now,state.zone);
        const stoppedFocus=reconcileFocus(state.focus,now,state.zone);
        this.prepareFocusCompletion(state,stoppedFocus,restarted,null);
        const openAfterStop=this.claimFocusPopup(state,null);
        for(const date of Object.keys(days))if(date<addDates(today,1-state.retention))delete days[date];
        if(await this.repo.commit(snap,days,removed,()=>signal.fence===this.fence)){
          this.blocked=false;this.port.invalidate();
        }
        await this.clearReminder(false,state);
        await this.port.alarms(false,this.retained(state,snap));
        this.syncFocusBadge(state);
        await this.plan(state,{}).catch(()=>{});
        if(openAfterStop&&this.reminder&&!this.blocked&&signal.fence===this.fence){
          const epoch=this.targetEpoch;
          await this.reminder.openPopup(state.idle,()=>!this.blocked&&signal.fence===this.fence&&epoch===this.targetEpoch).catch(()=>{});
        }
        return null;
      }
      if(this.wake!==null&&!(state.consent===1&&state.status==='paused'&&state.focus.session&&!state.focus.session.paused))await this.cancelEffects();
      if(removed.length||focusChanged||restarted||Object.keys(snap.pending??{}).length){if(focusChanged)state.generation++;await this.repo.commit(snap,{},removed);this.port.invalidate();}
      await this.clearReminder(false,state);
      await this.port.alarms(false,this.retained(state,snap));
      if(!this.blocked&&state.consent===1&&state.status==='paused'){
        this.syncFocusBadge(state);
        await this.plan(state,{}).catch(()=>{});
        if(shouldOpenFocusPopup&&this.reminder&&signal.fence===this.fence){
          const epoch=this.targetEpoch;
          await this.reminder.openPopup(state.idle,()=>!this.blocked&&signal.fence===this.fence&&epoch===this.targetEpoch).catch(()=>{});
        }
      }else void this.focusBadge?.clear();
      if(permit&&state.status!=='on')await this.port.latch(false);
      return null;
    }
    if(signal.fence!==this.fence)return null;
    this.port.threshold(state.idle);
    const nonce=await this.port.nonce(),newSession=state.nonce!==nonce;
    const days=await this.dates(snap,signal.at,now);
    if(signal.life){
      const life=signal.life;
      const regular=!(state.nonce===nonce&&Object.values(state.features.helpers).includes(life.tab))&&await this.regularTab(life);
      signal.hint={kind:'life',event:life.event,tab:life.tab,regular};
    }
    // Signal time is captured before storage and browser reads. Overtaken reads are discarded.
    const sample:Sample|null=signal.forceIdle==='locked'?{candidate:null,idle:'locked',reason:'locked'}:
      signal.forceBlur?{candidate:null,idle:'active',reason:'no-focus'}:await this.port.sample(state.idle).catch(()=>null);
    const end=this.port.now();
    const priorPending=state.features.pending;
    if(signal.fence!==this.fence||this.blocked||!await this.port.permit())return null;
    const raced=signal.sequence!==this.sequence||!sample||sample.reason==='checking'||signal.hint.kind==='uncertain'||end-signal.at>2000||end<signal.at;
    let activity=this.activity;
    if(end<state.watermark)throw new ClockRollback('Clock rollback');
    const obsolete=signal.at<(state.cursor?.end??0);
    if(obsolete){
      if(recoveringBadge)activity='checking';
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
    const focusOutcome=reconcileFocus(state.focus,end,state.zone);
    if(focusOutcome.completed)state.generation++;
    const f=state.features,epoch=this.targetEpoch,previous=f.pending;
    if(newSession&&f.date===today){
      for(const [key,r] of Object.entries(f.rules))if(r.minutes&&r.mode==='Gentle'&&(days[today]?.sites[key]?.ms??0)>=r.limit)r.noticed=true;
    }
    const active=!raced&&sample?.idle==='active'&&!!sample.candidate&&signal.sequence===this.sequence&&state.cursor?.end===end&&state.cursor.mode==='active';
    const day=days[dateAt(end,state.zone)];
    if(active&&state.focus.session&&focusAllowsSite(state.focus.session,state.cursor!.candidate!.site))state.focus.session.lastBlockedKey=null;
    let notify=false;
    if(active)notify=arbitrate(f,day,state.cursor!.candidate,state.focus.session);
    else if(!raced&&sample?.idle==='active'&&sample.reason==='no-site'&&!f.pending)notify=arbitrate(f,day,null,state.focus.session);
    this.prepareFocusCompletion(state,focusOutcome,newSession,activity);
    const shouldOpenFocusPopup=this.claimFocusPopup(state,activity);
    const binding=active?f.pending:null;
    this.boundSource=f.pending?.source;
    this.mayHaveHelpers ||= !!f.pending;
    const committed=await this.repo.commit(snap,days,removed,()=>signal.fence===this.fence&&!this.blocked);
    if(!committed||signal.fence!==this.fence)return null;
    await this.port.alarms(true,this.retained(state,snap));
    this.activity=activity;
    const focusOwnsBadge=this.syncFocusBadge(state);
    await this.syncToolbarIndicator(state);
    if(this.badge&&!focusOwnsBadge){
      const cursor=state.cursor,candidate=cursor?.candidate;
      const latest=signal.sequence===this.sequence;
      const stable=latest&&!raced&&!obsolete&&cursor?.end===end;
      const show=f.badge&&stable&&candidate;
      const uncertain=activity==='checking'||activity==='no-focus';
      if(!f.badge||stable&&!uncertain)this.cancelBadgeRecovery();
      if(!latest){
        // Keep the current badge steady when a newer signal is already queued.
      }else if(!f.badge||sample?.idle==='locked'||activity==='excluded'||activity==='no-site'){
        this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;
        void this.badge.update(null);
      }else if(show){
        this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;
        void this.badge.update({cursor:{...cursor,candidate},zone:state.zone,idle:state.idle,used:day?.sites[candidate.site]?.ms??0});
      }else{
        const holdActive=this.popupPorts>0||this.postPopupGrace||this.blurClear!==undefined;
        const nonBlurFocus=signal.hint.kind==='focus'&&!signal.forceBlur&&!holdActive;
        const recoveryAllows=recoveringBadge?recoveryRetry:true;
        const sameDay=!state.cursor||state.cursor.date===today;
        const allowHold=!nonBlurFocus&&recoveryAllows&&sameDay;
        const holding=allowHold&&(this.popupPorts>0||this.postPopupGrace||
          activity==='no-focus'&&(this.blurClear!==undefined||!this.blurSettled&&!recoveringBadge));
        if(holding&&activity==='no-focus'&&this.popupPorts===0&&!this.postPopupGrace&&!this.blurClear)this.armBlurGrace();
        if(holding)this.badge.hold();
        else{
          this.cancelBlurGrace();this.postPopupGrace=false;
          if(activity==='no-focus')this.blurSettled=true;
          void this.badge.update(null);
        }
        if(f.badge&&!recoveringBadge&&this.popupPorts===0&&
          (raced||obsolete||activity==='checking'||!holding&&activity==='no-focus'&&signal.hint.kind!=='refresh'))this.recoverBadge();
      }
    }
    const current=()=>epoch===this.targetEpoch&&signal.fence===this.fence&&!this.blocked&&dateAt(this.port.now(),state.zone)===f.date;
    if((priorPending||previous)&&!f.pending)this.guard?.changed();
    if(notify&&current()&&await this.gentleAllowed()&&current())await this.reminder?.gentle?.(true).catch(()=>{});
    if(this.guard&&binding&&this.guardFailures<3&&current()){
      // Wait for rapid focus/URL transitions to settle. Never chase another tab.
      await new Promise(resolve=>setTimeout(resolve,80));
      if(current()){
        try{
          const id=await this.guard.prepare(binding,f);
          f.helpers[binding.window]=id;
          binding.document=await this.guard.document(binding.window,id).catch(()=>null);
          // Session helper IDs and the trusted top-level document are sealed before activation.
          await this.repo.commit(snap,{},[]).catch(()=>{throw new GuardCommitError();});
          if(!binding.document)throw Error('Helper unavailable');
          if(current()&&await this.port.permit()){
            await this.guard.show(binding,id,state.idle,current);
            this.guardFailures=0;
          }
        }catch(error){
          if(error instanceof GuardCommitError||error instanceof StaleRevision)throw error;
          this.guardFailures++;
        }
      }
    }
    await this.plan(state,days).catch(()=>{this.guardFailures++;});
    // Repair an enabled reminder on worker load and at most once per minute of normal sampling.
    if(!state.reminder.enabled||this.lastReminderSync===null||removed.length||end-this.lastReminderSync>=60000||end<this.lastReminderSync)await this.syncReminder(state,true);
    if(removed.length||focusOutcome.completed)this.port.invalidate();
    if(shouldOpenFocusPopup&&this.reminder&&current()){
      await this.reminder.openPopup(state.idle,current).catch(()=>{});
    }
    this.failedReads=sample?0:this.failedReads+1;
    if(this.failedReads>=3)throw Error('Observation failed');
    return activity;
  }
  command(command:Command,sender?:{tab:number;window:number;document:string}):Promise<Response>{
    if(command.kind==='popupClosed'){this.popupClosed(false);return Promise.resolve({ok:true});}
    const epoch=this.targetEpoch;
    const stops=command.kind==='pause'||command.kind==='reset';
    const changes=stops||['start','resume','exclude','include','estimate','delete','retention','archive','preferences','rule','badgePreference','focusPreferences'].includes(command.kind);
    if(changes){this.cancelBadgeRecovery();this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;void this.badge?.clear();this.fence++;this.sequence++;this.activity='checking';this.port.invalidate();}
    if(command.kind==='reminder'||stops||command.kind==='delete')this.reminderFence++;
    if(command.kind==='alerts'||stops)this.alertFence++;
    const reminderFence=this.reminderFence,alertFence=this.alertFence;
    // Begin the independent durable stop immediately, even if a sample is in flight.
    const latch=stops?this.port.latch(false).then(()=>true,()=>false):null;
    const fence=this.fence;
    return this.queue(async()=>{
      try{
        if(command.kind==='reset'){
          await latch;
          await this.repo.reset();
          await this.port.latch(false);
          await this.port.alarms(false,false);await this.cancelEffects();this.guardFailures=0;
          void this.focusBadge?.clear();
          await this.clearReminder(true);
          await this.reminder?.revoke();
          this.blocked=false;this.port.invalidate();
          return {ok:true,report:await this.report()};
        }
        if(command.kind==='reminder'){
          if(!this.reminder)return {ok:false,error:'reminder-failed'};
          const snap=await this.read(),state=snap.state;
          if(!state.consent||reminderFence!==this.reminderFence)return {ok:false,error:'invalid'};
          const changed=command.minute!==state.reminder.minute;
          if(!command.enabled||changed)state.features.reminderPending=null;
          // Private testing: a newly chosen future time can re-arm today's reminder.
          // Keeping the attempt date on unchanged or elapsed times rejects duplicates.
          const now=this.port.now(),due=reminderAt(dateAt(now,state.zone),command.minute,state.zone);
          const rearm=changed&&due!==null&&due>now;
          state.reminder={...state.reminder,enabled:command.enabled,minute:command.minute,lastDate:rearm?null:state.reminder.lastDate};
          if(!await this.repo.commit(snap,{},[],()=>reminderFence===this.reminderFence))return {ok:false,error:'reminder-failed'};
          if(command.enabled)await this.syncReminder(state,state.status==='on'&&!this.blocked&&await this.port.permit());
          else await this.clearReminder(true);
          this.port.invalidate();
          return {ok:true,report:await this.report()};
        }
        if(command.kind==='open'){
          const page=command.page;
          if(page==='receipt'){
            const {state}=await this.read();
            if(state.features.reminderPending&&state.status==='on'&&await this.port.permit()){
              await this.openPage('reminder');return {ok:true};
            }
          }
          await this.openPage(page);return {ok:true};
        }
        if(command.kind==='receiptViewed'){
          const snap=await this.read(),state=snap.state;
          if(!this.blocked&&state.status==='on'&&state.features.reminderPending===command.date&&await this.port.permit()){
            state.features.reminderPending=null;
            if(await this.repo.commit(snap,{},[],()=>reminderFence===this.reminderFence&&fence===this.fence)){
              await this.syncToolbarIndicator(state);
              this.port.reminderChanged?.();
            }
          }
          return {ok:true};
        }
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
        const isFocusTransition=['focusStart','focusPause','focusResume','focusFinish','focusCancel','focusBreak'].includes(command.kind);
        if(isFocusTransition&&!this.blocked&&await this.port.permit()){
          const pre=await this.read();
          if(pre.state.status==='on'&&fence===this.fence)await this.reconcile(this.capture({kind:'refresh'}));
        }
        const snap=await this.read(),state=snap.state,now=this.port.now();
        if(now<state.watermark&&command.kind!=='pause')return {ok:false,error:'clock'};
        if(state.focus.session&&now<state.focus.session.watermark&&command.kind!=='pause')return {ok:false,error:'clock'};
        const days=await this.dates(snap,now,now);
        const removed=await this.repo.maintain(snap,dateAt(now,state.zone),now);
        const f=state.features,today=dateAt(now,state.zone),day=days[today];
        const wasAlert=f.alerts;
        rollover(f,today);
        if(command.kind==='sites'){
          if(!state.consent||this.blocked||command.key&&state.exclusions.includes(command.key))return {ok:false,error:'invalid'};
          const sites=(command.key?[command.key]:Object.keys(f.rules).sort()).map(key=>{
            const r=f.rules[key];
            return {key,minutes:r?.minutes??0,ask:r?.ask??false,mode:r?.mode??'Gentle',limit:r?.limit??0,used:day?.sites[key]?.ms??0};
          });
          return {ok:true,directory:{date:today,generation:state.generation,partial:!day||day.partial,sites}};
        }
        if(command.kind==='slip'||command.kind==='answer'){
          const b=f.pending,guard=this.guard;
          const stale={ok:false,error:'stale'} as const;
          const current=()=>!this.blocked&&this.fence===fence&&epoch===this.targetEpoch&&dateAt(this.port.now(),state.zone)===today;
          reconcileFocus(state.focus,now,state.zone);
          if(!b||!guard||!sender||sender.document!==b.document||sender.window!==b.window||sender.tab!==f.helpers[b.window]||!current()||
            state.status!=='on'||!await this.port.permit()||state.nonce!==await this.port.nonce()||
            !await guard.active(sender.tab,b.window,state.idle,sender.document).catch(()=>false)||!current())return stale;
          this.boundSource=b.source;
          if(b.action==='Focus'){
            const fs=state.focus.session;
            if(!fs||fs.phase!=='focus'||fs.paused||fs.revision!==b.revision||focusAllowsSite(fs,b.key))return stale;
            if(command.kind==='slip'){
              if(fs.lastBlockedKey!==b.key){
                fs.blocks++;fs.lastBlockedKey=b.key;
                if(!await this.repo.commit(snap,days,removed,current))return stale;
                this.port.invalidate();
              }
              return {ok:true,slip:{id:b.id,key:b.key,action:'Focus',inline:b.inline,minutes:0,
                used:day?.sites[b.key]?.ms??0,limit:0,intended:0,consumed:0,grants:0,
                reset:addDates(today,1),zone:state.zone,voice:state.voice,theme:state.theme,
                focusElapsed:focusElapsedAt(fs,now),focusRemaining:focusRemainingAt(fs,now),focusMode:fs.mode}};
            }
            if(command.id!==b.id||(command.minutes!==null&&command.minutes!==0))return stale;
            f.pending=null;
            if(command.minutes===null){
              fs.lastBlockedKey=null;
              if(!await this.repo.commit(snap,days,removed,current))return stale;
              guard.changed();
              if(current())await guard.dismiss?.(b,sender.tab,current).catch(()=>{this.guardFailures++;});
              return {ok:true};
            }
            finishFocus(state.focus,now,state.zone);state.generation++;
            if(!await this.repo.commit(snap,days,removed,current))return stale;
            guard.changed();
            this.syncFocusBadge(state);
            await this.syncToolbarIndicator(state);
            await this.port.alarms(true,this.retained(state,snap));
            await this.plan(state,days).catch(()=>{this.guardFailures++;});
            this.port.invalidate();
            if(current())await guard.resume(b,sender.tab,state.idle,current).catch(()=>{this.guardFailures++;});
            if(current()&&fence===this.fence){this.fence++;await this.reconcile(this.capture({kind:'refresh'}));}
            return {ok:true};
          }
          const r=f.rules[b.key],u=day?.sites[b.key]?.ms??0;
          if(!r||r.revision!==b.revision||decision(r,u)!==b.action)return stale;
          if(command.kind==='slip')return {ok:true,slip:{id:b.id,key:b.key,action:b.action,inline:b.inline,minutes:r.minutes,
            used:u,limit:r.mode==='Gentle'?0:r.limit,intended:r.choice?.duration??0,consumed:r.choice?u-r.choice.start:0,
            grants:day?.notes?.[b.key]?.grants??0,reset:addDates(today,1),zone:state.zone,voice:state.voice,theme:state.theme}};
          if(command.id!==b.id||!answer(r,day,b.key,b.action,command.minutes,now))return stale;
          f.pending=null;
          if(!await this.repo.commit(snap,days,removed,current))return stale;
          guard.changed();
          await this.plan(state,days).catch(()=>{this.guardFailures++;});
          if(command.minutes!==null&&current())await guard.resume(b,sender.tab,state.idle,current).catch(()=>{this.guardFailures++;});
          return {ok:true};
        }
        if(command.kind==='alerts'){
          if(!state.consent||command.enabled&&!hasGentle(f))return {ok:false,error:'invalid'};
          if(command.enabled&&!await this.gentleAllowed())return {ok:false,error:'reminder-permission'};
          f.alerts=command.enabled;
          if(!await this.repo.commit(snap,days,removed,()=>alertFence===this.alertFence))return {ok:false,error:'stale'};
          if(!command.enabled){
            await this.reminder?.gentle?.(false);
            await this.reminder?.revoke();
          }
          this.port.invalidate();return {ok:true,report:await this.report()};
        }
        if(command.kind==='pause'){
          const first=await latch;clearVisits(f);f.reminderPending=null;await this.cancelEffects();
          stop(state,days);
          stopAttributionOnTrackingPause(state.focus,now,state.zone);
          if(state.focus.session)reconcileFocus(state.focus,now,state.zone);
          if(state.consent)state.status='paused';
          for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          if(state.consent||Object.keys(state.refs).length)await this.repo.commit(snap,days,removed);
          const second=await this.port.latch(false).then(()=>true,()=>false);
          await this.port.alarms(false,this.retained(state,snap));
          this.syncFocusBadge(state);
          await this.plan(state,{}).catch(()=>{});
          await this.clearReminder(true,state);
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
            f.badge=true;
            state.exclusions=[...new Set(keys as string[])];
            state.retention=command.retention??90;
            state.archiveStart=command.archive?addDates(dateAt(now,state.zone),1):null;
          }
          clearVisits(f);if(state.nonce!==await this.port.nonce())f.helpers={};
          state.status='on';state.nonce=await this.port.nonce();state.watermark=now;
          for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          await this.repo.commit(snap,days,removed);
          if(fence!==this.fence)return {ok:false,error:'interrupted'};
          await this.port.latch(true);
          if(fence!==this.fence){await this.port.latch(false);return {ok:false,error:'interrupted'};}
          this.fence++;
          this.blocked=false;this.failedReads=0;
          await this.syncToolbarIndicator(state);
          await this.reconcile(this.capture({kind:'refresh'}));
        }else if(command.kind==='focusList'){
          if(!state.consent)return {ok:false,error:'invalid'};
          return {ok:true,focusList:[...(state.focus.session?.list??[])]};
        }else if(command.kind==='focusChime'){
          if(!state.consent)return {ok:false,error:'invalid'};
          const c=state.focus.completion;
          let play=false;
          if(c&&c.id===command.id&&c.chimePending){
            play=!c.delayed&&state.focus.sound&&this.activity!=='locked'&&now>=c.finishedAt&&now-c.finishedAt<=30_000;
            c.chimePending=false;state.generation++;
            await this.repo.commit(snap,days,removed);
            this.port.invalidate();
          }
          return {ok:true,chime:play};
        }else if(command.kind==='focusAcknowledge'||command.kind==='focusViewed'){
          if(!state.consent)return {ok:false,error:'invalid'};
          if(acknowledgeFocusCompletion(state.focus)){
            state.generation++;
            await this.repo.commit(snap,days,removed);
            await this.syncToolbarIndicator(state);
            this.port.invalidate();
          }
          if(command.kind==='focusViewed')return {ok:true};
          return {ok:true,report:await this.report()};
        }else if(command.kind==='valuationRead'){
          if(!state.consent)return {ok:false,error:'invalid'};
          return {ok:true,valuation:state.valuation};
        }else if(command.kind==='valuationSet'){
          if(!state.consent)return {ok:false,error:'invalid'};
          state.valuation=command.config;state.generation++;
          await this.repo.commit(snap,days,removed);
          this.port.invalidate();
          return {ok:true,valuation:state.valuation,report:await this.report()};
        }else if(command.kind==='focusStart'||command.kind==='focusPause'||command.kind==='focusResume'||command.kind==='focusFinish'||command.kind==='focusCancel'||command.kind==='focusBreak'||command.kind==='focusDismiss'||command.kind==='focusPreferences'){
          if(!state.consent)return {ok:false,error:'invalid'};
          reconcileFocus(state.focus,now,state.zone);
          if(command.kind==='focusStart'){
            if(!state.focus.session){
              const normalized=command.list.map(exclusionKey);
              if(normalized.some(k=>!k||state.exclusions.includes(k)))return {ok:false,error:'invalid'};
              const list=[...new Set(normalized as string[])];
              if(command.policy!=='timer'&&!list.length)return {ok:false,error:'invalid'};
              if(!startFocus(state.focus,{focusMinutes:command.focusMinutes,breakMinutes:command.breakMinutes,policy:command.policy,list},now,state.zone,state.status==='on'&&!this.blocked&&await this.port.permit()))
                return {ok:false,error:'invalid'};
              state.generation++;
            }
          }else if(command.kind==='focusPause'){
            if(pauseFocus(state.focus,now,state.zone))state.generation++;
          }else if(command.kind==='focusResume'){
            if(resumeFocus(state.focus,now,state.zone))state.generation++;
          }else if(command.kind==='focusFinish'){
            if(finishFocus(state.focus,now,state.zone))state.generation++;
          }else if(command.kind==='focusCancel'){
            if(cancelFocus(state.focus))state.generation++;
          }else if(command.kind==='focusBreak'){
            if(!startBreak(state.focus,now,state.zone))return {ok:false,error:'invalid'};
            state.generation++;
          }else if(command.kind==='focusDismiss'){
            if(dismissFocusSlip(state.focus))state.generation++;
          }else if(command.kind==='focusPreferences'){
            state.focus.badge=command.badge;state.focus.sound=command.sound;
            if(command.autoOpen!==undefined)state.focus.autoOpen=command.autoOpen;
            if(!command.sound&&state.focus.completion)state.focus.completion.chimePending=false;
            state.generation++;
          }
          if(f.pending?.action==='Focus'&&(!state.focus.session||state.focus.session.paused||state.focus.session.phase!=='focus'||state.focus.session.policy==='timer')){
            f.pending=null;this.guard?.changed();
          }
          await this.repo.commit(snap,days,removed);
          const tracking=state.status==='on'&&!this.blocked&&await this.port.permit();
          await this.port.alarms(tracking,this.retained(state,snap));
          await this.syncToolbarIndicator(state);
          if(!this.syncFocusBadge(state)&&tracking&&fence===this.fence){
            this.fence++;
            await this.reconcile(this.capture({kind:'refresh'}));
          }
          await this.plan(state,days).catch(()=>{});
        }else{
          if(!state.consent)return {ok:false,error:'invalid'};
          if(command.kind!=='badgePreference')f.pending=null;
          if(command.kind==='rule'){
            const {key,minutes,mode,confirm}=command,old=f.rules[key];
            if(command.date!==today||command.generation!==state.generation||state.exclusions.includes(key)||
              !old&&Object.keys(f.rules).length>=500||minutes&&!confirm&&(minutes!==old?.minutes||mode!==old.mode)&&(day?.sites[key]?.ms??0)>=minutes*MINUTE)return {ok:false,error:'stale'};
            this.guardFailures=0;
            if(old&&old.minutes===minutes&&old.mode===mode&&old.ask===command.ask)return {ok:true,report:await this.report()};
            edit(f,key,command,today,day);
            stop(state,days);
          }else if(command.kind==='badgePreference'){
            f.badge=command.enabled;
          }else if(command.kind==='retention'){
            state.retention=command.days;
            removed.push(...await this.repo.maintain(snap,dateAt(now,state.zone),now));
            state.generation++;
          }else if(command.kind==='archive'){
            if(command.enabled){state.archiveStart??=addDates(dateAt(now,state.zone),1);}
            else{removed.push(...Object.values(state.summaryRefs));state.summaryRefs={};state.archiveStart=null;snap.pending={};}
            state.generation++;
          }else if(command.kind==='preferences'){
            state.theme=command.theme;state.voice=command.voice;state.siteHumor=command.siteHumor;state.generation++;
          }else if(command.kind==='delete'){
            if(command.date===today){f.date=null;rollover(f,today);await this.cancelEffects();}
            deleteFocusDate(state.focus,command.date);
            if(f.pending?.action==='Focus'&&!state.focus.session){f.pending=null;this.guard?.changed();}
            const id=state.refs[command.date];
            if(id)removed.push(id);
            delete state.refs[command.date];delete days[command.date];
            if(snap.recovery?.date===command.date){delete snap.recovery;removed.push('recovery');}
            const summaryId=state.summaryRefs[command.date];if(summaryId)removed.push(summaryId);
            delete state.summaryRefs[command.date];if(snap.pending)delete snap.pending[command.date];
            stop(state,days);
            delete days[command.date];
            if(f.reminderPending===command.date){f.reminderPending=null;this.lastReminderSync=null;}
          }else{
            if(command.kind==='exclude'||command.kind==='include'){
              const key=exclusionKey(command.key);
              if(!key||key!==command.key)return {ok:false,error:'invalid'};
              if(command.kind==='exclude'){
                if(state.exclusions.length>=500)return {ok:false,error:'invalid'};
                edit(f,key,{minutes:0,ask:false,mode:'Gentle'},today,day);
                excludeFromFocus(state.focus,key);
                if(f.pending?.key===key){f.pending=null;this.guard?.changed();}
                state.exclusions=[...new Set([...state.exclusions,key])];
              }else state.exclusions=state.exclusions.filter(k=>k!==key);
            }else if(command.kind==='estimate'){
              state.idle=command.idle;state.audio=command.audio;
            }
            stop(state,days);state.version++;
          }
          for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          await this.repo.commit(snap,days,removed);
          await this.port.alarms(state.status==='on'&&!this.blocked&&await this.port.permit(),this.retained(state,snap));
          this.syncFocusBadge(state);
          await this.syncToolbarIndicator(state);
          await this.plan(state,days).catch(()=>{});
          if(wasAlert&&!f.alerts){
            await this.reminder?.gentle?.(false);
            await this.reminder?.revoke();
          }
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
    const snap=await this.read(),s=snap.state;
    const now=this.port.now();
    if(now<s.watermark)throw new ClockRollback('Clock rollback');
    if(s.focus.session&&now<s.focus.session.watermark)throw new ClockRollback('Clock rollback');
    const today=dateAt(now,s.zone), date=requested??today;
    const removed=await this.repo.maintain(snap,today,now);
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
    const foreground=s.status==='on'&&s.cursor?.date===today&&s.cursor.mode!=='none'?s.cursor.candidate?.site:undefined;
    const currentRule=foreground&&s.features.date===today?s.features.rules[foreground]:undefined;
    const focusSession=s.focus.session?(()=>{const {list,...rest}=s.focus.session;return {...rest,listCount:list.length};})():null;
    const focus:FocusReport={badge:s.focus.badge,sound:s.focus.sound,autoOpen:s.focus.autoOpen,session:focusSession,slip:s.focus.slip,completion:s.focus.completion};
    const focusDates=[...new Set([...(s.focus.session?.dates??[]),...(s.focus.slip?.dates??[]),...(s.focus.completion?.dates??[])])].sort().reverse();
    return {workerProtocol:REPORT_PROTOCOL,status:s.status,zone:s.zone,idle:s.idle,audio:s.audio,exclusions:s.exclusions,
      today,dates:[...new Set([...Object.keys(s.refs),...(snap.recovery?[snap.recovery.date]:[])])].sort().reverse(),focusDates,recovery:snap.recovery??null,day:d,retention:s.retention,archiveStart:s.archiveStart,archiveDates:Object.keys(s.summaryRefs).sort().reverse(),theme:s.theme,voice:s.voice,siteHumor:s.siteHumor,periodDays:current.flatMap(d=>day[d]?[day[d]]:[]),previousDays:previous.flatMap(d=>day[d]?[day[d]]:[]),cutoff:quarterAt(now,s.zone),recapReady:recapDates.filter(d=>day[d]&&total(day[d]!)>0).length>=3,revision:snap.revision,generation:s.generation,
      comparison:d&&y?compare(d,y,date===today?quarterAt(now,s.zone):96,s.zone):null,
      alerts:s.features.alerts,badge:s.features.badge,gentle:hasGentle(s.features),guardProblem:this.guardFailures>=3,
      reachedSite:foreground&&currentRule?.mode==='Gentle'&&currentRule.noticed?foreground:null,
      reminderEnabled:s.reminder.enabled,reminderMinute:s.reminder.minute,reminderAvailable:s.reminder.enabled&&!this.reminderProblem,reminderPending:s.status==='on'?s.features.reminderPending:null,
      focus,valuationEnabled:s.valuation!==null,activity:s.status==='on'?this.activity:null};
  }
}
