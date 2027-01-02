import arashiyama from '../terrain/arashiyama-v1.json';
export type TerrainId='arashiyama-v1';
export type TerrainData=typeof arashiyama;
export const terrains:Record<TerrainId,TerrainData>={'arashiyama-v1':arashiyama};
export const terrainData=(id:TerrainId|undefined)=>id?terrains[id]:undefined;
export function elevation(id:TerrainId|undefined,x:number,y:number,size:number):number{
 const data=terrainData(id);if(!data)return 0;
 const n=data.grid,xx=Math.max(0,Math.min(n-1,x/size*(n-1))),yy=Math.max(0,Math.min(n-1,y/size*(n-1)));
 const a=Math.floor(xx),b=Math.floor(yy),c=Math.min(n-1,a+1),d=Math.min(n-1,b+1),fx=xx-a,fy=yy-b;
 return data.elevations[b*n+a]*(1-fx)*(1-fy)+data.elevations[b*n+c]*fx*(1-fy)+data.elevations[d*n+a]*(1-fx)*fy+data.elevations[d*n+c]*fx*fy
}
export function groundHeight(id:TerrainId|undefined,x:number,y:number,size:number){
 const data=terrainData(id);return data?(elevation(id,x,y,size)-data.min)/(data.extentMeters/size):0
}
export function slope(id:TerrainId|undefined,x:number,y:number,size:number){
 const data=terrainData(id);if(!data)return 0;const cx=x+.5,cy=y+.5;
 const dx=Math.abs(elevation(id,cx+.5,cy,size)-elevation(id,cx-.5,cy,size)),dy=Math.abs(elevation(id,cx,cy+.5,size)-elevation(id,cx,cy-.5,size));
 return Math.hypot(dx,dy)/(data.extentMeters/size)
}
export function walkCost(id:TerrainId|undefined,from:number,to:number,size:number){
 if(!id)return 1;const d=Math.abs(groundHeight(id,from%size+.5,Math.floor(from/size)+.5,size)-groundHeight(id,to%size+.5,Math.floor(to/size)+.5,size));
 return d>.60?3:d>.20?2:1
}
