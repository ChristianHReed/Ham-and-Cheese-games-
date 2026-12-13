/* The character customizer (phase 2 split from main.ts, code moved verbatim). */
import * as THREE from 'three';
import { game } from '../core/state';
import { toyG, buildHair, FACEG, faceTex } from '../entities/character';
import { tm, mesh, addOutline, OL } from '../render/materials';
import { fixApp, CUS, HAIRS, WEAR_DEF, WEAR, wearOf, CLOTH, OPT, randomApp } from '../entities/appearance';
import { $, cap, esc } from '../core/util';
import { store } from '../save/store';
import { NET } from '../net/room';
import { startPlay, hideGameUI } from '../flow/flow';
import { save } from '../save/profile';
import { DB } from '../save/db';
import { wearIcon } from '../entities/emotes';
import { renderHUD } from '../net/party';
import { gp } from '../core/keys';
import { makeMe } from '../entities/player';
import { toast } from '../entities/critters';

/* ---------- customizer ---------- */
export let cFirst=false;
game.cTab=0;
game.cYaw=0;
game.A=null;
/* little head-and-hair pictures for the hairstyle grid, drawn once per hair colour */
export let HIR: any=null;
export const HIC: Record<string, string>={};
export function hairIcon(st: string,col: string){const key=st+col;if(HIC[key])return HIC[key];
 if(!HIR){HIR={r:new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),sc:new THREE.Scene(),cam:new THREE.PerspectiveCamera(30,1,.1,10)};HIR.r.setSize(96,96);HIR.r.setClearColor(0,0);
  HIR.sc.add(new THREE.HemisphereLight('#ffffff','#d8cdbd',.62));const d=new THREE.DirectionalLight('#fffaf0',.42);d.position.set(1.5,2,3);HIR.sc.add(d);HIR.cam.position.set(.95,.25,2.75);HIR.cam.lookAt(0,-.16,0)}
 const g=new THREE.Group();g.add(new THREE.Mesh(toyG(1,40,30),tm('#fbefd9')));buildHair(st,g,tm(col,true));if(st==='none'){}g.rotation.y=-.25;HIR.sc.add(g);
 HIR.r.render(HIR.sc,HIR.cam);HIR.sc.remove(g);return HIC[key]=HIR.r.domElement.toDataURL()}
