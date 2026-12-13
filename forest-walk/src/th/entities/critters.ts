/* Critters (phase 2 split from main.ts, code moved verbatim): butterflies drifting about, birds that land and fly off when you come close. */
import * as THREE from 'three';
import { game } from '../core/state';
import { onDock, isSwim, near, groundY, G, onRamp, gCell, G_SEA, landY, G_PATH, G_COBBLE } from '../world/terrain';
import { mesh, tm, addOutline } from '../render/materials';
import { scene } from '../render/scene';
import { sfx } from '../audio/sound';
import { $ } from '../core/util';
import { walkable } from '../world/grid';
import { hostMinutes, WX } from '../world/sky';
import { parts, PMAX, PM, PTS } from '../render/effects';

/* ---------- critters (hamilton 2026-12-07): butterflies drifting about, birds that land and fly off when you come close. Local only: nothing is sent over the network ---------- */
export const CRIT: {g:any,bf:any[],birds:any[]}={g:null,bf:[],birds:[]};
export function critSpot(r0: number,r1: number,clear?: number | undefined){for(let k=0;k<20;k++){const a=Math.random()*6.283,r=r0+Math.random()*(r1-r0),x=game.me!.pos.x+Math.cos(a)*r,z=game.me!.pos.z+Math.sin(a)*r;if(walkable(x,z)&&!onDock(x,z)&&!isSwim(x,z)&&!near(x,z,game.colliders,clear||.6))return{x,z}}return null}
export function birdMesh(){const q=new THREE.Group(),pal=[['#7fb8e6','#f7efe0'],['#e8875b','#ffe1c4'],['#c9a14a','#fff2c8'],['#8a8f9e','#e9e4dc']][Math.floor(Math.random()*4)],c=pal[0];
 const b=mesh(new THREE.SphereGeometry(.13,12,10),tm(c));b.scale.set(1,.9,1.25);b.position.y=.17;q.add(b);const be=mesh(new THREE.SphereGeometry(.1,10,8),tm(pal[1]),false);be.scale.set(1,.8,1);be.position.set(0,.14,.05);q.add(be);
 const h=mesh(new THREE.SphereGeometry(.095,12,10),tm(c));h.position.set(0,.31,.1);q.add(h);
 const bk=mesh(new THREE.ConeGeometry(.028,.08,8),tm('#f2a33a'),false);bk.rotation.x=Math.PI/2;bk.position.set(0,.3,.22);h.add(bk);bk.position.set(0,-.01,.12);
 for(const sd of[-1,1]){const e=mesh(new THREE.SphereGeometry(.017,8,6),tm('#2a1d30'),false);e.position.set(sd*.055,.02,.075);h.add(e)}
 const wg=new THREE.BoxGeometry(.18,.025,.13);wg.translate(.09,0,0);const L=mesh(wg,tm(c));L.position.set(.07,.21,-.01);const Rw=mesh(wg,tm(c));Rw.position.set(-.07,.21,-.01);Rw.rotation.y=Math.PI;q.add(L,Rw);
 const tl=mesh(new THREE.BoxGeometry(.1,.02,.14),tm(c));tl.position.set(0,.2,-.19);tl.rotation.x=-.35;q.add(tl);
 for(const sd of[-1,1]){const lg=mesh(new THREE.CylinderGeometry(.008,.008,.08,5),tm('#f2a33a'),false);lg.position.set(sd*.04,.04,0);q.add(lg)}
 q.userData={L,R:Rw,h};addOutline(q);return q}
export function critInit(){if(CRIT.g)return;const g=new THREE.Group();scene.add(g);CRIT.g=g;
 const wg=new THREE.PlaneGeometry(.17,.14);wg.rotateX(-Math.PI/2);wg.translate(.085,0,0);const cols=['#ffd23f','#ff9ec7','#b39dff','#fffaf0','#7fd6ff','#ffa94d'];
 for(let i=0;i<2;i++){/* just a couple (hamilton: 7 was way too many) */const q=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:cols[i%cols.length],side:THREE.DoubleSide});const L=new THREE.Mesh(wg,m),Rw=new THREE.Mesh(wg,m);Rw.rotation.y=Math.PI;
  const bd=new THREE.Mesh(new THREE.BoxGeometry(.025,.025,.11),new THREE.MeshBasicMaterial({color:0x3a2342}));q.add(L,Rw,bd);q.visible=false;g.add(q);CRIT.bf.push({q,L,R:Rw,ph:Math.random()*9,on:false})}
 for(let i=0;i<3;i++){const q=birdMesh();q.visible=false;g.add(q);CRIT.birds.push({q,st:'away',t:4+Math.random()*14})}}
