import { expect, it, vi } from 'vitest';
import { newDay } from '../src/core';
import { foldPeriod } from '../src/period';
import { emptySelection, filename, highlights, project, selectSite } from '../src/projection';
import { deliver, supportsShare } from '../src/delivery';

function period() {
  const d = newDay('2026-12-17', 1);
  d.sites = {'youtube.com':{ms:3600000,visits:3}, 'github.com':{ms:600000,visits:2}, 'private-example.com':{ms:600001,visits:1}};
  d.coverage.fill(true); d.opens=40;
  return foldPeriod('day', d.date, d.date, [d], null, 'UTC');
}
it('starts with no names and pools exact hidden milliseconds; highlights propose actual leading sites',()=>{
  const p=period(), s=emptySelection();
  expect(highlights(p).map(site=>site.key)).toEqual(['youtube.com','private-example.com','github.com']);
  const model=project(p,s,'portrait','funny',true,[]);
  expect(model).toMatchObject({rows:[],hiddenMs:p.total,character:'collector'});
  expect(JSON.stringify(model)).not.toMatch(/youtube|github|private-example/);
  const selected=project(p,selectSite(s,'github.com',true),'portrait','funny',true,[]);
  expect(selected).toMatchObject({rows:[{key:'github.com',ms:600000}],hiddenMs:4200001});
  const renamed={...p,sites:p.sites.map(site=>site.key==='private-example.com'?{...site,key:'other-example.com'}:site)};
  expect(project(renamed,selectSite(s,'github.com',true),'portrait','funny',true,[])).toEqual(selected);
});
it('proposes up to three top recorded sites from any domain, skipping exclusions and preserving stable rank',()=>{
  const p=period();
  const d=newDay('2026-12-17',1);
  d.sites={'example.org':{ms:700000,visits:1},'example.net':{ms:800000,visits:2},'example.com':{ms:700000,visits:1},'youtube.com':{ms:600000,visits:1}};
  const ranked=foldPeriod('day',d.date,d.date,[d],null,'UTC');
  expect(highlights(ranked).map(site=>site.key)).toEqual(['example.net','example.com','example.org']);
  expect(highlights(ranked,['example.net']).map(site=>site.key)).toEqual(['example.com','example.org','youtube.com']);
  expect(highlights(ranked,['example.net','example.org','youtube.com']).map(site=>site.key)).toEqual(['example.com']);
  expect(highlights(ranked,ranked.sites.map(site=>site.key))).toEqual([]);
  const before=project(p,emptySelection(),'portrait','funny',true,[]);
  expect(before).toMatchObject({rows:[]});
  const approved={...emptySelection(),names:highlights(p).map(site=>site.key),joke:'private-example.com'};
  const projected=project(p,approved,'portrait','funny',true,[]);
  expect(projected).toMatchObject({rows:[{key:'youtube.com',ms:3600000},{key:'private-example.com',ms:600001},{key:'github.com',ms:600000}],hiddenMs:0});
  expect(projected).not.toHaveProperty('joke');
});
it('keeps partial-coverage detail out of the printable public projection',()=>{
  const p=period(),selection=selectSite(emptySelection(),'github.com',true);
  const complete=project({...p,partial:false},selection,'portrait','funny',true,[]);
  const partial=project({...p,partial:true},selection,'portrait','funny',true,[]);
  expect(partial).toEqual(complete);
  expect(partial).not.toHaveProperty('partial');
  expect(partial).toMatchObject({hiddenMs:4200001,rows:[{key:'github.com',ms:600000}]});
});
it('requires affirmative site joke approval, clears it on hiding and honors both voice switches',()=>{
  const p=period(), s={...selectSite(emptySelection(),'youtube.com',true),joke:'youtube.com'};
  expect(project(p,s,'square','funny',true,[])).toHaveProperty('joke');
  expect(project(p,selectSite(s,'youtube.com',false),'square','funny',true,[])).not.toHaveProperty('joke');
  expect(project(p,s,'square','off',true,[])).not.toHaveProperty('joke');
  expect(project(p,s,'square','funny',false,[])).not.toHaveProperty('joke');
  expect(project(p,s,'square','funny',true,['youtube.com'])).not.toHaveProperty('joke');
  expect(project(p,{...s,names:[],observation:true},'square','funny',true,[])).not.toHaveProperty('joke');
});
it('personality has exactly two fields and no evidence or date; cannot fabricate one',()=>{
  const p=period(), s={...emptySelection(),mode:'personality' as const,names:['youtube.com'],joke:'youtube.com',observation:true};
  const model=project(p,s,'story','funny',true,[]);
  expect(model).toEqual({mode:'personality',character:'collector'});
  expect(project({...p,opens:99,date:'2026-12-18'},s,'square','off',false,[])).toEqual(model);
  expect(filename(model)).toBe('internetreceipt-personality.png');
  expect(()=>project({...p,total:100},s,'square','funny',true,[])).toThrow();
});
it('enforces row caps and rejects names absent from the selected period',()=>{
  const p=period(), sites=Array.from({length:8},(_,i)=>({key:`site${i}.com`,ms:60000,visits:1}));
  const s={...emptySelection(),names:sites.map(x=>x.key)};
  expect(()=>project({...p,sites,total:480000},s,'portrait','off',false,[])).toThrow();
  expect(()=>project(p,s,'square','off',false,[])).toThrow();
});
it('delivers one exact PNG with no extra share fields and never downloads on cancellation',async()=>{
  const file=new File(['png bytes'],'internetreceipt-personality.png',{type:'image/png'});
  const save=vi.fn(), share=vi.fn(async (_:ShareData)=>{}), validate=vi.fn(async()=>true);
  const adapter={canShare:()=>true,share,active:()=>true,save};
  expect(supportsShare(adapter,file)).toBe(true);
  expect(await deliver('share',file,'blob:preview',adapter,validate,()=>true)).toBe('shared');
  expect(share).toHaveBeenCalledWith({files:[file]});
  share.mockRejectedValueOnce(new DOMException('cancelled','AbortError'));
  expect(await deliver('share',file,'blob:preview',adapter,validate,()=>true)).toBe('cancelled');
  expect(save).not.toHaveBeenCalled();
  expect(await deliver('save',file,'blob:preview',adapter,validate,()=>true)).toBe('saved');
  expect(save).toHaveBeenCalledWith('blob:preview',file.name);
});
it('blocks stale, unsupported, expired activation and failed native operations',async()=>{
  const file=new File(['png'],'internetreceipt-personality.png',{type:'image/png'});
  const save=vi.fn(), share=vi.fn(async (_:ShareData)=>{throw new Error('rejected');});
  const adapter={canShare:()=>true,share,save,active:()=>true};
  const yes=async()=>true;
  expect(await deliver('share',file,'blob:preview',adapter,yes,()=>false)).toBe('stale');
  expect(await deliver('save',file,'blob:preview',adapter,async()=>false,()=>true)).toBe('stale');
  expect(await deliver('share',file,'blob:preview',{...adapter,canShare:()=>false},yes,()=>true)).toBe('unsupported');
  expect(await deliver('share',file,'blob:preview',{...adapter,active:()=>false},yes,()=>true)).toBe('activation');
  expect(share).not.toHaveBeenCalled();
  expect(await deliver('share',file,'blob:preview',adapter,yes,()=>true)).toBe('failed');
  expect(save).not.toHaveBeenCalled();
});
