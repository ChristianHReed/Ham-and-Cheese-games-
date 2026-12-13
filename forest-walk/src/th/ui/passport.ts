/* The passport (phase 2 split from main.ts, code moved verbatim): tap a name at the top. */
import * as THREE from 'three';
import { game } from '../core/state';
import { NET } from '../net/room';
import { $, esc } from '../core/util';
import { store } from '../save/store';
import { toast } from '../entities/critters';
import { fixApp } from '../entities/appearance';
import { headPic } from './customizer';
import { buildChar, setHeld, animChar } from '../entities/character';
import { roleOf, ROLE_NAME, isAdminMe } from '../town/roles';
import { openModal, closeModals } from './modals';
import { OL } from '../render/materials';
import { tapSound } from '../audio/sound';
import { save, shownLv } from '../save/profile';
import { DB } from '../save/db';
import { renderHUD } from '../net/party';
import { gp } from '../core/keys';
import { makeMe } from '../entities/player';
import { equip, bagOpen, toggleBag } from './inventory';
import { resetTraits, lockPassHeight } from './traits';
import type { Member } from '../core/types';

/* ---------- passport: tap a name at the top ---------- */
export function myHomeIsland(){return Object.values(DB.islands()).filter(i=>i.owner===game.P.id||(NET.pid&&i.owner===NET.pid)).sort((a,b)=>(b.created||0)-(a.created||0))[0]||null}
export function myHome(){const mine=Object.values(DB.islands()).filter(i=>i.owner===game.P.id||(NET.pid&&i.owner===NET.pid)).sort((a,b)=>(b.created||0)-(a.created||0));return mine.length?mine[0].name:''}
export const PS: any={r:null,scene:null,cam:null,c:null,yaw:0,drag:null,open:false};
export function passScene(){if(PS.r)return;PS.r=new THREE.WebGLRenderer({antialias:true,alpha:true});PS.r.setPixelRatio(Math.min(devicePixelRatio,2));
 PS.scene=new THREE.Scene();PS.scene.add(new THREE.HemisphereLight(0xfff4e0,0x6fb6c8,.8));const d=new THREE.DirectionalLight(0xfff0d0,.75);d.position.set(2,4,5);PS.scene.add(d);
 PS.cam=new THREE.PerspectiveCamera(30,1,.1,50);
 const el=$('#pPhoto');el.prepend(PS.r.domElement);
 el.addEventListener('pointerdown',e=>{PS.drag=gp(e).x;el.setPointerCapture(e.pointerId)});
 el.addEventListener('pointermove',e=>{if(PS.drag===null)return;const x=gp(e).x;PS.yaw+=(x-PS.drag)*.014;PS.drag=x});
 el.addEventListener('pointerup',()=>PS.drag=null);el.addEventListener('pointercancel',()=>PS.drag=null)}
export const friends=()=>game.P.friends||(game.P.friends=[]),isFriend=(id: string)=>friends().some((f)=>f.id===id);
export const fmtSeen=(t: string | number | Date)=>{if(!t)return'A while ago';const d=new Date(t),n=new Date(),hm=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
 if(d.toDateString()===n.toDateString())return'Today, '+hm;const y=new Date(+n-864e5);if(d.toDateString()===y.toDateString())return'Yesterday, '+hm;return d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+', '+hm};
export function friendSnap(pl: Member){return{id:pl.id,name:pl.name,app:pl.app,home:pl.home||'',level:pl.level||1,seen:Date.now()}}
// friends you're playing with keep their saved passport up to date
export let fSync=0;
export function syncFriends(dt: number){fSync-=dt;if(fSync>0||!game.P||!game.P.friends||!game.P.friends.length)return;fSync=5;let ch=false;
 for(const pl of game.party){if(pl.you)continue;const i=game.P.friends.findIndex((f)=>f.id===pl.id);if(i>=0){game.P.friends[i]={...game.P.friends[i],...friendSnap(pl)};ch=true}}if(ch)store.set('th_player',game.P)}
export function renderFriendBtn(){const b=$('#pFriend'),id=PS.id;b.classList.toggle('hide',!id||PS.you);if(!id||PS.you)return;
 const f=isFriend(id);b.className='btn '+(PS.unf?'':f?'ghost':'sun');b.textContent=PS.unf?'Remove friend?':f?'★ Friends':'+ Add Friend'}
$('#pFriend').onclick=()=>{const id=PS.id;if(!id)return;
 if(!isFriend(id)){const pl=game.party.find(p=>p.id===id);if(!pl)return;friends().push({...friendSnap(pl),added:Date.now()});save('friend');toast(pl.name+' is now your friend!');PS.unf=false}
 else if(!PS.unf){PS.unf=true;clearTimeout(PS.unfT);PS.unfT=setTimeout(()=>{PS.unf=false;renderFriendBtn()},3000)}
 else{const f=friends().find((f)=>f.id===id);game.P.friends=friends().filter((f)=>f.id!==id);save('friend');toast('Removed '+(f?f.name:'them')+' from friends');PS.unf=false;if(!$('#mFList').dataset.from)renderFList()}
 renderFriendBtn()};