export function critTick(dt: number){if(!game.me||game.mode!=='play'||!game.island){if(CRIT.g)CRIT.g.visible=false;return}critInit();const show=!game.indoor&&!game.hall;CRIT.g.visible=show;if(!show)return;
 const m=hostMinutes(),day=m>390&&m<1170&&WX.k.r<.3;/* they take cover when it rains */
 for(const b of CRIT.bf){/* butterflies: drift between nearby spots with a bobbing, fluttery path */
  if(!day){b.q.visible=false;b.on=false;continue}if(!b.on||Math.hypot(b.x-game.me.pos.x,b.z-game.me.pos.z)>28){if(!day){b.q.visible=false;b.on=false;continue}const p=critSpot(7,22);if(!p)continue;b.on=true;b.x=p.x;b.z=p.z;b.y=.8+Math.random()*.8;b.tx=b.x;b.tz=b.z;b.q.visible=true}
  const dx=b.tx-b.x,dz=b.tz-b.z,d=Math.hypot(dx,dz);if(d<.3){const a=Math.random()*6.283,r=1.5+Math.random()*3.5;b.tx=b.x+Math.cos(a)*r;b.tz=b.z+Math.sin(a)*r}
  else{const sp=1.1*dt;b.x+=dx/d*sp+Math.sin(game.T*3.1+b.ph)*.4*dt;b.z+=dz/d*sp+Math.cos(game.T*2.7+b.ph)*.4*dt;b.q.rotation.y=Math.atan2(dx,dz)}
  const gy=groundY(b.x,b.z);b.y+=(Math.sin(game.T*2.2+b.ph)*.6+(1.1-b.y+gy)*.8)*dt;b.q.position.set(b.x,Math.max(gy+.35,b.y),b.z);const f=Math.sin(game.T*22+b.ph)*1.15;b.L.rotation.z=f;b.R.rotation.z=f}
 for(const w of CRIT.birds){const q=w.q,u=q.userData;w.t-=dt;
  if(w.st==='pop'){/* hit: it puffs up like a bubble and pops */w.k+=dt;const k=w.k/.16;if(k<1){const sq=1+Math.sin(k*Math.PI*3)*.12;q.scale.set(1+k*.7*sq,1+k*.7/sq,1+k*.7*sq)}else{q.visible=false;q.scale.setScalar(1);w.st='away';w.t=20+Math.random()*25;
   const p=q.position,cols=[0xffffff,0xdff4ff,(q.userData.col as number)||0xffffff];for(let i=0;i<22;i++){const a=Math.random()*6.283,b=Math.random()*Math.PI-Math.PI/2,v=2.2+Math.random()*1.6;addPart(p.x,p.y+.15,p.z,Math.cos(a)*Math.cos(b)*v,Math.sin(b)*v+1,Math.sin(a)*Math.cos(b)*v,.35+Math.random()*.25,cols[i%3],.8,true)}
   sfx('pop',1,1.1+Math.random()*.3)}continue}
  if(w.st==='away'){q.visible=false;if(w.t<=0&&day){const p=critSpot(8,18,1);if(p){const a=Math.random()*6.283;w.from={x:p.x+Math.cos(a)*22,y:groundY(p.x,p.z)+9,z:p.z+Math.sin(a)*22};w.to={x:p.x,y:groundY(p.x,p.z),z:p.z};w.st='in';w.k=0;q.visible=true}else w.t=3}continue}
  const flap=(k: number)=>{const a=Math.sin(game.T*28)*k;u.L.rotation.set(0,0,a);u.R.rotation.set(0,Math.PI,a)};
  if(w.st==='in'||w.st==='off'){w.k=Math.min(1,w.k+dt/(w.st==='in'?3.2:2.4));const e=w.st==='in'?1-Math.pow(1-w.k,2):w.k*w.k,A=w.from,B=w.to;
   q.position.set(A.x+(B.x-A.x)*e,A.y+(B.y-A.y)*e+Math.sin(w.k*Math.PI)*(w.st==='in'?1.5:.5),A.z+(B.z-A.z)*e);q.rotation.y=Math.atan2(B.x-A.x,B.z-A.z);q.rotation.x=0;flap(1.1);
   if(w.k>=1){if(w.st==='in'){w.st='ground';w.t=1+Math.random()*2;w.left=8+Math.random()*14;u.L.rotation.set(0,1.4,-.15);u.R.rotation.set(0,Math.PI-1.4,-.15)}/* wings fold along its sides */else{w.st='away';w.t=15+Math.random()*30}}continue}
  /* on the ground: peck, hop, look around; anyone coming close sends it off */
  const who=[game.me,...game.bots].filter(o=>o&&o.pos);let scare: any=null;for(const o of who){if(Math.hypot(o.pos.x-q.position.x,o.pos.z-q.position.z)<3.6){scare=o;break}}
  if(!scare&&!day&&w.st==='ground')scare=game.me;/* rain (or dusk) sends it home */
  if(scare){const dx=q.position.x-scare.pos.x,dz=q.position.z-scare.pos.z,d=Math.hypot(dx,dz)||1;w.from={x:q.position.x,y:q.position.y,z:q.position.z};w.to={x:q.position.x+dx/d*24,y:q.position.y+10,z:q.position.z+dz/d*24};w.st='off';w.k=0;sfx('bird',.9,1.1+Math.random()*.3);continue}
  if(w.t<=0){w.t=.8+Math.random()*2.2;const r=Math.random();if(r<.35){w.hop=.32;w.hd=q.rotation.y+(Math.random()-.5)*1.6}else if(r<.75)w.peck=.45;else q.rotation.y+=(Math.random()-.5)*1.8;}
  w.left-=dt;if(w.left<=0&&!w.hop){w.left=undefined;w.from={x:q.position.x,y:q.position.y,z:q.position.z};const a=Math.random()*6.283;w.to={x:q.position.x+Math.cos(a)*24,y:q.position.y+10,z:q.position.z+Math.sin(a)*24};w.st='off';w.k=0;continue}/* sometimes it just leaves */
  if(w.hop>0){w.hop-=dt;q.rotation.y=w.hd;const s=.5*dt;const nx=q.position.x+Math.sin(w.hd)*s,nz=q.position.z+Math.cos(w.hd)*s;if(walkable(nx,nz)&&!isSwim(nx,nz)){q.position.x=nx;q.position.z=nz}q.position.y=groundY(q.position.x,q.position.z)+Math.abs(Math.sin(w.hop/.32*Math.PI*2))*.08}
  else q.position.y=groundY(q.position.x,q.position.z);
  if(w.peck>0){w.peck-=dt;u.h.rotation.x=Math.sin(w.peck/.45*Math.PI*2)>0?.6:0}else u.h.rotation.x=0}}
