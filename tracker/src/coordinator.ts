import { DIAGNOSTIC_DAYS, diagnosticReport, newDiagnostics, pruneDiagnostics, type IntervalReason } from './diagnostics';
import { civilBounds } from './core';
import { answer, arbitrate, clearVisits, deadline, decision, edit, hasGentle, retireFocusBinding, rollover, MINUTE } from './policy';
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
  markFocusPartialOnRecovery,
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
import { addDates, compare, count, dateAt, diagnosticIncident, observe, quarterAt, resetSession, stop, total, verifiedInterval, type Days, type Hint, type Idle, type State } from './core';
import { UnstableObservation, type BrowserPort, type Sample } from './browser';
import { Repository, StaleRevision } from './repository';
import { exclusionKey } from './site';
import {
  DAILY_REFLECTION_MAX,
  FOCUS_REFLECTION_MAX,
  FOCUS_REFLECTIONS_PER_DAY_MAX,
  SITE_NOTE_MAX,
  SITE_NOTES_MAX,
  normalizeMultiline,
  normalizeSingleLine,
  type DailyReflectionRecord,
  type FocusReflectionEntry,
} from './reflections';
import { REPORT_PROTOCOL, type Activity, type Command, type FocusReport, type Report, type Response } from './protocol';
import { nextReminder, reminderAt, REMINDER_LATE_LIMIT, type ReminderPort } from './reminder';