export function renderFList(){const fl=friends(),el=$('#flist');$('#bSim').classList.toggle('hide',NET.on||!game.island||game.party.length>=4);
 if(!fl.length){el.innerHTML='<p class="fempty">No friends yet. Tap a player\'s name at the top of the screen to open their passport, then press Add Friend.</p>';return}
 el.innerHTML=fl.slice().sort((a,b)=>(+game.party.some(p=>p.id===b.id)-+game.party.some(p=>p.id===a.id))||a.name.localeCompare(b.name)).map((f)=>{const a=fixApp({...(f.app||{})}),here=game.party.some(p=>p.id===f.id);
  return`<button class="btn ghost frow" data-fid="${esc(f.id)}"><div class="av pic"><img alt="" src="${headPic(a)}"></div><div class="fi"><span class="fn">${esc(f.name)}</span><span class="fh">${esc(f.home||'Home island not set')}</span></div>${here?'<span class="on">● Here now</span>':''}</button>`}).join('')}
$('#flist').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-fid]');if(b)openPassport(b.dataset.fid!)});
export function openPassport(id: string){let pl=game.party.find(p=>p.id===id),off=null;if(!pl){off=friends().find((f)=>f.id===id);if(!off)return;pl=off}passScene();
 const you=!!pl!.you,app=you?game.P.app:pl!.app,name=you?(game.P.username||'You'):pl!.name,home=you?myHome():pl!.home;PS.id=id;PS.you=you;PS.unf=false;
 if(PS.c)PS.scene.remove(PS.c.g);PS.c=buildChar(app||{});setHeld(PS.c,you?game.P.eq:pl!.c&&pl!.c.heldK);PS.scene.add(PS.c.g);PS.yaw=-.35;
 $('#pName').textContent=name!;$('#pHome').textContent=home||'Not set yet';$('#pHomeEdit').classList.toggle('hide',!(you&&myHomeIsland()));$('#pHomeForm').classList.add('hide');$('#pHome').classList.remove('hide');$('#pLv').textContent=String(shownLv(you?game.P.level:pl!.level));
 $('#pSinceRow').classList.toggle('hide',!you);$('#pSince').textContent=you?new Date(game.P.created||Date.now()).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'';
 $('#pSeen').textContent=off?fmtSeen(off.seen):'Online now';renderFriendBtn();{const rl=off?null:roleOf(id);$('#pRoleRow').classList.toggle('hide',!rl);if(rl)$('#pRole').textContent=ROLE_NAME[rl]}$('#bAdmin').classList.toggle('hide',!(you&&isAdminMe()&&!game.hall&&game.mode==='play'));$('#bSet').classList.add('hide');/* settings moved to the button beside chat */
 ['.pbtns','#pEdit','#pActs'].forEach(q=>$(q).classList.toggle('hide',!you));$('#pNameForm').classList.add('hide');$('.pnrow').classList.remove('hide');resetTraits();$('#pStamp').textContent=home||(game.island&&game.island.name)||'Tidehollow';
 openModal('mPass');PS.open=true;lockPassHeight(you)}
