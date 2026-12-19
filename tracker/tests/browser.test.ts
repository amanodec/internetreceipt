import { afterEach, expect, it, vi } from 'vitest';
import { Chromium } from '../src/browser';

function setup(){
  const window={id:1,type:'normal',incognito:false,state:'normal',focused:true};
  const tab={id:7,windowId:1,active:true,incognito:false,discarded:false,url:'https://shop.example.com/fixture?synthetic=1'};
  const idle=vi.fn().mockResolvedValue('active');
  const windows=vi.fn().mockResolvedValue([window]);
  const tabs=vi.fn().mockResolvedValue([tab]);
  vi.stubGlobal('chrome',{idle:{queryState:idle},windows:{getAll:windows},tabs:{query:tabs}});
  return {port:new Chromium(),idle,windows,tabs,window,tab};
}

afterEach(()=>vi.unstubAllGlobals());

it('reports unconfirmed focus without querying browsing addresses',async()=>{
  const {port,windows,window,tabs}=setup();
  windows.mockResolvedValue([{...window,focused:false}]);
  expect(await port.sample(180)).toEqual({candidate:null,idle:'active',reason:'no-focus'});
  expect(tabs).not.toHaveBeenCalled();
});

it('distinguishes a verified website from an ineligible address and an ambiguous active tab',async()=>{
  const {port,tabs,tab}=setup();
  expect(await port.sample(180)).toEqual({candidate:{site:'example.com',window:1,tab:7,sound:false},idle:'active'});
  tabs.mockResolvedValue([{...tab,url:'chrome://settings'}]);
  expect(await port.sample(180)).toEqual({candidate:null,idle:'active',reason:'no-site'});
  tabs.mockResolvedValue([]);
  expect(await port.sample(180)).toEqual({candidate:null,idle:'active',reason:'checking'});
});

it('treats a focus change during sampling as uncertainty and skips locked-device browsing queries',async()=>{
  const {port,windows,window,idle,tabs}=setup();
  windows.mockResolvedValueOnce([window]).mockResolvedValueOnce([{...window,focused:false}]);
  await expect(port.sample(180)).rejects.toThrow('Unstable observation');
  tabs.mockClear();windows.mockClear();
  idle.mockResolvedValue('locked');
  expect(await port.sample(180)).toEqual({candidate:null,idle:'locked',reason:'locked'});
  expect(windows).not.toHaveBeenCalled();
  expect(tabs).not.toHaveBeenCalled();
});

it('rejects an active tab returned from the wrong window', async () => {
  const {port,tabs,tab}=setup();
  tabs.mockResolvedValue([{...tab,windowId:2}]);
  expect(await port.sample(180)).toEqual({candidate:null,idle:'active',reason:'checking'});
});

it('maps actual background listeners to sanitized navigation, sound and hard-break hints', async () => {
  const {default:background}=await import('../entrypoints/background');
  const {Coordinator}=await import('../src/coordinator');
  const events=vi.spyOn(Coordinator.prototype,'event').mockResolvedValue(undefined);
  const listener=()=>({addListener:vi.fn<(callback:(...args:unknown[])=>void)=>void>(),hasListener:vi.fn().mockReturnValue(false)});
  const onUpdated=listener(),onActivated=listener(),onRemoved=listener(),onReplaced=listener(),onFocusChanged=listener(),onStateChanged=listener();
  vi.stubGlobal('chrome',{
    storage:{local:{setAccessLevel:async()=>{}},session:{setAccessLevel:async()=>{}}},
    runtime:{onInstalled:listener(),onStartup:listener(),onConnect:listener(),onMessage:listener()},
    alarms:{onAlarm:listener()},permissions:{onAdded:listener(),onRemoved:listener()},
    tabs:{onUpdated,onActivated,onRemoved,onReplaced,onAttached:listener(),onDetached:listener(),onCreated:listener()},
    windows:{onCreated:listener(),onRemoved:listener(),onFocusChanged,WINDOW_ID_NONE:-1},
    idle:{onStateChanged},
  });
  try {
    background.main();
    await new Promise(resolve=>setTimeout(resolve,0));
    events.mockClear();
    const update=onUpdated.addListener.mock.calls[0]![0];
    update(4,{url:'https://example.com/private-synthetic-path',status:'loading'});
    update(4,{discarded:true});
    update(4,{status:'loading'});
    update(4,{status:'complete'});
    update(4,{mutedInfo:{muted:true}});
    update(4,{audible:true});
    update(4,{title:'Synthetic title only'});
    onActivated.addListener.mock.calls[0]![0]({windowId:2,tabId:4});
    onRemoved.addListener.mock.calls[0]![0](4,{windowId:2});
    onReplaced.addListener.mock.calls[0]![0](5,4);
    onFocusChanged.addListener.mock.calls[0]![0](-1);
    onStateChanged.addListener.mock.calls[0]![0]('locked');
    expect(events.mock.calls).toEqual([
      [{kind:'tab',tab:4,nav:true},undefined,undefined,undefined,4],
      [{kind:'tab',tab:4,nav:true},undefined,undefined,undefined,undefined],
      [{kind:'tab',tab:4},undefined,undefined,undefined,4],
      [{kind:'tab',tab:4},undefined,undefined,undefined,undefined],
      [{kind:'tab',tab:4,sound:true},undefined,undefined,undefined,undefined],
      [{kind:'tab',tab:4,sound:true},undefined,undefined,undefined,undefined],
      [{kind:'activate',window:2,tab:4}],
      [{kind:'tab',tab:4},undefined,undefined,{window:2,tab:4,event:'close'},4],
      [{kind:'uncertain'}],
      [{kind:'focus'},undefined,true],
      [{kind:'idle'},'locked'],
    ]);
  } finally { events.mockRestore(); }
});

it('persists only the temporary forward-clock timestamp in session storage and clears it on reset', async () => {
  const stored:Record<string,unknown>={};
  vi.stubGlobal('chrome',{storage:{session:{
    get:async(key:string)=>({[key]:stored[key]}),
    set:async(value:Record<string,unknown>)=>{Object.assign(stored,value);},
    remove:async(keys:string|string[])=>{for(const key of typeof keys==='string'?[keys]:keys)delete stored[key];},
  }}});
  const port=new Chromium();
  expect(await port.clockHold()).toBeNull();
  await port.setClockHold(123456);
  expect(await new Chromium().clockHold()).toBe(123456);
  expect(stored).toEqual({clockHold:123456});
  await port.clearSession();
  expect(await new Chromium().clockHold()).toBeNull();
  stored.clockHold='invalid';
  expect(await port.clockHold()).toBeNull();
});
