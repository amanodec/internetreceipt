import { afterEach, expect, it, vi } from 'vitest';
import { Chromium } from '../src/browser';

function setup(){
  const window={id:1,type:'normal',incognito:false,state:'normal',focused:true};
  const tab={id:7,active:true,incognito:false,discarded:false,url:'https://shop.example.com/fixture?synthetic=1'};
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