export function addPart(x: number,y: number,z: number,vx: number,vy: number,vz: number,life: number,col: string | number | THREE.Color | undefined,s?: number | undefined,ng?: boolean | undefined){if(parts.length>=PMAX)return;parts.push({x,y,z,vx,vy,vz,life,l0:life,s:s||1,ng:!!ng,c:new THREE.Color(col)})}
export function updateParts(dt: number){for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=dt;if(p.life<=0){parts[i]=parts[parts.length-1];parts.pop();continue}if(!p.ng)p.vy-=12*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt}
 for(let i=0;i<parts.length;i++){const p=parts[i],k=Math.max(.01,p.life/p.l0)*(p.ng?.6:1)*p.s;PM.makeScale(k,k,k);PM.setPosition(p.x,p.y,p.z);PTS.setMatrixAt(i,PM);PTS.setColorAt(i,p.c)}
 PTS.count=parts.length;if(parts.length){PTS.instanceMatrix.needsUpdate=true;PTS.instanceColor!.needsUpdate=true}}
export function puff(x: number,z: number,col: string,n=12){const y=groundY(x,z)+.4;for(let i=0;i<n;i++){const a=Math.random()*6.28,s=2+Math.random()*3;addPart(x,y,z,Math.cos(a)*s,3+Math.random()*3,Math.sin(a)*s,.7,col)}}
export const KICK: Record<string, any>={grass:[0x4fb848,0x7bd36a],sand:[0xf3d28f,0xe6c27f],path:[0xb88f5f,0x9a7346],cobble:[0xa49c8f,0x8f877a],dock:[0xc98d5a,0xa8703f]};
export function kickUp(x: number,z: number,yaw: number,sp: number){if(parts.length>160||!G.splat)return;let k='sand';if(onDock(x,z)||onRamp(x,z))k='dock';else{const i=gCell(x,z),t=i<0?G_SEA:G.t[i];if(t===G_SEA||landY(x,z)<-.3)return;k=t===G_PATH?'path':t===G_COBBLE?'cobble':G.gs[i]>.5?'grass':'sand'}
 const cols=KICK[k],n=k==='cobble'||k==='dock'?1:1+(sp>3.5?1:0)+(Math.random()<.4?1:0),y=onDock(x,z)?.42:groundY(x,z);
 for(let j=0;j<n;j++){const bx=-Math.sin(yaw),bz=-Math.cos(yaw),s2=.5+Math.random()*.8;/* thrown back from the heel */
  addPart(x+bx*.12+(Math.random()-.5)*.25,y+.06,z+bz*.12+(Math.random()-.5)*.25,bx*s2+(Math.random()-.5)*.6,1.4+Math.random()*1.2,bz*s2+(Math.random()-.5)*.6,.42,cols[j%2],k==='grass'?.42:.34)}}
