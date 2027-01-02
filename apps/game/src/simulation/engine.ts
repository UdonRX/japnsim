import {clamp,day,minuteOfDay,random,hash,MAX_OFFLINE} from './core';
import {building,canBuild,cost,distance,kindName,routeFor,vacant,access,nodeId,point,roadAt,roadConnected,isRoad} from './map';
import {walkCost,groundHeight,terrainData} from './terrain';
import {newResident,relation,relationshipGoal} from './world';
import {getBuilding,relationsFor,relationFor,insertRelation,nearestLeisure,nearestJob,invalidateFacilities,indexWorld,hasOccupant,reserveOccupant,releaseOccupant} from './indexes';
import type {Action,Building,BuildingKind,Resident,Trace,World,Relation} from './model';

export const actionName:Record<Action,string>={sleep:'睡眠',eat:'食事',work:'仕事',shop:'買い物',relax:'趣味・散歩',social:'交流',hygiene:'身支度',seek:'仕事探し',home:'帰宅',wait:'休憩'};
const needKeys=['hunger','rest','social','fun','hygiene','money'] as const;
export function event(w:World,type:'life'|'growth'|'economy'|'warning',text:string){
 w.events.push({tick:w.tick,type,text});if(w.events.length>128)w.events.splice(0,w.events.length-128);
}

