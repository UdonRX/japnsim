import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {Building,Resident,World} from './simulation/model';
import {isRoad,point} from './simulation/map';

export type CameraMode='overview'|'fps'|'tps';
type Move='forward'|'backward'|'left'|'right';
const tint={home:0xe7c9a0,work:0xb5c7c2,shop:0xd5a586,park:0x7d9b6c,civic:0xe0d3a6};
const clothing:Record<string,number>={sleep:0x73869f,eat:0xd18f57,work:0x5d8594,shop:0xd6a27b,relax:0x729c70,social:0xb07a96,hygiene:0x79a4ae,seek:0xcdb451,home:0xbc9772,wait:0x9c9e83};
function mesh(geometry:THREE.BufferGeometry,color:number){return new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color,flatShading:true}))}
function box(w:number,h:number,d:number,color:number,x:number,y:number,z:number){const m=mesh(new THREE.BoxGeometry(w,h,d),color);m.position.set(x,y,z);return m}
function tree(x:number,z:number,size=1){const g=new THREE.Group();g.position.set(x,0,z);g.add(box(.07*size,.3*size,.07*size,0x877255,0,.15*size,0));const crown=mesh(new THREE.IcosahedronGeometry(.28*size,0),0x729767);crown.position.y=.43*size;g.add(crown);return g}
function house(b:Building){
 const g=new THREE.Group();g.position.set(b.x+.5,0,b.y+.5);g.userData.building=b.id;
 if(b.kind==='park'){g.add(box(.85,.04,.85,0x8daf74,0,.02,0),tree(-.22,-.18,.85),tree(.21,.14,.9));g.add(box(.22,.055,.08,0xb49b6c,.08,.06,-.21));return g}
 const h=(b.kind==='work'||b.kind==='civic'?.66:.44)+.11*(b.level-1);
 g.add(box(.78,.06,.76,0xb5ac88,0,.03,0),box(.66,h,.62,tint[b.kind],0,h/2+.06,0));
 const roof=mesh(new THREE.ConeGeometry(.58,.26,4),b.kind==='home'?0x8d6151:b.kind==='shop'?0x9f7557:0x64796d);roof.rotation.y=Math.PI/4;roof.position.y=h+.16;g.add(roof);
 g.add(box(.12,.25,.018,0x796d53,0,.18,.322),box(.13,.12,.024,0xf8efcd,-.19,.28,.326),box(.13,.12,.024,0xf8efcd,.19,.28,.326));
 if(b.kind==='shop'){g.add(box(.72,.07,.18,0xf0d5a5,0,h*.9,.39),box(.6,.12,.02,0x9d8068,0,.14,.333))}
 return g;
}
function disposeObject(o:THREE.Object3D){o.traverse(x=>{if(x instanceof THREE.Mesh){x.geometry.dispose();const ms=Array.isArray(x.material)?x.material:[x.material];for(const m of ms)m.dispose()}})}
function terrain(scene:THREE.Scene){
 const ground=box(38,.18,38,0xc2d2a0,16,-.12,16);scene.add(ground);
 const tiles=new THREE.InstancedMesh(new THREE.BoxGeometry(.98,.027,.98),new THREE.MeshLambertMaterial({color:0xffffff}),1024);const m=new THREE.Matrix4();
 let i=0;for(let z=0;z<32;z++)for(let x=0;x<32;x++){m.makeTranslation(x+.5,.012,z+.5);tiles.setMatrixAt(i,m);tiles.setColorAt(i,new THREE.Color(isRoad(x,z)?0xd9d4bc:[0xc2d2a0,0xcbd8ac,0xbfcf9b,0xd0dab0][(x*7+z*11+x*z)%4]));i++}
 scene.add(tiles);
 // River and green banks are original procedural scenery, not real terrain data.
 scene.add(box(.65,.025,35,0x8fb7ae,.22,.03,16));
 for(let i=0;i<10;i++){let hill=mesh(new THREE.ConeGeometry(3.5+(i%3),4+(i%4),5),new THREE.Color([0x9cb08b,0x8fa982,0xaaba95][i%3]).getHex());hill.position.set(-2+i*4,1,-4-(i%2)*2);hill.rotation.y=i*.29;scene.add(hill)}
 for(let i=0;i<35;i++){const x=(i*11.23)%31+.5,z=i%2?.4:31.6;scene.add(tree(x,z,.85+(i%3)*.15))}
}
export default function Town3D({world,selected,onSelect,onError,mode}:{world:World;selected:number|null;onSelect:(id:number)=>void;onError:()=>void;mode:CameraMode}){
 const host=useRef<HTMLDivElement>(null),current=useRef(world),selectedRef=useRef(selected),selectRef=useRef(onSelect),errorRef=useRef(onError),modeRef=useRef(mode);
 const move=useRef<Set<Move>>(new Set()),[failed,setFailed]=useState(false);
 useEffect(()=>{current.current=world},[world]);useEffect(()=>{selectedRef.current=selected},[selected]);useEffect(()=>{selectRef.current=onSelect;errorRef.current=onError},[onSelect,onError]);useEffect(()=>{modeRef.current=mode;move.current.clear()},[mode]);
 useEffect(()=>{
  const el=host.current;if(!el)return;let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power'})}catch{setFailed(true);errorRef.current();return}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0xdce3d4);el.appendChild(renderer.domElement);renderer.domElement.style.touchAction='none';
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xdce3d4);scene.fog=new THREE.Fog(0xdce3d4,32,90);scene.add(new THREE.HemisphereLight(0xfff7df,0x81917a,2.1));const sun=new THREE.DirectionalLight(0xffe6c1,1.65);sun.position.set(-12,24,8);scene.add(sun);terrain(scene);
  const camera=new THREE.PerspectiveCamera(45,1,.05,120);camera.position.set(27,32,42);
  const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(16,0,16);orbit.enableDamping=true;orbit.minDistance=10;orbit.maxDistance=55;orbit.maxPolarAngle=Math.PI*.46;orbit.update();
  const maxPeople=10000,body=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.085,.25,6),new THREE.MeshLambertMaterial({color:0xffffff}),maxPeople),heads=new THREE.InstancedMesh(new THREE.SphereGeometry(.077,7,5),new THREE.MeshLambertMaterial({color:0xe1ba91}),maxPeople);
  body.count=0;heads.count=0;body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);heads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);body.frustumCulled=false;heads.frustumCulled=false;scene.add(body,heads);
  const selectedRing=mesh(new THREE.TorusGeometry(.17,.024,5,16),0xffec97);selectedRing.rotation.x=Math.PI/2;scene.add(selectedRing);selectedRing.visible=false;
  const personMap:number[]=[];const peoplePos=new Map<number,THREE.Vector3>();const buildings=new Map<number,{object:THREE.Group;key:string}>();
  let lastWorld:World|null=null,oldMode:CameraMode='overview',frame=0,previous=performance.now(),rendered=0;
  const personColor=new THREE.Color(),mat=new THREE.Matrix4(),player=new THREE.Vector3(15.5,0,15.5),look=new THREE.Vector3(),ray=new THREE.Raycaster(),ptr=new THREE.Vector2(),userAvatar=new THREE.Group();userAvatar.add(mesh(new THREE.CylinderGeometry(.11,.13,.3,6),0x536e51));const playerHead=mesh(new THREE.SphereGeometry(.10,8,6),0xe8c39a);playerHead.position.y=.22;userAvatar.add(playerHead);scene.add(userAvatar);userAvatar.visible=false;
  let yaw=0,pitch=0,dragPoint:{x:number;y:number;distance:number}|null=null;
  const invalid=(x:number,z:number)=>x<.6||z<.6||x>31.4||z>31.4||current.current.buildings.some(b=>b.active&&Math.abs(x-b.x-.5)<.48&&Math.abs(z-b.y-.5)<.48&&b.kind!=='park');
  const resize=()=>{const width=el.clientWidth,height=el.clientHeight;if(!width||!height)return;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix()};const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(el);resize();
  const pointerDown=(e:PointerEvent)=>{dragPoint={x:e.clientX,y:e.clientY,distance:0};if(modeRef.current!=='overview')renderer.domElement.setPointerCapture(e.pointerId)};
  const pointerMove=(e:PointerEvent)=>{if(!dragPoint)return;const dx=e.clientX-dragPoint.x,dy=e.clientY-dragPoint.y;dragPoint.distance+=Math.abs(dx)+Math.abs(dy);dragPoint.x=e.clientX;dragPoint.y=e.clientY;if(modeRef.current!=='overview'){yaw-=dx*.008;pitch=THREE.MathUtils.clamp(pitch+dy*.005,-.75,.75)}};
  const pointerUp=(e:PointerEvent)=>{const d=dragPoint?.distance??999;dragPoint=null;if(d>9)return;const r=renderer.domElement.getBoundingClientRect();ptr.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ptr,camera);const hit=ray.intersectObjects([heads,body],false)[0];if(hit?.instanceId!==undefined)selectRef.current(personMap[hit.instanceId])};
  renderer.domElement.addEventListener('pointerdown',pointerDown);renderer.domElement.addEventListener('pointermove',pointerMove);renderer.domElement.addEventListener('pointerup',pointerUp);renderer.domElement.addEventListener('pointercancel',()=>{dragPoint=null});
  const lost=(e:Event)=>{e.preventDefault();setFailed(true);errorRef.current()};renderer.domElement.addEventListener('webglcontextlost',lost);
  const key=(e:KeyboardEvent,pressed:boolean)=>{const k:Record<string,Move>={w:'forward',ArrowUp:'forward',s:'backward',ArrowDown:'backward',a:'left',ArrowLeft:'left',d:'right',ArrowRight:'right'};const v=k[e.key];if(v&&modeRef.current!=='overview'){e.preventDefault();if(pressed)move.current.add(v);else move.current.delete(v)}};
  const down=(e:KeyboardEvent)=>key(e,true),up=(e:KeyboardEvent)=>key(e,false);window.addEventListener('keydown',down);window.addEventListener('keyup',up);
  function updateWorld(w:World){
   const active=new Set<number>();for(const b of w.buildings){if(!b.active)continue;active.add(b.id);const key=b.kind+':'+b.x+':'+b.y+':'+b.level;const prev=buildings.get(b.id);if(prev?.key===key)continue;if(prev){scene.remove(prev.object);disposeObject(prev.object)}const obj=house(b);scene.add(obj);buildings.set(b.id,{object:obj,key})}
   for(const [id,v]of buildings)if(!active.has(id)){scene.remove(v.object);disposeObject(v.object);buildings.delete(id)}
   lastWorld=w;
  }
  function loop(now:number){
   frame=requestAnimationFrame(loop);if(document.hidden||now-rendered<32)return;const dt=Math.min(.1,(now-previous)/1000);previous=now;rendered=now;
   const w=current.current;if(lastWorld!==w)updateWorld(w);
   const currentMode=modeRef.current;
   if(currentMode!==oldMode){orbit.enabled=currentMode==='overview';userAvatar.visible=currentMode==='tps';if(currentMode==='overview'){camera.position.set(27,32,42);orbit.target.set(16,0,16);orbit.update()}else if(oldMode==='overview'){const s=w.residents.find(x=>x.id===selectedRef.current);if(s){const p=point(s.node);player.set(p.x+.5,0,p.y+.5)}yaw=0;pitch=0}oldMode=currentMode}
   if(currentMode==='overview')orbit.update();else{
    const forward=(move.current.has('forward')?1:0)-(move.current.has('backward')?1:0),side=(move.current.has('right')?1:0)-(move.current.has('left')?1:0),speed=3.1*dt;
    const dx=(Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed,dz=(-Math.cos(yaw)*forward+Math.sin(yaw)*side)*speed;if(!invalid(player.x+dx,player.z))player.x+=dx;if(!invalid(player.x,player.z+dz))player.z+=dz;
    look.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    if(currentMode==='fps'){camera.position.set(player.x,.47,player.z);camera.lookAt(camera.position.clone().add(look))}else{camera.position.set(player.x-look.x*2.2,1.3,player.z-look.z*2.2);camera.lookAt(player.x+look.x*1.2,.55+look.y,player.z+look.z*1.2);userAvatar.position.set(player.x,.17,player.z)}
   }
   const visible=w.residents.filter(r=>r.active).filter(r=>{if(currentMode==='overview')return true;const p=point(r.node);return Math.abs(p.x-player.x)<12&&Math.abs(p.y-player.z)<12}).slice(0,maxPeople);
   personMap.length=0;selectedRing.visible=false;let idx=0;
   for(const r of visible){const p=point(r.node),b=w.buildings.find(x=>x.id===r.target);const inBuilding=r.mode==='acting'&&b&&b.kind!=='park'&&b.kind!=='civic';
    // People indoors remain visible as a small character near their entrance, preserving recognizability in alpha.
    const tx=p.x+.5+(r.id%5-2)*.09,tz=p.y+.5+(r.id%3-1)*.13;let pos=peoplePos.get(r.id);if(!pos){pos=new THREE.Vector3(tx,0,tz);peoplePos.set(r.id,pos)}pos.x+=(tx-pos.x)*Math.min(1,dt*7);pos.z+=(tz-pos.z)*Math.min(1,dt*7);const y=inBuilding?.08:.13;
    mat.makeTranslation(pos.x,y,pos.z);body.setMatrixAt(idx,mat);body.setColorAt(idx,personColor.setHex(clothing[r.action]??0x888888));mat.makeTranslation(pos.x,y+.19,pos.z);heads.setMatrixAt(idx,mat);personMap.push(r.id);
    if(r.id===selectedRef.current){selectedRing.position.set(pos.x,.025,pos.z);selectedRing.visible=true}idx++;
   }
   body.count=idx;heads.count=idx;body.instanceMatrix.needsUpdate=true;heads.instanceMatrix.needsUpdate=true;if(body.instanceColor)body.instanceColor.needsUpdate=true;
   const t=w.tick%1440;sun.intensity=t<360||t>1170?.65:1.65;renderer.render(scene,camera);
  }
  frame=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(frame);resizeObserver.disconnect();orbit.dispose();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);renderer.domElement.removeEventListener('pointerdown',pointerDown);renderer.domElement.removeEventListener('pointermove',pointerMove);renderer.domElement.removeEventListener('pointerup',pointerUp);renderer.domElement.removeEventListener('webglcontextlost',lost);disposeObject(scene);renderer.dispose();renderer.domElement.remove()}
 },[]);
 return <div className="three-view"><div className="three-host" ref={host} aria-label="暮らしの里の3Dマップ"/>{failed&&<div className="overlay">3Dを起動できないため2Dへ戻ります</div>}{mode!=='overview'&&<div className="walk-pad" aria-label="移動操作">{([['forward','▲'],['left','◀'],['backward','▼'],['right','▶']] as [Move,string][]).map(([dir,label])=><button aria-label={dir} className={'walk-'+dir} key={dir} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move.current.add(dir)}} onPointerUp={()=>move.current.delete(dir)} onPointerCancel={()=>move.current.delete(dir)} onLostPointerCapture={()=>move.current.delete(dir)}>{label}</button>)}</div>}</div>
}