/* name plates show a little portrait of the player's real head: skin, hair, face (and lash for girls) */
export const HPC: Record<string, string>={};
export function headPic(a: any){a=fixApp({...(a||{})});const key=[a.skin,a.hair,a.hairC,a.gender].join('|');if(HPC[key])return HPC[key];hairIcon('none','#000');
 const g=new THREE.Group(),shape=new THREE.Group();g.add(shape);shape.add(mesh(toyG(1,40,30),tm(a.skin||'#f6c9a0')));buildHair(a.hair,shape,tm(a.hairC||'#6b3e22',true));
 const fm=new THREE.Mesh(FACEG(),new THREE.MeshToonMaterial({map:faceTex(a.gender==='girl',false),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));fm.renderOrder=2;shape.add(fm);addOutline(g);
 g.rotation.y=.12;HIR.sc.add(g);const c0=HIR.cam.position.clone(),w0=OL.w.value,a0=OL.asp.value;HIR.cam.position.set(.22,.14,2.2);HIR.cam.lookAt(0,.02,0);HIR.r.setSize(128,128);OL.w.value=.045;OL.asp.value=1;
 HIR.r.render(HIR.sc,HIR.cam);const url=HIR.r.domElement.toDataURL();HIR.sc.remove(g);HIR.cam.position.copy(c0);HIR.cam.lookAt(0,-.16,0);HIR.r.setSize(96,96);OL.w.value=w0;OL.asp.value=a0;return HPC[key]=url}
export function renderCustom(){$('#ctabs').innerHTML=CUS.map((t,i)=>`<button class="tab ${i===game.cTab?'on':''}" data-tab="${i}" style="position:relative">${t.tab}${t.ward&&game.P.wNew.length?'<i class="nb"></i>':''}</button>`).join('');
 $('#crows').innerHTML=CUS[game.cTab].rows.map(r=>{
  if(r.t==='range')return`<label class="crow"><span>${r.l}</span><input type="range" min="${r.min}" max="${r.max}" step="0.01" value="${game.A!.height}" data-k="height"></label>`;
  if(r.t==='hair')return`<div class="crow"><span>${r.l}</span><div class="hgrid">${HAIRS.map(o=>`<button class="hcell ${game.A!.hair===o?'on':''}" data-k="hair" data-v="${o}" aria-label="${cap(o)}"><img alt="" src="${hairIcon(o,game.A!.hairC!)}"></button>`).join('')}</div></div>`;
  if(r.t==='wear'){const own=(game.P.ward[r.k]||[WEAR_DEF[r.k]]).filter((o)=>WEAR[r.k][o]),cur=wearOf(game.A,r.k),col=r.ck?game.A![r.ck]:'#fbf6ec',n=Math.max(8,own.length);
   const cells=own.map((o)=>`<button class="hcell wc ${cur===o?'on':''}" data-k="${r.k}" data-v="${o}" title="${WEAR[r.k][o]}" aria-label="${WEAR[r.k][o]}">${wearIcon(r.k,o,col)}${game.P.wNew.includes(r.k+':'+o)?'<i class="nb"></i>':''}</button>`).join('')+'<i class="hcell wc lock"></i>'.repeat(n-own.length);
   return`<div class="crow"><span>${r.l}<b class="wname">${WEAR[r.k][cur]||''}</b></span><div class="hgrid">${cells}</div>${r.ck?`<div class="sws" style="margin-top:7px">${CLOTH.map(c=>`<button class="sw ${game.A![r.ck!]===c?'on':''}" style="background:${c}" data-k="${r.ck}" data-v="${c}" aria-label="${r.l} colour ${c}"></button>`).join('')}</div>`:''}</div>`}
  if(r.t==='opt')return`<div class="crow"><span>${r.l}</span><div class="chips">${OPT[r.k].map((o)=>`<button class="chip ${game.A![r.k]===o?'on':''}" data-k="${r.k}" data-v="${o}">${cap(o)}</button>`).join('')}</div></div>`;
  if(r.t==='col')return`<div class="crow"><span>${r.l}</span><div class="sws">${r.p!.map((c)=>`<button class="sw ${game.A![r.k]===c?'on':''}" style="background:${c}" data-k="${r.k}" data-v="${c}" aria-label="${r.l} ${c}"></button>`).join('')}</div></div>`;
  return`<div class="crow"><span>${r.l}</span><input type="text" id="uname" maxlength="14" value="${esc(game.A!.username)}" placeholder="Pick a name" autocomplete="off"><p class="muted" style="margin:6px 0 0">Letters, numbers and spaces, up to 14. You can change it any time from your passport.</p></div>`}).join('')}
$('#ctabs').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-tab]');if(b){game.cTab=+b.dataset.tab!;renderCustom();}});
$('#crows').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-k][data-v]');if(!b)return;game.A![b.dataset.k!]=b.dataset.v;{const j=game.P.wNew.indexOf(b.dataset.k+':'+b.dataset.v);if(j>=0){game.P.wNew.splice(j,1);store.set('th_player',game.P);renderHUD()}}applyA();renderCustom()});
$('#crows').addEventListener('input',e=>{if((e.target as HTMLElement).dataset.k==='height'){game.A!.height=+(e.target as HTMLInputElement).value;applyA()}if((e.target as HTMLElement).id==='uname'){game.A!.username=(e.target as HTMLInputElement).value.replace(/[^\w ]/g,'').slice(0,14);if((e.target as HTMLInputElement).value!==game.A!.username)(e.target as HTMLInputElement).value=game.A!.username}});
export function applyA(){const{username,...app}=game.A!;app.pack=game.P.pack||null;game.P.app=app;const keep=game.P.username;game.P.username=username!.trim()||' ';makeMe();game.P.username=keep;if(game.me!.c.tag)game.me!.c.tag.visible=!!username!.trim();game.me!.c.g.rotation.y=game.cYaw}
$('#cRand').onclick=()=>{const u=game.A!.username;game.A={...randomApp(),username:u};applyA();renderCustom()};
$('#cDone').onclick=()=>{const u=(game.A!.username||'').trim()||'Wanderer';
 const{username,...app}=game.A!;game.P.app=app;game.P.username=u;NET.saveSess();makeMe();save('customize',true);DB.op('Customization','upsert',{player_id:game.P.id,...app});
 $('#custom').classList.add('hide');$('#cdrag').classList.add('hide');$('#chint').classList.add('hide');
 NET.send({t:'look',app:game.P.app,name:game.P.username});if(cFirst)NET.send({t:'intro_done'});if(game.me!.c.tag)game.me!.c.tag.visible=true;
 if(cFirst){game.P.visited[game.island!.code]=true;save('first visit',true);toast('Welcome to '+game.island!.name+', '+u+'!');setTimeout(()=>toast(game.touchMode||matchMedia('(pointer:coarse)').matches?'Left thumb walks. Tap to act, the arrow button jumps':'WASD to walk, E to act, Space to jump'),1200)}
 startPlay()};
export function openCustom(first: boolean){cFirst=first;game.mode='custom';game.A={...game.P.app,username:game.P.username||''};game.cTab=!first&&game.P.wNew.length?CUS.findIndex(t=>t.ward):0;game.cYaw=0;game.me!.c.g.rotation.y=0;renderCustom();
 $('#ctitle').textContent=first?'Who\'s walking the forest today?':'Change your look';$('#cRand').classList.toggle('hide',!first);/* Surprise me only while making your islander (hamilton) */$('#custom').classList.remove('hide');$('#cdrag').classList.remove('hide');$('#chint').classList.remove('hide');hideGameUI()}
{let dragX: any=null;const d=$('#cdrag');d.addEventListener('pointerdown',e=>{dragX=gp(e).x;d.setPointerCapture(e.pointerId)});d.addEventListener('pointermove',e=>{if(dragX===null)return;const x=gp(e).x;game.cYaw+=(x-dragX)*.012;dragX=x;game.me!.c.g.rotation.y=game.cYaw});d.addEventListener('pointerup',()=>dragX=null)}
