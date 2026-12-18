import { afterEach, expect, it, vi } from 'vitest';
import { ChromeGuard, route } from '../src/guard';
import type { Binding } from '../src/policy';

const binding:Binding={document:'helper-document',id:'decision',key:'example.com',window:1,source:2,revision:1,action:'entry',inline:false};
const helperId=3;
const url='chrome-extension://fixture/'+route;

function setup(overrides:Partial<chrome.tabs.Tab>={},document=binding.document){
  const update=vi.fn(async()=>({id:binding.source}));
  const remove=vi.fn(async()=>{});
  const get=vi.fn(async()=>({id:helperId,windowId:binding.window,active:false,incognito:false,url,...overrides}));
  vi.stubGlobal('chrome',{
    tabs:{update,remove,get},
    runtime:{getURL:()=>url,getContexts:async()=>[{tabId:helperId,incognito:false,documentId:document}]}
  });
  const guard=new ChromeGuard(async()=>({candidate:null,idle:'active',reason:'no-site'}));
  guard.active=vi.fn(async()=>true);
  return {guard,update,remove,get};
}
afterEach(()=>vi.unstubAllGlobals());

it('closes the resolved helper after reactivating the original source',async()=>{
  const {guard,update,remove}=setup();
  await guard.resume(binding,helperId,180,()=>true);
  expect(update).toHaveBeenCalledExactlyOnceWith(binding.source,{active:true});
  expect(remove).toHaveBeenCalledExactlyOnceWith(helperId);
  expect(update.mock.invocationCallOrder[0]).toBeLessThan(remove.mock.invocationCallOrder[0]!);
});
it.each([
  {active:true}, {url:'https://example.org'}, {pendingUrl:'https://example.org'}, {windowId:2}, {incognito:true}
])('leaves a changed helper tab open (%j)',async changed=>{
  const {guard,remove}=setup(changed);
  await guard.resume(binding,helperId,180,()=>true);
  expect(remove).not.toHaveBeenCalled();
});
it('does not resume a stale decision or close a replacement document',async()=>{
  const {guard,update,remove,get}=setup({},'replacement');
  await guard.resume(binding,helperId,180,()=>false);
  expect(update).not.toHaveBeenCalled();
  await guard.resume(binding,helperId,180,()=>true);
  expect(get).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});