function pushMemory(r:Resident,tick:number,text:string){r.memories.push({tick,text});if(r.memories.length>12)r.memories.shift()}
function release(w:World,r:Resident){const b=getBuilding(w,r.target);if(b)releaseOccupant(b,r.id);r.path=[];r.pathIndex=0;r.moveWait=0;r.remaining=0;r.mode='idle'}
function trace(r:Resident,w:World,result:string){r.trace.result=result;r.history.push({...r.trace,alternatives:[]});if(r.history.length>32)r.history.shift()}
type Candidate={action:Action;target:Building;score:number;reasons:string[]};
function isOpen(b:Building,m:number){return b.kind==='shop'?m>=420&&m<1260:b.kind==='work'?m>=420&&m<1140:true}
function plan(w:World,r:Resident):Candidate{
 const m=minuteOfDay(w.tick),weekday=day(w.tick)%7<5,home=getBuilding(w,r.home);
 if(!home)throw Error('resident missing home '+r.id);
 const job=r.work===null?null:getBuilding(w,r.work);
 const n=r.needs,choices:Candidate[]=[],alternatives:Trace['alternatives']=[];const friends=relationsFor(w,r.id).filter(rel=>rel.friend||rel.family||rel.romanceSince!==undefined&&rel.endedTick===undefined);
 const add=(action:Action,b:Building,base:number,reasons:string[])=>{
  let rejection='';
  if(!isOpen(b,m)&&action!=='home')rejection='営業時間外';
  else if(b.kind!=='home'&&b.occupants.length>=b.capacity&&!hasOccupant(b,r.id))rejection='満員';
  else if((action==='eat'||action==='shop')&&b.kind==='shop'&&(r.money<b.price||b.stock<1))rejection='資金または在庫不足';
  
  if(rejection){alternatives.push({action,target:b.id,score:-1,reason:rejection});if((action==='eat'&&n.hunger>=7000)||(action==='shop'&&n.fun>=7000))w.economy.unsatisfied++;return}
  const preferred=(b.id===r.favorite?10:0)-(b.id===r.dislike?11:0)+(r.affinity[b.id]??0)/10;
  const d=distance(r.node,b.node,w.size)+Math.abs(groundHeight(w.terrainId,r.node%w.size+.5,Math.floor(r.node/w.size)+.5,w.size)-groundHeight(w.terrainId,b.x+.5,b.y+.5,w.size))*.8;const goalBonus=(r.goal==='貯蓄を増やす'&&r.money<r.goalTarget&&(action==='work'||action==='seek'||(action==='eat'&&b.kind==='home'))?13:0)+(r.goal==='友達をつくる'&&action==='social'&&friends.length<5?16:0)+(r.goal==='健康に暮らす'&&['sleep','relax','eat','hygiene'].includes(action)?9:0)+(r.goal==='仕事を続ける'&&action==='work'?12:0);const familiarity=r.adaptation/100;const score=Math.round(base+preferred+goalBonus-d*(.8-familiarity*.2)-r.traits.frugal*(b.kind==='shop'?0.10:0));
  choices.push({action,target:b,score,reasons:[...reasons,...(preferred>4?['好きな場所・良い経験がある']:[]),...(d<5?['近くにある']:[]),...(goalBonus?['個人的な目標に合う']:[])]})
 };
 const inNight=m<r.wake||m>=r.sleepAt;
 add('sleep',home,inNight?155:Math.max(4,n.rest/100*1.3),[inNight?'就寝時間':'疲労が蓄積している']);
 add('hygiene',home,n.hygiene/100+((m>=r.wake&&m<r.wake+65)?18:0),['身支度をしたい']);
 add('eat',home,n.hunger/100*1.30+(n.hunger>8500?120:0),['空腹を満たす','自宅で節約できる']);
 if(job&&weekday&&m>=500&&m<1010){const urgency=m>=540?120:94;add('work',job,urgency+r.traits.diligence*.1+(n.money/100)*.3,['平日の勤務予定','収入を得る']);}
 if(inNight&&home.node===r.node)add('wait',home,8,['自宅にいる']);
 add('home',home,((m>=1020||m<r.wake)?48:14)+(r.value==='家族'?16:0),['帰宅・家族との時間']);
 if(r.work===null&&m>=480&&m<980){const job=nearestJob(w,r.node);if(job)add('seek',job,30+n.money/100*.8,['仕事を探して生活を安定させたい']);}
 const candidates=nearestLeisure(w,r.node,r.favorite);
 for(const b of candidates){
  if(b.kind==='shop'){
   add('eat',b,n.hunger/100*1.4+(n.hunger>8500?120:0)+r.traits.curiosity*.10,['空腹を満たす','食事の選択肢']);
   add('shop',b,n.fun/100*.7+r.traits.curiosity*.3+(r.hobby==='買い物'?18:0),['買い物を楽しみたい']);
  }else{
   add('relax',b,n.fun/100+r.traits.calm*.25+(r.hobby==='散歩'||r.hobby==='運動'?20:0),['趣味や休息を楽しみたい']);
   
   const friendHere=friends.some(rel=>hasOccupant(b,rel.a===r.id?rel.b:rel.a));
   add('social',b,n.social/100*1.04+r.traits.social*.3+(friendHere?28:0)+(r.hobby==='友人との会話'?12:0),[friendHere?'友人・家族がいる': '近所の人と交流したい','交流欲求が高まっている']);
  }
 }
 add('wait',home,6,['安全な場所で休む']);
 choices.sort((a,b)=>b.score-a.score||a.target.id-b.target.id||(a.action<b.action?-1:a.action>b.action?1:0));
 const chosen=choices[0]??{action:'wait',target:home,score:0,reasons:['安全な自宅で待機']};
 // UIs receive actual scoring and blocked candidates, not invented explanations.
 r.trace={tick:w.tick,action:chosen.action,target:chosen.target.id,reasons:chosen.reasons,score:chosen.score,alternatives:[...choices.slice(1,5).map(c=>({action:c.action,target:c.target.id,score:c.score,reason:c.reasons[0]})),...alternatives.slice(0,5)]};
 return chosen;
}
function duration(w:World,r:Resident,a:Action){
 const m=minuteOfDay(w.tick);
 if(a==='sleep')return m<r.wake?Math.max(10,r.wake-m):m>=r.sleepAt?1440-m+r.wake:90;
 if(a==='work')return Math.max(15,Math.min(120,1020-m));
 if(a==='eat')return 20;if(a==='shop')return 35;if(a==='social')return 45;if(a==='relax')return 50;if(a==='hygiene')return 15;if(a==='seek')return 30;if(a==='home')return 20;return 15;
}
function startAct(w:World,r:Resident,b:Building){
 r.mode='acting';r.remaining=duration(w,r,r.action);r.lastProgress=w.tick;
 if(r.action==='work'){r.worked++;if(r.lastWorkedDay!==day(w.tick)){r.lastWorkedDay=day(w.tick);r.workDays=(r.workDays??0)+1}}
 if(b.id===r.home&&r.worked>0){r.returned++;if(r.lastWorkedDay===day(w.tick)&&r.lastReturnedDay!==day(w.tick)){r.lastReturnedDay=day(w.tick);r.returnDays=(r.returnDays??0)+1}}
 reserveOccupant(b,r.id);
}
function begin(w:World,r:Resident,c:Candidate){
 const p=routeFor(w,r.node,c.target.node);if(p===null){trace(r,w,'経路がない');w.warnings++;event(w,'warning',r.name+'：経路を探索できません');return}
 r.action=c.action;r.target=c.target.id;r.path=p;r.pathIndex=0;r.moveWait=0;r.lastProgress=w.tick;
 reserveOccupant(c.target,r.id);
 if(p.length){r.mode='walking'}else startAct(w,r,c.target)
}
function transfer(w:World,r:Resident,b:Building|undefined,amount:number):boolean{
 if(r.money<amount)return false;r.money-=amount;if(b){b.balance+=amount;b.sales+=amount;b.dailySales+=amount;b.stock--;}else w.economy.external+=amount;return true
}
function finish(w:World,r:Resident,b:Building){
 const n=r.needs;let result='完了';
 if(r.action==='eat'){
  if(b.kind==='shop'){if(b.stock>0&&transfer(w,r,b,b.price))n.hunger=clamp(n.hunger-7600);else result='在庫・所持金不足'}
  else if(transfer(w,r,undefined,40))n.hunger=clamp(n.hunger-7400);else{n.hunger=clamp(n.hunger-4000);result='非常食で空腹をしのいだ'}
 }else if(r.action==='shop'){
  if(b.stock>0&&transfer(w,r,b,b.price)){n.fun=clamp(n.fun-5000);n.hunger=clamp(n.hunger-1200)}else result='購入できなかった';
 }else if(r.action==='hygiene')n.hygiene=clamp(n.hygiene-8500);
 else if(r.action==='relax'){n.fun=clamp(n.fun-5500);n.rest=clamp(n.rest-1000)}
 else if(r.action==='social'){n.social=clamp(n.social-5400);n.fun=clamp(n.fun-1500)}
 else if(r.action==='work'){
  const wage=Math.min(b.balance,Math.max(200,Math.round((r.traits.diligence+60)*3)));
  // Business receives revenue for work performed from the outside economy; ledger balances.
  const revenue=wage+250;b.balance+=revenue;w.economy.external-=revenue;b.balance-=wage;r.money+=wage;b.dailyCost+=wage;
 }
 else if(r.action==='seek'&&r.work===null){
  const employees=w.residents.filter(x=>x.active&&x.work===b.id).length;
  if(b.kind==='work'&&employees<b.capacity){r.work=b.id;for(const tie of relationsFor(w,r.id)){const other=indexWorld(w).residents.get(tie.a===r.id?tie.b:tie.a);tie.coworker=other?.work===r.work}pushMemory(r,w.tick,'仕事が見つかった');event(w,'life',r.name+'さんが就職しました。')}else result='求人が見つからなかった';
 }
 r.affinity[b.id]=clamp((r.affinity[b.id]??0)+(result==='完了'?2:-3),-100,100);
 trace(r,w,result);release(w,r);
}
function updateNeeds(r:Resident,minutes=1){
 const n=r.needs; n.hunger=clamp(n.hunger+5*minutes);n.rest=clamp(n.rest+(r.mode==='acting'&&r.action==='sleep'?-37:5)*minutes);n.hygiene=clamp(n.hygiene+3*minutes);
 n.social=clamp(n.social+(r.mode==='acting'&&r.action==='social'?-20:2+Math.round(r.traits.social/40))*minutes);
 n.fun=clamp(n.fun+(r.mode==='acting'&&r.action==='relax'?-20:3)*minutes);n.money=clamp(10000-r.money);
}
function residentTick(w:World,r:Resident){
 updateNeeds(r);const b=getBuilding(w,r.target);
 if(r.mode==='walking'){
  if(!b||w.tick-r.lastProgress>30){trace(r,w,'経路再計画');release(w,r);w.warnings++;return}
  r.moveWait++;if(r.moveWait>=walkCost(w.terrainId,r.node,r.path[r.pathIndex]??r.node,w.size)){r.moveWait=0;r.node=r.path[r.pathIndex++];r.lastProgress=w.tick;if(r.pathIndex>=r.path.length)startAct(w,r,b)}
 }else if(r.mode==='acting'){
  if(!b){trace(r,w,'施設の閉鎖');release(w,r);return}
  if(r.action!=='sleep'&&r.action!=='eat'&&(r.needs.hunger>=9300||r.needs.rest>=9600)){trace(r,w,'緊急の欲求で中断');release(w,r);return}
  r.remaining--;r.lastProgress=w.tick;if(r.remaining<=0)finish(w,r,b);
 }else if((w.tick+r.id)%5===0||r.needs.hunger>9500||r.needs.rest>9500){begin(w,r,plan(w,r))}
}
function interact(w:World){
 const byNode=new Map<number,Resident[]>();for(const r of w.residents){if(!r.active||r.mode!=='acting'||!['social','relax','work','home','eat'].includes(r.action))continue;const group=byNode.get(r.target)??[];group.push(r);byNode.set(r.target,group)}

 for(const group of byNode.values()){
  group.sort((a,b)=>a.id-b.id);
  for(let i=0;i<group.length;i++){const a=group[i];for(let j=i+1;j<Math.min(i+4,group.length);j++){const b=group[j];if(random(w.seed,w.tick,a.id,b.id)>.68)continue;
   let rel=relationFor(w,a.id,b.id);if(!rel){rel=relation(w,a,b,a.household===b.household);insertRelation(w,rel)}
   const conflict=random(w.seed,w.tick,a.id,b.id,19)<.035;
   const gainA=conflict?-3:1+Math.floor(rel.compat/40)+Math.round(a.traits.social/65);
   const gainB=conflict?-3:1+Math.floor(rel.compat/40)+Math.round(b.traits.social/65);
   rel.closenessA=clamp((rel.closenessA??rel.closeness)+gainA,0,100);rel.closenessB=clamp((rel.closenessB??rel.closeness)+gainB,0,100);
   rel.trustA=clamp((rel.trustA??rel.trust)+(conflict?-2:1),0,100);rel.trustB=clamp((rel.trustB??rel.trust)+(conflict?-3:1),0,100);
   rel.closeness=Math.min(rel.closenessA,rel.closenessB);rel.trust=Math.min(rel.trustA,rel.trustB);
   rel.last=w.tick;rel.count++;rel.history.push({tick:w.tick,text:conflict?'意見が合わなかった':'一緒に過ごした'});const historyLimit=rel.family||rel.friend?16:4;if(rel.history.length>historyLimit)rel.history.splice(0,rel.history.length-historyLimit);
   if(!rel.family&&!rel.friend&&rel.closeness>=60&&rel.trust>=38&&rel.count>=8){rel.friend=true;rel.friendSince=w.tick;event(w,'life',a.name+'さんと'+b.name+'さんが友達になりました。');pushMemory(a,w.tick,b.name+'さんと友達になった');pushMemory(b,w.tick,a.name+'さんと友達になった')}
   if(rel.friend&&rel.closeness<35){rel.friend=false;delete rel.friendSince;}
   a.needs.social=clamp(a.needs.social-300);b.needs.social=clamp(b.needs.social-300);
  }}
 }
}
export function construct(w:World,kind:BuildingKind,x:number,y:number,automatic=false):boolean{
 if(!canBuild(w,x,y)||w.economy.city<cost[kind])return false;
 w.economy.city-=cost[kind];w.economy.expense+=cost[kind];w.economy.external+=cost[kind];const b=building(w.nextId++,kind,x,y,w.size,w.roadEdits);
 if(b.balance){w.economy.external-=b.balance;}w.buildings.push(b);event(w,'growth',(automatic?'需要により':'プレイヤーが')+kindName[kind]+'を建設しました。');
 if(!automatic)w.commands.push({tick:w.tick,type:'build',kind,x,y});return true
}