export function renderPassport(dt: number){if(!PS.open||!PS.c)return;if($('#mPass').classList.contains('hide')){PS.open=false;return}
 const el=$('#pPhoto'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
 if(PS.w!==w||PS.h!==h){PS.w=w;PS.h=h;PS.r.setSize(w,h,false);PS.cam.aspect=w/h;PS.cam.updateProjectionMatrix()}
 const ch=PS.c.h,dist=w/h<.8?5.4:4.1;PS.cam.position.set(0,1.05*ch+.4,dist);PS.cam.lookAt(0,.78*ch+.2,0);
 PS.c.g.rotation.y=PS.yaw;animChar(PS.c,dt,false);
 const ow=OL.w.value,oa=OL.asp.value;OL.w.value=4/h;OL.asp.value=w/h;PS.r.render(PS.scene,PS.cam);OL.w.value=ow;OL.asp.value=oa}
/* settings (hamilton): sound on/off; keep the inventory open while picking items (off by default: it closes after a pick) */
$('#bSettings').onclick=$('#bSet').onclick=()=>{closeModals();$<HTMLInputElement>('#setSound').checked=game.P.set.sound!==false;$<HTMLInputElement>('#setBag').checked=!!game.P.set.keepBag;const a=+game.P.set.aim||1;$<HTMLInputElement>('#setAim').value=String(a);$('#setAimV').textContent=a.toFixed(1)+'x';openModal('mSet')};
$<HTMLInputElement>('#setAim').addEventListener('input',e=>{const v=+(e.target as HTMLInputElement).value;game.P.set.aim=v;$('#setAimV').textContent=v.toFixed(1)+'x';store.set('th_player',game.P)});
$('#setSound').onchange=e=>{game.P.set.sound=(e.target as HTMLInputElement).checked;store.set('th_player',game.P);if(game.P.set.sound)tapSound()};
$('#setBag').onchange=e=>{game.P.set.keepBag=(e.target as HTMLInputElement).checked;store.set('th_player',game.P)};
export function bagPick(k: string | null | undefined){equip(k);if(!game.P.set.keepBag&&bagOpen)toggleBag(false)}
export function openMine(){const m=game.party.find(p=>p.you);if(m&&game.mode==='play')openPassport(m.id)}
/* the mayor renames their home island */
$('#pHomeEdit').onclick=()=>{const h=myHomeIsland();if(!h)return;$('#pHome').classList.add('hide');$('#pHomeEdit').classList.add('hide');const f=$('#pHomeForm'),i=$<HTMLInputElement>('#pHomeIn');f.classList.remove('hide');i.value=h.name||'';i.focus();i.select()};
$('#pHomeForm').addEventListener('submit',async e=>{e.preventDefault();const h=myHomeIsland(),n=$<HTMLInputElement>('#pHomeIn').value.replace(/[^\w ]/g,'').replace(/\s+/g,' ').trim().slice(0,20),b=(e.target as Element).querySelector('button')!;if(!h||!n)return;
 const done=(nm: string | null)=>{h.name=nm;DB.putIsland(h);if(game.island&&game.island.code===h.code){game.island.name=nm!;renderHUD()}$('#pHome').textContent=nm;$('#pStamp').textContent=nm;$('#pHomeForm').classList.add('hide');$('#pHome').classList.remove('hide');$('#pHomeEdit').classList.remove('hide');toast('Your island is now called '+nm)};
 if(n===h.name)return done(n);if(!NET.on)return done(n);b.disabled=true;
 try{const r=await NET.api('/api/island/'+encodeURIComponent(h.code)+'/rename',{token:NET.token,name:n});done(r.name)}catch(err: any){toast(err.message==='sheet_update_needed'?'Renaming islands isn\'t switched on yet':err.message==='not_mayor'?'Only the mayor can rename it':'Could not rename: '+err.message)}finally{b.disabled=false}});
$('#pEdit').onclick=()=>{$('.pnrow').classList.add('hide');const f=$('#pNameForm'),i=$<HTMLInputElement>('#pNameIn');f.classList.remove('hide');i.value=(game.P.username||'').trim();i.focus();i.select()};
$<HTMLInputElement>('#pNameIn').addEventListener('input',e=>{const v=(e.target as HTMLInputElement).value.replace(/[^\w ]/g,'').slice(0,14);if(v!==(e.target as HTMLInputElement).value)(e.target as HTMLInputElement).value=v});
$<HTMLInputElement>('#pNameIn').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();$('#pNameForm').classList.add('hide');$('.pnrow').classList.remove('hide')}});
$('#pNameForm').addEventListener('submit',async e=>{e.preventDefault();const u=$<HTMLInputElement>('#pNameIn').value.replace(/\s+/g,' ').trim(),b=(e.target as Element).querySelector('button')!;
 const done=()=>{$('#pNameForm').classList.add('hide');$('.pnrow').classList.remove('hide');$<HTMLInputElement>('#pNameIn').blur()};
 if(u===(game.P.username||'').trim()){done();return}if(u.length<2){toast('Names need at least 2 letters or numbers');return}
 b.disabled=true;try{if(NET.on&&NET.token)await NET.api('/api/profile',{token:NET.token,username:u,app:game.P.app});
  game.P.username=u;NET.saveSess();save('rename',true);const ps=game.me&&{pos:game.me.pos.clone(),yaw:game.me.yaw};makeMe();if(ps){game.me!.pos.copy(ps.pos);game.me!.yaw=ps.yaw}NET.send({t:'look',app:game.P.app,name:u});renderHUD();
  $('#pName').textContent=u;done();toast('You\'re now '+u)}catch(err: any){toast('Could not change your name: '+err.message)}finally{b.disabled=false}});
$('#mPass').addEventListener('pointerdown',e=>{if(!(e.target as Element).closest<HTMLElement>('.card'))closeModals()});
$('#hud').addEventListener('animationend',e=>{if(e.animationName==='pop'&&(e.target as HTMLElement).classList.contains('pb'))(e.target as HTMLElement).classList.add('seen')});
$('#hud').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('.pb');if(b&&game.mode==='play')openPassport(b.dataset.id!)});
