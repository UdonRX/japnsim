import {advance,audit,construct} from './engine';
import {createWorld} from './world';
import type {BuildingKind,World} from './model';
export interface EngineMessage {type:'new'|'load'|'advance'|'build'|'growth'|'snapshot';seed?:number;world?:World;minutes?:number;kind?:BuildingKind;x?:number;y?:number;enabled?:boolean;request?:number}
export function createSession(){
 let world:World=createWorld();
 return (m:EngineMessage)=>{try{
  let note='';
  if(m.type==='new')world=createWorld(m.seed??314159);
  else if(m.type==='load'&&m.world){const errors=audit(m.world);if(errors.length)throw Error(errors.join(' / '));world=m.world}
  else if(m.type==='advance')advance(world,m.minutes??1);
  else if(m.type==='build'&&m.kind)note=construct(world,m.kind,m.x!,m.y!)?'建設しました':'建設できません。道路沿いの空き地・資金を確認してください。';
  else if(m.type==='growth')world.economy.growth=Boolean(m.enabled);
  return {type:'snapshot' as const,world,errors:audit(world),note,request:m.request};
 }catch(e){return {type:'error' as const,message:e instanceof Error?e.message:String(e),request:m.request}}}
}