export const buildDays:Record<BuildingKind,number>={home:2,work:4,shop:3,park:1,civic:4};
export function editRoad(w:World,x:number,y:number,enabled:boolean):boolean{
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<1||y<1||x>=w.size-1||y>=w.size-1||roadAt(w,x,y)===enabled)return false;
 const n=nodeId(x,y,w.size);
 if(enabled&&(w.buildings.some(b=>b.active&&b.x===x&&b.y===y)||w.projects?.some(p=>p.x===x&&p.y===y)))return false;
 if(!enabled&&(w.buildings.some(b=>b.active&&b.node===n)||w.projects?.some(p=>p.node===n)||w.residents.some(r=>r.active&&r.node===n)))return false;
 const edits={...w.roadEdits};if(enabled===isRoad(x,y,w.size))delete edits[n];else edits[n]=enabled;
 if(!roadConnected({size:w.size,roadEdits:edits}))return false;
 w.roadEdits=edits;w.roadVersion++;invalidateFacilities(w);
 for(const r of w.residents)if(r.active&&r.mode==='walking'){const b=getBuilding(w,r.target);const path=b?routeFor(w,r.node,b.node):null;if(path===null){trace(r,w,'道路更新で経路がない');release(w,r);w.warnings++}else if(!path.length&&b)startAct(w,r,b);else{r.path=path;r.pathIndex=0;r.moveWait=0;r.lastProgress=w.tick}}
 w.commands.push({tick:w.tick,type:enabled?'road-add':'road-remove',x,y});event(w,'growth',enabled?'道路を追加しました。':'道路を撤去しました。');return true
}
export function startConstruction(w:World,kind:BuildingKind,x:number,y:number,automatic=false):boolean{
 if(!canBuild(w,x,y)||w.economy.city<cost[kind])return false;
 const node=access(x,y,w.size,w.roadEdits)!;
 w.economy.city-=cost[kind];w.economy.expense+=cost[kind];w.economy.external+=cost[kind];
 const p={id:w.nextId++,kind,x,y,node,startedTick:w.tick,completeTick:Math.ceil((w.tick+buildDays[kind]*1440)/1440)*1440,cost:cost[kind],automatic};
 (w.projects??=[]).push(p);event(w,'growth',(automatic?'需要により':'プレイヤーが')+kindName[kind]+'を着工しました。');if(!automatic)w.commands.push({tick:w.tick,type:'build-start',kind,x,y});return true
}
export function finishConstruction(w:World,id:number,skip=false):boolean{
 const p=w.projects?.find(x=>x.id===id);if(!p||(!skip&&w.tick<p.completeTick))return false;
 const b=building(p.id,p.kind,p.x,p.y,w.size,w.roadEdits);if(b.balance)w.economy.external-=b.balance;w.buildings.push(b);
 w.projects=w.projects!.filter(x=>x.id!==id);event(w,'growth',kindName[p.kind]+'が完成しました。');if(skip)w.commands.push({tick:w.tick,type:'build-skip',id});return true
}
export function cancelConstruction(w:World,id:number):boolean{
 const p=w.projects?.find(x=>x.id===id);if(!p)return false;
 w.economy.city+=p.cost;w.economy.external-=p.cost;w.economy.expense-=p.cost;w.projects=w.projects!.filter(x=>x.id!==id);w.commands.push({tick:w.tick,type:'build-cancel',id});event(w,'growth',kindName[p.kind]+'の建設を中止しました。');return true
}

