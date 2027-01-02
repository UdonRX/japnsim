import {expect,it} from 'vitest';
import {createWorld,relation} from '../src/simulation/world';
import {advanceBatched,step,audit,worldHash,editRoad,startConstruction,finishConstruction,cancelConstruction,developRelationships} from '../src/simulation/engine';
import {nodeId,point,roadAt,routeFor,roadConnected,canBuild,cost} from '../src/simulation/map';
import {makeSave,validSave} from '../src/persistence';
it('road edits preserve connectivity and refuse buildings, isolated cells and resident access',()=>{
 const w=createWorld();const before=worldHash(w);expect(editRoad(w,1,1,true)).toBe(false);expect(editRoad(w,5,2,true)).toBe(false);const home=w.buildings[0],p=point(home.node,w.size);expect(editRoad(w,p.x,p.y,false)).toBe(false);expect(worldHash(w)).toBe(before);
 expect(editRoad(w,2,2,true)).toBe(true);expect(roadAt(w,2,2)).toBe(true);
 expect(routeFor(w,nodeId(2,2),nodeId(3,3))).toHaveLength(2);
 expect(editRoad(w,2,2,false)).toBe(true);expect(roadConnected(w)).toBe(true);expect(audit(w)).toEqual([]);
});
it('road version changes replan walking routes, and save/restore matches normal and batched time',()=>{
 const a=createWorld(44);for(let i=0;i<180;i++)step(a);expect(a.residents.some(r=>r.mode==='walking')).toBe(true);
 expect(editRoad(a,2,2,true)).toBe(true);expect(audit(a)).toEqual([]);
 const b=structuredClone(a);for(let i=0;i<1440;i++)step(a);advanceBatched(b,1440);expect(worldHash(a)).toBe(worldHash(b));
 expect(validSave(makeSave(b,3))).toBe(true);
});
it('reserves a construction site and money, supports cancel/refund and skip without double charge',()=>{
 const w=createWorld();const cash=w.economy.city,n=w.buildings.length;
 expect(startConstruction(w,'park',2,2)).toBe(true);expect(w.economy.city).toBe(cash-cost.park);expect(w.buildings.length).toBe(n);expect(canBuild(w,2,2)).toBe(false);expect(editRoad(w,2,2,true)).toBe(false);expect(audit(w)).toEqual([]);
 const p=w.projects![0];expect(finishConstruction(w,p.id)).toBe(false);expect(cancelConstruction(w,p.id)).toBe(true);expect(w.economy.city).toBe(cash);expect(canBuild(w,2,2)).toBe(true);
 expect(startConstruction(w,'shop',2,2)).toBe(true);expect(finishConstruction(w,w.projects![0].id,true)).toBe(true);expect(w.buildings.length).toBe(n+1);expect(w.economy.city).toBe(cash-cost.shop);expect(audit(w)).toEqual([]);
});
it('construction completion is deterministic across ordinary, fast forward and restored sessions',()=>{
 const a=createWorld(45);a.economy.growth=false;expect(startConstruction(a,'park',2,2)).toBe(true);
 const p=a.projects![0],b=JSON.parse(JSON.stringify(a)),n=p.completeTick-a.tick;expect(validSave(makeSave(b,3))).toBe(true);
 for(let i=0;i<n;i++)step(a);advanceBatched(b,n-1);expect(b.projects).toHaveLength(1);advanceBatched(b,1);expect(b.projects).toHaveLength(0);expect(worldHash(a)).toBe(worldHash(b));expect(audit(b)).toEqual([]);
});
it('adult mutual trust leads to romance then housing-constrained marriage without losing family or cash',()=>{
 const w=createWorld(72),a=w.residents[0],b=w.residents.find(r=>r.household!==a.household)!;
 const oldFamily=w.relations.find(q=>q.family&&q.a===a.id||q.family&&q.b===a.id)!;
 a.relationshipGoal=b.relationshipGoal='家族を持ちたい';const q=relation(w,a,b);w.relations.push(q);w.tick=16*1440;q.friend=true;q.friendSince=0;q.count=25;q.last=w.tick;q.compat=80;q.closenessA=95;q.closenessB=79;q.trustA=q.trustB=95;
 developRelationships(w);expect(q.romanceSince).toBeUndefined();q.closenessB=96;developRelationships(w);expect(q.romanceSince).toBe(w.tick);expect(q.marriedSince).toBeUndefined();
 const total=a.money+b.money;w.tick+=30*1440;q.last=w.tick;developRelationships(w);expect(q.marriedSince).toBe(w.tick);expect(a.household).toBe(b.household);expect(a.home).toBe(b.home);expect(a.money+b.money).toBe(total);expect(oldFamily.family).toBe(true);expect(a.memories.at(-1)?.text).toContain('結婚');expect(audit(w)).toEqual([]);
 expect(validSave(makeSave(w,3))).toBe(true);
});

it('an established couple cannot marry before a suitable dwelling is available',()=>{
 const w=createWorld(),a=w.residents[0],b=w.residents.find(r=>r.home!==a.home)!;
 const q=relation(w,a,b);q.friend=true;q.closenessA=q.closenessB=q.trustA=q.trustB=100;q.romanceSince=0;w.relations.push(q);w.tick=31*1440;q.last=w.tick;
 for(const h of w.buildings.filter(b=>b.kind==='home'))h.capacity=w.residents.filter(r=>r.active&&r.home===h.id).length;
 developRelationships(w);expect(q.marriedSince).toBeUndefined();expect(a.household).not.toBe(b.household);expect(audit(w)).toEqual([]);
});
