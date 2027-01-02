export const MINUTES_DAY = 1440;
export const MAX_OFFLINE = MINUTES_DAY * 7;
export const clamp = (n:number,lo=0,hi=10000) => Math.min(hi,Math.max(lo,Math.round(n)));
export function random(seed:number,...values:number[]):number {
  let h=(seed|0)^0x9e3779b9;
  for (const v of values){h=Math.imul(h^(v|0),0x85ebca6b); h^=h>>>13; h=Math.imul(h,0xc2b2ae35);}
  h^=h>>>16;return (h>>>0)/4294967296;
}
export function int(seed:number,min:number,max:number,...values:number[]):number{
  return min+Math.floor(random(seed,...values)*(max-min+1));
}
export const day = (tick:number)=>Math.floor(tick/MINUTES_DAY);
export const minuteOfDay=(tick:number)=>tick%MINUTES_DAY;
export function formatTime(tick:number){const m=minuteOfDay(tick);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
export function canonical(value:unknown):string{
  if (value===null || typeof value!=='object')return JSON.stringify(value);
  if (Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  const obj=value as Record<string,unknown>;
  return '{'+Object.keys(obj).sort().map(k=>JSON.stringify(k)+':'+canonical(obj[k])).join(',')+'}';
}
export function hash(value:unknown):string {
 const s=canonical(value);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,'0');
}
export function offlineMinutes(savedAt:number,now:number,speed:number):number {
 if(!Number.isFinite(savedAt)||!Number.isFinite(now)||!Number.isFinite(speed)||speed<=0)return 0;
 return Math.max(0,Math.min(MAX_OFFLINE,Math.floor((now-savedAt)/1000*speed)));
}
