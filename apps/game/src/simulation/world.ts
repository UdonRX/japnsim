import {int,random} from './core';
import {building,SIZE,distance,availablePlots} from './map';
import type {TerrainId} from './terrain';
import type {Building,BuildingKind,Resident,World,Relation} from './model';
const surnames=['佐藤','田中','山本','高橋','小林','中村','加藤','伊藤','鈴木','山田','井上','木村','清水','森','池田','橋本','石川','藤田','前田','岡田'];
const names=['陽菜','健太','美咲','悠真','葵','遥','優衣','蓮','颯太','紬','春樹','彩花','凛','海斗','明莉','楓','拓海','琴音','湊','美月'];
export function relationshipGoal(seed:number,id:number,value:string):NonNullable<Resident['relationshipGoal']>{
 const preference=random(seed,id,194);return preference<(value==='家族'?.60:.22)?'家族を持ちたい':preference<.72?'良い相手がいれば':'一人の暮らしを大切にしたい';
}
export function newResident(w:World,id:number,home:Building,job:Building|null,household:number):Resident{
 const s=w.seed,n=(a:number,b:number,k:number)=>int(s,a,b,id,k);const age=n(20,68,1);
 const favorites=w.buildings.filter(b=>b.kind==='park'||b.kind==='shop'||b.kind==='civic');
 const traits={social:n(20,95,2),diligence:n(45,95,3),curiosity:n(15,95,4),calm:n(20,95,5),frugal:n(10,90,6)};
 return {id,name:surnames[id%surnames.length]+' '+names[(id*7+Math.floor(id/20))%names.length],age,home:home.id,work:job?.id??null,household,money:14000+n(0,7000,7),node:home.node,traits,needs:{hunger:n(1500,3800,8),rest:n(200,2000,9),social:n(1500,5000,10),fun:n(1500,4500,11),hygiene:n(200,2300,12),money:0},wake:n(350,440,13),sleepAt:n(1290,1390,14),hobby:['散歩','読書','園芸','運動','友人との会話','買い物'][id%6],value:['家族','自然','仕事','貯蓄','友人','健康'][id%6],goal:['貯蓄を増やす','友達をつくる','健康に暮らす','仕事を続ける'][id%4],relationshipGoal:relationshipGoal(s,id,['家族','自然','仕事','貯蓄','友人','健康'][id%6]),goalTarget:30000+n(0,20000,17),favorite:favorites[n(0,Math.max(0,favorites.length-1),15)]?.id??home.id,dislike:favorites[n(0,Math.max(0,favorites.length-1),16)]?.id??0,affinity:{},adaptation:30,happy:70,cityRating:70,action:'home',mode:'idle',target:home.id,remaining:0,path:[],pathIndex:0,moveWait:0,lastProgress:w.tick,trace:{tick:w.tick,action:'home',target:home.id,reasons:['自宅で新しい生活を始める'],score:100,alternatives:[]},history:[],memories:[],worked:0,returned:0,lastWorkedDay:-1,lastReturnedDay:-1,workDays:0,returnDays:0,unhappyDays:0,active:true};
}
export function relation(w:World,a:Resident,b:Resident,family=false):Relation{
 const lo=Math.min(a.id,b.id),hi=Math.max(a.id,b.id);const compat=Math.round(100-Object.keys(a.traits).reduce((sum,k)=>sum+Math.abs(a.traits[k as keyof typeof a.traits]-b.traits[k as keyof typeof b.traits]),0)/3);
 return {a:lo,b:hi,family,friend:false,coworker:a.work!==null&&a.work===b.work,neighbor:a.home===b.home||a.household===b.household||distance(w.buildings.find(x=>x.id===a.home)?.node??a.node,w.buildings.find(x=>x.id===b.home)?.node??b.node,w.size)<=7,closeness:family?65:12,trust:family?75:20,closenessA:family?65:12,closenessB:family?65:12,trustA:family?75:20,trustB:family?75:20,compat:Math.min(100,Math.max(-100,compat)),last:w.tick,count:0,history:[]};
}
export function createWorld(seed=314159,population=50,terrainId?:TerrainId):World{
 const w:World={version:1,seed,tick:360,size:SIZE,residents:[],buildings:[],households:[],relations:[],economy:{city:240000,external:0,initial:0,income:0,expense:0,land:1000,housing:0,commerce:0,jobs:0,public:0,unsatisfied:0,housingWait:0,commerceWait:0,housingDays:0,commerceDays:0,publicDays:0,lastDelta:0,growth:true},events:[{tick:360,type:'life',text:'新しい里の一日が始まりました。'}],nextId:1,warnings:0,roadVersion:1,commands:[]};
 if(terrainId)w.terrainId=terrainId;
 if(population>60||terrainId)return createLargeWorld(w,population);
 const add=(k:BuildingKind,x:number,y:number)=>{const b=building(w.nextId++,k,x,y,w.size);w.buildings.push(b);return b};
 const homes:Building[]=[];for(const y of [2,4,8,10,14])for(const x of [5,11,17,23])homes.push(add('home',x,y));
 const jobs=[add('work',4,20),add('work',10,20),add('work',16,20),add('work',22,20)];
 [add('shop',5,16),add('shop',11,16),add('shop',17,16),add('shop',23,16)];
 [add('park',8,11),add('park',20,11),add('park',14,23)];
 add('civic',16,26);
 for(let i=0;i<population;i++){
  const home=homes[Math.floor(i/3)%homes.length];if(i>=homes.length*3)home.capacity=Math.max(home.capacity,Math.ceil(population/homes.length));
  let hh=w.households.find(h=>h.home===home.id);if(!hh){hh={id:w.nextId++,home:home.id,members:[]};w.households.push(hh)}
  const id=w.nextId++,job=random(seed,id,18)>.12?jobs[i%jobs.length]:null;if(job&&population>50)job.capacity=Math.max(job.capacity,Math.ceil(population/jobs.length));
  const r=newResident(w,id,home,job,hh.id);w.residents.push(r);for(const otherId of hh.members.slice(-3)){const other=w.residents.find(x=>x.id===otherId)!;w.relations.push(relation(w,r,other,true));}hh.members.push(id);
 }
 w.economy.initial=w.economy.city+w.buildings.reduce((a,b)=>a+b.balance,0)+w.residents.reduce((a,r)=>a+r.money,0);
 return w;
}