// Relationship milestones depend on each person's trust and affection, never on a random city event.
function relationshipHistory(w:World,rel:Relation,a:Resident,b:Resident,text:string){
 rel.history.push({tick:w.tick,text});if(rel.history.length>16)rel.history.shift();
 pushMemory(a,w.tick,b.name+'さんと'+text);pushMemory(b,w.tick,a.name+'さんと'+text);
 event(w,'life',a.name+'さんと'+b.name+'さん：'+text);
}
export function developRelationships(w:World){
 const people=indexWorld(w).residents;const partners=new Set<number>();const usage=new Map<number,number>();
 for(const r of w.residents)if(r.active)usage.set(r.home,(usage.get(r.home)??0)+1);
 for(const q of w.relations)if(q.romanceSince!==undefined&&q.endedTick===undefined){const a=people.get(q.a),b=people.get(q.b);if(a?.active&&b?.active){partners.add(a.id);partners.add(b.id)}else if(a&&b){q.endedTick=w.tick;relationshipHistory(w,q,a,b,'転出により別れた')}}
 for(const q of w.relations){
  const a=people.get(q.a),b=people.get(q.b);if(!a?.active||!b?.active||a.age<18||b.age<18||q.family||q.endedTick!==undefined)continue;
  const closeness=Math.min(q.closenessA??q.closeness,q.closenessB??q.closeness),trust=Math.min(q.trustA??q.trust,q.trustB??q.trust);
  if(q.romanceSince===undefined){
   if(!q.friend)continue;q.friendSince??=w.tick;
   const wishes=[a,b].map(r=>r.relationshipGoal??relationshipGoal(w.seed,r.id,r.value));
   if(wishes.includes('一人の暮らしを大切にしたい')||wishes.includes('良い相手がいれば')&&(closeness<95||q.compat<60))continue;
   if(partners.has(a.id)||partners.has(b.id)||w.tick-q.friendSince<14*1440||w.tick-q.last>7*1440||q.count<20||q.compat<45||closeness<85||trust<75)continue;
   q.romanceSince=w.tick;partners.add(a.id);partners.add(b.id);relationshipHistory(w,q,a,b,'恋人になった');continue
  }
  if(q.marriedSince!==undefined)continue;
  if(closeness<35||trust<30){q.endedTick=w.tick;partners.delete(a.id);partners.delete(b.id);relationshipHistory(w,q,a,b,'恋人関係を解消した');continue}
  if(w.tick-q.romanceSince<30*1440||closeness<90||trust<85||a.money+b.money<10000||w.tick-q.last>7*1440)continue;
  // Prefer a vacant dwelling, then an existing residence with two slots after both leave.
  const room=(h:Building)=>h.capacity-(usage.get(h.id)??0)+Number(a.home===h.id)+Number(b.home===h.id)>=2;
  const home=w.buildings.find(h=>h.active&&h.kind==='home'&&!usage.get(h.id)&&room(h))
    ??w.buildings.find(h=>h.active&&h.kind==='home'&&(h.id===a.home||h.id===b.home)&&room(h));
  if(!home)continue;
  const hh={id:w.nextId++,home:home.id,members:[a.id,b.id]};w.households.push(hh);
  for(const r of [a,b]){const old=w.households.find(h=>h.id===r.household);if(old)old.members=old.members.filter(id=>id!==r.id);usage.set(r.home,(usage.get(r.home)??1)-1);usage.set(home.id,(usage.get(home.id)??0)+1);
    if(r.home!==home.id&&r.target===r.home){trace(r,w,'新しい住居へ移転');release(w,r)}r.home=home.id;r.household=hh.id}
  for(const r of [a,b])for(const tie of relationsFor(w,r.id)){const other=people.get(tie.a===r.id?tie.b:tie.a);const h=other&&getBuilding(w,other.home);tie.neighbor=Boolean(h&&distance(home.node,h.node,w.size)<=7)}
  q.marriedSince=w.tick;q.neighbor=true;relationshipHistory(w,q,a,b,'結婚し、新しい世帯を作った');
 }
}
function daily(w:World){
 for(const p of w.projects??[])if(p.completeTick<=w.tick)finishConstruction(w,p.id);
 const e=w.economy;const active=w.residents.filter(r=>r.active);const today=day(w.tick);
 for(const rel of w.relations)if(!rel.family&&w.tick-rel.last>=30*1440){rel.closenessA=clamp((rel.closenessA??rel.closeness)-1,0,100);rel.closenessB=clamp((rel.closenessB??rel.closeness)-1,0,100);rel.closeness=Math.min(rel.closenessA,rel.closenessB);if(rel.closeness<35){rel.friend=false;delete rel.friendSince;}}
 let tax=0;
 for(const r of active){
  const amount=Math.min(r.money,100);r.money-=amount;tax+=amount;
  const avg=needKeys.reduce((s,k)=>s+r.needs[k],0)/needKeys.length;
  const relations=relationsFor(w,r.id).filter(q=>q.friend||q.family||q.romanceSince!==undefined&&q.endedTick===undefined);
  r.happy=clamp(Math.round(100-avg/130+Math.min(12,relations.length*2)),0,100);
  r.cityRating=clamp(Math.round((r.happy*3+(r.work?80:35)+(r.money>5000?80:30))/5),0,100);
  r.adaptation=clamp(r.adaptation+(r.happy>65?1:-1),0,100);
  r.unhappyDays=r.cityRating<30?r.unhappyDays+1:0;
 }
 e.city+=tax;e.income+=tax;
 const buildings=w.buildings.filter(b=>b.active);
 const maintenance=Math.min(e.city,buildings.length*25);e.city-=maintenance;e.expense+=maintenance;e.external+=maintenance;
 for(const b of buildings){
  if(b.kind==='shop'){
   const operating=Math.min(b.balance,90+b.level*25);b.balance-=operating;e.external+=operating;b.dailyCost+=operating;
   if(b.dailySales>b.dailyCost+300)b.highDays++;else b.highDays=0;
   if(b.dailySales<b.dailyCost)b.lowDays++;else b.lowDays=0;
   const restock=Math.min((b.stockLimit??120)-b.stock,Math.floor(b.balance/50));
   if(restock>0){b.stock+=restock;b.balance-=restock*50;e.external+=restock*50}
   if(b.highDays>=7&&b.dailySales>1000&&b.balance>=14000&&b.level<3){b.balance-=6000;e.external+=6000;b.level++;b.capacity+=4;b.highDays=0;event(w,'growth',b.name+'が売上好調で増築しました。')}
   if(b.lowDays>=14&&b.balance<200&&b.occupants.length===0){b.active=false;invalidateFacilities(w);event(w,'economy',b.name+'が経営難で閉店しました。')}
  }
  b.dailySales=0;b.dailyCost=0;
 }
 const homeCap=buildings.filter(b=>b.kind==='home').reduce((s,b)=>s+b.capacity,0);
 const jobCount=buildings.filter(b=>b.kind==='work').reduce((s,b)=>s+b.capacity,0);
 const employed=active.filter(r=>r.work!==null).length;
 const shopCap=buildings.filter(b=>b.kind==='shop').reduce((s,b)=>s+b.capacity,0);
 const civicCap=buildings.filter(b=>b.kind==='civic'||b.kind==='park').reduce((s,b)=>s+b.capacity,0);
 // Existing households and external prospective households constrained by jobs and housing.
 const homeBuildings=buildings.filter(b=>b.kind==='home');const occupied=new Set(active.map(r=>r.home));const homeUsage=new Map<number,number>();for(const r of active)homeUsage.set(r.home,(homeUsage.get(r.home)??0)+1);const vacancies=w.size===32?homeBuildings.filter(b=>!occupied.has(b.id)).length:homeBuildings.reduce((s,b)=>s+Math.floor(Math.max(0,b.capacity-(homeUsage.get(b.id)??0))/3),0);const prospective=Math.max(0,Math.floor((jobCount-employed)/2));e.housingWait=Math.max(0,prospective-vacancies);
 e.commerceWait=Math.max(0,Math.ceil(active.length*.62)-shopCap)+Math.floor(e.unsatisfied/45);
 e.housing=clamp(Math.round((active.length+e.housingWait)/Math.max(1,homeCap)*100),0,100);
 e.commerce=clamp(35+e.commerceWait*4,0,100);
 e.jobs=clamp(Math.round((active.length-employed)/Math.max(1,active.length)*200+20),0,100);
 e.public=clamp(Math.round(active.length/Math.max(1,civicCap)*65),0,100);
 e.housingDays=e.housingWait>0?e.housingDays+1:0;e.commerceDays=e.commerce>=60?e.commerceDays+1:0;e.publicDays=e.public>=85?e.publicDays+1:0;
 const landDelta=clamp(Math.round((e.housing+e.commerce-110)/12),-Math.floor(e.land*.05),Math.floor(e.land*.05));e.land=clamp(e.land+landDelta,200,5000);
 e.lastHousingReason=prospective+' 世帯の移住候補、空き住宅 '+vacancies+' 戸。';e.lastCommerceReason='商業供給 '+shopCap+' 席、未充足購買 '+e.unsatisfied+' 件。';e.lastJobReason=employed+' 人就業、職場の定員 '+jobCount+' 人。';e.lastPublicReason='公共施設の利用枠 '+civicCap+' 人、住民 '+active.length+' 人。';
 e.lastDelta=tax-maintenance;
 if(e.growth){
  const needs:BuildingKind[]=[];
  if(e.housingDays>=7&&e.housingWait>=3&&e.city>=cost.home+20000)needs.push('home');
  const potentialDailySales=e.commerceWait*120;const estimatedNet=potentialDailySales-Math.ceil(potentialDailySales*.45)-115;
  if(e.commerceDays>=7&&e.commerceWait>=2&&estimatedNet>0&&cost.shop/estimatedNet<=90&&e.city>=cost.shop+20000)needs.push('shop');
  if(e.jobs>=65&&active.length-employed>=4&&employed>=jobCount-2&&e.city>=cost.work+30000)needs.push('work');
  if(e.publicDays>=7&&e.city>=cost.park+20000)needs.push('park');
  const k=needs.find(k=>!w.projects?.some(p=>p.kind===k&&p.automatic));if(k){const p=vacant(w,k);if(p&&startConstruction(w,k,p.x,p.y,true)){event(w,'growth',kindName[k]+'：'+(k==='home'?e.lastHousingReason:k==='shop'?e.lastCommerceReason:k==='work'?e.lastJobReason:e.lastPublicReason));e.housingDays=0;e.commerceDays=0;e.publicDays=0}}
  // A household moves in only if vacant housing, job opportunity and the city's appeal are sufficient.
  const avg=active.reduce((s,r)=>s+r.cityRating,0)/Math.max(1,active.length);
  const home=buildings.find(b=>b.kind==='home'&&(w.size===32?!occupied.has(b.id):b.capacity-(homeUsage.get(b.id)??0)>=1));
  const job=buildings.find(b=>b.kind==='work'&&b.capacity-active.filter(r=>r.work===b.id).length>=1);
  const populationCap=w.size===32?500:10000;
  if(today%3===0&&avg>=51&&home&&job&&active.length<populationCap){
   const hh={id:w.nextId++,home:home.id,members:[] as number[]};w.households.push(hh);
   const count=Math.min(home.capacity-(homeUsage.get(home.id)??0),1+Math.floor(random(w.seed,today,home.id)*3),populationCap-active.length);
   for(let i=0;i<count;i++){const vacantJob=buildings.find(b=>b.kind==='work'&&b.capacity-w.residents.filter(r=>r.active&&r.work===b.id).length>=1);const r=newResident(w,w.nextId++,home,vacantJob??null,hh.id);e.external-=r.money;w.residents.push(r);for(const otherId of hh.members){const other=indexWorld(w).residents.get(otherId)!;insertRelation(w,relation(w,r,other,true))}hh.members.push(r.id)}event(w,'life','新しい '+count+' 人世帯が里に引っ越してきました。');
  }
  for(const r of active.filter(r=>r.unhappyDays>=14).slice(0,2)){release(w,r);r.active=false;e.external+=r.money;r.money=0;const h=w.households.find(x=>x.id===r.household);if(h)h.members=h.members.filter(id=>id!==r.id);event(w,'life',r.name+'さんが生活環境を理由に転出しました。')}
 }
 developRelationships(w);
 e.unsatisfied=0;
}
export function step(w:World){
 w.tick++;for(const r of w.residents)if(r.active)residentTick(w,r);
 if(w.tick%15===0)interact(w);
 if(w.tick%1440===0)daily(w);
}
// Stable resident events skip only intervals whose exact result is known analytically.
// Interaction/daily boundaries flush all needs before updating the shared world.
function nextResidentTick(w:World,r:Resident):number{
 const now=w.tick;
 if(r.mode==='walking')return now+1;
 if(r.mode==='acting'){
  if(!getBuilding(w,r.target))return now+1;
  let next=Math.max(1,r.remaining);
  if(r.action!=='sleep'&&r.action!=='eat')next=Math.min(next,Math.max(1,Math.ceil((9300-r.needs.hunger)/5)),Math.max(1,Math.ceil((9600-r.needs.rest)/5)));
  return now+next;
 }
 const schedule=((5-(now+r.id)%5)%5)||5;
 return now+Math.min(schedule,Math.max(1,Math.floor((9500-r.needs.hunger)/5)+1),Math.max(1,Math.floor((9500-r.needs.rest)/5)+1));
}
/** Exact batched progression. Used for large simulation/fast-forward; step remains reference. */
export function advanceBatched(w:World,minutes:number){
 if(!Number.isInteger(minutes)||minutes<0||minutes>MAX_OFFLINE)throw Error('invalid step count');
 const start=w.tick,end=start+minutes;let buckets:(number[]|undefined)[]=Array(minutes+1);const last:number[]=w.residents.map(()=>start);
 const enqueue=(i:number)=>{const r=w.residents[i];if(!r.active)return;const due=nextResidentTick(w,r);if(due>end)return;const off=due-start;(buckets[off]??=[]).push(i)};
 const flush=(i:number,at:number)=>{const r=w.residents[i];const from=last[i]??at;if(!r.active||from>=at)return;const diff=at-from;
  updateNeeds(r,diff);if(r.mode==='acting'){r.remaining-=diff;r.lastProgress=at}
  // Walking is always scheduled once per minute, so no walking interval is skipped.
  last[i]=at;
 };
 for(let i=0;i<w.residents.length;i++)enqueue(i);
 for(let at=start+1;at<=end;at++){
  const bucket=buckets[at-start];const global=at%15===0;
  if(!bucket&&!global&&at!==end)continue;
  w.tick=at;
  if(bucket){bucket.sort((a,b)=>a-b);for(const i of bucket){const r=w.residents[i];if(!r.active)continue;flush(i,at-1);residentTick(w,r);last[i]=at;enqueue(i)}}
  if(global||at===end){for(let i=0;i<w.residents.length;i++)flush(i,at)}
  if(global)interact(w);
  if(at%1440===0){daily(w);buckets=Array(minutes+1);for(let i=0;i<w.residents.length;i++){last[i]=at;enqueue(i)}}
 }
 w.tick=end;
 return w;
}
export function advance(w:World,minutes:number){if(!Number.isInteger(minutes)||minutes<0||minutes>MAX_OFFLINE)throw Error('invalid step count');if(minutes>=10&&w.residents.length>=100)return advanceBatched(w,minutes);for(let i=0;i<minutes;i++)step(w);return w}
export function audit(w:World):string[]{
 const errors:string[]=[];const ids=new Set(w.residents.map(r=>r.id));const buildingIds=new Set(w.buildings.map(b=>b.id));const householdIds=new Set(w.households.map(h=>h.id));
 if(ids.size!==w.residents.length||buildingIds.size!==w.buildings.length||householdIds.size!==w.households.length)errors.push('ID重複');
 if(!Number.isSafeInteger(w.tick)||w.tick<0)errors.push('時刻異常');if(![32,48,72,128].includes(w.size))errors.push('地図サイズ異常');if(w.terrainId&&!terrainData(w.terrainId))errors.push('不明な標高データ');
 if(w.roadEdits&&(!roadConnected(w)||Object.entries(w.roadEdits).some(([k,v])=>{const n=Number(k),p=point(n,w.size);return !Number.isInteger(n)||p.x<1||p.y<1||p.x>=w.size-1||p.y>=w.size-1||typeof v!=='boolean'})))errors.push('道路接続異常');
 const roadNode=(n:number)=>{const p=point(n,w.size);return roadAt(w,p.x,p.y)};
 const plotIds=new Set(w.buildings.filter(b=>b.active).map(b=>nodeId(b.x,b.y,w.size)));const projectIds=new Set<number>();
 for(const p of w.projects??[]){const n=nodeId(p.x,p.y,w.size);if(projectIds.has(p.id)||buildingIds.has(p.id)||ids.has(p.id)||householdIds.has(p.id)||plotIds.has(n)||!roadNode(p.node)||distance(n,p.node,w.size)!==1||roadAt(w,p.x,p.y)||p.cost!==cost[p.kind]||!Number.isSafeInteger(p.completeTick)||p.completeTick<=w.tick||p.startedTick>w.tick)errors.push('建設計画異常 '+p.id);projectIds.add(p.id);plotIds.add(n)}
 let cash=w.economy.city+w.economy.external+w.buildings.reduce((s,b)=>s+b.balance,0)+w.residents.reduce((s,r)=>s+r.money,0);
 if(cash!==w.economy.initial)errors.push('経済台帳差額 '+(cash-w.economy.initial));
 if(w.economy.city<0)errors.push('都市資金が負');
 for(const r of w.residents){if(r.money<0||!Number.isFinite(r.money))errors.push('資金異常 '+r.id);for(const k of needKeys){if(!Number.isFinite(r.needs[k])||r.needs[k]<0||r.needs[k]>10000)errors.push('欲求異常 '+r.id+' '+k)}if(r.active&&!getBuilding(w,r.home))errors.push('住居なし '+r.id);if(r.active&&!householdIds.has(r.household))errors.push('世帯なし '+r.id);if(r.active&&r.work!==null&&!getBuilding(w,r.work))errors.push('職場参照異常 '+r.id);if(r.active&&!roadNode(r.node))errors.push('住民の道路参照異常 '+r.id);if(r.active&&r.mode==='walking'&&w.roadEdits&&r.path.slice(r.pathIndex).some(n=>!roadNode(n)))errors.push('経路参照異常 '+r.id);if(r.active&&r.mode==='walking'&&w.tick-r.lastProgress>30)errors.push('移動停止 '+r.id)}
 for(const b of w.buildings){if(b.active&&(!roadNode(b.node)||roadAt(w,b.x,b.y)||distance(nodeId(b.x,b.y,w.size),b.node,w.size)!==1))errors.push('施設道路参照異常 '+b.id);if(b.balance<0||b.stock<0)errors.push('施設収支異常 '+b.id);if(new Set(b.occupants).size!==b.occupants.length||b.occupants.some(id=>!ids.has(id)))errors.push('予約異常 '+b.id);if(b.kind!=='home'&&b.occupants.length>b.capacity)errors.push('定員超過 '+b.id)}
 const householdMembers=new Set<number>(),householdHomes=new Map<number,number>(),homeUse=new Map<number,number>();for(const hh of w.households){if(!buildingIds.has(hh.home))errors.push('世帯住居不明 '+hh.id);for(const id of hh.members){if(householdMembers.has(id)||!ids.has(id))errors.push('世帯重複 '+id);householdMembers.add(id);householdHomes.set(id,hh.home)}}
 for(const r of w.residents)if(r.active){if(!householdMembers.has(r.id)||householdHomes.get(r.id)!==r.home)errors.push('世帯構成員なし '+r.id);homeUse.set(r.home,(homeUse.get(r.home)??0)+1)}
 for(const b of w.buildings)if(b.active&&b.kind==='home'&&(homeUse.get(b.id)??0)>b.capacity)errors.push('住居定員超過 '+b.id);
 const relationKeys=new Set<string>(),partners=new Set<number>();for(const q of w.relations){const key=q.a+':'+q.b;if(relationKeys.has(key))errors.push('関係重複 '+key);relationKeys.add(key);if(q.romanceSince!==undefined&&q.endedTick===undefined){const a=indexWorld(w).residents.get(q.a),b=indexWorld(w).residents.get(q.b);if(q.family||!a?.active||!b?.active||a.age<18||b.age<18||partners.has(q.a)||partners.has(q.b)||q.romanceSince>w.tick||q.marriedSince!==undefined&&(q.marriedSince<q.romanceSince||q.marriedSince>w.tick||a.household!==b.household))errors.push('パートナー関係異常 '+key);partners.add(q.a);partners.add(q.b)}if(q.a===q.b||!ids.has(q.a)||!ids.has(q.b)||q.closeness<0||q.closeness>100||q.trust<0||q.trust>100)errors.push('関係異常 '+q.a)}
 return errors;
}
export const worldHash=(w:World)=>hash(w);
