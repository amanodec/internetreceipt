import { civilBounds, dateAt, MAX_GAP, verifiedInterval, type Candidate, type Cursor } from './core';
import { focusBadgeView, type FocusSession } from './focus';
import type { BrowserPort, Sample } from './browser';

export type BadgeFrame={cursor:Cursor&{candidate:Candidate};zone:string;idle:number;used:number};
type BadgeView={tab:number;text:string};
export type GlobalBadgeView={text:string;title:string;breakPhase:boolean};
export interface BadgeDisplay {
  paint(view:BadgeView|null):Promise<void>;
  paintGlobal?(view:GlobalBadgeView|null):Promise<void>;
}

const HOUR=3_600_000;
const TENTH_HOUR=HOUR/10;
const unit=(ms:number)=>ms<60000?1000:ms<HOUR?60000:ms<10*HOUR?TENTH_HOUR:HOUR;
export function badgeText(ms:number){
  const step=unit(ms);
  const units=Math.floor(ms/step);
  if(step===TENTH_HOUR)return units/10+'h';
  return units+(step===1000?'s':step===60000?'m':'h');
}

export function badgeEstimate(frame:BadgeFrame,sample:Sample,at:number,end:number){
  const {cursor,zone,used}=frame;
  if(!sample.candidate||sample.idle==='locked'||cursor.mode==='active'&&sample.idle!=='active'||end<at||dateAt(at,zone)!==cursor.date||dateAt(end,zone)!==cursor.date||
    !verifiedInterval(cursor,sample.candidate,{at,end,idle:sample.idle,hint:{kind:'refresh'}}))return null;
  return used+(cursor.mode==='none'?0:at-cursor.end);
}

// A display-only preview. Never commits a slice, changes a cursor, or wakes a site rule.
// The normal checkpoint refreshes this after a suspended MV3 worker wakes again.
export class ToolbarBadge {
  private epoch=0;
  private timer:ReturnType<typeof setTimeout>|undefined;
  private tail:Promise<void>=Promise.resolve();
  private last:BadgeView|null|undefined;
  private frame:BadgeFrame|null=null;
  private boundary:{date:string;zone:string;next:number}|undefined;
  constructor(private browser:Pick<BrowserPort,'now'|'permit'|'sample'>,private display:BadgeDisplay,private refresh:()=>void=()=>{},private shouldHold:()=>boolean=()=>false){}
  get tab(){return this.frame?.cursor.candidate.tab;}
  hold(){
    ++this.epoch;
    clearTimeout(this.timer);this.timer=undefined;
  }
  clear(){return this.update(null);}
  update(frame:BadgeFrame|null){
    const epoch=++this.epoch;
    clearTimeout(this.timer);this.timer=undefined;
    const now=this.browser.now();
    if(frame&&(now<frame.cursor.end||now-frame.cursor.end>MAX_GAP||dateAt(now,frame.zone)!==frame.cursor.date))frame=null;
    this.frame=frame;
    if(!frame)return this.paint(null,epoch);
    const tab=frame.cursor.candidate.tab;
    const result=this.paint({tab,text:badgeText(frame.used)},epoch);
    if(frame.cursor.mode!=='none'){
      if(this.boundary?.date!==frame.cursor.date||this.boundary.zone!==frame.zone){
        this.boundary={date:frame.cursor.date,zone:frame.zone,next:civilBounds(frame.cursor.date,frame.zone).next};
      }
      this.schedule(frame,frame.used,frame.cursor.end,this.boundary.next,epoch);
    }
    return result;
  }
  private paint(view:BadgeView|null,epoch:number){
    this.tail=this.tail.then(async()=>{
      if(epoch!==this.epoch)return;
      if(this.last!==undefined&&(view===null?this.last===null:this.last?.tab===view.tab&&this.last.text===view.text))return;
      try{await this.display.paint(view);this.last=view;}
      catch{this.last=undefined;}
    });
    return this.tail;
  }
  private schedule(frame:BadgeFrame,ms:number,at:number,midnight:number,epoch:number){
    const next=at+unit(ms)-ms%unit(ms);
    const when=Math.min(next,midnight,frame.cursor.end+MAX_GAP+1);
    this.timer=setTimeout(()=>{void this.tick(frame,midnight,epoch);},Math.max(1,when-this.browser.now()));
  }
  private async tick(frame:BadgeFrame,midnight:number,epoch:number){
    if(epoch!==this.epoch)return;
    this.timer=undefined;
    const at=this.browser.now();
    if(at>=midnight){void this.clear();this.refresh();return;}
    if(at-frame.cursor.end>MAX_GAP||at<frame.cursor.end){void this.clear();this.refresh();return;}
    try{
      if(!await this.browser.permit()){if(epoch===this.epoch)await this.clear();return;}
      if(epoch!==this.epoch)return;
      const sample=await this.browser.sample(frame.idle),end=this.browser.now();
      const ms=badgeEstimate(frame,sample,at,end);
      if(epoch!==this.epoch)return;
      if(ms===null){
        if(sample.idle!=='locked'&&sample.reason==='no-focus'&&this.shouldHold()){this.hold();this.refresh();return;}
        void this.clear();if(sample.idle!=='locked')this.refresh();return;
      }
      await this.paint({tab:frame.cursor.candidate.tab,text:badgeText(ms)},epoch);
      if(epoch===this.epoch)this.schedule(frame,ms,at,midnight,epoch);
    }catch{if(epoch===this.epoch){void this.clear();this.refresh();}}
  }
}