export function spark(p: THREE.Vector3){addPart(p.x,p.y,p.z,0,.5,0,.22,Math.random()<.5?0xffffff:0xffe27a,1,true)}
export function splash(x: number,z: number,n: number){for(let i=0;i<n;i++){const a=Math.random()*6.28;addPart(x+(Math.random()-.5)*.6,-.4,z+(Math.random()-.5)*.6,Math.cos(a)*1.5,2.5+Math.random()*2,Math.sin(a)*1.5,.45,0xffffff)}}
export const floats: any[]=[];
export const V=new THREE.Vector3();
export function floatAt(text: string,x: number,y: number,z: number){const d=document.createElement('div');d.className='ft';d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y,z,life:1.2})}
export function float(text: string,x: number,y: number,z: number){const d=document.createElement('div');d.className='ft';d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y:groundY(x,z)+y,z,life:1.2})}
export const toastQ: any[]=[];
export let toastNext=0;
export function chatBusy(){return!!(game.thomas&&game.thomas.talk>0&&!$('#bubble').classList.contains('hide'))}
export function toast(t: string){if(chatBusy()){if(!toastQ.includes(t))toastQ.push(t);return}showToast(t)}
/* notes wait until a chat is over */
export function flushToasts(){if(!toastQ.length||chatBusy()||performance.now()<toastNext)return;toastNext=performance.now()+500;showToast(toastQ.shift())}
export function showToast(t: string | null){const d=document.createElement('div');d.className='toast';d.textContent=t;$('#toasts').appendChild(d);setTimeout(()=>d.remove(),2600);while($('#toasts').children.length>3)$('#toasts').firstChild!.remove()}

/** A quick flash of colour over a whole character (healing, levelling up): n blinks. */
const FLASH_M: Record<string,THREE.MeshBasicMaterial>={};
export function flashChar(c: any,col: string,n=2,on=.07,off=.07){if(!c||!c.g)return;const m=FLASH_M[col]||(FLASH_M[col]=new THREE.MeshBasicMaterial({color:col}));let k=0;
 const set=(v: boolean)=>c.g.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl)return;if(v){if(!o.userData.fm0){o.userData.fm0=o.material;o.material=m}}else if(o.userData.fm0){o.material=o.userData.fm0;o.userData.fm0=null}});
 const step=()=>{set(true);setTimeout(()=>{set(false);if(++k<n)setTimeout(step,off*1000)},on*1000)};step()}
/** Levelling up: a shimmer of blue and white sparkles rising around you for a couple of seconds. */
export function shimmer(get: ()=>THREE.Vector3|null,dur=2.2){const t0=performance.now();const id=setInterval(()=>{const p=get(),t=(performance.now()-t0)/1000;if(!p||t>dur){clearInterval(id);return}
 for(let i=0;i<5;i++){const a=Math.random()*Math.PI*2,r=.45+Math.random()*.35;addPart(p.x+Math.cos(a)*r,p.y+.2+Math.random()*1.6,p.z+Math.sin(a)*r,Math.cos(a)*.15,.9+Math.random()*.8,Math.sin(a)*.15,.7+Math.random()*.4,Math.random()<.35?0xffffff:Math.random()<.5?0x4a9bff:0x9fd4ff,.9,true)}},45)}

/** A swing or an arrow that reaches a bird pops it like a bubble. True if one popped. */
export function popBirds(x: number,y: number,z: number,r: number){let n=0;for(const w of CRIT.birds){const q=w.q;if(!q.visible||w.st==='away'||w.st==='pop')continue;
  if(Math.hypot(q.position.x-x,(q.position.y+.15-y)*.7,q.position.z-z)<r){w.st='pop';w.k=0;n++}}return n>0}
