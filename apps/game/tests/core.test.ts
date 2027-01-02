import {describe,it,expect} from 'vitest';
import {random,hash,canonical,offlineMinutes,MAX_OFFLINE,formatTime,clamp} from '../src/simulation/core';
describe('Phase 0 deterministic core',()=>{
 it('repeats seeded streams',()=>expect(Array.from({length:100},(_,i)=>random(42,i))).toEqual(Array.from({length:100},(_,i)=>random(42,i))));
 it('has stable canonical hash',()=>expect(hash({a:1,b:[2,3]})).toBe(hash({b:[2,3],a:1})));
 it('caps offline and rejects clock rollback',()=>{expect(offlineMinutes(1000,0,3)).toBe(0);expect(offlineMinutes(0,1e9,3)).toBe(MAX_OFFLINE);expect(offlineMinutes(0,1000,3)).toBe(3)});
 it('has bounded needs and integer clock',()=>{expect(clamp(-1)).toBe(0);expect(clamp(10001)).toBe(10000);expect(formatTime(1440+375)).toBe('06:15')});
});

it('streaming checksum exactly matches the old canonical encoding',()=>{
 const value={z:[3,null,undefined,{b:'日本語🎮',a:true}],a:{missing:undefined,c:'text\n'}};
 const text=canonical(value);let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 expect(hash(value)).toBe((h>>>0).toString(16).padStart(8,'0'));
});