export class FocusBadge {
  private epoch=0;
  private timer:ReturnType<typeof setTimeout>|undefined;
  private tail:Promise<void>=Promise.resolve();
  private last:GlobalBadgeView|null|undefined;
  constructor(private now:()=>number,private display:BadgeDisplay,private onDeadline:()=>void=()=>{}){}
  clear(){return this.update(null);}
  update(session:FocusSession|null){
    const epoch=++this.epoch;
    clearTimeout(this.timer);this.timer=undefined;
    if(!session){return this.paint(null,epoch);}
    const view=focusBadgeView(session,this.now());
    const payload:GlobalBadgeView={text:view.text,title:view.title,breakPhase:session.phase==='break'};
    const result=this.paint(payload,epoch);
    if(view.nextBoundaryMs!==null){
      this.schedule(session,view.nextBoundaryMs,epoch);
    }
    return result;
  }
  private paint(view:GlobalBadgeView|null,epoch:number){
    this.tail=this.tail.then(async()=>{
      if(epoch!==this.epoch)return;
      if(this.last!==undefined&&(view===null?this.last===null:this.last?.text===view.text&&this.last.title===view.title&&this.last.breakPhase===view.breakPhase))return;
      try{await this.display.paintGlobal?.(view);this.last=view;}
      catch{this.last=undefined;}
    });
    return this.tail;
  }
  private schedule(session:FocusSession,when:number,epoch:number){
    this.timer=setTimeout(()=>{
      if(epoch!==this.epoch)return;
      this.timer=undefined;
      const now=this.now();
      if(session.deadline!==null&&now>=session.deadline){
        void this.clear();
        this.onDeadline();
        return;
      }
      const view=focusBadgeView(session,now);
      void this.paint({text:view.text,title:view.title,breakPhase:session.phase==='break'},epoch);
      if(epoch===this.epoch&&view.nextBoundaryMs!==null)this.schedule(session,view.nextBoundaryMs,epoch);
    },Math.max(1,when-this.now()));
  }
}

// A single session-only tab identifier lets a restarted worker clear its prior badge.
// No website name or duration is stored in session storage.
export class ChromeBadge implements BadgeDisplay {
  private tab:number|null|undefined;
  private globalActive:boolean|undefined;
  private queue:Promise<void>=Promise.resolve();
  constructor(private defaultTitle:()=>string = ()=>'InternetReceipt'){}
  private enqueue(action:()=>Promise<void>){
    const next=this.queue.then(action,action);
    this.queue=next.catch(()=>{});
    return next;
  }
  private async clearTab(){
    if(this.tab===undefined){
      const {badgeTab}=await chrome.storage.session.get('badgeTab');
      this.tab=typeof badgeTab==='number'&&Number.isInteger(badgeTab)&&badgeTab>=0?badgeTab:null;
    }
    if(this.tab!==null&&this.tab!==undefined){
      const tabId=this.tab;
      try{
        await chrome.action.setBadgeText({tabId,text:undefined});
        await chrome.action.setTitle({tabId,title:this.defaultTitle()});
      }catch(error){
        if(await chrome.tabs.get(tabId).then(()=>true,()=>false))throw error;
      }
      await chrome.storage.session.remove('badgeTab');this.tab=null;
    }
  }
  private async clearGlobal(){
    if(this.globalActive===undefined){
      const {focusBadge}=await chrome.storage.session.get('focusBadge');
      this.globalActive=focusBadge===true;
    }
    if(this.globalActive){
      await chrome.action.setBadgeText({text:''});
      await chrome.action.setTitle({title:this.defaultTitle()});
      await chrome.storage.session.remove('focusBadge');
      this.globalActive=false;
    }
  }
  paint(view:BadgeView|null){
    return this.enqueue(async()=>{
      await this.clearGlobal();
      if(this.tab===undefined){
        const {badgeTab}=await chrome.storage.session.get('badgeTab');
        this.tab=typeof badgeTab==='number'&&Number.isInteger(badgeTab)&&badgeTab>=0?badgeTab:null;
      }
      if(this.tab!==null&&this.tab!==undefined&&this.tab!==view?.tab){
        const tabId=this.tab;
        try{
          await chrome.action.setBadgeText({tabId,text:undefined});
          await chrome.action.setTitle({tabId,title:this.defaultTitle()});
        }catch(error){
          // A closed tab automatically loses tab-specific action state. Keep the
          // recovery binding if a live tab could not be cleared.
          if(await chrome.tabs.get(tabId).then(()=>true,()=>false))throw error;
        }
        await chrome.storage.session.remove('badgeTab');this.tab=null;
      }
      if(!view)return;
      const tabId=view.tab;
      if(this.tab!==tabId){
        await chrome.storage.session.set({badgeTab:tabId});this.tab=tabId;
        await chrome.action.setBadgeBackgroundColor({color:'#DDF568'});
        await chrome.action.setBadgeTextColor({color:'#171717'});
      }
      await chrome.action.setBadgeText({tabId,text:view.text});
      await chrome.action.setTitle({tabId,title:`InternetReceipt · ${view.text} estimated time on this website today`});
    });
  }
  paintGlobal(view:GlobalBadgeView|null){
    return this.enqueue(async()=>{
      await this.clearTab();
      if(!view){
        await this.clearGlobal();
        return;
      }
      this.globalActive=true;
      await chrome.storage.session.set({focusBadge:true});
      await chrome.action.setBadgeBackgroundColor({color:view.breakPhase?'#E97860':'#DDF568'});
      await chrome.action.setBadgeTextColor({color:'#171717'});
      await chrome.action.setBadgeText({text:view.text});
      await chrome.action.setTitle({title:view.title});
    });
  }
}
