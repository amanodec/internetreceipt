import { describe, expect, it } from 'vitest';
import { canonicalSite, exclusionKey } from '../src/site';
import { initial, observe, stop, total, newDay, split, compare, prune } from '../src/core';
import type { State, Day, Candidate, Hint } from '../src/core';

const A = { site: 'example.com', tab: 1, window: 1, sound: false };
const B = { site: 'example.org', tab: 2, window: 1, sound: false };
const base = Date.UTC(2026, 11, 17, 10);
function run(zone = 'UTC', at = base) {
  const state = initial(zone);
  state.status = 'on';
  const days: Record<string, Day> = {};
  const sample = (seconds: number, candidate: Candidate | null = A, idle: 'active' | 'idle' | 'locked' = 'active', hint: Hint = {kind:'refresh'}, nonce = 'session') =>
    observe(state, days, {at: at + seconds * 1000, end: at + seconds * 1000, candidate, idle, hint, nonce});
  const sum = () => Object.values(days).reduce((s, d) => s + total(d), 0);
  return {state, days, sample, sum};
}
describe('URL boundary', () => {
  it('groups only recognized ICANN suffixes', () => {
    expect(canonicalSite('https://shop.example.co.uk/path?secret=CANARY#x')).toBe('example.co.uk');
    expect(canonicalSite('https://alice.github.io/secret')).toBe('github.io');
    expect(canonicalSite('https://bücher.de./')).toBe('xn--bcher-kva.de');
    for (const url of ['http://localhost','http://127.0.0.1','http://[::1]','http://co.uk','http://foo.invalid','file:///secret','chrome://settings','https://a..com','https://-a.com']) expect(canonicalSite(url)).toBeNull();
    expect(exclusionKey('shop.example.co.uk')).toBe('example.co.uk');
    expect(exclusionKey('https://example.com/secret')).toBeNull();
  });
});
describe('accounting traces', () => {
  it('credits a reload and same-site switch once, breaks at blur and idle', () => {
    const r = run();
    r.sample(0); r.sample(5,A,'active',{kind:'tab',tab:1});
    r.sample(10,{...A,tab:3},'active',{kind:'activate',window:1});
    r.sample(25,B,'active',{kind:'activate',window:1});
    r.sample(40,null,'active',{kind:'focus'});
    r.sample(55,B,'active',{kind:'focus'});
    r.sample(70,B,'idle',{kind:'idle'});
    const d = r.days['2026-12-17']!;
    expect(d.sites[A.site]).toEqual({ms:25000,visits:1});
    expect(d.sites[B.site]).toEqual({ms:30000,visits:2});
    expect(d.longest).toBe(40000);
  });
  it('worker recreation, duplicate, stale hint and new nonce', () => {
    const r=run(); r.sample(0); r.sample(60); r.sample(60); r.sample(45); r.sample(80);
    expect(r.sum()).toBe(80000);
    const n=run(); n.sample(0); n.sample(60,A,'active',{kind:'refresh'},'new'); n.sample(80,A,'active',{kind:'refresh'},'new');
    expect(n.sum()).toBe(20000);
  });
  it('accepts 90 s, rejects 91 s and unexplained switches', () => {
    for (const [gap, expected] of ([[90,150],[91,60]] as const)) {
      const r=run(); r.sample(0); r.sample(gap); r.sample(gap+60); expect(r.sum()).toBe(expected*1000);
    }
    const r=run(); r.sample(0); r.sample(60,B); r.sample(80,B);
    expect(r.sum()).toBe(20000); expect(r.days['2026-12-17']!.partial).toBe(true);
  });
  it('drops pause tail and does not bridge resume', () => {
    const r=run(); r.sample(0); stop(r.state,r.days); r.state.status='paused'; r.sample(20);
    r.state.status='on'; r.sample(100); r.sample(110); expect(r.sum()).toBe(10000);
  });
  it('counts lifecycle IDs independent of foreground and deduplicates', () => {
    const r=run(); r.sample(0,null);
    for(let i=0;i<30;i++) r.sample(1,null,'active',{kind:'life',event:'open',tab:i,regular:true});
    r.sample(1,null,'active',{kind:'life',event:'open',tab:1,regular:true});
    r.sample(2,null,'active',{kind:'life',event:'close',tab:99,regular:true});
    r.sample(2,null,'active',{kind:'life',event:'close',tab:99,regular:true});
    expect(r.days['2026-12-17']!).toMatchObject({opens:30,closes:1});
    expect(r.sum()).toBe(0);
  });
  it('requires sustained unmuted sound and caps it at mute', () => {
    for(const enabled of [true,false]) {
      const r=run(); r.state.audio=enabled;
      const sound={...A,sound:true};
      r.sample(0,sound); r.sample(60,sound); r.sample(120,sound);
      r.sample(180,sound,'idle',{kind:'idle'}); r.sample(240,sound,'idle');
      r.sample(300,A,'idle',{kind:'tab',tab:1,sound:true});
      expect(r.sum()).toBe(enabled?300000:180000);
      expect(r.days['2026-12-17']!.audio).toBe(enabled?120000:0);
    }
    const r=run(); r.sample(0,{...A,sound:true},'idle'); r.sample(2,A,'idle',{kind:'tab',tab:1,sound:true});
    expect(r.sum()).toBe(0);
  });
  it('splits midnight and DST by actual elapsed time', () => {
    const r=run('UTC',Date.UTC(2026,11,17,23,59,50)); r.sample(0); r.sample(30);
    expect(Object.values(r.days).map(d=>[total(d),d.longest,d.sites[A.site]!.visits])).toEqual([[10000,10000,1],[20000,20000,1]]);
    for(const t of [Date.UTC(2026,2,8,6,59,50),Date.UTC(2026,10,1,5,59,50)]) {
      const slices=split(t,t+20000,'America/New_York');
      expect(slices.reduce((n,s)=>n+s.ms,0)).toBe(20000);
      expect(slices.map(s=>s.quarter)).toEqual(t===Date.UTC(2026,2,8,6,59,50)?[7,12]:[7,4]);
    }
  });
  it('compares the common complete suffix and rejects gaps', () => {
    const today=newDay('2026-12-17',1), yesterday=newDay('2026-12-16',1);
    today.coverage[56]=today.coverage[57]=true; yesterday.coverage[57]=true;
    today.buckets[57]=35000; yesterday.buckets[57]=30000;
    expect(compare(today,yesterday,58,'UTC')).toEqual({from:57,to:58,delta:5000});
    yesterday.coverage[57]=false; expect(compare(today,yesterday,58,'UTC')).toBeNull();
  });
  it('prunes civil dates and maintains pooled invariants across generated traces', () => {
    const r=run(); r.sample(0);
    let time=0, seed=13;
    for(let i=0;i<300;i++){
      seed=(seed*16807)%2147483647; time+=seed%110;
      r.sample(time,seed%3?A:B,'active',{kind:'activate',window:1});
      for(const d of Object.values(r.days)){
        expect(total(d)).toBe(d.buckets.reduce((s,n)=>s+n,0));
        expect(d.audio).toBeLessThanOrEqual(total(d));
        expect(d.longest).toBeLessThanOrEqual(total(d));
      }
      expect(r.sum()).toBeLessThanOrEqual(time*1000);
    }
    r.state.refs={'2026-09-18':'old','2026-09-19':'keep'};
    expect(prune(r.state,'2026-12-17')).toEqual(['old']);
  });
});

it('does not extend idle accounting with a chirp, lock, background sound or unqualified audio',()=>{
  const background=run();background.sample(0,A);background.sample(60,A,'idle',{kind:'idle'});
  background.sample(120,A,'idle');expect(background.sum()).toBe(60000);
  const locked=run();const sound={...A,sound:true};
  locked.sample(0,sound);locked.sample(60,sound);locked.sample(120,sound);
  locked.sample(180,sound,'idle',{kind:'idle'});locked.sample(240,sound,'locked',{kind:'idle'});
  locked.sample(300,sound,'locked');expect(locked.sum()).toBe(240000);
  expect(locked.days['2026-12-17']!.audio).toBe(60000);
  const muted=run();muted.sample(0,A,'idle');muted.sample(60,A,'idle');expect(muted.sum()).toBe(0);
});
