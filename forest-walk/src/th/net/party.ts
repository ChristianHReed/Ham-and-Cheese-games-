/* The party (phase 2 split from main.ts, code moved verbatim): other players and test friends as bots. */
import * as THREE from 'three';
import { game } from '../core/state';
import { $, esc, uid, pick } from '../core/util';
import { headPic } from '../ui/customizer';
import { renderPassDot } from '../entities/thomas';
import { toast } from '../entities/critters';
import { randomApp } from '../entities/appearance';
import { buildChar, startAct, setHeld, animChar } from '../entities/character';
import { dockW, DOCK_L, isSwim, near, groundY } from '../world/terrain';
import { scene } from '../render/scene';
import { removeDrop } from '../ui/inventory';
import { hallBot } from '../town/meeting';
import { baseY, resolve } from '../entities/player';
import { FRIENDS, islandName } from '../world/names';
import { need, shownLv } from '../save/profile';
import { spFree, renderTraitDot } from '../ui/traits';
import { DB } from '../save/db';
import { spawnPt, polar, walkable } from '../world/grid';
import { INAME } from '../ui/icons';
import type { Member } from '../core/types';

/* ---------- party / multiplayer stub ---------- */
game.island=null;
game.party=[];
game.bots=[];
game.me=null;
game.T=0;
export const crown='<svg width="18" height="18" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.6" fill="#9fe3d6" stroke="#3a2342" stroke-width="2"/><path d="M5.9 14V6.4l4.1 5.2 4.1-5.2V14" fill="none" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
/* the mayor's mark: a circle with an M (hamilton 2026-12-07) */
game.hostId=null;
export const star='<svg width="15" height="15" viewBox="0 0 16 16"><path d="M8 1.5l2 4.2 4.6.6-3.4 3.2.9 4.6L8 11.8 3.9 14l.9-4.6L1.4 6.3 6 5.7z" fill="#ffd9a0" stroke="#3a2342" stroke-width="1.5" stroke-linejoin="round"/></svg>';
export function hostOf(){return(game.hostId&&game.party.find(p=>p.id===game.hostId))||game.party[0]}
/* coins (hamilton 2026-12-07): the island currency, shown where the HP numbers were. Nothing earns or spends them yet */
export const COIN_SVG='<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.4" fill="#ffcf4a" stroke="#3a2342" stroke-width="2"/><circle cx="10" cy="10" r="5.4" fill="none" stroke="#e0a325" stroke-width="1.4"/><path d="M12 7.6a3 3 0 1 0 0 4.8" fill="none" stroke="#a8701a" stroke-width="1.8" stroke-linecap="round"/></svg>';
export const HP_BASE=100;
/** Your card's health and XP bars and level, kept in step without rebuilding the HUD. */
/** A heal in progress: for a moment the bar still shows the old health with the heal marked out ahead of it, then fills up to it. */
export const HEALFX={from:0,t:-1e9};
export function renderMyBars(){const P=game.P,hpMax=P.hpMax||HP_BASE,real=Math.max(0,Math.min(hpMax,P.hp??hpMax)),xp=Math.max(0,Math.min(100,P.xp/need(P.level)*100));
 const ht=performance.now()-HEALFX.t,pre=ht<450&&HEALFX.from<real,hp=pre?HEALFX.from:real;
 const card=$('#hud .pb.me');if(!card)return;const h=card.querySelector<HTMLElement>('.bar.hp b'),t=card.querySelector('.bar.hp i'),x=card.querySelector<HTMLElement>('.bar:not(.hp) b'),l=card.querySelector('.lv');
 if(h){const bar=h.parentElement!;let u=bar.querySelector<HTMLElement>('u.heal');const on=ht<1300&&HEALFX.from<real;
  if(on&&!u){u=document.createElement('u');u.className='heal';bar.insertBefore(u,h.nextSibling)}if(u){if(on){u.style.left=(HEALFX.from/hpMax*100)+'%';u.style.width=((real-HEALFX.from)/hpMax*100)+'%'}else u.remove()}
  h.classList.toggle('slow',on);h.style.width=(hp/hpMax*100).toFixed(1)+'%'}if(t)t.textContent=hp+'/'+hpMax;if(x)x.style.width=xp.toFixed(1)+'%';if(l)l.textContent='Lv '+shownLv(P.level)}
export function renderHUD(){const seen=new Set([...document.querySelectorAll<HTMLElement>('#hud .pb')].map(e=>e.dataset.id));
 $('#hud').innerHTML=[...game.party].sort((a,b)=>(b.you?1:0)-(a.you?1:0)).map(p=>{const a=p.you?game.P.app:p.app,lv=p.you?game.P.level:p.level,xp=Math.max(0,Math.min(100,p.you?game.P.xp/need(game.P.level)*100:p.xp)),hpMax=p.you?(game.P.hpMax||HP_BASE):(p.hpMax||HP_BASE),hp=Math.max(0,Math.min(hpMax,p.you?(game.P.hp??hpMax):(p.hp??hpMax)));
  if(!p.you)return`<div class="pb mini ${seen.has(p.id)?'seen':''}" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.name)}: open passport"><div class="av pic"><img alt="" src="${headPic(a)}"></div><div class="pn"><span>${esc(p.name)}</span></div></div>`;
  return`<div class="mecol"><div class="pb ${p.you?'me':''} ${seen.has(p.id)?'seen':''}" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.you?(game.P.username||'You'):p.name)}: open passport"><div class="av pic"><img alt="" src="${headPic(a)}"></div>${p.you&&((game.P.wNew&&game.P.wNew.length)||spFree()>0)?'<i class="nb"></i>':''}<div class="pi"><div class="pn"><span class="nm">${esc(p.you?(game.P.username||'You'):p.name)}</span><span class="lv">Lv ${shownLv(lv)}</span></div><div class="bar hp"><b style="width:${(hp/hpMax*100).toFixed(1)}%"></b><i>${hp}/${hpMax}</i></div><div class="bar"><b style="width:${xp.toFixed(1)}%"></b></div></div></div><div class="money" aria-label="${(game.P.coins||0)} coins">${COIN_SVG}<span>${(game.P.coins||0).toLocaleString()}</span></div></div>`}).join('');
 const fc=$('#fCount');if(fc)fc.textContent=game.party.length+' of 4';renderPassDot();renderTraitDot();if(performance.now()-HEALFX.t<1300)renderMyBars()}
