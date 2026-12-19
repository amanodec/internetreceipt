import type { Binding, Features } from './policy';
import type { Sample } from './browser';
import { canonicalSite } from './site';
export const WAKE='site-check';
export const route='options.html#intervention';
export interface GuardPort{
  schedule(when:number|null):Promise<void>;
  prepare(b:Binding,f:Features):Promise<number>;
  document(window:number,id:number):Promise<string>;
  show(b:Binding,id:number,idle:number,current:()=>boolean):Promise<void>;
  active(id:number,window:number,idle:number,document?:string):Promise<boolean>;
  resume(b:Binding,id:number,idle:number,current:()=>boolean):Promise<void>;
  dismiss?(b:Binding,id:number,current:()=>boolean):Promise<void>;
  changed():void;
}

export class ChromeGuard implements GuardPort {
  constructor(private sample:(idle:number)=>Promise<Sample>){}
  async schedule(when:number|null){
    const old=await chrome.alarms.get(WAKE);
    if(when===null){if(old)await chrome.alarms.clear(WAKE);return;}
    const target=Math.max(Date.now()+30000,when);
    if(!old||old.scheduledTime<=Date.now()||old.scheduledTime>target)await chrome.alarms.create(WAKE,{when:target});
  }
  changed(){void chrome.runtime.sendMessage({kind:'slipChanged'}).catch(()=>{});}
  private async context(window:number,id?:number){
    const entries=await chrome.runtime.getContexts({windowIds:[window],documentUrls:[chrome.runtime.getURL(route)],frameIds:[0],...(id===undefined?{}:{tabIds:[id]})});
    return entries.find(c=>c.tabId>=0&&!c.incognito);
  }
  async prepare(b:Binding,f:Features){
    const known=f.helpers[b.window];
    const existing=await this.context(b.window,known)??await this.context(b.window);
    if(existing)return existing.tabId;
    if(Object.keys(f.helpers).length>=500)throw Error('Helper limit');
    const tab=await chrome.tabs.create({active:false,windowId:b.window,url:chrome.runtime.getURL(route)});
    if(tab.id===undefined)throw Error('Missing helper');
    return tab.id;
  }
  // Wait only for the extension document to commit, never query a background page.
  async document(window:number,id:number){
    for(let n=0;n<16;n++){
      const context=await this.context(window,id);
      if(context?.documentId)return context.documentId;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    throw Error('Helper unavailable');
  }
  async show(b:Binding,id:number,idle:number,current:()=>boolean){
    if(!current()||(await this.context(b.window,id))?.documentId!==b.document)return;
    const sample=await this.sample(idle),a=sample.candidate;
    if(!current()||sample.idle!=='active'||a?.site!==b.key||a.tab!==b.source||a.window!==b.window)return;
    await chrome.tabs.update(id,{active:true});
    this.changed();
  }
  async active(id:number,window:number,idle:number,document?:string){
    const context=await this.context(window,id);
    if(!context||document&&context.documentId!==document)return false;
    const w=await chrome.windows.get(window);
    if(!w.focused||w.type!=='normal'||w.incognito||w.state==='minimized'||await chrome.idle.queryState(idle)!=='active')return false;
    const tabs=await chrome.tabs.query({windowId:window,active:true});
    return tabs.length===1&&tabs[0]?.id===id&&tabs[0].url===chrome.runtime.getURL(route);
  }
  async resume(b:Binding,id:number,idle:number,current:()=>boolean){
    if(!b.document||!await this.active(id,b.window,idle,b.document)||!current())return;
    await chrome.tabs.update(b.source,{active:true});
    // The source activation advances the coordinator fence. Clean up only the
    // same, now-inactive extension document, never a tab navigated by the user.
    if((await this.context(b.window,id))?.documentId!==b.document)return;
    const helper=await chrome.tabs.get(id);
    if(helper.windowId===b.window&&!helper.active&&!helper.incognito&&helper.url===chrome.runtime.getURL(route)&&!helper.pendingUrl){
      await chrome.tabs.remove(id);
    }
  }
  async dismiss(b:Binding,id:number,current:()=>boolean){
    if(b.action!=='Focus'||b.source===id||!current())return;
    const source=await chrome.tabs.get(b.source).catch(()=>null);
    if(!source||!current())return;
    const address=source.pendingUrl||source.url;
    if(source.id===b.source&&source.windowId===b.window&&!source.active&&!source.incognito&&address&&canonicalSite(address)===b.key){
      await chrome.tabs.remove(b.source).catch(()=>{});
    }
  }
}
