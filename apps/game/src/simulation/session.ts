import {advance,audit,startConstruction,finishConstruction,cancelConstruction,editRoad} from './engine';
import {createWorld} from './world';
import {relationsFor} from './indexes';
import type {TerrainId} from './terrain';
import type {BuildingKind,Building,World,Resident,Relation} from './model';
import {makeSave,writeSave,readSaves} from '../persistence';

export type ResidentSummary=Pick<Resident,'id'|'name'|'age'|'active'|'node'|'target'|'mode'|'action'|'happy'|'home'|'work'>;
export type WorldView=Pick<World,'version'|'seed'|'tick'|'size'|'terrainId'|'buildings'|'economy'|'events'|'warnings'|'roadVersion'|'roadEdits'|'projects'>&{residents:ResidentSummary[];selectedResident:Resident|null;relations:Relation[];friendCount:number};
export type WorldDelta=Omit<WorldView,'residents'|'buildings'>&{baseTick:number;residentUpserts:ResidentSummary[];residentRemovals:number[];buildingUpserts:Building[];buildingRemovals:number[]};
const sameResident=(a:ResidentSummary,b:ResidentSummary)=>a.id===b.id&&a.name===b.name&&a.age===b.age&&a.active===b.active&&a.node===b.node&&a.target===b.target&&a.mode===b.mode&&a.action===b.action&&a.happy===b.happy&&a.home===b.home&&a.work===b.work;
const sameBuilding=(a:Building,b:Building)=>a.id===b.id&&a.name===b.name&&a.kind===b.kind&&a.x===b.x&&a.y===b.y&&a.node===b.node&&a.capacity===b.capacity&&a.balance===b.balance&&a.sales===b.sales&&a.dailySales===b.dailySales&&a.dailyCost===b.dailyCost&&a.stock===b.stock&&a.stockLimit===b.stockLimit&&a.price===b.price&&a.lowDays===b.lowDays&&a.highDays===b.highDays&&a.level===b.level&&a.active===b.active;
function diffRows<T extends {id:number}>(old:T[],fresh:T[],equal:(a:T,b:T)=>boolean){
 const index=new Map(old.map(x=>[x.id,x]));const upserts:T[]=[];
 for(const row of fresh){const prev=index.get(row.id);if(!prev||!equal(prev,row))upserts.push(row);index.delete(row.id)}
 return {upserts,removals:[...index.keys()]}
}
export function diffProjection(old:WorldView,fresh:WorldView):WorldDelta{
 const {residents,buildings,...rest}=fresh;const r=diffRows(old.residents,residents,sameResident),b=diffRows(old.buildings,buildings,sameBuilding);
 return {...rest,baseTick:old.tick,residentUpserts:r.upserts,residentRemovals:r.removals,buildingUpserts:b.upserts,buildingRemovals:b.removals}
}
function patchRows<T extends {id:number}>(previous:T[],upserts:T[],removals:number[]):T[]{
 const index=new Map(previous.map(x=>[x.id,x]));for(const id of removals)index.delete(id);for(const x of upserts)index.set(x.id,x);return [...index.values()]
}
export function applyDelta(old:WorldView,d:WorldDelta):WorldView|null{
 if(d.baseTick!==old.tick||d.seed!==old.seed||d.size!==old.size)return null;
 const {baseTick,residentUpserts,residentRemovals,buildingUpserts,buildingRemovals,...rest}=d;
 return {...rest,residents:patchRows(old.residents,residentUpserts,residentRemovals),buildings:patchRows(old.buildings,buildingUpserts,buildingRemovals)}
}
export interface EngineMessage {type:'new'|'load'|'advance'|'build'|'road'|'construction'|'growth'|'snapshot'|'save'|'export'|'restore';seed?:number;population?:number;terrainId?:TerrainId;world?:World;minutes?:number;kind?:BuildingKind;x?:number;y?:number;enabled?:boolean;id?:number;skip?:boolean;request?:number;projection?:boolean;fullView?:boolean;selected?:number|null;speed?:number;announce?:boolean}
export type EngineResponse={type:'snapshot';world:World;errors:string[];note:string;request?:number}|{type:'view';world:WorldView;errors:string[];note:string;request?:number;restored?:{savedAt:number;speed:number}}|{type:'delta';delta:WorldDelta;errors:string[];note:string;request?:number}|{type:'saved';announce:boolean;request?:number}|{type:'backup';json:string;request?:number}|{type:'error';message:string;request?:number};
export function projectWorld(w:World,selected:number|null):WorldView{
 return {version:w.version,seed:w.seed,tick:w.tick,size:w.size,...(w.terrainId?{terrainId:w.terrainId}:{}),buildings:w.buildings.map(b=>({...b,occupants:[]})),economy:w.economy,events:w.events,warnings:w.warnings,roadVersion:w.roadVersion,roadEdits:w.roadEdits,projects:w.projects,residents:w.residents.map(r=>({id:r.id,name:r.name,age:r.age,active:r.active,node:r.node,target:r.target,mode:r.mode,action:r.action,happy:r.happy,home:r.home,work:r.work})),selectedResident:selected===null?null:w.residents.find(r=>r.id===selected&&r.active)??null,relations:selected===null?[]:relationsFor(w,selected),friendCount:w.relations.reduce((n,r)=>n+Number(r.friend),0)}
}
export function createSession(){
 let world:World=createWorld();let selected:number|null=null;let previous:WorldView|null=null;
 let lastAuditTick=-1,errors:string[]=[];
 return (m:EngineMessage):EngineResponse=>{try{
  let note='';
  if(m.selected!==undefined)selected=m.selected;
  if(m.type==='new'){world=createWorld(m.seed??314159,m.population??50,m.terrainId);selected=null;lastAuditTick=-1;previous=null}
  else if(m.type==='load'&&m.world){const problems=audit(m.world);if(problems.length)throw Error(problems.join(' / '));world=m.world;selected=null;lastAuditTick=-1;previous=null}
  else if(m.type==='advance')advance(world,m.minutes??1);
  else if(m.type==='build'&&m.kind){note=startConstruction(world,m.kind,m.x!,m.y!)?'着工しました':'建設できません。道路沿いの空き地・資金を確認してください。';lastAuditTick=-1}
  else if(m.type==='road'){note=editRoad(world,m.x!,m.y!,Boolean(m.enabled))?(m.enabled?'道路を追加しました':'道路を撤去しました'):'道路を変更できません。孤立・利用中の道路や施設を確認してください。';lastAuditTick=-1}
  else if(m.type==='construction'){note=(m.skip?finishConstruction(world,m.id!,true):cancelConstruction(world,m.id!))?(m.skip?'建物が完成しました':'建設を中止しました'):'工事は見つかりません。';lastAuditTick=-1}
  else if(m.type==='growth')world.economy.growth=Boolean(m.enabled);
  // Full audits are always run for saves/exports and at logical 15-minute checkpoints.
  if(!m.projection||world.residents.length<=100||lastAuditTick<0||world.tick-lastAuditTick>=15){errors=audit(world);lastAuditTick=world.tick}
  if(m.projection){
   const view=projectWorld(world,selected);const old=previous;previous=view;
   if(old&&view.residents.length>100&&!m.fullView)return {type:'delta',delta:diffProjection(old,view),errors,note,request:m.request};
   return {type:'view',world:view,errors,note,request:m.request}
  }
  return {type:'snapshot',world,errors,note,request:m.request};
 }catch(e){return {type:'error',message:e instanceof Error?e.message:String(e),request:m.request}}}
}
/** Persistence stays with the owner of the world. No full save is sent over the UI bridge every frame. */
export async function processEngineMessage(run:ReturnType<typeof createSession>,m:EngineMessage):Promise<EngineResponse>{
 if(m.type==='restore'){
  try{const saves=await readSaves(),s=saves[0];if(s){const response=run({type:'load',world:s.world,projection:true,fullView:true});return response.type==='view'?{...response,restored:{savedAt:s.savedAt,speed:s.speed}}:response}return run({type:'new',seed:314159,projection:true})}
  catch{const response=run({type:'new',seed:314159,projection:true});return response.type==='view'?{...response,note:'端末の保存領域が使えません。'}:response}
 }
 if(m.type!=='save'&&m.type!=='export')return run(m);
 try{
  const r=run({type:'snapshot'});if(r.type!=='snapshot')return r;
  if(r.errors.length)throw Error('整合性エラーがあるため保存できません：'+r.errors[0]);
  const save=makeSave(r.world,m.speed??3);
  if(m.type==='export')return {type:'backup',json:JSON.stringify(save),request:m.request};
  await writeSave(save);return {type:'saved',announce:Boolean(m.announce),request:m.request};
 }catch(e){return {type:'error',message:e instanceof Error?e.message:String(e),request:m.request}}
}
