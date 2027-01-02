import {it,expect} from 'vitest';
import {createWorld} from '../src/simulation/world';
import {advanceBatched,step,audit,worldHash} from '../src/simulation/engine';
import {availablePlots,isRoad,point,route} from '../src/simulation/map';
import {terrainData,slope,elevation,walkCost} from '../src/simulation/terrain';
it('ships actual SRTM sample metadata and excludes steep building plots',()=>{
 const data=terrainData('arashiyama-v1')!;
 expect(data.elevations.length).toBe(data.grid*data.grid);expect(data.min).toBe(24);expect(data.max).toBe(371);
 const w=createWorld(91,50,'arashiyama-v1');expect(w.terrainId).toBe('arashiyama-v1');
 expect(w.buildings.every(b=>slope(w.terrainId,b.x,b.y,w.size)<=.40)).toBe(true);
 expect(availablePlots(w).every(p=>slope(w.terrainId,p.x,p.y,w.size)<=.40)).toBe(true);
 expect(elevation(w.terrainId,0,0,w.size)).toBe(data.elevations[0]);
 expect(audit(w)).toEqual([]);
});
it('terrain travel and exact batching are consistent',()=>{
 const a=createWorld(17,50,'arashiyama-v1'),b=createWorld(17,50,'arashiyama-v1');
 for(let i=0;i<1440;i++)step(a);advanceBatched(b,1440);
 expect(worldHash(b)).toBe(worldHash(a));expect(audit(b)).toEqual([]);
});
it('all supported populations have separate households and connected plots',()=>{
 for(const count of [500,2000,10000]){const w=createWorld(11,count,'arashiyama-v1');expect(w.residents.length).toBe(count);expect(w.households.every(h=>h.members.length<=3)).toBe(true);expect(w.buildings.every(b=>{const p=point(b.node,w.size);return isRoad(p.x,p.y,w.size)})).toBe(true);expect(audit(w)).toEqual([])}
},30000);
it('large lattice routes never leave roads or jump between cells',()=>{
 const w=createWorld(42,500);
 for(let i=0;i<Math.min(20,w.buildings.length);i++){const a=w.buildings[i],b=w.buildings[w.buildings.length-1-i];const path=route(a.node,b.node,w.size)!;expect(path.at(-1)).toBe(b.node);let prev=a.node;for(const n of path){const p=point(n,w.size),q=point(prev,w.size);expect(isRoad(p.x,p.y,w.size)).toBe(true);expect(Math.abs(p.x-q.x)+Math.abs(p.y-q.y)).toBe(1);prev=n}}
});