export function addBot(name?: string,app?: any,host?: boolean){if(game.party.length>=4){toast('This island is full (4 of 4)');return}
 const r=Math.random;const b: any={id:uid(),name:name||pick(r,FRIENDS.filter(n=>!game.party.some(p=>p.name===n))),home:islandName(r),app:app||randomApp(),level:1+Math.floor(r()*12),xp:r()*90,joined:Date.now()};
 b.c=buildChar(b.app,b.name);{const sp=game.dock?{...dockW(DOCK_L-1,0),y:.42}:spawnPt();b.pos=new THREE.Vector3(sp.x,sp.y,sp.z)}b.c.g.position.copy(b.pos);scene.add(b.c.g);b.tgt=null;b.wait=1;
 game.bots.push(b);game.party.push(b);DB.session(game.island!.code,'join',b.name);if(!host)toast(b.name+' hopped off the boat!');renderHUD()}
export function removeBot(id: string){const i=game.party.findIndex(p=>p.id===id);if(i<0)return;const was=hostOf();const b=game.party[i];game.party.splice(i,1);
 const bi=game.bots.indexOf(b);if(bi>=0){scene.remove(b.c.g);game.bots.splice(bi,1)}DB.session(game.island!.code,'leave',b.name!);toast(b.name+' sailed home');
 const nh=hostOf();if(was!==nh&&nh){DB.session(game.island!.code,'host_key',nh.you?game.P.username:nh.name!)}renderHUD()}
export function botGrab(b: Member,d: any){if(!game.drops.includes(d))return;b.c.act=null;startAct(b.c,'whack',()=>{});removeDrop(d.id);if(d.k!=='map')setHeld(b.c,d.k);toast(b.name+' picked up '+(d.mine?'your ':'the ')+INAME[d.k].toLowerCase())}
export function updateBots(dt: number){for(const b of game.bots){let moving=false;
 if(game.hall&&game.hall.phase==='meet'&&hallBot(b,dt))continue;/* everyone at the meeting sits, on every screen */
 if(b.net){const age=Math.min(.35,(performance.now()-b.t0)/1000),px=b.tx+b.vx*age,pz=b.tz+b.vz*age;// predict ahead from last velocity
  const dx=px-b.pos.x,dz=pz-b.pos.z,d=Math.hypot(dx,dz);if(d>6){b.pos.x=px;b.pos.z=pz}else{const k=Math.min(1,dt*14);b.pos.x+=dx*k;b.pos.z+=dz*k}
  moving=(b.vx||b.vz)&&d>.01||d>.08;let dy=b.tyaw-b.c.g.rotation.y;dy=Math.atan2(Math.sin(dy),Math.cos(dy));b.c.g.rotation.y+=dy*Math.min(1,dt*12);
  if(b.jy>0||b.vy>0){b.vy-=26*dt;b.jy=Math.max(0,b.jy+b.vy*dt);if(b.jy===0){b.vy=0;b.c.air=-1}}
  if(moving&&b.c.emote&&b.c.emote.k!=='wave')b.c.emote=null;
  b.c.swim=isSwim(b.pos.x,b.pos.z)&&!(b.jy>0);b.c.swimMove=moving;b.pos.y=baseY(b,dt)+(b.jy||0);b.c.g.position.copy(b.pos);animChar(b.c,dt,moving&&!(b.jy>0));continue}
 if(!b.tgt&&game.drops.length&&performance.now()>(b.lookT||0)){b.lookT=performance.now()+2000+Math.random()*3000;const d=game.drops.find((q)=>performance.now()-q.born>5000&&!game.bots.some(o=>o.tgt&&o.tgt.drop===q));if(d)b.tgt={x:d.x,z:d.z,drop:d}}
 if(!b.tgt){b.wait-=dt;if(b.wait<=0){let x,z,k=0;do{const a=Math.random()*6.28,d=Math.random()*30;[x,z]=polar(d,a);k++}while((near(x,z,game.colliders,.8)||!walkable(x,z))&&k<20);b.tgt={x,z}}}
 else{const dx=b.tgt.x-b.pos.x,dz=b.tgt.z-b.pos.z,d=Math.hypot(dx,dz);if(d<.4){if(b.tgt.drop)botGrab(b,b.tgt.drop);b.tgt=null;b.wait=1+Math.random()*3}else{const sp=3.2*dt;let nx=b.pos.x+dx/d*sp,nz=b.pos.z+dz/d*sp;[nx,nz]=resolve(nx,nz,.45);
  if(Math.hypot(nx-b.pos.x,nz-b.pos.z)<sp*.3){b.stuck=(b.stuck||0)+dt;if(b.stuck>1){b.tgt=null;b.stuck=0}}b.pos.x=nx;b.pos.z=nz;moving=true;b.c.g.rotation.y=Math.atan2(dx,dz)}}
 b.pos.y=groundY(b.pos.x,b.pos.z);b.c.g.position.copy(b.pos);animChar(b.c,dt,moving,.8)}}
