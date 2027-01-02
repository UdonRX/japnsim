import {worldHash,audit} from './simulation/engine';
import type {World} from './simulation/model';
export type Save={id:number;version:1;savedAt:number;speed:number;world:World;checksum:string};
const DB='kurashi-v1';
function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('saves'))r.result.createObjectStore('saves',{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export function makeSave(w:World,speed:number):Save{return {id:Date.now(),version:1,savedAt:Date.now(),speed,world:w,checksum:worldHash(w)}}
export function validSave(data:unknown):data is Save{
 try {const s=data as Save;return s.version===1&&Number.isFinite(s.savedAt)&&Number.isFinite(s.speed)&&s.world.version===1&&Array.isArray(s.world.residents)&&worldHash(s.world)===s.checksum&&audit(s.world).length===0}catch{return false}
}
export async function readSaves():Promise<Save[]>{const db=await database();try{return await new Promise((resolve,reject)=>{const r=db.transaction('saves').objectStore('saves').openCursor(null,'prev');r.onsuccess=()=>{const cursor=r.result;if(!cursor){resolve([]);return}const value:unknown=cursor.value;if(validSave(value)){resolve([value]);return}cursor.continue()};r.onerror=()=>reject(r.error)})}finally{db.close()}}
export async function writeSave(save:Save){const db=await database();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite'),store=tx.objectStore('saves');store.put(save);const r=store.getAllKeys();r.onsuccess=()=>{const keys=r.result.filter(k=>typeof k==='number').sort((a,b)=>Number(b)-Number(a));for(const k of keys.slice(3))store.delete(k)};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
