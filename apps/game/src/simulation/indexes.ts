import type {Building,Relation,World} from './model';
import {distance} from './map';

interface Index {
 buildingArray:World['buildings']; buildingLength:number; buildings:Map<number,Building>;
 residentsArray:World['residents']; residentLength:number; residents:Map<number,World['residents'][number]>;
 relationArray:World['relations']; relationLength:number;
 pairs:Map<string,Relation>; byResident:Map<number,Relation[]>;
 nearestLeisure:Map<number,Building[]>; nearestByFavorite:Map<string,Building[]>; nearestJobs:Map<number,Building[]>;
}
const indexes=new WeakMap<World,Index>();
function make(w:World):Index{return {buildingArray:w.buildings,buildingLength:-1,buildings:new Map(),residentsArray:w.residents,residentLength:-1,residents:new Map(),relationArray:w.relations,relationLength:0,pairs:new Map(),byResident:new Map(),nearestLeisure:new Map(),nearestByFavorite:new Map(),nearestJobs:new Map()}}
export const pairKey=(a:number,b:number)=>Math.min(a,b)+':'+Math.max(a,b);
function addRelation(i:Index,rel:Relation){
 i.pairs.set(pairKey(rel.a,rel.b),rel);
 for(const id of [rel.a,rel.b]){let list=i.byResident.get(id);if(!list){list=[];i.byResident.set(id,list)}list.push(rel)}
}
export function indexWorld(w:World):Index{
 let i=indexes.get(w);if(!i){i=make(w);indexes.set(w,i)}
 if(i.buildingArray!==w.buildings||i.buildingLength!==w.buildings.length){i.buildingArray=w.buildings;i.buildingLength=w.buildings.length;i.buildings=new Map(w.buildings.map(b=>[b.id,b]));i.nearestLeisure.clear();i.nearestByFavorite.clear();i.nearestJobs.clear()}
 if(i.residentsArray!==w.residents||i.residentLength!==w.residents.length){i.residentsArray=w.residents;i.residentLength=w.residents.length;i.residents=new Map(w.residents.map(r=>[r.id,r]))}
 if(i.relationArray!==w.relations||i.relationLength>w.relations.length){i.relationArray=w.relations;i.relationLength=0;i.pairs.clear();i.byResident.clear()}
 for(;i.relationLength<w.relations.length;i.relationLength++)addRelation(i,w.relations[i.relationLength]);
 return i;
}
export function getBuilding(w:World,id:number){const b=indexWorld(w).buildings.get(id);return b?.active?b:undefined}
export function relationsFor(w:World,id:number){return indexWorld(w).byResident.get(id)??[]}
export function relationFor(w:World,a:number,b:number){return indexWorld(w).pairs.get(pairKey(a,b))}
export function insertRelation(w:World,r:Relation){const i=indexWorld(w);w.relations.push(r);addRelation(i,r);i.relationLength++}
export function invalidateFacilities(w:World){const i=indexes.get(w);if(i){i.nearestLeisure.clear();i.nearestByFavorite.clear();i.nearestJobs.clear()}}
export function nearestLeisure(w:World,node:number,favorite:number){
 const index=indexWorld(w);const key=node+':'+favorite;const cached=index.nearestByFavorite.get(key);if(cached&&cached.every(b=>b.active))return cached;let base=index.nearestLeisure.get(node);
 const eligible=(b:Building)=>b.active&&(b.kind==='park'||b.kind==='civic'||b.kind==='shop');
 const normal=(a:Building,b:Building)=>distance(node,a.node,w.size)-distance(node,b.node,w.size)||a.id-b.id;
 if(!base||base.some(b=>!eligible(b))){base=w.buildings.filter(eligible).sort(normal).slice(0,8);index.nearestLeisure.set(node,base)}
 const fav=index.buildings.get(favorite);
 if(!fav||!eligible(fav))return base;
 const last=base.at(-1);const favDistance=distance(node,fav.node,w.size)-8;
 if(last&&!base.includes(fav)&&base.length>=8&&(favDistance>distance(node,last.node,w.size)||favDistance===distance(node,last.node,w.size)&&fav.id>last.id))return base;
 const list=!base.includes(fav)?[...base,fav]:base.slice();
 const result=list.sort((a,b)=>(distance(node,a.node,w.size)-(a.id===favorite?8:0))-(distance(node,b.node,w.size)-(b.id===favorite?8:0))||a.id-b.id).slice(0,8);if(index.nearestByFavorite.size>=50000)for(const k of [...index.nearestByFavorite.keys()].slice(0,10000))index.nearestByFavorite.delete(k);index.nearestByFavorite.set(key,result);return result
}
export function nearestJob(w:World,node:number){
 const i=indexWorld(w);let jobs=i.nearestJobs.get(node);
 if(!jobs||jobs.some(b=>!b.active)){jobs=w.buildings.filter(b=>b.active&&b.kind==='work').sort((a,b)=>distance(node,a.node,w.size)-distance(node,b.node,w.size)||a.id-b.id).slice(0,1);i.nearestJobs.set(node,jobs)}
 return jobs[0]
}

type Occupancy={array:number[];set:Set<number>};
const occupants=new WeakMap<Building,Occupancy>();
function occupied(b:Building){let o=occupants.get(b);if(!o||o.array!==b.occupants||o.set.size!==b.occupants.length){o={array:b.occupants,set:new Set(b.occupants)};occupants.set(b,o)}return o}
export function hasOccupant(b:Building,id:number){return occupied(b).set.has(id)}
export function reserveOccupant(b:Building,id:number){const o=occupied(b);if(!o.set.has(id)){o.set.add(id);b.occupants.push(id)}}
export function releaseOccupant(b:Building,id:number){const o=occupied(b);if(o.set.delete(id)){const i=b.occupants.indexOf(id);if(i>=0)b.occupants.splice(i,1)}}
