import type {Building,BuildingKind,Point,World} from './model';
import {slope} from './terrain';
export const SIZE=32;
export const isRoad=(x:number,y:number,size=SIZE)=>x>=1&&x<=size-2&&y>=1&&y<=size-2&&(x%6===3||y%6===3);
export const nodeId=(x:number,y:number,size=SIZE)=>y*size+x;
export const point=(node:number,size=SIZE):Point=>({x:node%size,y:Math.floor(node/size)});
export const distance=(a:number,b:number,size=SIZE)=>{const ax=a%size,ay=Math.floor(a/size),bx=b%size,by=Math.floor(b/size);return Math.abs(ax-bx)+Math.abs(ay-by)};
export function access(x:number,y:number,size=SIZE):number|null{
  for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]])if(isRoad(x+dx,y+dy,size))return nodeId(x+dx,y+dy,size);
  return null;
}
export function canBuild(w:Pick<World,'size'|'buildings'|'terrainId'>,x:number,y:number):boolean{
 return Number.isInteger(x)&&Number.isInteger(y)&&x>0&&y>0&&x<w.size-1&&y<w.size-1&&!isRoad(x,y,w.size)&&access(x,y,w.size)!==null&&slope(w.terrainId,x,y,w.size)<=.40&&!w.buildings.some(b=>b.active&&b.x===x&&b.y===y);
}
export function availablePlots(w:Pick<World,'size'|'buildings'|'terrainId'>):Point[]{
 const occupied=new Set(w.buildings.filter(b=>b.active).map(b=>nodeId(b.x,b.y,w.size))),plots:Point[]=[];
 for(let y=1;y<w.size-1;y++)for(let x=1;x<w.size-1;x++)if(!isRoad(x,y,w.size)&&access(x,y,w.size)!==null&&slope(w.terrainId,x,y,w.size)<=.40&&!occupied.has(nodeId(x,y,w.size)))plots.push({x,y});
 return plots
}
const routeCache=new Map<string,number[]>();
function latticeRoute(from:number,to:number,size:number):number[]|null{
 const a=point(from,size),b=point(to,size);
 if(!isRoad(a.x,a.y,size)||!isRoad(b.x,b.y,size))return null;
 const roads:number[]=[];for(let n=3;n<=size-2;n+=6)roads.push(n);
 type Turn=Point[];
 const candidates:Turn[]=[];
 if(a.x===b.x&&a.x%6===3||a.y===b.y&&a.y%6===3)candidates.push([b]);
 if(a.x%6===3&&b.y%6===3)candidates.push([{x:a.x,y:b.y},b]);
 if(a.y%6===3&&b.x%6===3)candidates.push([{x:b.x,y:a.y},b]);
 if(a.y%6===3&&b.y%6===3){const x=roads.reduce((best,x)=>Math.abs(a.x-x)+Math.abs(b.x-x)<Math.abs(a.x-best)+Math.abs(b.x-best)?x:best,roads[0]);candidates.push([{x,y:a.y},{x,y:b.y},b])}
 if(a.x%6===3&&b.x%6===3){const y=roads.reduce((best,y)=>Math.abs(a.y-y)+Math.abs(b.y-y)<Math.abs(a.y-best)+Math.abs(b.y-best)?y:best,roads[0]);candidates.push([{x:a.x,y},{x:b.x,y},b])}
 const length=(turn:Turn)=>{let p=a,d=0;for(const t of turn){d+=Math.abs(t.x-p.x)+Math.abs(t.y-p.y);p=t}return d};
 if(!candidates.length)return null;candidates.sort((a,b)=>length(a)-length(b)||a.length-b.length);let x=a.x,y=a.y;const result:number[]=[];
 for(const t of candidates[0]){while(x!==t.x){x+=Math.sign(t.x-x);result.push(nodeId(x,y,size))}while(y!==t.y){y+=Math.sign(t.y-y);result.push(nodeId(x,y,size))}}
 return result
}
export function route(from:number,to:number,size=SIZE):number[]|null{
 if(from===to)return [];
 const key=size+':'+from+':'+to;const prevRoute=routeCache.get(key);if(prevRoute)return prevRoute.slice();
 const a=point(from,size),b=point(to,size);if(!isRoad(a.x,a.y,size)||!isRoad(b.x,b.y,size))return null;
 let result:number[];
 if(size>SIZE){const path=latticeRoute(from,to,size);if(!path)return null;result=path}
 else{
  // Preserve the established 32×32 route tie-break ordering for existing saves.
  const prev=new Int32Array(size*size);prev.fill(-1);prev[from]=from;const pending:number[]=[from];let head=0;
  while(head<pending.length){const n=pending[head++];if(n===to)break;const p=point(n,size);for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]]){const x=p.x+dx,y=p.y+dy,id=nodeId(x,y,size);if(isRoad(x,y,size)&&prev[id]===-1){prev[id]=n;pending.push(id)}}}
  if(prev[to]===-1)return null;result=[];for(let n=to;n!==from;n=prev[n])result.push(n);result.reverse();
 }
 if(routeCache.size>24000)routeCache.clear();routeCache.set(key,result.slice());return result;
}
export const kindName:Record<BuildingKind,string>={home:'住宅',work:'職場',shop:'商店',park:'公園',civic:'公民館'};
export const cost:Record<BuildingKind,number>={home:12000,work:28000,shop:18000,park:10000,civic:25000};
export function building(id:number,kind:BuildingKind,x:number,y:number,size=SIZE):Building{
 const node=access(x,y,size);if(node===null)throw new Error('No access');
 return {id,kind,name:kindName[kind]+' '+id,x,y,node,capacity:kind==='home'?4:kind==='work'?16:kind==='shop'?8:kind==='park'?20:20,occupants:[],balance:kind==='shop'||kind==='work'?10000:0,sales:0,dailySales:0,dailyCost:0,stock:kind==='shop'?120:0,price:kind==='shop'?120:0,lowDays:0,highDays:0,level:1,active:true};
}
export function vacant(w:World,preferred:BuildingKind):Point|null{
 const cy=(preferred==='home'?10:preferred==='shop'?16:preferred==='work'?20:17)*w.size/32;
 let best:Point|null=null,bestScore=Infinity;
 for(const {x,y} of availablePlots(w)){const score=Math.abs(y-cy)*2+Math.abs(x-15*w.size/32)+(x+y)/100;if(score<bestScore){best={x,y};bestScore=score}}
 return best;
}
