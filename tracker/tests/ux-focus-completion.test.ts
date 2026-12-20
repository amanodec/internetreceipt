import { describe, expect, it } from 'vitest';
import { FocusWitness } from '../src/focus-completion';
import { initialFocus, startFocus, reconcileFocus, finishFocus, cancelFocus } from '../src/focus';
import type { FocusReport } from '../src/protocol';
const START=Date.UTC(2026,11,20,10),END=START+60000;
function running(open=false){
 const state=initialFocus();
 startFocus(state,{focusMinutes:open?null:1,breakMinutes:5,policy:'timer',list:[]},START,'UTC',true);
 return state as FocusReport;
}
function finished(state:FocusReport,at=END){reconcileFocus(state as never,at,'UTC');return state;}
describe('Focus presentation witness',()=>{
 it('plays the matching confirmed timed finish at most once',()=>{
  const f=running(),w=new FocusWitness();w.observe(f,END-1000,true);
  finished(f);expect(w.observe(f,END+50,true)).toBe('surface');expect(w.observe(f,END+100,true)).toBeNull();
 });
 it.each(['initial','hidden','blurred','sleep','early','delayed','wrong-id','wrong-phase','wrong-deadline','missing-completion','cancel','break'] as const)('keeps %s outcomes still',scenario=>{
  const f=running(),w=new FocusWitness();
  if(scenario!=='initial')w.observe(f,END-1000,true);
  if(scenario==='blurred')w.away();
  if(scenario==='early')finishFocus(f as never,END-500,'UTC');
  else if(scenario==='cancel')cancelFocus(f as never);
  else finished(f,scenario==='delayed'?END+40000:END);
  if(scenario==='wrong-id')f.completion!.id='other';
  if(scenario==='wrong-phase'||scenario==='break')f.completion!.phase='break';
  if(scenario==='wrong-deadline')f.slip!.finishedAt++;
  if(scenario==='missing-completion')f.completion=null;
  const now=scenario==='sleep'?END+5000:scenario==='delayed'?END+40000:END+50;
  expect(w.observe(f,now,scenario!=='hidden')).toBeNull();
  expect(w.observe(f,now+1,true)).toBeNull();
 });
 it('never turns an overdue display tick after sleep into fresh evidence',()=>{
  const f=running(),w=new FocusWitness();w.observe(f,END-5000,true);w.observe(f,END+5,true);
  finished(f);expect(w.observe(f,END+50,true)).toBeNull();
 });
 it('preserves only bounded witness evidence across an immediately redacted read',()=>{
  const f=running(),w=new FocusWitness();w.observe(f,END-1000,true);w.observe(f,END,true,true);
  finished(f);expect(w.observe(f,END+100,true)).toBe('surface');
 });
 it('gives a witnessed manual open finish only the divider acknowledgement',()=>{
  const f=running(true),w=new FocusWitness();w.observe(f,END-1000,true);finishFocus(f as never,END,'UTC');
  expect(f.completion).toBeNull();expect(w.observe(f,END+50,true)).toBe('divider');
 });
});
