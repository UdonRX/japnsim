import type {Building,BuildingKind,Point,World} from './model';
export const SIZE=32;
export const isRoad=(x:number,y:number)=>x>=1&&x<=30&&y>=1&&y<=30&&([3,9,15,21,27].includes(x)||[3,9,15,21,27].includes(y));
export const nodeId=(x:number,y:number)=>y*SIZE+x;
export const point=(node:number):Point=>({x:node%SIZE,y:Math.floor(node/SIZE)});
export const distance=(a:number,b:number)=>{const p=point(a),q=point(b);return Math.abs(p.x-q.x)+Math.abs(p.y-q.y)};
export function access(x:number,y:number):number|null{
  for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]])if(isRoad(x+dx,y+dy))return nodeId(x+dx,y+dy);
  return null;
}
export function canBuild(w:World,x:number,y:number):boolean{
 return Number.isInteger(x)&&Number.isInteger(y)&&x>0&&y>0&&x<31&&y<31&&!isRoad(x,y)&&access(x,y)!==null&&!w.buildings.some(b=>b.active&&b.x===x&&b.y===y);
}
const routeCache=new Map<string,number[]>();
export function route(from:number,to:number):number[]|null{
 if(from===to)return [];
 const key=from+':'+to;const prevRoute=routeCache.get(key);if(prevRoute)return prevRoute.slice();
 const a=point(from),b=point(to);if(!isRoad(a.x,a.y)||!isRoad(b.x,b.y))return null;
 const prev=new Int32Array(SIZE*SIZE);prev.fill(-1);prev[from]=from;const pending:number[]=[from];let head=0;
 while(head<pending.length){
   const n=pending[head++];if(n===to)break;const p=point(n);
   for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]]){const x=p.x+dx,y=p.y+dy,id=nodeId(x,y);if(isRoad(x,y)&&prev[id]===-1){prev[id]=n;pending.push(id)}}
 }
 if(prev[to]===-1)return null;
 const result:number[]=[];for(let n=to;n!==from;n=prev[n])result.push(n);result.reverse();
 if(routeCache.size>8000)routeCache.clear();routeCache.set(key,result.slice());return result;
}
export const kindName:Record<BuildingKind,string>={home:'住宅',work:'職場',shop:'商店',park:'公園',civic:'公民館'};
export const cost:Record<BuildingKind,number>={home:12000,work:28000,shop:18000,park:10000,civic:25000};
export function building(id:number,kind:BuildingKind,x:number,y:number):Building{
 const node=access(x,y);if(node===null)throw new Error('No access');
 return {id,kind,name:kindName[kind]+' '+id,x,y,node,capacity:kind==='home'?4:kind==='work'?16:kind==='shop'?8:kind==='park'?20:20,occupants:[],balance:kind==='shop'||kind==='work'?10000:0,sales:0,dailySales:0,dailyCost:0,stock:kind==='shop'?120:0,price:kind==='shop'?120:0,lowDays:0,highDays:0,level:1,active:true};
}
export function vacant(w:World,preferred:BuildingKind):Point|null{
 const cy=preferred==='home'?10:preferred==='shop'?16:preferred==='work'?20:17;
 let best:Point|null=null,bestScore=Infinity;
 for(let y=1;y<31;y++)for(let x=1;x<31;x++){if(!canBuild(w,x,y))continue;const score=Math.abs(y-cy)*2+Math.abs(x-15)+(x+y)/100;if(score<bestScore){best={x,y};bestScore=score}}
 return best;
}
