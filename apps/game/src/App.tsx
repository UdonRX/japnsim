import {useEffect,useRef,useState} from 'react';
import type {BuildingKind,Resident,World} from './simulation/model';
import {actionName} from './simulation/engine';
import {day,formatTime,offlineMinutes} from './simulation/core';
import {canBuild,cost,isRoad,kindName,point} from './simulation/map';
import {makeSave,readSaves,validSave,writeSave} from './persistence';
import type {Save} from './persistence';
const colors={home:'#dfc5a0',work:'#a6b5ac',shop:'#ca8d6c',park:'#78966b',civic:'#d1c5a3'};
const icons={home:'⌂',work:'▥',shop:'●',park:'✿',civic:'▦'};
const actionColor:Record<string,string>={sleep:'#7f8b9c',eat:'#df9d62',work:'#547e93',shop:'#bf886a',relax:'#6c956d',social:'#b0799d',hygiene:'#79a4ae',seek:'#e2b04f',home:'#ad8f73',wait:'#999a81'};
const needsName={hunger:'空腹',rest:'疲労',social:'交流',fun:'娯楽',hygiene:'衛生',money:'資金不安'};
const week=['月','火','水','木','金','土','日'];
const yen=(n:number)=>n.toLocaleString('ja-JP')+' 円';
type Panel='town'|'log'|'settings'|'resident'|'build'|null;
const kinds:BuildingKind[]=['home','work','shop','park','civic'];
function mapBackground(ctx:CanvasRenderingContext2D,size:number){
 const u=size/32;ctx.fillStyle='#d6ddac';ctx.fillRect(0,0,size,size);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){const q=(x*73+y*29+x*y*7)%13;if(q<5){ctx.fillStyle=['#cfdaab','#dce3b8','#c7d2a1','#d4dbae','#c9d8ad'][q];ctx.fillRect(x*u,y*u,u,u)}}
 // Rice paddies and mountain foothills around the street grid.
 ctx.fillStyle='#b8c59a';for(let x=0;x<32;x+=4){ctx.fillRect(x*u,0,3*u,1.1*u);ctx.fillRect(x*u,31*u,3*u,u)}
 ctx.strokeStyle='#9aaf8c';ctx.lineWidth=u*.13;for(let x=0;x<32;x+=4){ctx.strokeRect(x*u,0,3*u,1.1*u);ctx.strokeRect(x*u,31*u,3*u,u)}
 for(let y=1;y<31;y++)for(let x=1;x<31;x++)if(isRoad(x,y)){ctx.fillStyle='#c2bfa9';ctx.fillRect(x*u,y*u,u,u);ctx.fillStyle='#e5e0cb';ctx.fillRect(x*u+u*.12,y*u+u*.12,u*.76,u*.76)}
 ctx.fillStyle='#a4c6bd';ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(u*1.6,u*12,-u*.8,u*18,u*1.1,size);ctx.lineTo(0,size);ctx.closePath();ctx.fill();
}
function Map({world,selected,buildKind,onSelect,onBuild}:{world:World;selected:number|null;buildKind:BuildingKind|null;onSelect:(id:number)=>void;onBuild:(x:number,y:number)=>void}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const c=ref.current;if(!c)return;const ctx=c.getContext('2d');if(!ctx)return;const size=c.width,u=size/32;mapBackground(ctx,size);
 if(buildKind){ctx.fillStyle='#fbf1ae99';for(let y=1;y<31;y++)for(let x=1;x<31;x++)if(canBuild(world,x,y))ctx.fillRect((x+.07)*u,(y+.07)*u,u*.86,u*.86)}
 for(const b of world.buildings){if(!b.active)continue;const x=b.x*u,y=b.y*u;ctx.fillStyle='#b8b08a';ctx.fillRect(x+u*.12,y+u*.23,u*.81,u*.8);ctx.fillStyle=colors[b.kind];ctx.fillRect(x+u*.08,y+u*.08,u*.84,u*.80);ctx.fillStyle=b.kind==='park'?'#557956':'#9a7657';
 if(b.kind==='park'){for(const [dx,dy]of [[.3,.3],[.65,.55],[.35,.68]]){ctx.beginPath();ctx.arc(x+u*dx,y+u*dy,u*.19,0,Math.PI*2);ctx.fill()}}
 else{ctx.beginPath();ctx.moveTo(x+u*.01,y+u*.40);ctx.lineTo(x+u*.48,y+u*.02);ctx.lineTo(x+u*.96,y+u*.40);ctx.closePath();ctx.fill();ctx.fillStyle='#fff4dc';ctx.fillRect(x+u*.37,y+u*.54,u*.19,u*.24)}
 }
 const resident=world.residents.find(r=>r.id===selected);
 if(resident?.mode==='walking'){ctx.strokeStyle='#6b7858';ctx.lineWidth=u*.12;ctx.setLineDash([u*.16,u*.12]);const p=point(resident.node);ctx.beginPath();ctx.moveTo((p.x+.5)*u,(p.y+.5)*u);for(const n of resident.path.slice(resident.pathIndex)){const t=point(n);ctx.lineTo((t.x+.5)*u,(t.y+.5)*u)}ctx.stroke();ctx.setLineDash([])}
 for(const r of world.residents){if(!r.active)continue;const p=point(r.node);const offset=(r.id%5-2)*.10;const x=(p.x+.5+offset)*u,y=(p.y+.5+((r.id%3)-1)*.13)*u;ctx.beginPath();ctx.arc(x,y,r.id===selected?u*.38:u*.23,0,Math.PI*2);ctx.fillStyle=actionColor[r.action]??'#555';ctx.fill();ctx.strokeStyle=r.id===selected?'#fefbec':'#ffffffa0';ctx.lineWidth=r.id===selected?u*.12:u*.045;ctx.stroke()}
 if(world.tick%1440<360||world.tick%1440>1140){ctx.fillStyle='#34486f22';ctx.fillRect(0,0,size,size)}
 },[world,selected,buildKind]);
 return <canvas ref={ref} width={960} height={960} className="map" aria-label="住民と建物の2Dマップ" onClick={e=>{const rect=e.currentTarget.getBoundingClientRect();const x=(e.clientX-rect.left)/rect.width*32,y=(e.clientY-rect.top)/rect.height*32;if(buildKind){onBuild(Math.floor(x),Math.floor(y));return}const options=world.residents.filter(r=>r.active).map(r=>{const p=point(r.node);return {id:r.id,d:(p.x+.5-x)**2+(p.y+.5-y)**2}}).sort((a,b)=>a.d-b.d);if(options[0]?.d<2)onSelect(options[0].id)}}/>;
}
function Bar({label,value,color='#78966b'}:{label:string;value:number;color?:string}){return <div className="bar-row"><span>{label}</span><div className="bar"><i style={{width:Math.max(0,Math.min(100,value))+'%',background:color}}/></div><strong>{Math.round(value)}</strong></div>}
function ResidentSheet({w,r,onSelect}:{w:World;r:Resident;onSelect:(id:number)=>void}){
 const [tab,setTab]=useState('now');
 const rel=w.relations.filter(q=>q.a===r.id||q.b===r.id).sort((a,b)=>Number(b.family)-Number(a.family)||Number(b.friend)-Number(a.friend)||b.closeness-a.closeness);
 const building=w.buildings.find(b=>b.id===r.target);
 return <><div className="person"><div className="avatar" style={{background:actionColor[r.action]}}>{r.name.slice(0,1)}</div><div><h2>{r.name}</h2><p>{r.age}歳・{r.work?'会社員':'求職中'}　幸福度 {r.happy}</p></div></div><div className="tabs">{[['now','暮らし'],['person','個性'],['relations','関係'],['history','記憶'],['city','街の評価']].map(([id,name])=><button className={tab===id?'chosen':''} key={id} onClick={()=>setTab(id)}>{name}</button>)}</div>
 {tab==='now'&&<><div className="focus"><small>{r.mode==='walking'?'移動中':r.mode==='acting'?'行動中':'次の行動を検討中'}</small><h3>{actionName[r.action]} {building?'· '+building.name:''}</h3><p>選択理由</p><ul>{r.trace.reasons.map((a,i)=><li key={i}>{a}</li>)}</ul><details><summary>判断の詳細（得点 {r.trace.score}）</summary>{r.trace.alternatives.map((a,i)=><p key={i}>{actionName[a.action]}：{a.score<0?'不可':a.score} · {a.reason}</p>)}</details></div><h3>欲求</h3>{Object.entries(r.needs).map(([k,v])=><Bar key={k} label={needsName[k as keyof typeof needsName]} value={v/100} color={v>8000?'#b66a54':'#78966b'}/>)}<p>所持金：{yen(r.money)}</p></>}
 {tab==='person'&&<><h3>生活と個性</h3><p>趣味：{r.hobby}　価値観：{r.value}</p><p>目標：{r.goal}　貯蓄 {yen(r.money)} / {yen(r.goalTarget)}</p><p>起床 {formatTime(r.wake)} · 就寝 {formatTime(r.sleepAt)}</p><p>好きな場所：{w.buildings.find(b=>b.id===r.favorite)?.name??'未設定'}</p><p>苦手な場所：{w.buildings.find(b=>b.id===r.dislike)?.name??'なし'}</p><Bar label="適応度" value={r.adaptation}/>{Object.entries(r.traits).map(([k,v])=><Bar key={k} label={({'social':'外向性','diligence':'勤勉性','curiosity':'好奇心','calm':'穏やかさ','frugal':'節約志向'} as Record<string,string>)[k]} value={v}/>)}</>}
 {tab==='relations'&&<><h3>家族・友人・知り合い</h3>{rel.length===0?<p>新しい出会いを待っています。</p>:rel.slice(0,25).map(q=>{const other=w.residents.find(x=>x.id===(q.a===r.id?q.b:q.a));return <button className="relation" key={other?.id} onClick={()=>other&&onSelect(other.id)}><span>{other?.name??'転出した住民'} <small>{q.family?'家族':q.friend?'友人':q.coworker?'同僚':'知り合い'}</small></span><span>親密 {q.closeness} · 信頼 {q.trust}</span></button>})}</>}
 {tab==='history'&&<><h3>大切な記憶</h3>{r.memories.length?r.memories.slice().reverse().map((m,i)=><p key={i}>{day(m.tick)+1}日目 · {m.text}</p>):<p>まだ大きな出来事はありません。</p>}<h3>行動履歴</h3>{r.history.slice().reverse().map((h,i)=><p key={i}><small>{day(h.tick)+1}日 {formatTime(h.tick)}</small>　{actionName[h.action]} · {h.result}</p>)}</>}
 {tab==='city'&&<><h3>暮らしやすさ</h3><Bar label="街への評価" value={r.cityRating}/><Bar label="幸福度" value={r.happy}/><p>{r.cityRating>=65?'この里の生活に満足しています。':r.cityRating>=40?'より良い暮らしを考えています。':'生活環境の改善を望んでいます。'}</p><p>住居：{w.buildings.find(b=>b.id===r.home)?.name} ／ 職場：{w.buildings.find(b=>b.id===r.work)?.name??'求職中'}</p></>}
 </>;
}
export default function App(){
 const [w,setW]=useState<World|null>(null),[speed,setSpeed]=useState(3),[ready,setReady]=useState(false),[panel,setPanel]=useState<Panel>(null),[selected,setSelected]=useState<number|null>(null),[buildKind,setBuildKind]=useState<BuildingKind|null>(null),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[errors,setErrors]=useState<string[]>([]),[q,setQ]=useState(''),[seed,setSeed]=useState('314159'),[progress,setProgress]=useState('');
 const worker=useRef<Worker|null>(null),latest=useRef<World|null>(null),speedRef=useRef(3),pending=useRef(false),catchup=useRef(0),starting=useRef(true),hiddenAt=useRef<number|null>(null),catching=useRef(false);
 const post=(m:Record<string,unknown>)=>{worker.current?.postMessage(m);pending.current=true};
 const save=async(announce=false)=>{if(!latest.current)return;try{await writeSave(makeSave(latest.current,speedRef.current));if(announce)setNote('保存しました')}catch{setNote('保存できませんでした。バックアップをダウンロードしてください。')}};
 useEffect(()=>{
  const engine=new Worker(new URL('./simulation/worker.ts',import.meta.url),{type:'module'});worker.current=engine;
  engine.onmessage=(ev)=>{const m=ev.data;pending.current=false;if(m.type==='error'){setNote(m.message);setBusy(false);setProgress('');return}latest.current=m.world;setW(m.world);setErrors(m.errors);if(m.note)setNote(m.note);
   if(catchup.current>0){catching.current=true;const amount=Math.min(180,catchup.current);catchup.current-=amount;setProgress('放置時間を計算中… 残り '+Math.ceil(catchup.current/60)+'時間');post({type:'advance',minutes:amount})}
   else{if(starting.current){starting.current=false;setReady(true);setProgress('');setBusy(false);void save()}if(catching.current){catching.current=false;setProgress('');void save();setNote('放置時間を反映しました')}setBusy(false);if(document.hidden)void save()}
  };
  (async()=>{try{const saves=await readSaves();const s=saves[0];if(s){catchup.current=offlineMinutes(s.savedAt,Date.now(),s.speed);if(catchup.current){setBusy(true);setProgress('放置時間を計算中…')}setSpeed(s.speed);speedRef.current=s.speed;post({type:'load',world:s.world})}else post({type:'new',seed:314159})}catch{post({type:'new',seed:314159});setNote('端末の保存領域が使えません。')}})();
  const onHide=()=>{if(document.hidden){hiddenAt.current=Date.now();void save()}else if(hiddenAt.current!==null){const minutes=offlineMinutes(hiddenAt.current,Date.now(),speedRef.current);hiddenAt.current=null;if(minutes>0){catchup.current=minutes;setBusy(true);setProgress('放置時間を計算中…');if(!pending.current)post({type:'snapshot'})}}};
  document.addEventListener('visibilitychange',onHide);
  return()=>{document.removeEventListener('visibilitychange',onHide);engine.terminate()}
 },[]);
 useEffect(()=>{speedRef.current=speed},[speed]);
 useEffect(()=>{if(!ready)return;const t=setInterval(()=>{if(!document.hidden&&!pending.current&&speedRef.current>0){post({type:'advance',minutes:speedRef.current})}},1000);const s=setInterval(()=>void save(),30000);return()=>{clearInterval(t);clearInterval(s)}},[ready]);
 useEffect(()=>{if(!note)return;const t=setTimeout(()=>setNote(''),4500);return()=>clearTimeout(t)},[note]);
 const pick=(id:number)=>{setSelected(id);setPanel('resident');setBuildKind(null)};
 const startNew=()=>{if(!confirm('新しい里を作りますか？ 保存済みの里は上書きされます。必要なら先にバックアップしてください。'))return;setPanel(null);setSelected(null);setBuildKind(null);setBusy(true);post({type:'new',seed:Number.isFinite(Number(seed))?Number(seed)|0:314159})};
 const download=()=>{if(!latest.current)return;const blob=new Blob([JSON.stringify(makeSave(latest.current,speedRef.current))],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='kurashi-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 const importSave=async(file:File)=>{try{const data:unknown=JSON.parse(await file.text());if(!validSave(data))throw Error('保存データが無効です');const s=data as Save;setSelected(null);setPanel(null);post({type:'load',world:s.world});setNote('バックアップを読み込みました')}catch(e){setNote(e instanceof Error?e.message:'読み込み失敗')}};
 if(!w)return <div className="loading"><div className="brandmark">里</div><h1>暮らしの里</h1><p>{progress||'里の朝を準備しています…'}</p></div>;
 const alive=w.residents.filter(r=>r.active),current=alive.find(r=>r.id===selected),friendCount=w.relations.filter(r=>r.friend).length;
 const switchPanel=(p:Panel)=>{setBuildKind(null);setPanel(panel===p?null:p)};
 return <main className="app"><header><div className="brand"><div className="brandmark">里</div><div><h1>暮らしの里</h1><small>KURASHI NO SATO · 生活シミュレーション</small></div></div><button className="setting" aria-label="設定" onClick={()=>switchPanel('settings')}>⚙</button></header>
 <section className="status"><div><small>{day(w.tick)+1}日目 · {week[day(w.tick)%7]}曜日</small><strong>{formatTime(w.tick)}</strong></div><div><small>住民</small><strong>{alive.length}<small> 人</small></strong></div><div><small>幸福度</small><strong>{Math.round(alive.reduce((s,r)=>s+r.happy,0)/Math.max(1,alive.length))}<small> /100</small></strong></div><div className="speed">{[0,3,15,60].map((v,i)=><button key={v} className={speed===v?'chosen':''} aria-label={['一時停止','標準速度','5倍速','20倍速'][i]} onClick={()=>setSpeed(v)}>{['Ⅱ','▶','×5','×20'][i]}</button>)}</div></section>
 <section className="scene"><Map world={w} selected={selected} buildKind={buildKind} onSelect={pick} onBuild={(x,y)=>{if(!buildKind||pending.current)return;post({type:'build',kind:buildKind,x,y});setBuildKind(null);setPanel(null)}}/><div className="map-tag">{buildKind?'道路沿いの黄色の区画をタップ':'のどかな里 · 2D生活モード'}</div>{progress&&<div className="overlay">{progress}</div>}<div className="map-legend"><span>● 住民</span><span>⌂ 住宅</span><span>✿ 公園</span></div></section>
 <aside className="story"><div><small>里の日記</small><p>{w.events[w.events.length-1]?.text}</p></div><button onClick={()=>switchPanel('log')}>履歴 ›</button></aside>
 <nav><button className={panel==='resident'?'active':''} onClick={()=>{setPanel(panel==='resident'?null:'resident');setSelected(null);setBuildKind(null)}}><b>◉</b>住民</button><button className={panel==='build'?'active':''} onClick={()=>switchPanel('build')}><b>⌂</b>建設</button><button className={panel==='town'?'active':''} onClick={()=>switchPanel('town')}><b>▥</b>都市</button><button className={panel==='log'?'active':''} onClick={()=>switchPanel('log')}><b>≋</b>日記</button></nav>
 {note&&<div className="toast" role="status">{note}</div>}
 {panel&&<div className="sheet-back" onClick={()=>{setPanel(null);setBuildKind(null)}}><section className="sheet" onClick={e=>e.stopPropagation()}><div className="sheet-head"><span className="grab"/><button aria-label="閉じる" onClick={()=>{setPanel(null);setBuildKind(null)}}>×</button></div>
 {panel==='resident'&&(current?<><button className="back" onClick={()=>setSelected(null)}>‹ 住民一覧</button><ResidentSheet key={current.id} w={w} r={current} onSelect={pick}/></>:<><h2>住民たち</h2><p>それぞれの暮らしを見てみよう。</p><input className="search" placeholder="名前で検索" value={q} onChange={e=>setQ(e.target.value)}/><div className="resident-list">{alive.filter(r=>r.name.includes(q)).map(r=><button key={r.id} onClick={()=>pick(r.id)}><span className="mini-avatar" style={{background:actionColor[r.action]}}>{r.name[0]}</span><span>{r.name}<small>{r.mode==='walking'?'移動中 · ':''}{actionName[r.action]}</small></span><span>{r.happy} ☺</span></button>)}</div></>)}
 {panel==='build'&&<><h2>里をつくる</h2><p>都市資金 {yen(w.economy.city)}。建物を選び、道路沿いの空き地をタップ。</p>{kinds.map(k=><button className="build-choice" key={k} disabled={w.economy.city<cost[k]} onClick={()=>{setBuildKind(k);setPanel(null)}}><span className="build-icon" style={{background:colors[k]}}>{icons[k]}</span><span>{kindName[k]}</span><strong>{yen(cost[k])}</strong></button>)}</>}
 {panel==='town'&&<><h2>里の状況</h2><div className="facts"><div><small>都市資金</small><strong>{yen(w.economy.city)}</strong></div><div><small>住民の友人関係</small><strong>{friendCount} 組</strong></div><div><small>地価指数</small><strong>{w.economy.land}</strong></div><div><small>1日の収支</small><strong>{yen(w.economy.lastDelta)}</strong></div></div><h3>需要</h3><Bar label="住宅" value={w.economy.housing}/><Bar label="商業" value={w.economy.commerce}/><Bar label="雇用" value={w.economy.jobs}/><Bar label="公共" value={w.economy.public}/><p>自動発展：{w.economy.growth?'有効':'停止中'}</p><button className="primary" onClick={()=>post({type:'growth',enabled:!w.economy.growth})}>{w.economy.growth?'自動発展を停止':'自動発展を再開'}</button><h3>施設</h3>{w.buildings.filter(b=>b.active&&b.kind==='shop').map(b=><p key={b.id}>{b.name}　売上 {yen(b.sales)}　資金 {yen(b.balance)}　Lv.{b.level}</p>)}<details><summary>診断情報</summary><p>警告：{w.warnings} · 整合性エラー：{errors.length}</p>{errors.map(e=><p key={e}>{e}</p>)}</details></>}
 {panel==='log'&&<><h2>里の日記</h2><p>住民との出会い、街の変化。</p>{w.events.slice().reverse().map((e,i)=><div className="event" key={i}><small>{day(e.tick)+1}日目 {formatTime(e.tick)}</small><p>{e.text}</p></div>)}</>}
 {panel==='settings'&&<><h2>設定・保存</h2><p>現在は住民生活を優先する2D試作版です。</p><button className="primary" onClick={()=>void save(true)}>今の里を保存</button><button className="secondary" onClick={download}>バックアップをダウンロード</button><label className="secondary import">バックアップを読み込む<input type="file" accept="application/json,.json" onChange={e=>{if(e.target.files?.[0])void importSave(e.target.files[0])}}/></label><h3>ゲーム時間</h3><button disabled={busy} className="secondary" onClick={()=>{if(pending.current)return;setBusy(true);post({type:'advance',minutes:1440})}}>1日早送り</button><h3>新しい里</h3><label>世界のシード<input className="search" type="number" value={seed} onChange={e=>setSeed(e.target.value)}/></label><button className="danger" onClick={startNew}>新規ゲーム</button><details><summary>この試作版について</summary><p>端末内で動作・保存するPWA。外部AI・有料APIなし。3Dと実地形は今後の段階。データは端末から消える可能性があるため、バックアップを保管してください。</p></details></>}
 </section></div>}
 </main>;
}