/** A large city has separate 1–3-person households in apartment blocks and distributed jobs/facilities. */
function createLargeWorld(w:World,population:number):World{
 if(!Number.isSafeInteger(population)||population>10000||population<1)throw Error('人口の範囲は1〜10000人');
 w.size=population<=60?32:population<=500?48:population<=2000?72:128;
 w.economy.city=240000+population*3500;
 const plots=availablePlots(w).sort((a,b)=>random(w.seed,a.x,a.y,111)-random(w.seed,b.x,b.y,111)||a.y-b.y||a.x-b.x);let cursor=0;
 const add=(kind:BuildingKind,capacity:number,count:number)=>{const result:Building[]=[];for(let i=0;i<count;i++){
  const p=plots[cursor++];if(!p)throw Error('建設可能な区画が不足');
  const b=building(w.nextId++,kind,p.x,p.y,w.size);b.capacity=capacity;
  if(kind==='home'&&capacity>4){b.level=2;b.name='集合住宅 '+b.id}
  if(kind==='work'){b.level=2;b.balance=capacity*900}
  if(kind==='shop'){b.level=2;b.stock=capacity*14;b.stockLimit=b.stock;b.balance=capacity*900}
  w.buildings.push(b);result.push(b)
 }return result};
 const small=population<=60,homeCap=small?4:12,peoplePerBlock=small?3:12;
 const homes=add('home',homeCap,Math.ceil(population*1.10/peoplePerBlock)),jobs=add('work',small?16:48,Math.ceil(population*1.08/(small?16:48)));
 add('shop',small?8:32,Math.max(small?4:1,Math.ceil(population/60)));add('park',small?20:60,Math.max(small?3:1,Math.ceil(population/100)));add('civic',small?20:80,Math.ceil(population/180));
 const employees=new Map<number,number>();const byId=new Map<number,Resident>();
 for(let i=0;i<population;){
  const home=homes[Math.floor(i/peoplePerBlock)],orderedJobs=jobs.slice().sort((a,b)=>distance(home.node,a.node,w.size)-distance(home.node,b.node,w.size)||a.id-b.id);
  const hh={id:w.nextId++,home:home.id,members:[] as number[]};w.households.push(hh);
  for(let j=0;j<3&&i<population;j++,i++){
   const id=w.nextId++;const job=random(w.seed,id,18)>.12?orderedJobs.find(b=>(employees.get(b.id)??0)<b.capacity)??null:null;
   if(job)employees.set(job.id,(employees.get(job.id)??0)+1);
   const r=newResident(w,id,home,job,hh.id);w.residents.push(r);byId.set(id,r);
   for(const otherId of hh.members){const other=byId.get(otherId)!;w.relations.push(relation(w,r,other,true))}hh.members.push(id)
  }
 }
 w.events=[{tick:360,type:'life',text:population+'人の新しい街が誕生しました。'}];
 w.economy.initial=w.economy.city+w.buildings.reduce((a,b)=>a+b.balance,0)+w.residents.reduce((a,r)=>a+r.money,0);
 return w;
}