class GuardCommitError extends Error {}
class ClockRollback extends Error {}
type Snapshot=Awaited<ReturnType<Repository['read']>>;
type Life={window:number;tab:number;event:'open'|'close';incognito?:boolean};
type Signal={at:number;sequence:number;fence:number;breakSeq:number;knownNonce:string|null;hint:Hint;forceIdle?:Idle;forceBlur?:boolean;life?:Life;checkpointDelay?:number};
export class Coordinator {
  private tail:Promise<unknown>=Promise.resolve();
  private sequence=0;
  private fence=0;
  private breakSeq=0;
  private pendingBreaks=0;
  private blocked=false;
  private failedReads=0;
  private knownNonce:string|null=null;
  private recoveryCheckedDate:string|null=null;
  private hasRecovery:boolean|null=null;
  private verified:{tab:number;window:number;nonce:string;fence:number}|null=null;
  private pendingPlainRefresh=false;
  private settleTimer:ReturnType<typeof setTimeout>|undefined;
  private settleEpoch=0;
  private settleEpisode=false;
  private soundConfirmTimer:ReturnType<typeof setTimeout>|undefined;
  private soundConfirmEpoch=0;
  private soundConfirmTab:number|null=null;
  private soundConfirmTarget:number|null=null;
  private anchorWall:number|null=null;
  private anchorMono:number|null=null;
  private clockCandidate:{wall:number;mono:number}|null=null;
  private sessionClockHold:number|null|undefined;
  private clockHeld=false;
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
  private cancelSettle(){
    this.settleEpoch++;clearTimeout(this.settleTimer);this.settleTimer=undefined;
  }
  private scheduleSettle(fence:number){
    if(this.settleTimer||this.settleEpisode||this.blocked)return;
    this.settleEpisode=true;
    const epoch=++this.settleEpoch;
    this.settleTimer=setTimeout(()=>{
      this.settleTimer=undefined;
      if(epoch!==this.settleEpoch||fence!==this.fence||this.blocked)return;
      void this.queue(async()=>{
        try{
          if(epoch!==this.settleEpoch||fence!==this.fence||this.blocked||!await this.port.permit())return;
          const {state}=await this.read();
          if(epoch!==this.settleEpoch||fence!==this.fence||this.blocked||state.status!=='on')return;
          await this.reconcileWithRetry(this.capture({kind:'refresh'}),false,false,true);
        }catch(error){if(epoch===this.settleEpoch&&fence===this.fence)await this.handleFailure(error);}
      });
    },200);
  }
  private cancelSoundConfirm(){
    this.soundConfirmEpoch++;clearTimeout(this.soundConfirmTimer);this.soundConfirmTimer=undefined;this.soundConfirmTab=null;this.soundConfirmTarget=null;
  }
  private syncSoundConfirm(state:State,now:number){
    const c=state.cursor;
    if(this.blocked||state.status!=='on'||!state.audio||!c||!c.candidate?.sound||c.mode!=='none'||c.soundSince===null){
      this.cancelSoundConfirm();return;
    }
    const target=c.soundSince+5000,delay=target-now;
    if(delay<=0||dateAt(now+delay,state.zone)!==c.date){this.cancelSoundConfirm();return;}
    if(this.soundConfirmTimer!==undefined&&this.soundConfirmTab===c.candidate.tab&&this.soundConfirmTarget===target)return;
    this.cancelSoundConfirm();
    const epoch=++this.soundConfirmEpoch,fence=this.fence,tEpoch=this.targetEpoch;
    this.soundConfirmTab=c.candidate.tab;
    this.soundConfirmTarget=target;
    this.soundConfirmTimer=setTimeout(()=>{
      this.soundConfirmTimer=undefined;this.soundConfirmTab=null;this.soundConfirmTarget=null;
      if(epoch===this.soundConfirmEpoch&&fence===this.fence&&tEpoch===this.targetEpoch&&!this.blocked&&dateAt(this.port.now(),state.zone)===c.date){
        void this.event({kind:'refresh'});
      }
    },delay);
  }
  private clockDrift(wall:number,mono:number,anchorWall:number,anchorMono:number){
    return Math.abs((wall-anchorWall)-(mono-anchorMono))>2000;
  }
  private async updateClockHold(wall:number|null){
    if(this.sessionClockHold===wall)return;
    await this.port.setClockHold?.(wall);
    this.sessionClockHold=wall;
  }
  private async checkedNow(state:State){
    if(state.consent&&this.sessionClockHold===undefined)this.sessionClockHold=await this.port.clockHold?.()??null;
    const highWater=Math.max(state.watermark,state.focus.session?.watermark??0);
    let now=this.port.now(),mono=this.port.monotonic?.();
    if(!Number.isSafeInteger(now)||now<highWater)throw new ClockRollback('Clock rollback');
    let jumped=false;
    if(this.anchorWall===null){
      // A forward jump already observed by an earlier worker remains held
      // across recycling within this browser session. Elapsed wall time here
      // is only a lower-bound waiting policy, not an independent clock.
      const held=this.sessionClockHold;
      if(held!==null&&held!==undefined&&now>=held&&now-held<60_000)throw new ClockRollback('Unstable clock');
      // A fresh worker has no independent elapsed-time reference. Confirm a
      // potential reporting-date change across a short, bounded observation.
      if(state.consent&&mono!==undefined&&(!highWater||dateAt(now,state.zone)!==dateAt(highWater,state.zone))){
        await new Promise(resolve=>setTimeout(resolve,250));
      }
      const confirm=this.port.now(),secondMono=this.port.monotonic?.();
      if(!Number.isSafeInteger(confirm)||confirm<highWater||dateAt(confirm,state.zone)!==dateAt(now,state.zone)||
        (mono!==undefined&&secondMono!==undefined?this.clockDrift(confirm,secondMono,now,mono):Math.abs(confirm-now)>2000))
        throw new ClockRollback('Unstable clock');
      now=confirm;mono=secondMono;
    }else if(mono!==undefined&&this.anchorMono!==null&&this.clockDrift(now,mono,this.anchorWall,this.anchorMono)){
      // A warm discontinuity must persist consistently for a full checkpoint
      // before accepting a new wall-clock anchor. Correction to the original
      // timeline can recover immediately. No retention or credit while held.
      const candidate=this.clockCandidate;
      if(!candidate||this.clockDrift(now,mono,candidate.wall,candidate.mono)){
        this.clockCandidate={wall:now,mono};
        if(now-this.anchorWall>mono-this.anchorMono)await this.updateClockHold(now);
        throw new ClockRollback('Unstable clock');
      }
      if(mono-candidate.mono<60_000)throw new ClockRollback('Unstable clock');
      jumped=true;
    }
    // Empty off profiles have no retained timeline. Reset must not establish
    // a new anchor from the very system-clock error that prompted it.
    this.anchorWall=state.consent?now:null;this.anchorMono=state.consent?mono??null:null;
    this.clockCandidate=null;this.clockHeld=false;
    if(state.consent&&this.sessionClockHold!==null)await this.updateClockHold(null);
    return {now,jumped};
  }
  private async holdClock(){
    // Read the last committed revision, never a tentative pruned snapshot.
    // The durable permit stays as the user left it; Pause/Reset close it.
    this.clockHeld=true;this.activity='checking';this.verified=null;this.targetEpoch++;
    this.reminderFence++;
    this.cancelSoundConfirm();this.badge?.hold();void this.focusBadge?.clear();
    const snap=await this.read(),state=snap.state;
    const wasPartial=state.focus.session?.partial;
    markFocusPartialOnRecovery(state.focus);
    const days=state.cursor?await this.repo.days(snap,[state.cursor.date]):{};
    const dirty=!!state.cursor||!!state.features.pending||!!state.features.reminderPending||
      Object.values(state.features.rules).some(r=>!!r.choice)||state.focus.session?.partial!==wasPartial;
    if(dirty){
      stop(state,days);clearVisits(state.features);state.features.reminderPending=null;
      await this.commit(snap,days,[]);
    }
    this.boundSource=undefined;
    await this.cancelEffects();void this.focusBadge?.clear();
    await this.clearReminder(true);
    await this.port.alarms(state.status==='on'&&await this.port.permit(),this.retained(state,snap));
    this.port.invalidate();
  }
  private async handleFailure(error:unknown){
    if(error instanceof ClockRollback){
      try{await this.holdClock();return;}catch{}
    }
    await this.fault();
  }
  private async commit(snap:Snapshot,days:Days,removed:string[],guard=()=>true){
    // Recheck the confirmed date at the actual revision transaction as well as
    // before sealing. A clock change during asynchronous maintenance must not
    // make its tentative deletions durable.
    let clockInvalid=false;
    const result=await this.repo.commit(snap,days,removed,()=>{
      if(!guard())return false;
      if(snap.today){
        const wall=this.port.now(),mono=this.port.monotonic?.();
        clockInvalid=!Number.isSafeInteger(wall)||wall<Math.max(snap.state.watermark,snap.state.focus.session?.watermark??0)||
          dateAt(wall,snap.state.zone)<snap.today||
          (this.anchorWall!==null&&this.anchorMono!==null&&mono!==undefined&&this.clockDrift(wall,mono,this.anchorWall,this.anchorMono));
        if(clockInvalid)return false;
      }
      return true;
    });
    if(clockInvalid)throw new ClockRollback('Unstable clock');
    if(result&&removed.includes('recovery'))this.hasRecovery=false;
    return result;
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
          }catch(error){this.postPopupGrace=false;if(current())await this.handleFailure(error);}
        });
      },delay);
    };
    schedule(120,true);
  }
  private async cancelEffects(){
    this.wake=null;this.guard?.changed();
    this.cancelFocusTimer();this.cancelSettle();this.cancelSoundConfirm();this.settleEpisode=false;this.verified=null;
    this.cancelBadgeRecovery();this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;void this.badge?.clear();
    await this.guard?.schedule(null);
    await this.reminder?.gentle?.(false).catch(()=>{});
  }
  private retained(state:State,snap:Snapshot){
    return Object.keys(state.refs).length+Object.keys(state.summaryRefs).length+Object.keys(state.reflectionRefs).length+Object.keys(snap.pending??{}).length>0||this.hasRecovery||!!snap.recovery||!!state.focus.session||!!state.focus.slip||!!state.focus.completion||!!Object.keys(state.diagnostics?.days??{}).length;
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
  private claimFocusPopup(state:State,activity:Activity|null,tracking:boolean){
    const c=state.focus.completion;
    if(!c||c.popupAttempted)return false;
    const shouldOpen=tracking&&state.status==='on'&&!this.blocked&&!c.delayed&&state.focus.autoOpen&&!state.features.pending&&this.popupPorts===0&&activity!=='locked'&&!!this.reminder;
    c.popupAttempted=true;
    return shouldOpen;
  }
  private canOpenPopup(fence:number,epoch:number,state:State,extra:()=>boolean = ()=>true){
    return async()=>!this.blocked&&fence===this.fence&&epoch===this.targetEpoch&&state.status==='on'&&extra()&&await this.port.permit();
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
      if(!this.clockHeld&&state.features.alerts&&state.status==='on'&&await this.port.permit()&&await this.gentleAllowed())await this.openPage('overview');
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
      this.knownNonce=await this.port.nonce();
    })();
    try{await this.load;}catch(err){this.load=null;throw err;}
  }
  private capture(hint:Hint,forceIdle?:Idle,forceBlur?:boolean,life?:Life):Signal{
    if(hint.kind!=='refresh'&&!(hint.kind==='tab'&&!life))this.sequence++;
    return {at:this.port.now(),sequence:this.sequence,fence:this.fence,breakSeq:this.breakSeq,knownNonce:this.knownNonce,hint,forceIdle,forceBlur,life};
  }
  event(hint:Hint,forceIdle?:Idle,forceBlur?:boolean,life?:Life,invalidTab?:number,backgroundTab=false,checkpointAt?:number){
    const isBreak=forceIdle==='locked'||forceBlur===true||hint.kind==='uncertain'||hint.kind==='idle'||hint.kind==='focus'||hint.kind==='activate'||hint.kind==='window'||(hint.kind==='tab'&&life?.event==='close');
    const isPlainRefresh=hint.kind==='refresh'&&!life&&!forceIdle&&!forceBlur&&invalidTab===undefined;
    if(isPlainRefresh&&this.pendingPlainRefresh)return Promise.resolve();
    const isUnrelated=(helperSafe:boolean)=>hint.kind==='tab'&&!life&&!forceIdle&&!forceBlur&&this.pendingBreaks===0&&(
      this.verified!==null&&this.verified.fence===this.fence&&this.verified.tab!==hint.tab&&(invalidTab===undefined||invalidTab!==this.boundSource)||
      backgroundTab&&helperSafe);
    if(isUnrelated(!this.mayHaveHelpers||this.recoveryCheckedDate!==null&&invalidTab!==this.boundSource))return Promise.resolve();
    // A URL/loading invalidation that cannot be proved unrelated overtakes
    // queued intervention binding creation without discarding prior accounted time.
    if(hint.kind==='tab'&&!life&&invalidTab!==undefined)this.sequence++;
    if(isBreak){this.breakSeq++;this.pendingBreaks++;this.verified=null;this.settleEpisode=false;this.cancelSettle();this.cancelSoundConfirm();}
    if(isPlainRefresh)this.pendingPlainRefresh=true;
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
    if(checkpointAt!==undefined)signal.checkpointDelay=Math.max(0,Math.round(signal.at-checkpointAt));
    return this.queue(async()=>{
      if(isPlainRefresh)this.pendingPlainRefresh=false;
      try{
        if(signal.fence!==this.fence)return;
        if(isUnrelated(!this.mayHaveHelpers||this.recoveryCheckedDate!==null&&invalidTab!==this.boundSource))return;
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
          if(dirty)await this.commit(snap,{},[]);
        }
        await this.reconcileWithRetry(signal);
      }catch(error){await this.handleFailure(error);}
      finally{if(isBreak)this.pendingBreaks--;}
    });
  }
  maintenance(){
    return this.queue(async()=>{
      try{
        let snap=await this.read(false);
        const {now}=await this.checkedNow(snap.state);
        const today=dateAt(now,snap.state.zone);
        if(this.recoveryCheckedDate!==today){snap=await this.read(true);this.recoveryCheckedDate=today;
          if(dateAt((await this.checkedNow(snap.state)).now,snap.state.zone)!==today)throw new ClockRollback('Unstable reporting date');}
        const removed=await this.repo.maintain(snap,today,now);
        const nonce=snap.state.consent===1?await this.port.nonce():snap.state.nonce;
        if(snap.state.consent===1)this.knownNonce=nonce;
        const days=snap.state.consent===1&&snap.state.nonce!==nonce&&snap.state.cursor?await this.dates(snap,now,now):{};
        const restarted=snap.state.consent===1&&resetSession(snap.state,days,nonce,now);
        if(restarted)this.verified=null;
        const beforeDates=snap.state.focus.session?.dates.length??0;
        const beforeAttempted=snap.state.focus.completion?.popupAttempted;
        const focusOut=snap.state.consent===1?reconcileFocus(snap.state.focus,now,snap.state.zone):{completed:null,delayed:false};
        const focusPrep=this.prepareFocusCompletion(snap.state,focusOut,restarted,null);
        const retiredFocus=retireFocusBinding(snap.state.features,snap.state.focus.session);
        const enabled=!this.blocked&&snap.state.status==='on'&&await this.port.permit();
        const shouldOpenFocusPopup=this.claimFocusPopup(snap.state,null,enabled);
        const focusChanged=!!focusOut.completed||focusPrep||shouldOpenFocusPopup||snap.state.focus.completion?.popupAttempted!==beforeAttempted||(snap.state.focus.session?.dates.length??0)!==beforeDates;
        if(removed.length||snap.maintenanceChanged||focusChanged||retiredFocus||restarted||Object.keys(snap.pending??{}).length){
          snap.state.generation++;
          this.boundSource=snap.state.features.pending?.source;
          await this.commit(snap,days,removed);
          if(retiredFocus)this.guard?.changed();
          this.port.invalidate();
        }
        await this.port.alarms(enabled,this.retained(snap.state,snap));
        this.syncFocusBadge(snap.state);
        await this.plan(snap.state,{}).catch(()=>{});
        await this.syncReminder(snap.state,enabled);
        await this.syncToolbarIndicator(snap.state);
        if(shouldOpenFocusPopup&&enabled&&this.reminder&&!this.blocked){
          const epoch=this.targetEpoch,mFence=this.fence;
          await this.reminder.openPopup(snap.state.idle,this.canOpenPopup(mFence,epoch,snap.state)).catch(()=>{});
        }
      }catch(error){await this.handleFailure(error);}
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
        const {now}=await this.checkedNow(state),today=dateAt(now,state.zone);
        const tracking=state.status==='on'&&await this.port.permit();
        if(!tracking||!plan.enabled){await this.clearReminder(true);return;}
        // A stale alarm, sleep gap, changed time or duplicate cannot disclose a receipt.
        if(now>=state.watermark&&scheduledTime===reminderAt(today,plan.minute,state.zone)&&now>=scheduledTime&&now-scheduledTime<=REMINDER_LATE_LIMIT&&plan.lastDate!==today&&current()){
          const day=(await this.repo.days(snap,[today]))[today];
          plan.lastDate=today;
          const ready=!!day&&total(day)>0;
          if(ready)state.features.reminderPending=today;
          // Persist the daily attempt and the indicator before any popup effect.
          if(!await this.commit(snap,{},[],current)||!current())return;
          await this.syncReminder(state,tracking);
          if(ready&&current()){
            this.port.reminderChanged?.();
            const epoch=this.targetEpoch;
            if(!state.features.pending&&await this.port.permit()&&current())
              await this.reminder.openPopup(state.idle,async()=>current()&&epoch===this.targetEpoch&&dateAt(this.port.now(),state.zone)===today&&state.status==='on'&&await this.port.permit()).catch(()=>{});
          }
        }else if(current())await this.syncReminder(state,tracking);
      }catch(error){if(error instanceof ClockRollback)await this.handleFailure(error);else{this.reminderProblem=true;await this.clearReminder(true);}}
    });
  }
  gentlePermissionLost():Promise<void>{
    this.alertFence++;
    return this.queue(async()=>{
      await this.reminder?.gentle?.(false).catch(()=>{});
      try{
        const snap=await this.read();
        if(snap.state.features.alerts){snap.state.features.alerts=false;await this.commit(snap,{},[]);this.port.invalidate();}
      }catch(error){await this.handleFailure(error);}
    });
  }
  private async read(includeRecovery=false):Promise<Snapshot>{
    const checkRecovery=includeRecovery||this.hasRecovery===null;
    const snap=await this.repo.read(checkRecovery,includeRecovery),f=snap.state.features;
    if(checkRecovery)this.hasRecovery=!!snap.recovery;
    // A migrated profile may restart between the sealed upgrade and effect cleanup.
    // Keep the flag until the obsolete notice and unused grant have been retired.
    if(f.legacyReminderCleanup&&this.reminder){
      try{
        await this.reminder.clearLegacy?.();
        if(!f.alerts)await this.reminder.revoke();
        f.legacyReminderCleanup=false;
        await this.commit(snap,{},[]);
      }catch{f.legacyReminderCleanup=true;}
    }
    return snap;
  }
  private async fault(){
    const changed=!this.blocked;
    this.blocked=true;this.fence++;this.reminderFence++;this.alertFence++;this.activity='checking';this.verified=null;
    await Promise.allSettled([this.port.latch(false),this.port.alarms(false,true),this.cancelEffects(),this.clearReminder(true)]);
    if(changed)this.port.invalidate();
  }
  private async dates(snap:Snapshot,at:number,end:number,extra:string[]=[]){
    const {state}=snap;
    const dates=[dateAt(at,state.zone),dateAt(end,state.zone),...extra];
    if(state.cursor){
      dates.push(state.cursor.date);
      if(state.cursor.pendingAudioSince!==undefined)dates.push(dateAt(state.cursor.pendingAudioSince,state.zone));
    }
    return this.repo.days(snap,dates);
  }
  private async reconcileWithRetry(signal:Signal,recoveringBadge=false,recoveryRetry=false,fromSettle=false,fromRead=false):Promise<Activity|null>{
    try{return await this.reconcile(signal,recoveringBadge,recoveryRetry,fromSettle,fromRead);}catch(error){
      if(signal.fence!==this.fence)return null;
      const retrySignal=(life?:Life)=>{
        const retry=life&&signal.fence===this.fence&&(signal.knownNonce===null||signal.knownNonce===this.knownNonce)
          ?{...this.capture({kind:'refresh'},undefined,undefined,life),at:signal.at,knownNonce:signal.knownNonce}
          :this.capture({kind:'refresh'});
        retry.checkpointDelay=signal.checkpointDelay;
        return retry;
      };
      if(error instanceof StaleRevision)return this.reconcile(retrySignal(signal.life),recoveringBadge,recoveryRetry,fromSettle,fromRead);
      if(error instanceof DOMException&&error.name==='QuotaExceededError'){
        const snap=await this.read(true);
        const {now}=await this.checkedNow(snap.state),today=dateAt(now,snap.state.zone);
        const days=await this.dates(snap,now,now);
        stop(snap.state,days);this.activity='checking';this.verified=null;
        const removed=await this.repo.maintain(snap,today,now);
        const retiredFocus=retireFocusBinding(snap.state.features,snap.state.focus.session);
        for(const d of Object.keys(days))if(d<addDates(today,1-snap.state.retention))delete days[d];
        await this.commit(snap,days,removed,()=>signal.fence===this.fence);
        if(retiredFocus)this.guard?.changed();
        return this.reconcile(retrySignal(signal.life),recoveringBadge,recoveryRetry,fromSettle,fromRead);
      }
      throw error;
    }
  }
  private async reconcile(signal:Signal,recoveringBadge=false,recoveryRetry=false,fromSettle=false,fromRead=false):Promise<Activity|null>{
    await this.trusted();
    let snap=await this.read(false),state=snap.state;
    this.mayHaveHelpers=!!state.features.pending||!!Object.keys(state.features.helpers).length;
    const clockCheck=await this.checkedNow(state);
    const now=clockCheck.now;
    if(signal.at>now+2000)throw new ClockRollback('Unstable signal time');
    const today=dateAt(now,state.zone);
    if(this.recoveryCheckedDate!==today){
      snap=await this.read(true);state=snap.state;
      if(dateAt((await this.checkedNow(state)).now,state.zone)!==today)throw new ClockRollback('Unstable reporting date');
      this.recoveryCheckedDate=today;
    }
    const removed=await this.repo.maintain(snap,today,now);
    const retentionChanged=removed.length>0||!!snap.maintenanceChanged;
    if(retentionChanged)state.generation++;
    const permit=await this.port.permit();
    const enabled=!this.blocked&&permit&&state.status==='on';
    if(!enabled){
      this.verified=null;this.cancelSettle();this.cancelSoundConfirm();this.settleEpisode=false;
      this.cancelBadgeRecovery();this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;void this.badge?.clear();
      const nonce=state.consent===1?await this.port.nonce():state.nonce;
      if(state.consent===1)this.knownNonce=nonce;
      const days=state.consent===1&&state.nonce!==nonce&&state.cursor?await this.dates(snap,now,now):{};
      const restarted=state.consent===1&&resetSession(state,days,nonce,now);
      const beforeDates=state.focus.session?.dates.length??0;
      const beforeAttempted=state.focus.completion?.popupAttempted;
      const focusOut=!this.blocked&&state.consent===1&&state.status==='paused'?reconcileFocus(state.focus,now,state.zone):{completed:null,delayed:false};
      const focusPrep=this.prepareFocusCompletion(state,focusOut,restarted,null);
      if(!this.blocked&&state.consent===1&&state.status==='paused')this.claimFocusPopup(state,null,false);
      const retiredFocus=retireFocusBinding(state.features,state.focus.session);
      const focusChanged=!!focusOut.completed||focusPrep||state.focus.completion?.popupAttempted!==beforeAttempted||(state.focus.session?.dates.length??0)!==beforeDates;
      // An interrupted update or a durable stop may leave the authenticated
      // control marked on after the independent permit has already been closed.
      // Reconcile to paused only with readable state and an unchanged stop fence.
      if(!permit&&state.status==='on'&&signal.fence===this.fence){
        const pauseDays=await this.dates(snap,now,now);
        stop(state,pauseDays);clearVisits(state.features);state.features.reminderPending=null;state.status='paused';
        stopAttributionOnTrackingPause(state.focus,now,state.zone);
        const stoppedFocus=reconcileFocus(state.focus,now,state.zone);
        this.prepareFocusCompletion(state,stoppedFocus,restarted,null);
        this.claimFocusPopup(state,null,false);
        this.boundSource=undefined;
        for(const date of Object.keys(pauseDays))if(date<addDates(today,1-state.retention))delete pauseDays[date];
        if(await this.commit(snap,pauseDays,removed,()=>signal.fence===this.fence)){
          this.blocked=false;if(retiredFocus)this.guard?.changed();this.port.invalidate();
        }
        await this.clearReminder(false,state);
        await this.port.alarms(false,this.retained(state,snap));
        this.syncFocusBadge(state);
        await this.plan(state,{}).catch(()=>{});
        return null;
      }
      if(!permit&&state.status!=='on')this.blocked=false;
      if(this.wake!==null&&!(state.consent===1&&state.status==='paused'&&state.focus.session&&!state.focus.session.paused))await this.cancelEffects();
      if(removed.length||snap.maintenanceChanged||focusChanged||retiredFocus||restarted||Object.keys(snap.pending??{}).length){
        if(focusChanged)state.generation++;
        this.boundSource=state.features.pending?.source;
        await this.commit(snap,days,removed);
        if(retiredFocus)this.guard?.changed();
        this.port.invalidate();
      }
      await this.clearReminder(false,state);
      await this.port.alarms(false,this.retained(state,snap));
      if(!this.blocked&&state.consent===1&&state.status==='paused'){
        this.syncFocusBadge(state);
        await this.plan(state,{}).catch(()=>{});
      }else void this.focusBadge?.clear();
      if(permit&&state.status!=='on')await this.port.latch(false);
      return null;
    }
    if(signal.fence!==this.fence)return null;
    if(signal.hint.kind==='refresh'&&!signal.life&&this.pendingBreaks>0)return null;
    this.port.threshold(state.idle);
    const nonce=await this.port.nonce();
    this.knownNonce=nonce;
    const days=await this.dates(snap,signal.at,now);
    const priorNonce=state.nonce;
    const newSession=resetSession(state,days,nonce,signal.at);
    if(newSession){
      this.verified=null;
      if(priorNonce)diagnosticIncident(state,signal.at,'SESSION_CHANGED');
    }
    if(clockCheck.jumped){
      diagnosticIncident(state,signal.at,'CLOCK_DISCONTINUITY');
      if(state.cursor){stop(state,days);this.verified=null;}
    }
    const sameSessionSignal=signal.knownNonce===null||signal.knownNonce===nonce;
    const signalIsBreak=signal.forceIdle==='locked'||signal.forceBlur===true||signal.hint.kind==='uncertain'||signal.hint.kind==='idle'||signal.hint.kind==='focus'||signal.hint.kind==='activate'||signal.hint.kind==='window'||(signal.hint.kind==='tab'&&signal.life?.event==='close');
    if(signal.life&&sameSessionSignal){
      const life=signal.life;
      const regular=!Object.values(state.features.helpers).includes(life.tab)&&await this.regularTab(life);
      signal.hint={kind:'life',event:life.event,tab:life.tab,regular};
    }
    const skippedBeforeSample=!signalIsBreak&&signal.breakSeq!==this.breakSeq;
    let unstable=false;
    const rawSample:Sample|null=skippedBeforeSample?null:
      signal.forceIdle==='locked'?{candidate:null,idle:'locked',reason:'locked'}:
      signal.forceBlur?{candidate:null,idle:'active',reason:'no-focus'}:await this.port.sample(state.idle,!!state.diagnostics).catch(err=>{
        if(err instanceof UnstableObservation)unstable=true;
        return null;
      });
    const validSample=!!rawSample&&(rawSample.idle==='active'||rawSample.idle==='idle'||rawSample.idle==='locked')&&
      (!rawSample.candidate||(typeof rawSample.candidate.site==='string'&&Number.isInteger(rawSample.candidate.tab)&&rawSample.candidate.tab>=0&&Number.isInteger(rawSample.candidate.window)&&rawSample.candidate.window>=0&&typeof rawSample.candidate.sound==='boolean'));
    const sample=validSample?rawSample:null;
    const end=skippedBeforeSample?now:(await this.checkedNow(state)).now;
    const priorPending=state.features.pending;
    if(signal.fence!==this.fence||this.blocked||!await this.port.permit())return null;
    const uncertainObs=!skippedBeforeSample&&(!sample||sample.reason==='checking'||signal.hint.kind==='uncertain'||end-signal.at>2000||end<signal.at);
    const breakOvertaken=signal.breakSeq!==this.breakSeq;
    const seqOvertaken=signal.sequence!==this.sequence;
    const latest=!breakOvertaken&&!seqOvertaken;
    const raced=uncertainObs||!latest;
    let activity=this.activity;
    const obsolete=signal.at<(state.cursor?.end??0);
    let committedEnd=end;
    if(state.diagnostics&&!obsolete&&!skippedBeforeSample&&signal.checkpointDelay!==undefined){
      diagnosticIncident(state,signal.at,'CHECKPOINT',signal.checkpointDelay);
    }
    if(obsolete){
      if(recoveringBadge)activity='checking';
      if(sameSessionSignal&&end-signal.at<=180000)count(state,days,{at:signal.at,end:signal.at,candidate:null,idle:'locked',hint:signal.hint,nonce});
    }else if(uncertainObs){
      if(sameSessionSignal&&signal.hint.kind==='life'&&signal.hint.regular){
        // Anonymous lifecycle counts remain independent of the failed foreground read.
        count(state,days,{at:signal.at,end:signal.at,candidate:null,idle:'locked',hint:signal.hint,nonce});
      }
      const diagnosticReason:IntervalReason=end-signal.at>2000?'SAMPLE_TIMEOUT':unstable?'UNSTABLE_OBSERVATION':
        !sample?'SAMPLE_FAILED':'UNSTABLE_OBSERVATION';
      observe(state,days,{at:Math.max(signal.at,state.cursor?.end??0),end,candidate:null,idle:'locked',hint:{kind:'uncertain'},nonce,diagnosticReason});
      activity='checking';
    }else if(breakOvertaken){
      if(sameSessionSignal&&signal.hint.kind==='life'&&signal.hint.regular){
        count(state,days,{at:signal.at,end:signal.at,candidate:null,idle:'locked',hint:signal.hint,nonce});
      }
      // Non-break signals overtaken by a queued break leave the cursor intact for the break signal to close cleanly.
      // Break signals themselves still break continuity at signal.at so later resumes cannot bridge past them.
      if(signalIsBreak){
        committedEnd=signal.at;
        const oldCandidate=state.cursor?.candidate??null;
        const sameForeground=signal.life?.event==='close'&&!!oldCandidate&&!!sample?.candidate&&
          oldCandidate.tab===sample.candidate.tab&&oldCandidate.window===sample.candidate.window&&oldCandidate.site===sample.candidate.site&&oldCandidate.tab!==signal.life.tab;
        if(signal.forceIdle==='locked'||signal.forceBlur){
          observe(state,days,{at:signal.at,end:signal.at,candidate:null,idle:signal.forceIdle==='locked'?'locked':'active',hint:signal.hint,nonce});
        }else if(sameForeground&&sample?.candidate){
          observe(state,days,{at:signal.at,end:signal.at,candidate:sample.candidate,idle:sample.idle,hint:signal.hint,nonce,diagnosticReason:sample.diagnosticReason??(sample.reason==='no-site'?'NO_SITE':undefined)});
        }else if(state.cursor&&oldCandidate&&(signal.hint.kind==='focus'||signal.hint.kind==='window'&&signal.hint.window===oldCandidate.window||
          signal.hint.kind==='activate'&&signal.hint.window===oldCandidate.window&&(signal.hint.tab===undefined||signal.hint.tab!==oldCandidate.tab))){
          observe(state,days,{at:signal.at,end:signal.at,candidate:null,idle:'active',hint:signal.hint,nonce});
        }else{
          observe(state,days,{at:Math.max(signal.at,state.cursor?.end??0),end:signal.at,candidate:null,idle:'locked',hint:{kind:'uncertain'},nonce});
        }
      }
    }else if(sample){
      const observeEnd=latest?end:signal.at;
      committedEnd=observeEnd;
      const old=state.cursor;
      // If a trailing tab navigation event is already queued behind a non-break update whose
      // sample saw an unexplained shift, defer cursor closure to the queued signal.
      if(!latest&&old&&!verifiedInterval(old,sample.candidate,{at:signal.at,end:observeEnd,idle:sample.idle,hint:signal.hint})){
        if(sameSessionSignal&&signal.hint.kind==='life'&&signal.hint.regular){
          count(state,days,{at:signal.at,end:signal.at,candidate:null,idle:'locked',hint:signal.hint,nonce});
        }
      }else{
        const endDate=dateAt(observeEnd,state.zone);
        if(!days[endDate]&&state.refs[endDate])Object.assign(days,await this.repo.days(snap,[endDate]));
        observe(state,days,{at:signal.at,end:observeEnd,candidate:sample.candidate,idle:sample.idle,hint:signal.hint,nonce,diagnosticReason:sample.diagnosticReason??(sample.reason==='no-site'?'NO_SITE':undefined)});
        activity=sample.idle==='locked'?'locked':sample.candidate===null?sample.reason:
          state.exclusions.includes(sample.candidate.site)?'excluded':
          state.cursor?.mode==='active'?'active':state.cursor?.mode==='audio'?'audio':
          sample.idle==='idle'?'idle':'checking';
      }
    }
    if(signal.fence!==this.fence||this.blocked)return null;
    if(latest&&!uncertainObs&&!obsolete&&!unstable&&sample?.candidate&&state.status==='on'&&state.cursor?.end===end&&state.cursor.candidate){
      this.verified={tab:state.cursor.candidate.tab,window:state.cursor.candidate.window,nonce:state.nonce,fence:signal.fence};
    }else if(!(!latest&&!uncertainObs&&!obsolete&&!breakOvertaken&&this.verified?.tab===sample?.candidate?.tab)){
      this.verified=null;
    }
    for(const date of Object.keys(days))if(date<addDates(today,1-snap.state.retention))delete days[date];
    const focusOutcome=reconcileFocus(state.focus,end,state.zone);
    if(focusOutcome.completed)state.generation++;
    const f=state.features,epoch=this.targetEpoch,previous=f.pending;
    retireFocusBinding(f,state.focus.session);
    if(newSession&&f.date===today){
      for(const [key,r] of Object.entries(f.rules))if(r.minutes&&r.mode==='Gentle'&&(days[today]?.sites[key]?.ms??0)>=r.limit)r.noticed=true;
    }
    const active=latest&&!uncertainObs&&sample?.idle==='active'&&!!sample.candidate&&state.cursor?.end===end&&state.cursor.mode==='active';
    const day=days[dateAt(end,state.zone)];
    if(active&&state.focus.session&&focusAllowsSite(state.focus.session,state.cursor!.candidate!.site))state.focus.session.lastBlockedKey=null;
    let notify=false;
    if(active)notify=arbitrate(f,day,state.cursor!.candidate,state.focus.session);
    else if(latest&&!uncertainObs&&sample?.idle==='active'&&sample.reason==='no-site'&&!f.pending)notify=arbitrate(f,day,null,state.focus.session);
    this.prepareFocusCompletion(state,focusOutcome,newSession,activity);
    const tracking=!this.blocked&&state.status==='on'&&await this.port.permit();
    const shouldOpenFocusPopup=this.claimFocusPopup(state,activity,tracking);
    const binding=active?f.pending:null;
    this.boundSource=f.pending?.source;
    this.mayHaveHelpers ||= !!f.pending;
    if(state.diagnostics){
      if((fromSettle||recoveryRetry)&&latest&&!uncertainObs&&!obsolete&&activity!=='checking'&&activity!=='no-focus')
        diagnosticIncident(state,end,'RETRY_RECOVERED');
      const diagnosticDate=dateAt(end,state.zone);
      pruneDiagnostics(state.diagnostics,addDates(diagnosticDate,1-DIAGNOSTIC_DAYS),diagnosticDate);
    }
    const committed=await this.commit(snap,days,removed,()=>signal.fence===this.fence&&!this.blocked);
    if(!committed||signal.fence!==this.fence)return null;
    await this.port.alarms(true,this.retained(state,snap));
    this.activity=activity;
    const focusOwnsBadge=this.syncFocusBadge(state);
    await this.syncToolbarIndicator(state);
    if(this.badge&&!focusOwnsBadge){
      const cursor=state.cursor,candidate=cursor?.candidate;
      const stable=latest&&!uncertainObs&&!obsolete&&cursor?.end===committedEnd;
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
          (uncertainObs||obsolete||activity==='checking'||!holding&&activity==='no-focus'&&signal.hint.kind!=='refresh'))this.recoverBadge();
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
          await this.commit(snap,{},[]).catch(error=>{if(error instanceof ClockRollback)throw error;throw new GuardCommitError();});
          if(!binding.document)throw Error('Helper unavailable');
          if(current()&&await this.port.permit()){
            await this.guard.show(binding,id,state.idle,current);
            this.guardFailures=0;
          }
        }catch(error){
          if(error instanceof ClockRollback||error instanceof GuardCommitError||error instanceof StaleRevision)throw error;
          this.guardFailures++;
        }
      }
    }
    await this.plan(state,days).catch(()=>{this.guardFailures++;});
    // Repair an enabled reminder on worker load and at most once per minute of normal sampling.
    if(!state.reminder.enabled||this.lastReminderSync===null||removed.length||end-this.lastReminderSync>=60000||end<this.lastReminderSync)await this.syncReminder(state,true);
    if(retentionChanged||focusOutcome.completed)this.port.invalidate();
    if(shouldOpenFocusPopup&&this.reminder&&current()){
      await this.reminder.openPopup(state.idle,this.canOpenPopup(signal.fence,epoch,state,()=>dateAt(this.port.now(),state.zone)===f.date)).catch(()=>{});
    }
    this.syncSoundConfirm(state,end);
    if(latest&&!uncertainObs&&!obsolete&&!unstable&&activity!=='checking'){
      this.cancelSettle();this.settleEpisode=false;
    }else if((uncertainObs||unstable||activity==='checking')&&signal.fence===this.fence&&!this.blocked&&!fromSettle&&!fromRead&&!(f.badge&&this.badge&&!recoveringBadge&&this.popupPorts===0)){
      this.scheduleSettle(signal.fence);
    }
    this.failedReads=sample||unstable||skippedBeforeSample?0:this.failedReads+1;
    if(this.failedReads>=3)throw Error('Observation failed');
    return activity;
  }
  private async applyNoteCommand(
    snap:Snapshot,
    command:Extract<Command,{kind:'reflectionSet'|'focusReflect'|'focusReflectionSet'|'siteNoteSet'}>,
    scope:'options'|'popup',
  ):Promise<Response>{
    const state=snap.state;
    if(!state.consent||this.blocked)return {ok:false,error:'invalid'};
    const {now}=await this.checkedNow(state);
    const today=dateAt(now,state.zone);
    const first=addDates(today,1-state.retention);
    const removed=await this.repo.maintain(snap,today,now);
    const retiredFocus=retireFocusBinding(state.features,state.focus.session);
    if(removed.length||snap.maintenanceChanged||retiredFocus)state.generation++;
    let reportDate:string|undefined;
    let changed=false;

    if(command.kind==='reflectionSet'){
      const normalized=normalizeMultiline(command.text,DAILY_REFLECTION_MAX);
      if(normalized===undefined||command.date<first||command.date>today)return {ok:false,error:'invalid'};
      reportDate=command.date;
      const existing=await this.repo.reflection(snap,command.date);
      if(normalized===null){
        if(existing&&existing.text!==null){
          const updated:DailyReflectionRecord|null=existing.focus.length?{...existing,text:null}:null;
          snap.pendingReflections={[command.date]:updated};
          changed=true;
        }
      }else if(existing?.text!==normalized){
        const updated:DailyReflectionRecord=existing?{...existing,text:normalized}:{version:1,date:command.date,text:normalized,focus:[]};
        snap.pendingReflections={[command.date]:updated};
        changed=true;
      }
    }else if(command.kind==='focusReflect'){
      const normalized=normalizeMultiline(command.text,FOCUS_REFLECTION_MAX);
      if(normalized===undefined)return {ok:false,error:'invalid'};
      const slip=state.focus.slip;
      if(!slip||slip.id!==command.slipId)return {ok:false,error:'stale'};
      const targetDate=dateAt(slip.finishedAt,state.zone);
      if(targetDate<first||targetDate>today)return {ok:false,error:'stale'};
      reportDate=targetDate;
      const existing=await this.repo.reflection(snap,targetDate);
      if(normalized===null){
        if(slip.reflection!==null||existing?.focus.some(e=>e.id===slip.id)){
          slip.reflection=null;
          if(existing){
            const focus=existing.focus.filter(e=>e.id!==slip.id);
            const updated:DailyReflectionRecord|null=existing.text!==null||focus.length?{...existing,focus}:null;
            snap.pendingReflections={[targetDate]:updated};
          }
          changed=true;
        }
      }else{
        const entry:FocusReflectionEntry={
          id:slip.id,finishedAt:slip.finishedAt,mode:slip.mode,plannedMs:slip.plannedMs,
          elapsedMs:slip.elapsedMs,intention:slip.intention,reflection:normalized,
        };
        const focus=existing?[...existing.focus]:[];
        const idx=focus.findIndex(e=>e.id===slip.id);
        if(idx>=0)focus[idx]=entry;
        else{
          if(focus.length>=FOCUS_REFLECTIONS_PER_DAY_MAX)return {ok:false,error:'limit'};
          focus.push(entry);
        }
        focus.sort((a,b)=>a.finishedAt-b.finishedAt||(a.id<b.id?-1:a.id>b.id?1:0));
        slip.reflection=normalized;
        snap.pendingReflections={[targetDate]:{version:1,date:targetDate,text:existing?.text??null,focus}};
        changed=true;
      }
    }else if(command.kind==='focusReflectionSet'){
      const normalized=normalizeMultiline(command.text,FOCUS_REFLECTION_MAX);
      if(normalized===undefined)return {ok:false,error:'invalid'};
      if(command.date<first||command.date>today)return {ok:false,error:'stale'};
      reportDate=command.date;
      const existing=await this.repo.reflection(snap,command.date);
      const idx=existing?.focus.findIndex(e=>e.id===command.id)??-1;
      if(!existing||idx<0)return {ok:false,error:'stale'};
      const focus=[...existing.focus];
      if(normalized===null){
        focus.splice(idx,1);
        if(state.focus.slip?.id===command.id)state.focus.slip.reflection=null;
        const updated:DailyReflectionRecord|null=existing.text!==null||focus.length?{...existing,focus}:null;
        snap.pendingReflections={[command.date]:updated};
        changed=true;
      }else{
        focus[idx]={...focus[idx]!,reflection:normalized};
        if(state.focus.slip?.id===command.id)state.focus.slip.reflection=normalized;
        snap.pendingReflections={[command.date]:{...existing,focus}};
        changed=true;
      }
    }else{
      const key=exclusionKey(command.key);
      if(!key||key!==command.key||state.exclusions.includes(key))return {ok:false,error:'invalid'};
      const normalized=normalizeSingleLine(command.text,SITE_NOTE_MAX);
      if(normalized===undefined)return {ok:false,error:'invalid'};
      const existing=await this.repo.siteNotes(snap);
      const notes=existing?{...existing.notes}:{};
      if(normalized===null){
        if(Object.hasOwn(notes,key)){
          delete notes[key];
          snap.pendingSiteNotes=Object.keys(notes).length?{version:1,notes}:null;
          changed=true;
        }
      }else if(notes[key]!==normalized){
        if(!Object.hasOwn(notes,key)&&Object.keys(notes).length>=SITE_NOTES_MAX)return {ok:false,error:'limit'};
        notes[key]=normalized;
        snap.pendingSiteNotes={version:1,notes};
        changed=true;
      }
    }

    if(!changed&&!removed.length&&!snap.maintenanceChanged&&!retiredFocus&&!Object.keys(snap.pending??{}).length){
      return {ok:true,report:await this.report(reportDate,false,scope)};
    }
    this.boundSource=state.features.pending?.source;
    await this.commit(snap,{},removed);
    if(retiredFocus)this.guard?.changed();
    await this.port.alarms(state.status==='on'&&!this.blocked&&await this.port.permit(),this.retained(state,snap));
    this.port.invalidate();
    return {ok:true,report:await this.report(reportDate,false,scope)};
  }
  private async handleNoteCommand(
    command:Extract<Command,{kind:'reflectionSet'|'focusReflect'|'focusReflectionSet'|'siteNoteSet'}>,
    scope:'options'|'popup',
  ):Promise<Response>{
    const run=async()=>this.applyNoteCommand(await this.read(false),command,scope);
    try{
      return await run();
    }catch(error){
      if(error instanceof ClockRollback){
        await this.handleFailure(error);
        return {ok:false,error:'clock'};
      }
      if(error instanceof StaleRevision)return {ok:false,error:'stale'};
      if(error instanceof DOMException&&error.name==='QuotaExceededError'){
        try{
          const pruneSnap=await this.read(true);
          const {now}=await this.checkedNow(pruneSnap.state);
          const today=dateAt(now,pruneSnap.state.zone);
          const removed=await this.repo.maintain(pruneSnap,today,now);
          const retiredFocus=retireFocusBinding(pruneSnap.state.features,pruneSnap.state.focus.session);
          if(removed.length||pruneSnap.maintenanceChanged||retiredFocus||Object.keys(pruneSnap.pending??{}).length){
            if(removed.length||pruneSnap.maintenanceChanged||retiredFocus)pruneSnap.state.generation++;
            this.boundSource=pruneSnap.state.features.pending?.source;
            await this.commit(pruneSnap,{},removed);
            if(retiredFocus)this.guard?.changed();
            return await run();
          }
          return {ok:false,error:'quota'};
        }catch(retryError){
          if(retryError instanceof ClockRollback){await this.handleFailure(retryError);return {ok:false,error:'clock'};}
          if(retryError instanceof StaleRevision)return {ok:false,error:'stale'};
          if(retryError instanceof DOMException&&retryError.name==='QuotaExceededError')return {ok:false,error:'quota'};
          await this.handleFailure(retryError);
          return {ok:false,error:'interrupted'};
        }
      }
      await this.handleFailure(error);
      return {ok:false,error:'interrupted'};
    }
  }
  private async handleDiagnostics(command:Extract<Command,{kind:'diagnosticsRead'|'diagnosticsClear'|'diagnosticsSet'}>,scope:'options'|'popup',fence:number):Promise<Response>{
    if(scope!=='options')return {ok:false,error:'invalid'};
    try{
      const snap=await this.repo.read(false,false),state=snap.state;
      if(!state.consent||fence!==this.fence)return {ok:false,error:'invalid'};
      const now=this.port.now(),mono=this.port.monotonic?.();
      const disabling=command.kind==='diagnosticsSet'&&!command.enabled;
      if(!disabling&&(!Number.isSafeInteger(now)||now<Math.max(state.watermark,state.focus.session?.watermark??0)||this.clockHeld||
        this.anchorWall!==null&&this.anchorMono!==null&&mono!==undefined&&this.clockDrift(now,mono,this.anchorWall,this.anchorMono)))
        return {ok:false,error:'clock'};
      if(command.kind==='diagnosticsSet'){
        if(command.enabled){state.diagnostics??=newDiagnostics(now);}
        else delete state.diagnostics;
      }else if(command.kind==='diagnosticsClear'&&state.diagnostics){
        state.diagnostics=newDiagnostics(now);
      }
      // Retention writes are normally handled by existing tracking/maintenance
      // transactions. Explicit reads filter their snapshot without changing the clock.
      if(!disabling){
        const today=dateAt(now,state.zone);
        pruneDiagnostics(state.diagnostics,addDates(today,1-DIAGNOSTIC_DAYS),today);
      }
      if(command.kind!=='diagnosticsRead'&&!await this.repo.commit(snap,{},[],()=>fence===this.fence))
        return {ok:false,error:'stale'};
      return {ok:true,diagnostics:diagnosticReport(state.diagnostics,state.idle,state.audio)};
    }catch(error){
      if(error instanceof ClockRollback)return {ok:false,error:'clock'};
      if(error instanceof StaleRevision)return {ok:false,error:'stale'};
      if(error instanceof DOMException&&error.name==='QuotaExceededError')return {ok:false,error:'quota'};
      return {ok:false,error:'interrupted'};
    }
  }
  command(command:Command,sender?:{tab:number;window:number;document:string},scope:'options'|'popup'='popup'):Promise<Response>{
    if(command.kind==='popupClosed'){this.popupClosed(false);return Promise.resolve({ok:true});}
    const epoch=this.targetEpoch;
    const stops=command.kind==='pause'||command.kind==='reset';
    const accountingChanges=stops||['start','resume','exclude','include','estimate','delete','rule'].includes(command.kind);
    const badgeCancel=accountingChanges||command.kind==='badgePreference'&&!command.enabled;
    if(badgeCancel){this.cancelBadgeRecovery();this.cancelBlurGrace();this.postPopupGrace=false;this.blurSettled=false;void this.badge?.clear();}
    if(accountingChanges){this.fence++;this.sequence++;this.activity='checking';this.verified=null;this.settleEpisode=false;this.cancelSettle();this.cancelSoundConfirm();this.port.invalidate();}
    else if(['retention','archive','preferences','badgePreference','focusPreferences'].includes(command.kind)){this.port.invalidate();}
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
          await this.port.clearSession?.();
          await this.port.latch(false);
          await this.port.alarms(false,false);await this.cancelEffects();this.guardFailures=0;
          this.recoveryCheckedDate=null;this.hasRecovery=false;this.knownNonce=null;
          this.anchorWall=null;this.anchorMono=null;this.clockCandidate=null;this.sessionClockHold=null;this.clockHeld=false;
          void this.focusBadge?.clear();
          await this.clearReminder(true);
          await this.reminder?.revoke();
          this.blocked=false;this.port.invalidate();
          return {ok:true,report:await this.report(undefined,false,scope)};
        }
        if(command.kind==='diagnosticsRead'||command.kind==='diagnosticsClear'||command.kind==='diagnosticsSet')return await this.handleDiagnostics(command,scope,fence);
        if(command.kind==='reflectionSet'||command.kind==='focusReflect'||command.kind==='focusReflectionSet'||command.kind==='siteNoteSet'){
          return await this.handleNoteCommand(command,scope);
        }
        if(command.kind==='reminder'){
          if(!this.reminder)return {ok:false,error:'reminder-failed'};
          const snap=await this.read(),state=snap.state;
          if(!state.consent||reminderFence!==this.reminderFence)return {ok:false,error:'invalid'};
          const changed=command.minute!==state.reminder.minute;
          if(!command.enabled||changed)state.features.reminderPending=null;
          // Private testing: a newly chosen future time can re-arm today's reminder.
          // Keeping the attempt date on unchanged or elapsed times rejects duplicates.
          const {now}=await this.checkedNow(state),due=reminderAt(dateAt(now,state.zone),command.minute,state.zone);
          const rearm=changed&&due!==null&&due>now;
          state.reminder={...state.reminder,enabled:command.enabled,minute:command.minute,lastDate:rearm?null:state.reminder.lastDate};
          if(!await this.commit(snap,{},[],()=>reminderFence===this.reminderFence))return {ok:false,error:'reminder-failed'};
          if(command.enabled)await this.syncReminder(state,state.status==='on'&&!this.blocked&&await this.port.permit());
          else await this.clearReminder(true);
          this.port.invalidate();
          return {ok:true,report:await this.report(undefined,false,scope)};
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
            if(await this.commit(snap,{},[],()=>reminderFence===this.reminderFence&&fence===this.fence)){
              await this.syncToolbarIndicator(state);
              this.port.reminderChanged?.();
            }
          }
          return {ok:true};
        }
        if(command.kind==='read'){
          const signal=this.capture({kind:'refresh'});
          const activity=await this.reconcileWithRetry(signal,false,false,false,true);
          // Give transient focus changes one fresh, foreground-verified observation.
          // The prior uncertain interval stays discarded; this never replays it.
          if((activity==='checking'||activity==='no-focus')&&signal.fence===this.fence)
            await this.reconcileWithRetry(this.capture({kind:'refresh'}),false,false,true,true);
          return {ok:true,report:await this.report(command.date,command.week,scope)};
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
          if(pre.state.status==='on'&&fence===this.fence)await this.reconcileWithRetry(this.capture({kind:'refresh'}));
        }
        const snap=await this.read(command.kind==='delete'||command.kind==='retention'),state=snap.state;
        let now:number,clockSafe=true;
        try{now=(await this.checkedNow(state)).now;}catch(error){
          if(!(error instanceof ClockRollback)||command.kind!=='pause')throw error;
          clockSafe=false;
          now=Math.max(state.watermark,state.focus.session?.watermark??0);
        }
        const days=await this.dates(snap,now,now);
        const removed=clockSafe?await this.repo.maintain(snap,dateAt(now,state.zone),now):[];
        const f=state.features,today=dateAt(now,state.zone),day=days[today];
        const wasAlert=f.alerts;
        if(clockSafe)rollover(f,today);
        if(command.kind==='sites'){
          if(!state.consent||this.blocked||command.key&&state.exclusions.includes(command.key))return {ok:false,error:'invalid'};
          const notesRec=state.hasSiteNotes?await this.repo.siteNotes(snap):null;
          const keys=command.key?[command.key]:[...new Set([...Object.keys(f.rules),...Object.keys(notesRec?.notes??{})])].sort();
          const sites=keys.map(key=>{
            const r=f.rules[key];
            return {key,minutes:r?.minutes??0,ask:r?.ask??false,mode:r?.mode??'Gentle',limit:r?.limit??0,used:day?.sites[key]?.ms??0,note:notesRec?.notes[key]??null};
          });
          return {ok:true,directory:{date:today,generation:state.generation,partial:!day||day.partial,sites}};
        }
        if(command.kind==='slip'||command.kind==='answer'){
          const b=f.pending,guard=this.guard;
          const stale={ok:false,error:'stale'} as const;
          const current=()=>!this.blocked&&this.fence===fence&&epoch===this.targetEpoch&&dateAt(this.port.now(),state.zone)===today;
          const focusOutcome=reconcileFocus(state.focus,now,state.zone);
          const retiredFocus=retireFocusBinding(f,state.focus.session);
          if(removed.length||snap.maintenanceChanged||focusOutcome.completed||retiredFocus){
            if(focusOutcome.completed){
              state.generation++;
              this.prepareFocusCompletion(state,focusOutcome,false,this.activity);
            }
            const tracking=state.status==='on'&&!this.blocked&&await this.port.permit();
            const shouldOpen=focusOutcome.completed?this.claimFocusPopup(state,this.activity,tracking):false;
            this.boundSource=f.pending?.source;
            if(await this.commit(snap,days,removed,current)){
              if(retiredFocus)guard?.changed();
              if(focusOutcome.completed||retiredFocus){
                await this.port.alarms(tracking,this.retained(state,snap));
                this.syncFocusBadge(state);
                await this.syncToolbarIndicator(state);
                await this.plan(state,days).catch(()=>{});
                this.port.invalidate();
                if(shouldOpen&&this.reminder&&current()){
                  await this.reminder.openPopup(state.idle,this.canOpenPopup(fence,epoch,state)).catch(()=>{});
                }
              }
            }
          }
          if(!f.pending||!b||!guard||!sender||sender.document!==b.document||sender.window!==b.window||sender.tab!==f.helpers[b.window]||!current()||
            state.status!=='on'||!await this.port.permit()||state.nonce!==await this.port.nonce()||
            !await guard.active(sender.tab,b.window,state.idle,sender.document).catch(()=>false)||!current())return stale;
          this.boundSource=b.source;
          if(b.action==='Focus'){
            const fs=state.focus.session;
            if(!fs||fs.phase!=='focus'||fs.paused||fs.revision!==b.revision||focusAllowsSite(fs,b.key))return stale;
            if(command.kind==='slip'){
              if(fs.lastBlockedKey!==b.key){
                fs.blocks++;fs.lastBlockedKey=b.key;
                if(!await this.commit(snap,days,removed,current))return stale;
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
              if(!await this.commit(snap,days,removed,current))return stale;
              guard.changed();
              if(current())await guard.dismiss?.(b,sender.tab,current).catch(()=>{this.guardFailures++;});
              return {ok:true};
            }
            finishFocus(state.focus,now,state.zone);state.generation++;
            if(!await this.commit(snap,days,removed,current))return stale;
            guard.changed();
            this.syncFocusBadge(state);
            await this.syncToolbarIndicator(state);
            await this.port.alarms(true,this.retained(state,snap));
            await this.plan(state,days).catch(()=>{this.guardFailures++;});
            this.port.invalidate();
            if(current())await guard.resume(b,sender.tab,state.idle,current).catch(()=>{this.guardFailures++;});
            if(current()&&fence===this.fence){this.fence++;await this.reconcileWithRetry(this.capture({kind:'refresh'}));}
            return {ok:true};
          }
          const r=f.rules[b.key],u=day?.sites[b.key]?.ms??0;
          if(!r||r.revision!==b.revision||decision(r,u)!==b.action)return stale;
          if(command.kind==='slip')return {ok:true,slip:{id:b.id,key:b.key,action:b.action,inline:b.inline,minutes:r.minutes,
            used:u,limit:r.mode==='Gentle'?0:r.limit,intended:r.choice?.duration??0,consumed:r.choice?u-r.choice.start:0,
            grants:day?.notes?.[b.key]?.grants??0,reset:addDates(today,1),zone:state.zone,voice:state.voice,theme:state.theme}};
          if(command.id!==b.id||!answer(r,day,b.key,b.action,command.minutes,now))return stale;
          f.pending=null;
          if(!await this.commit(snap,days,removed,current))return stale;
          guard.changed();
          await this.plan(state,days).catch(()=>{this.guardFailures++;});
          if(command.minutes!==null&&current())await guard.resume(b,sender.tab,state.idle,current).catch(()=>{this.guardFailures++;});
          return {ok:true};
        }
        if(command.kind==='alerts'){
          if(!state.consent||command.enabled&&!hasGentle(f))return {ok:false,error:'invalid'};
          if(command.enabled&&!await this.gentleAllowed())return {ok:false,error:'reminder-permission'};
          f.alerts=command.enabled;
          if(!await this.commit(snap,days,removed,()=>alertFence===this.alertFence))return {ok:false,error:'stale'};
          if(!command.enabled){
            await this.reminder?.gentle?.(false);
            await this.reminder?.revoke();
          }
          this.port.invalidate();return {ok:true,report:await this.report(undefined,false,scope)};
        }
        if(command.kind==='pause'){
          const first=await latch;clearVisits(f);f.reminderPending=null;await this.cancelEffects();
          stop(state,days);
          stopAttributionOnTrackingPause(state.focus,now,state.zone);
          if(clockSafe&&state.focus.session)reconcileFocus(state.focus,now,state.zone);
          if(state.consent)state.status='paused';
          if(clockSafe)for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          if(state.consent||Object.keys(state.refs).length)await this.commit(snap,days,removed);
          const second=await this.port.latch(false).then(()=>true,()=>false);
          await this.port.alarms(false,this.retained(state,snap));
          if(!clockSafe){
            this.blocked=!(first||second);
            if(this.blocked)return {ok:false,error:'stop-failed'};
            await this.holdClock();return {ok:true};
          }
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
          if(command.kind==='resume'&&state.focus.session){
            const out=reconcileFocus(state.focus,now,state.zone);
            this.prepareFocusCompletion(state,out,state.nonce!==await this.port.nonce(),null);
            this.claimFocusPopup(state,null,false);
          }
          state.status='on';state.nonce=await this.port.nonce();this.knownNonce=state.nonce;state.watermark=now;
          for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          await this.commit(snap,days,removed);
          if(fence!==this.fence)return {ok:false,error:'interrupted'};
          await this.port.latch(true);
          if(fence!==this.fence){await this.port.latch(false);return {ok:false,error:'interrupted'};}
          this.fence++;
          this.blocked=false;this.failedReads=0;
          await this.syncToolbarIndicator(state);
          await this.reconcileWithRetry(this.capture({kind:'refresh'}));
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
            await this.commit(snap,days,removed);
            this.port.invalidate();
          }
          return {ok:true,chime:play};
        }else if(command.kind==='focusAcknowledge'||command.kind==='focusViewed'){
          if(!state.consent)return {ok:false,error:'invalid'};
          if(acknowledgeFocusCompletion(state.focus)){
            state.generation++;
            await this.commit(snap,days,removed);
            await this.syncToolbarIndicator(state);
            this.port.invalidate();
          }
          if(command.kind==='focusViewed')return {ok:true};
          return {ok:true,report:await this.report(undefined,false,scope)};
        }else if(command.kind==='valuationRead'){
          if(!state.consent)return {ok:false,error:'invalid'};
          return {ok:true,valuation:state.valuation};
        }else if(command.kind==='valuationSet'){
          if(!state.consent)return {ok:false,error:'invalid'};
          state.valuation=command.config;state.generation++;
          await this.commit(snap,days,removed);
          this.port.invalidate();
          return {ok:true,valuation:state.valuation,report:await this.report(undefined,false,scope)};
        }else if(command.kind==='focusStart'||command.kind==='focusPause'||command.kind==='focusResume'||command.kind==='focusFinish'||command.kind==='focusCancel'||command.kind==='focusBreak'||command.kind==='focusDismiss'||command.kind==='focusPreferences'){
          if(!state.consent)return {ok:false,error:'invalid'};
          reconcileFocus(state.focus,now,state.zone);
          if(command.kind==='focusStart'){
            if(!state.focus.session){
              const normalized=command.list.map(exclusionKey);
              if(normalized.some(k=>!k||state.exclusions.includes(k)))return {ok:false,error:'invalid'};
              const list=[...new Set(normalized as string[])];
              if(command.policy!=='timer'&&!list.length)return {ok:false,error:'invalid'};
              if(!startFocus(state.focus,{focusMinutes:command.focusMinutes,breakMinutes:command.breakMinutes,policy:command.policy,list,intention:command.intention},now,state.zone,state.status==='on'&&!this.blocked&&await this.port.permit()))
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
          const retiredFocus=retireFocusBinding(f,state.focus.session);
          this.boundSource=f.pending?.source;
          await this.commit(snap,days,removed);
          if(retiredFocus)this.guard?.changed();
          const tracking=state.status==='on'&&!this.blocked&&await this.port.permit();
          await this.port.alarms(tracking,this.retained(state,snap));
          await this.syncToolbarIndicator(state);
          if(!this.syncFocusBadge(state)&&tracking&&fence===this.fence){
            await this.reconcileWithRetry(this.capture({kind:'refresh'}));
          }
          await this.plan(state,days).catch(()=>{});
        }else{
          if(!state.consent)return {ok:false,error:'invalid'};
          const clearPending=!['badgePreference','preferences','retention','archive'].includes(command.kind);
          const clearedPending=clearPending&&!!f.pending;
          if(clearPending)f.pending=null;
          let retiredFocus=false;
          if(command.kind==='rule'){
            const {key,minutes,mode,confirm}=command,old=f.rules[key];
            if(command.date!==today||command.generation!==state.generation||state.exclusions.includes(key)||
              !old&&Object.keys(f.rules).length>=500||minutes&&!confirm&&(minutes!==old?.minutes||mode!==old.mode)&&(day?.sites[key]?.ms??0)>=minutes*MINUTE)return {ok:false,error:'stale'};
            this.guardFailures=0;
            if(old&&old.minutes===minutes&&old.mode===mode&&old.ask===command.ask)return {ok:true,report:await this.report(undefined,false,scope)};
            edit(f,key,command,today,day);
            stop(state,days);
          }else if(command.kind==='badgePreference'){
            f.badge=command.enabled;
          }else if(command.kind==='retention'){
            state.retention=command.days;
            removed.push(...await this.repo.maintain(snap,dateAt(now,state.zone),now));
            retiredFocus=retireFocusBinding(f,state.focus.session);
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
            retiredFocus=retireFocusBinding(f,state.focus.session);
            const id=state.refs[command.date];
            if(id)removed.push(id);
            delete state.refs[command.date];delete days[command.date];
            if(state.diagnostics)delete state.diagnostics.days[command.date];
            const reflectionId=state.reflectionRefs[command.date];
            if(reflectionId)removed.push(reflectionId);
            delete state.reflectionRefs[command.date];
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
                if(f.pending?.key===key){f.pending=null;}
                if(state.hasSiteNotes){
                  const notesRec=await this.repo.siteNotes(snap);
                  if(notesRec&&Object.hasOwn(notesRec.notes,key)){
                    delete notesRec.notes[key];
                    snap.pendingSiteNotes=Object.keys(notesRec.notes).length?notesRec:null;
                  }
                }
                state.exclusions=[...new Set([...state.exclusions,key])];
              }else state.exclusions=state.exclusions.filter(k=>k!==key);
            }else if(command.kind==='estimate'){
              state.idle=command.idle;state.audio=command.audio;
            }
            stop(state,days);state.version++;
          }
          for(const d of Object.keys(days))if(d<addDates(dateAt(now,state.zone),1-state.retention))delete days[d];
          this.boundSource=f.pending?.source;
          await this.commit(snap,days,removed);
          if(clearedPending||retiredFocus)this.guard?.changed();
          await this.port.alarms(state.status==='on'&&!this.blocked&&await this.port.permit(),this.retained(state,snap));
          this.syncFocusBadge(state);
          await this.syncToolbarIndicator(state);
          await this.plan(state,days).catch(()=>{});
          if(wasAlert&&!f.alerts){
            await this.reminder?.gentle?.(false);
            await this.reminder?.revoke();
          }
          if(fence===this.fence){
            const shouldRefresh=command.kind==='badgePreference'?command.enabled:accountingChanges;
            if(shouldRefresh&&state.status==='on'&&await this.port.permit())await this.reconcileWithRetry(this.capture({kind:'refresh'}));
          }
        }
        this.port.invalidate();
        return {ok:true,report:await this.report(undefined,false,scope)};
      }catch(error){
        if(command.kind==='reminder'&&!(error instanceof ClockRollback)){this.reminderProblem=true;await this.clearReminder(true);return {ok:false,error:'reminder-failed'};}
        await this.handleFailure(error);
        return {ok:false,error:error instanceof ClockRollback?'clock':stops?'stop-failed':'interrupted'};
      }
    });
  }
  private async report(requested?:string,week=false,scope:'options'|'popup'='popup'):Promise<Report>{
    const snap=await this.read(true),s=snap.state;
    const {now}=await this.checkedNow(s);
    const today=dateAt(now,s.zone), date=requested??today;
    const removed=await this.repo.maintain(snap,today,now);
    const retiredFocus=retireFocusBinding(s.features,s.focus.session);
    if(removed.length||snap.maintenanceChanged||retiredFocus||Object.keys(snap.pending??{}).length){
      s.generation++;
      this.boundSource=s.features.pending?.source;
      await this.commit(snap,{},removed);
      if(retiredFocus)this.guard?.changed();
      this.port.invalidate();
    }
    const permit=await this.port.permit();
    if(this.blocked||s.status==='on'&&!permit)throw Error('Tracking interrupted');
    const isOptions=scope==='options';
    const start=week?addDates(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7)):date;
    const current=Array.from({length:week?7:1},(_,i)=>addDates(start,i));
    const previous=current.map(d=>addDates(d,week?-7:-1));
    const recapStart=addDates(today,-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7)-7);
    const recapDates=Array.from({length:7},(_,i)=>addDates(recapStart,i));
    const day=await this.repo.days(snap,[...current,...previous,date,addDates(date,-1),...recapDates]);
    const reflectionRec=isOptions&&!week&&s.reflectionRefs[date]?await this.repo.reflection(snap,date):null;
    await this.checkedNow(s);
    const d=day[date]??null,y=day[addDates(date,-1)];
    const foreground=s.status==='on'&&s.cursor?.date===today&&s.cursor.mode!=='none'?s.cursor.candidate?.site:undefined;
    const currentRule=foreground&&s.features.date===today?s.features.rules[foreground]:undefined;
    const focusSession=s.focus.session?(()=>{const {list,...rest}=s.focus.session;return {...rest,intention:isOptions?rest.intention:null,listCount:list.length};})():null;
    const focusSlip=s.focus.slip?(isOptions?s.focus.slip:{...s.focus.slip,intention:null,reflection:null}):null;
    const focus:FocusReport={badge:s.focus.badge,sound:s.focus.sound,autoOpen:s.focus.autoOpen,session:focusSession,slip:focusSlip,completion:s.focus.completion};
    const focusDates=[...new Set([...(s.focus.session?.dates??[]),...(s.focus.slip?.dates??[]),...(s.focus.completion?.dates??[])])].sort().reverse();
    const reflectionDates=isOptions?Object.keys(s.reflectionRefs).sort().reverse():[];
    return {workerProtocol:REPORT_PROTOCOL,status:s.status,zone:s.zone,idle:s.idle,audio:s.audio,exclusions:s.exclusions,
      today,dates:[...new Set([...Object.keys(s.refs),...(snap.recovery?[snap.recovery.date]:[])])].sort().reverse(),focusDates,recovery:snap.recovery??null,day:d,retention:s.retention,archiveStart:s.archiveStart,archiveDates:Object.keys(s.summaryRefs).sort().reverse(),theme:s.theme,voice:s.voice,siteHumor:s.siteHumor,periodDays:current.flatMap(d=>day[d]?[day[d]]:[]),previousDays:previous.flatMap(d=>day[d]?[day[d]]:[]),cutoff:quarterAt(now,s.zone),recapReady:recapDates.filter(d=>day[d]&&total(day[d]!)>0).length>=3,revision:snap.revision,generation:s.generation,
      comparison:d&&y?compare(d,y,date===today?quarterAt(now,s.zone):96,s.zone):null,
      alerts:s.features.alerts,badge:s.features.badge,gentle:hasGentle(s.features),guardProblem:this.guardFailures>=3,
      reachedSite:foreground&&currentRule?.mode==='Gentle'&&currentRule.noticed?foreground:null,
      reminderEnabled:s.reminder.enabled,reminderMinute:s.reminder.minute,reminderAvailable:s.reminder.enabled&&!this.reminderProblem,reminderPending:s.status==='on'?s.features.reminderPending:null,
      focus,valuationEnabled:s.valuation!==null,
      reflection:reflectionRec?.text??null,focusReflections:reflectionRec?.focus??[],reflectionDates,
      ...(isOptions?{diagnosticDates:Object.keys(s.diagnostics?.days??{}).sort().reverse()}:{}),
      activity:s.status==='on'?this.activity:null};
  }
}
