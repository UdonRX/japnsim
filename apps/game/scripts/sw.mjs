import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const assets=['/','/index.html','/manifest.webmanifest','/icon-192.png','/icon-512.png',...(await readdir('dist/assets')).map(x=>'/assets/'+x)];
const h=createHash('sha256');for(const p of assets.slice(1))h.update(await readFile('dist'+p));const cache='kurashi-'+h.digest('hex').slice(0,12);
await writeFile('dist/sw.js',`const CACHE=${JSON.stringify(cache)}, ASSETS=${JSON.stringify(assets)};
self.addEventListener('install', e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kurashi-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith((async()=>{if(e.request.mode==='navigate'){return await (await caches.open(CACHE)).match('/index.html',{ignoreVary:true,ignoreSearch:true})||fetch(e.request)}const url=new URL(e.request.url);const hit=await (await caches.open(CACHE)).match(url.pathname,{ignoreVary:true,ignoreSearch:true});return hit||fetch(e.request)})())});`);
