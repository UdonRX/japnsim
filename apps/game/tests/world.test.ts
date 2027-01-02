import {expect,it,describe} from 'vitest';
import {createWorld} from '../src/simulation/world';
import {advance,audit,construct,worldHash} from '../src/simulation/engine';
import {route,nodeId,canBuild} from '../src/simulation/map';
describe('Phase 1-3 simulation',()=>{
 it('initializes 50 distinct people with homes and working paths',()=>{const w=createWorld(8);expect(w.residents.length).toBe(50);expect(new Set(w.residents.map(x=>x.id)).size).toBe(50);expect(audit(w)).toEqual([]);expect(route(nodeId(3,3),nodeId(27,27))?.length).toBe(48)});
 it('lives for seven days without invalid needs, negative balances or stuck routes',()=>{const w=createWorld(42);w.economy.growth=false;advance(w,10080);expect(audit(w)).toEqual([]);const workers=w.residents.filter(r=>r.work!==null);expect(workers.filter(r=>r.worked>0&&r.returned>0).length/workers.length).toBeGreaterThanOrEqual(.95);expect(w.residents.some(r=>r.history.length>0)).toBeTruthy()});
 it('same seed and elapsed time match across batches and JSON save',()=>{const a=createWorld(91),b=createWorld(91);advance(a,10080);for(let i=0;i<7;i++)advance(b,1440);expect(worldHash(a)).toBe(worldHash(b));const c=JSON.parse(JSON.stringify(createWorld(91)));advance(c,4320);const d=JSON.parse(JSON.stringify(c));advance(d,5760);expect(worldHash(d)).toBe(worldHash(a));expect(audit(a)).toEqual([])});
 it('residents differ and relationships emerge from meeting',()=>{const w=createWorld(4);advance(w,4320);expect(new Set(w.residents.map(r=>r.traits.social)).size).toBeGreaterThan(10);expect(w.relations.some(r=>r.count>0&&!r.family)).toBe(true);expect(w.residents.every(r=>r.trace.reasons.length>0)).toBe(true)});
 it('rejects invalid plots and balances construction',()=>{const w=createWorld();expect(construct(w,'home',3,3)).toBe(false);let p;for(let y=1;y<31&&!p;y++)for(let x=1;x<31;x++)if(canBuild(w,x,y)){p={x,y};break}expect(p).toBeTruthy();expect(construct(w,'park',p!.x,p!.y)).toBe(true);expect(audit(w)).toEqual([])});
});
