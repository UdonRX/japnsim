import {advance,audit,construct} from './engine';
import {createWorld} from './world';
import type {BuildingKind,World} from './model';
let world:World=createWorld();
interface Message {type:'new'|'load'|'advance'|'build'|'growth'|'snapshot';seed?:number;world?:World;minutes?:number;kind?:BuildingKind;x?:number;y?:number;enabled?:boolean;request?:number}
self.onmessage=(ev:MessageEvent<Message>)=>{
 const m=ev.data;try{
  let note='';
  if(m.type==='new')world=createWorld(m.seed??314159);
  else if(m.type==='load'&&m.world){const errs=audit(m.world);if(errs.length)throw Error(errs.join(' / '));world=m.world;}
  else if(m.type==='advance'){advance(world,m.minutes??1)}
  else if(m.type==='build'&&m.kind){note=construct(world,m.kind,m.x!,m.y!)?'建設しました':'建設できません。道路沿いの空き地・資金を確認してください。'}
  else if(m.type==='growth')world.economy.growth=Boolean(m.enabled);
  const errors=audit(world);self.postMessage({type:'snapshot',world,errors,note,request:m.request});
 }catch(e){self.postMessage({type:'error',message:e instanceof Error?e.message:String(e),request:m.request})}
};
