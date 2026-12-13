// Combat: your sword, HP, damage and energy, and the sword-carrying strangers camped on each island.
// Strangers mind their own business until they notice you: they see in front of them (never behind) and sense you when
// you're close, sooner when you run. Strike one from behind before it notices you for triple damage.
// The sword is an item: hold it and it comes out of the sheath (the sheath shows while you own one). Swings land the
// moment you tap. Each costs energy, which refills fast; spam until it runs dry and you're exhausted until it fills back up.
// Health never comes back on its own: eat fruit (fruit.ts). Strangers fight in rhythms (swing, hop away, three quick
// swings...) and sometimes dodge yours, hopping back or jumping up.
// Co-op: everyone on an island fights the same strangers. The player in the lowest slot runs them (their brains) and
// sends where they are ten times a second, plus each thing they do (swing, dodge, draw...) as it happens. Everyone else
// sends the hits they land. Each player checks the strangers' swings against themselves. XP orbs from a defeated
// stranger appear only for the player who landed the last hit.
import * as THREE from 'three';
import { game } from '../core/state';
import { scene, cam } from '../render/scene';
import { buildChar, animChar, startAct } from './character';
import { randomApp } from './appearance';
import { swordToHand, swordToBack, sword2ToHand, SW, arrowMesh } from './sword';
import { setHeld } from './character';
import { addDrop, DROP_LIFE } from '../ui/inventory';
import { mulberry, hash, clamp, $ } from '../core/util';
import { resolve, edge, hitTree, sneaking, sneak } from './player';
import { walkable, toSpawn } from '../world/grid';
import { forest, groundAt, solidTop, blocks, STEP, sightBlocked } from '../world/forest';
import { isSwim, groundY } from '../world/terrain';
import { NET } from '../net/room';
import { view } from '../camera/view';
import { floats, spark, puff, toast, addPart, flashChar, popBirds, CRIT } from './critters';
import { sfx, sfxVol, rr } from '../audio/sound';
import { gainXP, dropItem, clearBagDrag } from '../ui/inventory';
import { gW, gH } from '../core/screen';
import { addOutline, tm, mesh } from '../render/materials';
import { HP_BASE, renderMyBars, HEALFX } from '../net/party';
import { store } from '../save/store';
import { tr } from '../ui/traits';
import { INAME } from '../ui/icons';

/* ---------- tuning (numbers to play with) ---------- */
export const TUNE={
 dmg:[0,12,12,18],/* your three swings */sneakX:3,/* backstab multiplier */
 foeHP:60,foeDmg:[7,10],foeRun:5.4,foeSprint:7.8,foeStamSprint:5/* seconds of flat-out sprint before it's spent */,foeStamRun:12/* seconds of running */,foeWinded:3.5/* seconds it needs to catch its breath */,foeWalk:1.3,dropOdds:.35/* a beaten stranger leaves its weapon behind about one time in three */,dropLife:45/* seconds before it fades */,foeBowRange:[8,14],foeBowDraw:.8,/* chasing: a run, a sprint after anyone getting away */
 sight:9,sightCos:.5,/* sees about 60 degrees either side of straight ahead */
 senseStill:1.3,senseWalk:2.2,senseRun:4,senseSneak:.9,sneakSight:.5/* sneaking: seen from half as far, and noticed more slowly */,sneakNotice:.45,sneakLose:4/* sneak off out of sight in a fight and it loses you past this */,/* how close it feels you from any side */
 enMax:100,enCost:20,enRegen:85,enDelay:.25,tiredRegen:45,/* energy */
 dodgeOdds:.35,xpKill:15,orbReach:2.9,respawn:40,
 str:2,/* damage per STR point */accCrit:.03,critMax:.6,critX:1.75,/* ACCURACY: crit chance per point */accDodge:.05,/* and fewer dodges */
 dexCost:.04,dexRegen:.06,/* DEX: cheaper swings, faster refill */luckXP:.1,/* LUCK: more XP */
 tiredRush:1.9,/* strangers attack this much faster at someone exhausted */blockHits:3,blockWin:1.5,blockOdds:.7,blockFor:.95,/* a flurry of hits: guard up */
 guardRegen:14,/* energy back per second while guarding */guardHit:10,/* and lost per blow taken on the guard */calmX:2.2,/* energy refills this much faster with no strangers about */
 bowCost:38,bowDmg:[14,30],/* a full draw takes half a stranger's health: two shots (hamilton) */bowDraw:.3,aimAssist:.4,arrowSpeed:34,/* the bow: costly in energy, about a sword's damage */
 lowHP:.35,lowDodge:2.2,/* hurt badly: much dodgier */hurtStun:.5,searchFor:3.2,/* an unseen archer's arrow: seconds spent looking around *//* their hits hold you this long */coins:[1,5],/* dropped when beaten */hear:12/* others this close join a fight at once */};
/** The blades: their swing moves, damage for swings 1 to 3, energy per swing (times the usual) and size in the hand. */
const BLADE: Record<string,{pre:string;dmg:number[];cost:number;scale:number;fx:number}>={
 sword:{pre:'sw',dmg:[0,12,12,18],cost:1,scale:1.2,fx:2},dual:{pre:'dw',dmg:[0,9,9,15],cost:.75,scale:1.2,fx:12},dagger:{pre:'dg',dmg:[0,4,4,7],cost:.55,scale:.7,fx:16}};
/** The action button: held down (a key or a finger on the screen) or not. */
export const PRESS={on:false,id:null as null|number|string,x:0,y:0};
/** Energy a swing costs and how fast it refills, after DEX. */
const enCost=()=>TUNE.enCost*Math.max(.5,1-TUNE.dexCost*tr('dex')),regenX=()=>1+TUNE.dexRegen*tr('dex');
/* how strangers fight: a: one swing, c: a quick combo, d: hop away. They loop through a rhythm, then pick another */
const RHYTHMS=['a d a a a','c d a','a a d c','d c a','a c','c a d a a'];

export interface Foe{/* forest walk: feet height, mid-hop, how long it's been stuck, stamina and time left winded */fy?:number;kind:Kind;bowT?:number;hop?:boolean;stuck?:number;stam?:number;winded?:number;c:any;pos:THREE.Vector3;yaw:number;home:{x:number;z:number};hp:number;st:'idle'|'alert'|'draw'|'fight'|'return'|'dead';
 t:number;search?:number;sWho?:string|null;wait:number;tgt:{x:number;z:number}|null;sus:number;q:boolean;cd:number;stun:number;kb:{x:number;z:number};lost:number;side:number;bar:HTMLElement;glint:boolean;fl:number;plan:string[];chain:number;dodge:number;dcd:number;jy:number;vy:number;
 i:number;who:string|null;cols:string[];nx?:number;nz?:number;nyaw?:number;
 pers:{spd:number;agg:number;flank:number};vel:{x:number;z:number};dash:number;hits:number[];block:number}
export const foes: Foe[]=[];
/* forest walk (hamilton): what a stranger fights with. A pair of blades and a dagger hit softer but quicker; a bow keeps its distance */
export type Kind='sword'|'dual'|'dagger'|'bow';
const KIND: Record<Kind,{col:string;dmg:number;reach:number;spd:number}>={sword:{col:'#d9213b',dmg:1,reach:2.2,spd:1},dual:{col:'#8e3bd9',dmg:.7,reach:2.2,spd:1},dagger:{col:'#e8742a',dmg:.6,reach:1.9,spd:1.12},bow:{col:'#3f9a4a',dmg:.8,reach:0,spd:.95}};
/** The swing a stranger of this kind does for the sword's move k. */
function kindSwing(f: Foe,k: string){if(f.kind==='dual')return k.replace(/^esw/,'edw').replace(/^ec/,'edc');if(f.kind==='dagger')return 'edg'+k.slice(1);return k}
/** Blade (or blades) out. */
function foeArm(f: Foe){const c=f.c;c.swD=true;if(f.kind==='bow')return;swordToHand(c,f.kind==='dagger'?.7:1.2);if(f.kind==='dual')sword2ToHand(c)}
let campOf: string|null=null;
const ME={tt:0,en:TUNE.enMax,enT:0,tired:false,wasTired:false,stun:0,hold:false,holdAt:0,exT:0,guard:false,pend:false,guarded:false,aiming:false,bowT:0,lowOn:false,lowWalk:0,combo:0,out:99,ko:0,lunge:null as null|{x:number;z:number;t:number},kb:{x:0,z:0}};
export const combat={hitstop:0,ME};

/* ---------- helpers ---------- */
const ang=(a: number)=>Math.atan2(Math.sin(a),Math.cos(a));
const V=new THREE.Vector3();
const fighting=(f: Foe)=>f.st==='alert'||f.st==='draw'||f.st==='fight';
const hpMax=()=>game.P.hpMax||HP_BASE;
const visible=()=>!!game.me&&game.mode==='play'&&!game.indoor&&!game.hall&&ME.ko<=0;
const myId=()=>NET.pid||game.P.id;
/** Am I the one running the strangers? The lowest slot on the island (or you, offline). */
export function isHost(){if(!NET.on)return true;const mine=NET.slot??0;return!game.bots.some((b: any)=>b.net&&b.slot!=null&&b.slot<mine)}
function send(o: any){if(NET.on)NET.send({t:'foe',...o})}
/** Everyone the strangers can see: you, and other players on the island who are outdoors and not knocked out. */
interface Tgt{id:string;pos:THREE.Vector3;speed:number;swim:boolean;vx:number;vz:number;tired?:boolean;sneak?:boolean;hidden?:boolean}
const lastP=new Map<string,{x:number;z:number;vx:number;vz:number}>();
function targets(dt: number): Tgt[]{const out: Tgt[]=[];if(visible())out.push({id:myId(),pos:game.me!.pos,speed:Math.hypot(game.me!.wx||0,game.me!.wz||0),swim:!!game.me!.c.swim,vx:0,vz:0,tired:ME.tired,sneak:sneaking(),hidden:sneak.hidden});
 for(const b of game.bots as any[])if(b.net&&!b.inside&&b.pos&&!(b.c&&b.c.koUntil>performance.now()))out.push({id:b.id,pos:b.pos,speed:Math.hypot(b.vx||0,b.vz||0),swim:!!b.c.swim,vx:0,vz:0,tired:!!b.c.exh});
 for(const t of out){const l=lastP.get(t.id),k=Math.min(1,dt*6);if(l&&dt>0){l.vx+=((t.pos.x-l.x)/dt-l.vx)*k;l.vz+=((t.pos.z-l.z)/dt-l.vz)*k;l.x=t.pos.x;l.z=t.pos.z;t.vx=l.vx;t.vz=l.vz}else lastP.set(t.id,{x:t.pos.x,z:t.pos.z,vx:0,vz:0});t.speed=Math.max(t.speed,Math.hypot(t.vx,t.vz))}return out}/* how fast each is going, and which way */
/** Slows the whole game for a few frames when a blow lands (hit-stop), which sells the impact. */
export function timeScale(raw: number){if(combat.hitstop>0){combat.hitstop-=raw;return .05}return 1}
/** Health back from eating (the only way to get it back). */
export function healMe(n: number){const max=hpMax(),old=clamp(game.P.hp??max,0,max);HEALFX.from=old;HEALFX.t=performance.now();setHP(old+n);if(game.me)flashChar(game.me.c,'#ffffff',2,.08,.08);{const b=document.querySelector<HTMLElement>('#hud .pb.me .bar.hp');if(b){b.classList.remove('healGlow');void b.offsetWidth;b.classList.add('healGlow')}}
 setTimeout(renderMyBars,460);setTimeout(renderMyBars,1400)}/* the bar shows the heal first, then fills up to it (party.ts) */
export const hpFull=()=>(game.P.hp??hpMax())>=hpMax();
function setHP(v: number){game.P.hp=clamp(Math.round(v),0,hpMax());renderMyBars();store.set('th_player',game.P)/* kept across a reload */}
function pop(text: string,x: number,y: number,z: number,cls: string,life=.9){const d=document.createElement('div');d.className='ft '+cls;d.textContent=text;$('#app').appendChild(d);floats.push({d,x,y,z,life})}
function flash(k: string){let f=$('#cFlash');if(!f){f=document.createElement('div');f.id='cFlash';$('#app').appendChild(f)}f.className='';void f.offsetWidth;f.className=k}
function moveBy(p: THREE.Vector3,dx: number,dz: number,r=.42,feet?: number){if(feet===undefined)feet=game.me&&p===game.me.pos&&game.me.fy!==undefined?game.me.fy:-Infinity;let[x,z]=resolve(p.x+dx,p.z+dz,r,feet);/* forest walk: you (and strangers) can be up on a rock */[x,z]=edge(x,z);p.x=x;p.z=z}

/* ---------- slash arcs: a pale crescent that flashes along the blade's path ---------- */
const ARC_G=new THREE.RingGeometry(.5,1.5,24,1,-1.15,2.3);
const arcs: {g:THREE.Group;m:THREE.Mesh;t:number}[]=[];
function slashFx(c: any,n: number,col: string){const mat=new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85,side:THREE.DoubleSide,depthWrite:false});
 const m=new THREE.Mesh(ARC_G,mat);m.rotation.x=-Math.PI/2;const w=new THREE.Group();w.rotation.y=-Math.PI/2;w.add(m);
 const tilt=new THREE.Group();tilt.rotation.z=n===1?.22:n===2?-.5:Math.PI/2;tilt.add(w);/* the crescent leans with the swing: flat, rising, or straight down */
 const g=new THREE.Group();g.position.copy(c.g.position);g.position.y+=.8;g.rotation.y=c.g.rotation.y;g.add(tilt);scene.add(g);arcs.push({g,m,t:0})}
function arcTick(dt: number){for(let i=arcs.length-1;i>=0;i--){const a=arcs[i];a.t+=dt;const u=a.t/.16;a.g.scale.setScalar(.85+u*.3);(a.m.material as THREE.MeshBasicMaterial).opacity=.85*(1-u);if(u>=1){scene.remove(a.g);(a.m.material as THREE.Material).dispose();arcs.splice(i,1)}}}

/* ---------- hit feedback: white flash, a blast of bits in the direction of the blow, and popping like a balloon ---------- */
const WHITE=new THREE.MeshBasicMaterial({color:0xffffff});
function flashWhite(f: Foe){if(f.fl<=0)f.c.g.traverse((o: any)=>{if(o.isMesh&&!o.userData.isOl){o.userData.m0=o.material;o.material=WHITE}});f.fl=.085}
function unflash(f: Foe){f.fl=0;f.c.g.traverse((o: any)=>{if(o.isMesh&&o.userData.m0){o.material=o.userData.m0;o.userData.m0=null}})}
/** Bits that blast out in the direction of the blow, in the colours of whoever was hit. */
function blast(x: number,y: number,z: number,ux: number,uz: number,cols: string[],n: number){for(let i=0;i<n;i++){const a=Math.atan2(ux,uz)+(Math.random()-.5)*1.3,s=4+Math.random()*7;
  addPart(x,y+(Math.random()-.3)*.5,z,Math.sin(a)*s,1+Math.random()*4.5,Math.cos(a)*s,.3+Math.random()*.3,cols[i%cols.length],1.4)}}
const bits: {m:THREE.Mesh;v:THREE.Vector3;w:THREE.Vector3;t:number;s0:THREE.Vector3}[]=[];
/** Out of HP: the stranger bursts like a balloon into its pieces, which bounce and crumble away. */
function popFoe(f: Foe,ux: number,uz: number){const c=f.c;unflash(f);c.g.updateMatrixWorld(true);const ctr=f.pos.clone();ctr.y+=.75;
 c.g.traverse((o: any)=>{if(!o.isMesh||o.userData.isOl||!o.visible||(o.material&&o.material.transparent))return;const m=new THREE.Mesh(o.geometry,o.material);o.matrixWorld.decompose(m.position,m.quaternion,m.scale);
  const d=m.position.clone().sub(ctr);d.y=Math.abs(d.y)+.35;d.normalize();const s=3.5+Math.random()*4;m.castShadow=true;scene.add(m);
  bits.push({m,v:new THREE.Vector3(d.x*s+ux*3,2.5+d.y*s+Math.random()*2,d.z*s+uz*3),w:new THREE.Vector3((Math.random()-.5)*14,(Math.random()-.5)*14,(Math.random()-.5)*14),t:-Math.random()*.25,s0:m.scale.clone()})});
 c.g.visible=false;puff(f.pos.x,f.pos.z,f.cols[0],22);blast(ctr.x,ctr.y,ctr.z,ux,uz,f.cols,24);sfx('pop',Math.max(.4,sfxVol(f.pos.x,f.pos.z)),rr(.05))}
function bitTick(dt: number){for(let i=bits.length-1;i>=0;i--){const b=bits[i],m=b.m;b.t+=dt;b.v.y-=20*dt;m.position.addScaledVector(b.v,dt);m.rotation.x+=b.w.x*dt;m.rotation.y+=b.w.y*dt;m.rotation.z+=b.w.z*dt;
  const gy=groundY(m.position.x,m.position.z)+.03;if(m.position.y<gy){m.position.y=gy;b.v.y*=-.35;b.v.x*=.55;b.v.z*=.55;b.w.multiplyScalar(.6)}
  if(b.t>1){const k=Math.max(0,1-(b.t-1)/.6);m.scale.copy(b.s0).multiplyScalar(k);if(k<=0){scene.remove(m);bits.splice(i,1);if(Math.random()<.3)puff(m.position.x,m.position.z,'#e9dcc6',2)}}}}/* crumble */

/* ---------- XP orbs: only the player who landed the last hit sees theirs; walk close and they fly to you ---------- */
const ORB_G=new THREE.SphereGeometry(.09,12,10),ORB_M=new THREE.MeshBasicMaterial({color:'#4a9bff'}),GLOW_M=new THREE.MeshBasicMaterial({color:'#a9d4ff',transparent:true,opacity:.35,depthWrite:false});
const orbs: {g:THREE.Group;v:THREE.Vector3;t:number;xp:number;pull:boolean;coin?:boolean}[]=[];
const COIN_G=new THREE.CylinderGeometry(.13,.13,.04,16),COIN_M=tm('#ffcf4a');
function spawnOrbs(x: number,y: number,z: number,total: number){const n=5;for(let i=0;i<n;i++){const g=new THREE.Group(),m=new THREE.Mesh(ORB_G,ORB_M),h=new THREE.Mesh(ORB_G,GLOW_M);h.scale.setScalar(2);g.add(m,h);g.position.set(x,y,z);scene.add(g);
  const a=Math.random()*Math.PI*2,s=1.5+Math.random()*2;orbs.push({g,v:new THREE.Vector3(Math.cos(a)*s,4+Math.random()*2,Math.sin(a)*s),t:0,xp:Math.round(total/n),pull:false})}}
/** Coins from a beaten stranger: they hop out and spin on the ground until you walk over (only you see yours). */
function spawnCoins(x: number,y: number,z: number,n: number){for(let i=0;i<n;i++){const g=new THREE.Group(),m=mesh(COIN_G,COIN_M);m.rotation.x=Math.PI/2;g.add(m);addOutline(m);g.position.set(x,y,z);scene.add(g);
  const a=Math.random()*Math.PI*2,s=1.2+Math.random()*1.8;orbs.push({g,v:new THREE.Vector3(Math.cos(a)*s,5+Math.random()*2,Math.sin(a)*s),t:-.15*i,xp:0,pull:false,coin:true})}}
/** Picking up coins or XP: a thin ring of light ripples out at your feet (gold or blue). Small on purpose. */
const RING_G=new THREE.RingGeometry(.92,1,40),rings: {m:THREE.Mesh;t:number}[]=[];
function pickRing(col: number){const me=game.me;if(!me)return;const live=rings.filter(r=>r.t<.4);if(live.length>2)return;/* a burst of pickups is one ripple, not a flood */
 const m=new THREE.Mesh(RING_G,new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(me.pos.x,me.pos.y+.06,me.pos.z);m.scale.setScalar(.35);scene.add(m);rings.push({m,t:0})}
function ringTick(dt: number){const me=game.me;for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.t+=dt;const k=r.t/.45;if(k>=1){scene.remove(r.m);(r.m.material as THREE.Material).dispose();rings.splice(i,1);continue}
 if(me)r.m.position.set(me.pos.x,me.pos.y+.06,me.pos.z);r.m.scale.setScalar(.35+.75*(1-(1-k)*(1-k)));(r.m.material as THREE.MeshBasicMaterial).opacity=.85*(1-k)}}
/** Picking up coins or XP: the counter or bar gives a little bounce. */
function hudBump(sel: string,cls: string){const e=document.querySelector<HTMLElement>(sel);if(!e)return;e.classList.remove(cls);void e.offsetWidth;e.classList.add(cls)}
function xpPop(n: number){const b=document.querySelector<HTMLElement>('#hud .pb.me .bar:not(.hp)');if(!b)return;const r=b.getBoundingClientRect(),p=document.createElement('div');p.className='xpPop';p.textContent='+'+n+' XP';p.style.left=(r.right+6)+'px';p.style.top=(r.top-8)+'px';document.body.appendChild(p);setTimeout(()=>p.remove(),820)}
function orbTick(dt: number){const me=game.me;for(let i=orbs.length-1;i>=0;i--){const o=orbs[i],g=o.g;o.t+=dt;
  if(me&&o.t>.6&&game.mode==='play'){const dx=me.pos.x-g.position.x,dy=me.pos.y+1-g.position.y,dz=me.pos.z-g.position.z,d=Math.hypot(dx,dy,dz);if(d<TUNE.orbReach)o.pull=true;
   if(o.pull){const s=Math.min(d/dt,4+o.t*6);g.position.x+=dx/d*s*dt;g.position.y+=dy/d*s*dt;g.position.z+=dz/d*s*dt;if(d<.45){if(o.coin){game.P.coins=(game.P.coins||0)+1;store.set('th_player',game.P);const mo=$('#hud .money span');if(mo)mo.textContent=game.P.coins.toLocaleString();hudBump('#hud .money','bump');pickRing(0xffcf4a);sfx('tap',.8,1.6+Math.random()*.2)}else{gainXP(o.xp);hudBump('#hud .pb.me .bar:not(.hp)','xpb');pickRing(0x4a9bff);xpPop(o.xp);sfx('blip'+Math.min(5,(orbs.length%6)),.8)}scene.remove(g);orbs.splice(i,1)}continue}}
  if(o.coin)g.rotation.y+=dt*4;o.v.y-=14*dt;g.position.addScaledVector(o.v,dt);const gy=groundY(g.position.x,g.position.z)+.35+Math.sin(o.t*3+i)*.06;if(g.position.y<gy){g.position.y=gy;o.v.set(0,0,0)}
  if(o.t>90){scene.remove(g);orbs.splice(i,1)}}}

/* ---------- you ---------- */
/** Holding the sword (it's an item) draws it; putting it away sheathes it. */
export function drawSword(){const c=game.me!.c;if(c.swD||c.swim||game.indoor)return;if(c.act&&!SW[c.act.k])c.act=null;const k=BLADE[game.P.eq||'']?game.P.eq!:'sword';c.swD=true;c.wk=k;
 if(k==='dagger'){c.act=null;swordToHand(c,BLADE.dagger.scale);NET.fx(12,16)}/* a dagger is just there in your hand */
 else{startAct(c,'draw',()=>{swordToHand(c);if(k==='dual')sword2ToHand(c)});NET.fx(12,k==='dual'?12:1)}ME.out=0}
export function sheathe(instant?: boolean){const c=game.me&&game.me.c;if(!c||!c.swD)return;c.swD=false;if(instant||c.swim){c.act=null;swordToBack(c)}else startAct(c,'sheathe',()=>swordToBack(c));NET.fx(12,2)}
/** Out of energy: say so once, not on every tap. */
function exhaust(){const me=game.me;if(!me)return;const was=ME.tired;ME.tired=true;me.c.tired=1;if(!was&&performance.now()-(ME.exT||0)>1500){ME.exT=performance.now();pop('Exhausted!',me.pos.x,me.pos.y+2,me.pos.z,'tired')}}
/** The action button while holding the sword: swing. A door, seat or mailbox in reach wins, unless a fight is on. */
export function swordAction(hasTarget: boolean){const c=game.me&&game.me.c;if(ME.ko>0)return true;const eq=game.P.eq;if(!c||!c.sword||!(BLADE[eq||'']||eq==='bow'))return false;
 const near=foes.some(f=>fighting(f)&&f.pos.distanceTo(game.me!.pos)<8);if(hasTarget&&!near)return false;
 if(eq==='bow'){bowAction();return true}
 if(PRESS.on&&c.swD&&!ME.tired&&ME.stun<=0){ME.pend=true;ME.guarded=false;ME.hold=true;ME.holdAt=performance.now();return true}/* wait to see: a tap swings when you let go, a hold raises your guard (hamilton: holding must never swing) */
 swordAttack();return true}
/** Letting go of the action button: lowers a guard, or looses an arrow. */
export function actRelease(){PRESS.on=false;PRESS.id=null;ME.hold=false;if(ME.pend){ME.pend=false;if(!ME.guarded&&game.me&&game.me.c.swD&&ME.ko<=0)swordAttack()}if(ME.aiming)fireBow()}
function nearestFoe(R: number){const me=game.me!;let best: Foe|null=null,bs=1e9;for(const f of foes){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>R)continue;
  if(d<bs){bs=d;best=f}}return best}
/** Exhausted: no swings and no jumps until the energy is back (said once, when it happens; extra taps stay quiet). */
export function tooTired(){return !!(ME.tired&&game.me)}
export function swordAttack(){const me=game.me!,c=me.c;if(!c.swD){drawSword();return}
 if(airSlam())return;
 if(tooTired()||ME.stun>0)return;
 const a=c.act;if(a){const m=SW[a.k];/* a tap during a swing's follow-through cuts straight into the next swing (no waiting on the recovery) */
  const B=BLADE[c.wk||'sword'];if(!m||!a.k.startsWith(B.pre)||a.t<m.hit+.04){if(a.k==='draw'||a.k.startsWith(B.pre))me.comboQ=true;return}c.act=null}
 const B=BLADE[c.wk||'sword'],cost=enCost()*B.cost;
 if(ME.en<cost){exhaust();return}
 ME.en-=cost;ME.enT=0;if(ME.en<cost){exhaust()}
 const chain=performance.now()-(c.lastEnd||0)<420||(a&&a.k.startsWith(B.pre));const n=chain?ME.combo%3+1:1;ME.combo=n;
 const f=nearestFoe(5);/* lock on: face the nearest one in reach and dash in (forest walk, hamilton: always the nearest, from a little further) */
 if(f){const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);me.yaw=Math.atan2(dx,dz);c.g.rotation.y=me.yaw;const go=Math.min(2.6,Math.max(0,d-1.2));if(go>.05)ME.lunge={x:dx/d*go/.1,z:dz/d*go/.1,t:.1}}
 else ME.lunge={x:Math.sin(me.yaw)*5,z:Math.cos(me.yaw)*5,t:.05};
 if(isHost()){for(const o of foes)maybeDodge(o,me.pos.x,me.pos.z,me.yaw,tr('acc'))}else send({a:[+me.pos.x.toFixed(2),+me.pos.z.toFixed(2),+me.yaw.toFixed(2),tr('acc')]});/* whoever runs the strangers decides who dodges */
 startAct(c,B.pre+n,()=>strike(n));slashFx(c,n,'#eaf8ff');sfx('swish',1,rr(.08)*(1+n*.06)*(c.wk==='dagger'?1.2:1));NET.fx(12,B.fx+n);ME.out=0}
/** Your blade mid-swing (wound up, not yet past the hit). */
function mySwinging(){const a=game.me&&game.me.c.act;if(!a||!/^(sw|dw|dg)\d/.test(a.k))return false;const m=SW[a.k];return !!m&&a.t<m.hit+.12}
/** A stranger's blade mid-swing. */
function foeSwinging(f: Foe){const a=f.c.act;if(!a||!/^sw\d/.test(a.k))return false;const m=SW[a.k];return !!m&&a.t<m.hit+.02}
/** Swings that meet: a clang, sparks, both knocked back, no damage to anyone (hamilton). */
function clash(f: Foe){const me=game.me!;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d;
 f.c.act=null;me.c.act=null;me.comboQ=false;ME.lunge=null;ME.kb={x:-ux*7,z:-uz*7};f.kb={x:ux*7,z:uz*7};f.cd=Math.max(f.cd,.6);
 V.set((me.pos.x+f.pos.x)/2,me.pos.y+1.2,(me.pos.z+f.pos.z)/2);for(let i=0;i<10;i++)spark(V);pop('Clash!',V.x,V.y+.9,V.z,'tired',.8);
 sfx('whack',1,2.1);view.camShake=Math.max(view.camShake,.15);combat.hitstop=Math.max(combat.hitstop,.08)}
function strike(n: number){const me=game.me;if(!me)return;const R=n===3?2.5:2.3,arc=n===3?.8:1.35;let hit=0,crit=false;
 for(const f of foes){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>R||Math.abs(ang(Math.atan2(dx,dz)-me.yaw))>arc)continue;
  if(foeSwinging(f)&&Math.abs(ang(Math.atan2(-dx,-dz)-f.yaw))<1.3){clash(f);return}/* it was swinging at you too */
  const ux=dx/(d||1),uz=dz/(d||1),B=BLADE[me.c.wk||'sword'],r=landHit(f,B.dmg[n]*(me.c.wk==='dual'&&n===3?1.6:1),ux,uz,n===3,TUNE.sneakX);
  if(r<0){ME.kb={x:-ux*5,z:-uz*5};ME.lunge=null;hit=-99;continue}if(!r)continue;if(r>1)crit=true;hit++;
  if(hit===1){ME.kb={x:-dx/(d||1)*3.2,z:-dz/(d||1)*3.2};ME.lunge=null}}/* the blow bounces you back a little */
 popBirds(me.pos.x+Math.sin(me.yaw)*1.3,me.pos.y+.8,me.pos.z+Math.cos(me.yaw)*1.3,1.7);/* birds pop like bubbles */
 if(hit<0)return;if(!hit){let bt: any=null,bd=2.4;for(const t of game.trees){const tx=t.x-me.pos.x,tz=t.z-me.pos.z,td=Math.hypot(tx,tz);if(td<bd&&Math.abs(ang(Math.atan2(tx,tz)-me.yaw))<1.2){bd=td;bt=t}}if(bt){hitTree(bt);sfx('whack',.6,1.3)}}/* the blade knocks trees too (fruit falls) */
 if(hit){combat.hitstop=crit?.12:n===3?.09:.075;view.camShake=Math.max(view.camShake,crit?.22:n===3?.16:.1);sfx('whack',1,rr(.06)*(crit?.85:1));if(crit)flash('crit')}}/* freeze a few frames, a small shake, a sharp whack */

/** Your blow (or arrow) reaching a stranger. 0: it dodged; -1: it blocked; 1: a hit; 2: a sneak attack or critical hit. */
function landHit(f: Foe,base: number,ux: number,uz: number,heavy: boolean,sneakX: number,ranged=false){
 if(f.dodge>0){pop('Miss',f.pos.x,f.pos.y+2,f.pos.z,'tired',.6);return 0}/* dodged it */
 if(f.block>0){blockFx(f,ux,uz);return -1}/* guard up: bounced off */
 const behind=Math.abs(ang(Math.atan2(-ux,-uz)-f.yaw))>Math.PI*.55,sneak=!fighting(f)&&behind;/* you're outside what it can see, and it hasn't noticed you */
 let dmg=Math.round(base)+TUNE.str*tr('str')+Math.floor(Math.random()*4),kind=0;if(sneak){dmg=Math.round(dmg*sneakX);kind=1}
 else if(Math.random()<Math.min(TUNE.critMax,TUNE.accCrit*tr('acc'))){dmg=Math.round(dmg*TUNE.critX);kind=2}/* ACCURACY: a critical hit */
 hurtFx(f,dmg,ux,uz,kind);
 if(isHost())hurtApply(f,dmg,ux,uz,heavy,myId(),ranged);else{send({h:[f.i,dmg,+ux.toFixed(2),+uz.toFixed(2),heavy?1:0,ranged?1:0]});f.c.act=null;startAct(f.c,'hurt');f.kb={x:ux*7,z:uz*7}}
 return kind?2:1}

/* ---------- air slam (forest walk, hamilton): attack in the air to dive down onto the ground ---------- */
/** Extra damage a slam does over a finisher, by weapon: the lighter the blade, the more the fall adds. */
const SLAM={sword:1.4,dual:1.5,dagger:1.9} as Record<string,number>,SLAM_R=2.6;
/** In the air with a blade out: dive. True if it started one. */
function airSlam(){const me=game.me!,c=me.c;if(!(me.jy>.5)||me.slam||tooTired()||ME.stun>0)return false;
 const B=BLADE[c.wk||'sword'],cost=enCost()*B.cost*1.4;if(ME.en<cost){exhaust();return true}ME.en-=cost;ME.enT=0;
 const f=nearestFoe(4.5);if(f){me.yaw=Math.atan2(f.pos.x-me.pos.x,f.pos.z-me.pos.z);c.g.rotation.y=me.yaw;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz),go=Math.max(0,d-.8);if(go>.05)ME.lunge={x:dx/d*go/.18,z:dz/d*go/.18,t:.18}}/* homes in on the nearest one */
 me.slam={k:c.wk||'sword'};me.vy=Math.min(me.vy,-22);me.dbl=true;c.act=null;c.jst=null;startAct(c,B.pre+'3');sfx('swish',1,.8);return true}
/** Landing a slam: everyone close by takes a heavy hit and is knocked back; the ground shakes. */
export function slamLand(){const me=game.me!,c=me.c,k=me.slam?me.slam.k:'sword';me.slam=null;const B=BLADE[k]||BLADE.sword;
 view.camShake=Math.max(view.camShake,.32);combat.hitstop=Math.max(combat.hitstop,.07);slashFx(c,3,'#fff4c2');
 for(let i=0;i<10;i++){const a=i/10*Math.PI*2;puff(me.pos.x+Math.cos(a)*1.1,me.pos.z+Math.sin(a)*1.1,'#e9dcc0',2)}popBirds(me.pos.x,me.pos.y+.6,me.pos.z,SLAM_R);
 for(const f of foes){if(f.st==='dead')continue;const dx=f.pos.x-me.pos.x,dz=f.pos.z-me.pos.z,d=Math.hypot(dx,dz);if(d>SLAM_R)continue;
  const ux=dx/(d||1),uz=dz/(d||1);landHit(f,B.dmg[3]*(SLAM[k]||1.4)*(1-.25*d/SLAM_R),ux,uz,true,TUNE.sneakX)}}

/* ---------- the bow ---------- */
const bowCost=()=>TUNE.bowCost*Math.max(.5,1-TUNE.dexCost*tr('dex'));
const xhair=()=>{let e=$('#xhair');if(!e){e=document.createElement('div');e.id='xhair';e.className='hide';e.innerHTML='<i></i><i></i><i></i><i></i><b></b>';$('#app').appendChild(e)}return e};
/** The action button with the bow: hold to aim (a low camera over your shoulder and a crosshair), let go to shoot. */
function bowAction(){const me=game.me!;if(ME.aiming||tooTired()||ME.stun>0)return;
 if(ME.en<bowCost()){exhaust();return}
 if(!PRESS.on){shoot(.6,me.yaw,.03,null);return}/* tapped a button rather than held: a quick shot straight ahead */
 ME.aiming=true;ME.bowT=0;ME.lowOn=true;ME.lowWalk=0;if(view.low<.5)view.aimYaw=me.yaw;xhair().classList.remove('on','hit');view.aimPitch=.03;xhair().classList.remove('hide');NET.fx(12,20)}
function fireBow(){const me=game.me;ME.aiming=false;if(!me)return;const u=Math.min(1,ME.bowT/TUNE.bowDraw);
 if(u<.25){me.c.rbow=undefined;NET.fx(12,22);return}/* let go before drawing: no shot */
 const tgt=aimPoint().p.clone();view.camShake=Math.max(view.camShake,.06);shoot(u,view.aimYaw,view.aimPitch,tgt)}
/** Where the crosshair points: the first stranger along it (with a little help: a near miss counts), else the ground, else far off. */
const AO=new THREE.Vector3(),AD=new THREE.Vector3(),AT=new THREE.Vector3(),AQ2=new THREE.Vector3();
function aimPoint(): {p:THREE.Vector3;f:Foe|null}{cam.getWorldPosition(AO);cam.getWorldDirection(AD);let best: Foe|null=null,bt=60;
 for(const f of foes){if(f.st==='dead')continue;AT.set(f.pos.x-AO.x,f.pos.y+.95-AO.y,f.pos.z-AO.z);const t=AT.dot(AD);if(t<1||t>bt)continue;const off=Math.sqrt(Math.max(0,AT.lengthSq()-t*t));if(off<.75||off/t<.05){bt=t;best=f}}
 if(best){AT.set(best.pos.x,best.pos.y+.95,best.pos.z);return{p:AT,f:best}}
 {/* aim assist (40%, hamilton): a shot close to a stranger is pulled 40% of the way onto it */let nb: Foe|null=null,na=.2,nt=0;
  for(const f of foes){if(f.st==='dead')continue;AT.set(f.pos.x-AO.x,f.pos.y+.95-AO.y,f.pos.z-AO.z);const t=AT.dot(AD);if(t<1||t>45)continue;const a=Math.sqrt(Math.max(0,AT.lengthSq()-t*t))/t;if(a<na){na=a;nb=f;nt=t}}
  if(nb){AT.copy(AO).addScaledVector(AD,nt).lerp(AQ2.set(nb.pos.x,nb.pos.y+.95,nb.pos.z),TUNE.aimAssist);return{p:AT,f:null}}}
 for(let t=2;t<45;t+=.5){AT.copy(AO).addScaledVector(AD,t);if(AT.y<groundY(AT.x,AT.z))return{p:AT,f:null}}
 return{p:AT.copy(AO).addScaledVector(AD,45),f:null}}
interface Arrow{g:THREE.Group;v:THREE.Vector3;t:number;mine:boolean;dmg:number;stuck:boolean;rolled:Set<number>}
const arrows: Arrow[]=[];
function shoot(u: number,yaw: number,pitch: number,tgt: THREE.Vector3|null){const me=game.me!;const cost=bowCost();ME.en-=cost;ME.enT=0;if(ME.en<cost){exhaust()}
 const fx=Math.sin(yaw),fz=Math.cos(yaw),p=new THREE.Vector3(me.pos.x+fx*.45,me.pos.y+1.45,me.pos.z+fz*.45);if(me.c.held&&me.c.heldK==='bow'){me.c.held.getWorldPosition(p);p.addScaledVector(new THREE.Vector3(fx,0,fz),.25)}/* off the bow itself */
 const spd=TUNE.arrowSpeed*(.7+.3*u);let d;if(tgt){const T=tgt.clone(),tt=T.distanceTo(p)/spd;T.y+=.5*ARROW_G*tt*tt;d=T.sub(p).normalize()}else d=new THREE.Vector3(fx*Math.cos(pitch),Math.sin(pitch),fz*Math.cos(pitch));/* aimed a touch high, so the drop lands it on the crosshair */
 const[lo,hi]=TUNE.bowDmg;spawnArrow(p,d.multiplyScalar(spd),true,lo+(hi-lo)*u);
 me.c.bowU=0;sfx('swish',1,1.35);NET.fx(12,200+Math.round(clamp(Math.asin(clamp(d.y/d.length(),-1,1)),-.6,.6)*100));ME.out=0}
const ARROW_G=5;
function spawnArrow(p: THREE.Vector3,v: THREE.Vector3,mine: boolean,dmg: number){const g=new THREE.Group(),m=arrowMesh();m.scale.setScalar(1.3);g.add(m);g.position.copy(p);scene.add(g);arrows.push({g,v,t:0,mine,dmg,stuck:false,rolled:new Set()})}
const AP=new THREE.Vector3(),AQ=new THREE.Vector3();
function arrowTick(dt: number){for(let i=arrows.length-1;i>=0;i--){const a=arrows[i],g=a.g;a.t+=dt;
  if(a.stuck){if(a.t>6){scene.remove(g);arrows.splice(i,1)}continue}
  AP.copy(g.position);a.v.y-=ARROW_G*dt;if(a.t<.5&&a.t%.05<dt)spark(g.position);/* a short sparkle trail you can follow */g.position.addScaledVector(a.v,dt);AQ.copy(g.position).add(a.v);g.lookAt(AQ);
  const host=isHost();let done=false;
  if(!a.mine&&game.me&&ME.ko<=0){const me=game.me,cx=me.pos.x,cy=me.pos.y+1,cz=me.pos.z,sx=g.position.x-AP.x,sy=g.position.y-AP.y,sz=g.position.z-AP.z,L2=sx*sx+sy*sy+sz*sz||1,tt=clamp(((cx-AP.x)*sx+(cy-AP.y)*sy+(cz-AP.z)*sz)/L2,0,1);
   if(Math.hypot(AP.x+sx*tt-cx,(AP.y+sy*tt-cy)*.6,AP.z+sz*tt-cz)<.5){const s=Math.hypot(a.v.x,a.v.z)||1;hurtMe(a.dmg,a.v.x/s,a.v.z/s);done=true}}/* a stranger's arrow finds you */
  if(a.mine)for(const f of foes){if(f.st==='dead')continue;const cx=f.pos.x,cy=f.pos.y+1,cz=f.pos.z;
   /* closest point of this frame's flight to its middle */const sx=g.position.x-AP.x,sy=g.position.y-AP.y,sz=g.position.z-AP.z,L2=sx*sx+sy*sy+sz*sz||1,tt=clamp(((cx-AP.x)*sx+(cy-AP.y)*sy+(cz-AP.z)*sz)/L2,0,1);
   const qx=AP.x+sx*tt-cx,qy=AP.y+sy*tt-cy,qz=AP.z+sz*tt-cz,dd=Math.hypot(qx,qy*.6,qz);
   if(host&&!a.rolled.has(f.i)&&fighting(f)&&dd<4){a.rolled.add(f.i);const odds=TUNE.dodgeOdds*.7*(f.hp<TUNE.foeHP*TUNE.lowHP?TUNE.lowDodge:1);if(f.dcd<=0&&f.stun<=0&&f.jy<=0&&Math.random()<odds){const s=Math.hypot(a.v.x,a.v.z)||1;dodgeOut(f,-a.v.z/s*(Math.random()<.5?1:-1),a.v.x/s)}}/* it sees the arrow coming */
   if(dd<.55){if(a.mine){const s=Math.hypot(a.v.x,a.v.z)||1;const r=landHit(f,a.dmg,a.v.x/s,a.v.z/s,false,2,true);if(r===0)continue;if(r>0){combat.hitstop=.05;sfx('whack',.9,1.2);const x=xhair();x.classList.remove('hit');void x.offsetWidth;x.classList.add('hit')}}done=true;break}}
  if(!done&&a.mine&&popBirds(g.position.x,g.position.y,g.position.z,.6))done=true;
  const gy=groundY(g.position.x,g.position.z);if(!done&&g.position.y<gy+.05){g.position.y=gy+.05;a.stuck=true;a.t=0;continue}
  if(!done)for(const t of game.trees){if(Math.hypot(t.x-g.position.x,t.z-g.position.z)<.4&&g.position.y<gy+4){a.stuck=true;a.t=0;if(a.mine)hitTree(t);break}}
  if(done||a.t>4){scene.remove(g);arrows.splice(i,1)}}}
/** The bow, each frame: drawing it, aiming with the stick or keys (or the mouse), and the low camera easing back up after you've walked a while. */
function bowTick(dt: number){const me=game.me;if(!me)return;const c=me.c;
 if(ME.aiming&&(game.P.eq!=='bow'||ME.ko>0||c.swim||game.indoor)){ME.aiming=false;xhair().classList.add('hide');NET.fx(12,22)}
 if(ME.aiming){ME.bowT+=dt;c.bowU=Math.min(1,ME.bowT/TUNE.bowDraw);me.yaw=view.aimYaw;c.g.rotation.y=me.yaw}else if(c.heldK==='bow')c.bowU=Math.max(0,(c.bowU||0)-dt*5);
 view.aim=clamp(view.aim+(ME.aiming?dt/.22:-dt/.4),0,1);/* a quick, smooth draw in; eased back out */
 if(ME.aiming){ME.lowOn=true;const t=aimPoint();xhair().classList.toggle('on',!!t.f)}
 else if(ME.lowOn&&Math.hypot(me.wx||0,me.wz||0)>1)ME.lowOn=false;/* once you walk off, the camera glides home */
 if(game.indoor||ME.ko>0)ME.lowOn=false;
 view.low=clamp(view.low+(ME.lowOn?dt/.3:-dt/3),0,1);/* up to the shoulder in 0.3 s; home again over 3 s (hamilton) */
 const xh=xhair();xh.classList.toggle('hide',!(ME.aiming||view.aim>.35));
 if(!ME.aiming)view.aimPitch+=(0-view.aimPitch)*Math.min(1,dt*1.5)}
/** While aiming, the arrow keys turn and tilt the bow (the stick and WASD still walk). True while aiming. */
export function aimSteer(dt: number,mx: number,mz: number){if(!ME.aiming)return false;const s=(game.P.set&&+game.P.set.aim)||1,k=s*(game.touchMode?.7:1);
 view.aimYaw-=mx*dt*1.5*k;view.aimPitch=clamp(view.aimPitch-mz*dt*.9*k,-.45,.6);return true}
addEventListener('pointermove',e=>{if(!ME.aiming||e.pointerType==='mouse'||e.pointerId!==PRESS.id)return;const s=(game.P.set&&+game.P.set.aim)||1,dx=e.clientX-PRESS.x,dy=e.clientY-PRESS.y;PRESS.x=e.clientX;PRESS.y=e.clientY;
 view.aimYaw-=dx*.0055*s;view.aimPitch=clamp(view.aimPitch-dy*.0045*s,-.45,.6)});/* phones: drag the finger that's holding the bow to aim */
addEventListener('pointermove',e=>{if(!ME.aiming||e.pointerType!=='mouse')return;const s=(game.P.set&&+game.P.set.aim)||1;view.aimYaw-=e.movementX*.0035*s;view.aimPitch=clamp(view.aimPitch-e.movementY*.003*s,-.45,.6)});
/** Arrows from other players' bows: just for show (their own screen counts the hits). */
function netArrow(c: any,pitch: number){const y=c.g.rotation.y,fx=Math.sin(y),fz=Math.cos(y),p=c.g.position;spawnArrow(new THREE.Vector3(p.x+fx*.45,p.y+1.45,p.z+fz*.45),new THREE.Vector3(fx*Math.cos(pitch),Math.sin(pitch),fz*Math.cos(pitch)).multiplyScalar(TUNE.arrowSpeed),false,0)}

/** A blow that lands on a raised guard: sparks, a clang, no damage. */
function blockFx(f: Foe,ux: number,uz: number){const c=f.c;if(c.sword&&c.sword.userData.tip){c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<6;i++)spark(V)}
 pop('Blocked',f.pos.x,f.pos.y+2.1,f.pos.z,'tired',.7);sfx('whack',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),1.9);view.camShake=Math.max(view.camShake,.08);combat.hitstop=Math.max(combat.hitstop,.05);f.kb={x:ux*2,z:uz*2}}

/** You take a hit. */
function hurtMe(dmg: number,ux: number,uz: number){const me=game.me!,c=me.c;
 if(ME.guard){/* the bubble covers you all round */c.guardHit=.35;/* taken on your guard: no damage, a little energy */ME.en-=TUNE.guardHit;ME.enT=0;ME.kb={x:ux*3,z:uz*3};
  if(c.sword&&c.sword.userData.tip){c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<6;i++)spark(V)}pop('Blocked',me.pos.x,me.pos.y+2.1,me.pos.z,'tired',.7);sfx('whack',.9,1.9);view.camShake=Math.max(view.camShake,.1);combat.hitstop=.05;
  if(ME.en<=0){ME.en=0;ME.tired=true;c.tired=1;ME.hold=false;pop('Guard broken!',me.pos.x,me.pos.y+2.5,me.pos.z,'tired')}return}
 setHP((game.P.hp??hpMax())-dmg);ME.out=0;ME.kb={x:ux*6,z:uz*6};ME.lunge=null;
 pop('-'+dmg,me.pos.x,me.pos.y+1.9,me.pos.z,'hurt');blast(me.pos.x,me.pos.y+1,me.pos.z,ux,uz,[game.P.app.topC||'#ff5d6c',game.P.app.skin||'#f6c9a0'],10);flash('hurt');view.camShake=Math.max(view.camShake,.2);combat.hitstop=.07;sfx('whack',.9,.8);sfx('hurt',.8,rr(.05));
 if((game.P.hp??0)<=0){knockOut();return}c.act=null;startAct(c,'hurt');ME.stun=TUNE.hurtStun;me.comboQ=false;NET.fx(12,6)}/* reeling: a beat before you can hit back */
function knockOut(){const me=game.me!,c=me.c;ME.ko=2.6;dropSoul();clearBagDrag();sheathe(true);c.act=null;c.emote={k:'ko',t:0};toast('You were knocked out!');NET.fx(12,7);if(isHost())for(const f of foes)if(fighting(f)&&f.who===myId())giveUp(f)}
/* ---------- your lost XP: knocked out, the XP you'd built toward your next level drops as one big blue orb holding half of it; get back to it before you're knocked out again, or it's gone (hamilton) ---------- */
let soul: {g:THREE.Group;xp:number;t:number;x:number;y:number;z:number}|null=null;
const SOUL_G=new THREE.SphereGeometry(.3,20,14);
function clearSoul(){if(soul){scene.remove(soul.g);soul=null}}
function dropSoul(){const me=game.me!;if(soul){clearSoul();toast('Your lost XP orb faded away')}const xp=Math.floor((game.P.xp||0)/2);if((game.P.xp||0)>0){game.P.xp=0;store.set('th_player',game.P);renderMyBars()}if(xp<=0)return;
 const g=new THREE.Group(),core=new THREE.Mesh(SOUL_G,ORB_M),glow=new THREE.Mesh(SOUL_G,GLOW_M);glow.scale.setScalar(1.8);g.add(core,glow);const y=groundY(me.pos.x,me.pos.z)+1;g.position.set(me.pos.x,y,me.pos.z);scene.add(g);
 soul={g,xp,t:0,x:me.pos.x,y,z:me.pos.z}}
function soulTick(dt: number){if(!soul)return;const s=soul,me=game.me;s.t+=dt;s.g.position.y=s.y+Math.sin(s.t*2.2)*.12;s.g.rotation.y+=dt;const k=1+Math.sin(s.t*4)*.06;s.g.children[1].scale.setScalar(1.8*k);
 if(Math.random()<dt*6){V.set(s.x+(Math.random()-.5)*.6,s.g.position.y+(Math.random()-.5)*.6,s.z+(Math.random()-.5)*.6);addPart(V.x,V.y,V.z,0,.6,0,.6,0x7cc0ff,.8,true)}
 if(me&&ME.ko<=0&&game.mode==='play'&&Math.hypot(me.pos.x-s.x,me.pos.z-s.z)<1.3){const n=s.xp;clearSoul();gainXP(n);pickRing(0x4a9bff);xpPop(n);pop('+'+n+' XP',me.pos.x,me.pos.y+2.2,me.pos.z,'alert',.9);sfx('blip5',1)}}
/** Holds you still while you're knocked out; true while it lasts. Called by the player update. */
export function koHold(dt: number){if(ME.ko<=0||!game.me)return false;const me=game.me;ME.ko-=dt;me.c.g.position.copy(me.pos);animChar(me.c,dt,false,0);
 if(ME.ko<=0){me.c.emote=null;toSpawn();me.c.g.position.copy(me.pos);me.c.g.rotation.y=me.yaw;setHP(hpMax());/* you wake up rested */ME.en=TUNE.enMax;ME.tired=false;me.c.tired=0;puff(me.pos.x,me.pos.z,'#fff4dc',14)}return true}
/** Your movement speed while fighting: rooted mid-swing, slow when exhausted. */
export function moveScale(){const c=game.me&&game.me.c;if(!c)return 1;return (c.act&&SW[c.act.k]&&/^(sw|dw|dg)/.test(c.act.k)?.15:1)*(ME.tired?.55:1)*(ME.stun>0?.1:1)*(ME.guard?.35:1)*(ME.aiming?.5:1)}

/* ---------- strangers ---------- */
function makeFoe(x: number,z: number,r: ()=>number,i: number,kind: Kind='sword'): Foe{const K=KIND[kind],app: any={...randomApp(r),sword:kind!=='bow',dual:kind==='dual',brows:'mad'},c=buildChar(app,'');/* they look cross */
 if(kind==='bow')setHeld(c,'bow');/* the bow's always in hand, so you can tell from afar */
 /* a red scarf marks them out from friends (their real look comes later) */
 const sc=mesh(new THREE.TorusGeometry(.13,.05,8,18),tm(K.col));sc.rotation.x=Math.PI/2;sc.position.y=.8;c.lower.add(sc);
 const tail=mesh(new THREE.BoxGeometry(.08,.2,.03),tm(K.col));tail.position.set(.06,.7,-.2);tail.rotation.set(.3,0,.25);c.lower.add(tail);addOutline(sc);addOutline(tail);
 scene.add(c.g);const bar=document.createElement('div');bar.className='fhp hide';bar.innerHTML='<b></b>';$('#app').appendChild(bar);
 const y=r()*Math.PI*2;return{kind,c,pos:new THREE.Vector3(x,groundY(x,z),z),yaw:y,home:{x,z},hp:TUNE.foeHP,st:'idle',t:0,wait:1+r()*3,tgt:null,sus:0,q:false,cd:1,stun:0,kb:{x:0,z:0},lost:0,side:r()<.5?-1:1,bar,glint:false,fl:0,plan:[],chain:0,dodge:0,dcd:0,jy:0,vy:0,i,who:null,cols:[app.topC,app.botC,app.skin,app.hairC,app.shoeC],
  pers:{spd:(.88+r()*.3)*K.spd,agg:.5+r()*.7,flank:(r()<.5?-1:1)*(.25+r()*.5)},vel:{x:0,z:0},dash:0,hits:[],block:0}}/* each one a bit different: quicker, pushier, comes at you from its own side */
export function clearFoes(){clearSoul();for(const f of foes){scene.remove(f.c.g);f.bar.remove()}foes.length=0;campOf=null;for(const b of bits)scene.remove(b.m);bits.length=0;for(const o of orbs)scene.remove(o.g);orbs.length=0}
/** A camp of three in a quiet spot away from where you arrive, the same spot every visit (seeded by the island's code). */
/** forest walk: a camp of three in each of the quieter clearings (never the meadow you start in), the same spots every visit. */
function spawnCamp(code: string){clearFoes();campOf=code;const r=mulberry(hash(code+':camp'));
 for(const cl of forest.clearings.slice(1,4)){let cx=0,cz=0;
  for(let k=0;k<40;k++){const a=r()*Math.PI*2,d=r()*cl.r*.45,x=cl.x+Math.cos(a)*d,z=cl.z+Math.sin(a)*d;if(!walkable(x,z))continue;cx=x;cz=z;break}
  if(!cx&&!cz)continue;const ks: Kind[]=['sword','dual','dagger','bow'];for(let i=ks.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[ks[i],ks[j]]=[ks[j],ks[i]]}/* three of the four kinds in each camp */
  for(let i=0;i<3;i++){const a=i*2.1+r(),x=cx+Math.cos(a)*1.8,z=cz+Math.sin(a)*1.8;foes.push(makeFoe(x,z,r,foes.length,ks[i]))}}}
function engage(f: Foe,who: string|null,quick=false){if(fighting(f)||f.st==='dead')return;f.st='alert';f.t=quick?.15:.4;f.sus=1;f.who=who;ev('al',f)}
function giveUp(f: Foe){if(f.st==='dead')return;f.st='return';f.tgt={...f.home};f.lost=0;f.sus=0;f.who=null;ev('gu',f)}
/** What a hit looks and sounds like on a stranger (every screen shows it). */
/** kind: 0 a plain hit, 1 a sneak attack, 2 a critical hit */
function hurtFx(f: Foe,dmg: number,ux: number,uz: number,kind: number){const crit=kind>0;
 pop(String(dmg),f.pos.x,f.pos.y+1.9,f.pos.z,crit?'dmg crit':'dmg');if(crit)pop(kind===1?'Sneak attack!':'Critical!',f.pos.x,f.pos.y+2.4,f.pos.z,'sneak',1.1);
 blast(f.pos.x,f.pos.y+1,f.pos.z,ux,uz,f.cols,crit?22:14);flashWhite(f)}
/** The hit itself, on the screen that runs the strangers: damage, knock-back, stun, and the fight starting. */
function hurtApply(f: Foe,dmg: number,ux: number,uz: number,heavy: boolean,by: string,ranged=false){if(f.st==='dead')return;
 if(f.block>0){ev('bk',f,[+ux.toFixed(2),+uz.toFixed(2)],by);return}/* guard up: the blade bounces off */
 const crit=!fighting(f)&&dmg>TUNE.dmg[3]+3;f.hp-=dmg;const now=game.T;f.hits=f.hits.filter(t=>now-t<TUNE.blockWin);f.hits.push(now);
 f.kb={x:ux*(heavy?9:7),z:uz*(heavy?9:7)};/* shoved back; it comes right back at you */
 if(f.hp<=0){f.st='dead';f.t=0;f.c.act=null;f.kb={x:0,z:0};ev('po',f,[+ux.toFixed(2),+uz.toFixed(2)],by);if(Math.random()<TUNE.dropOdds)dropWeapon(f);return}
 ev('hu',f,[dmg,+ux.toFixed(2),+uz.toFixed(2),crit?1:0],by);f.stun=heavy?.55:.36;f.cd=Math.max(f.cd,.45);f.glint=false;f.chain=0;
 /* hit again and again: next time it gets its guard up (once the stagger wears off) */
 if(fighting(f)&&f.kind!=='bow'&&f.hits.length>=TUNE.blockHits&&Math.random()<TUNE.blockOdds){f.hits=[];f.block=-1}
 if(ranged&&!fighting(f)){/* an arrow out of nowhere: it can't tell where you are yet, so it (and its friends) look around first (hamilton) */
  for(const o of foes)if((o===f||o.pos.distanceTo(f.pos)<TUNE.hear)&&!fighting(o)&&o.st!=='dead')startSearch(o,by,o===f?ux:0,o===f?uz:0);return}
 if(!fighting(f))engage(f,by,true);for(const o of foes)if(o!==f&&!fighting(o)&&o.st!=='dead'&&o.pos.distanceTo(f.pos)<TUNE.hear)engage(o,by,true)}
/** Hit by an arrow it never saw coming: searching for a few seconds (more hits shorten it) before it finds the archer. */
function startSearch(f: Foe,by: string,ux: number,uz: number){const was=f.search||0;f.search=was>0?Math.max(.6,was-1.2):TUNE.searchFor+Math.random()*1.5;f.sWho=by;f.sus=.5;
 if(!was)ev('sq',f);if(ux||uz){const x=f.pos.x-ux*3,z=f.pos.z-uz*3;if(walkable(x,z)&&!isSwim(x,z))f.tgt={x,z}}}/* the others nearby jump straight in */
/** You start a swing: a stranger squared up to you may dodge it, hopping back (with a flip) or jumping straight up. */
function maybeDodge(f: Foe,ax: number,az: number,ayaw: number,acc=0){if(f.st!=='fight'||f.stun>0||f.dcd>0||f.jy>0)return;const c=f.c;if(c.act&&SW[c.act.k]&&c.act.t>=SW[c.act.k].hit-.05)return;/* too late: already swinging */
 const dx=f.pos.x-ax,dz=f.pos.z-az,d=Math.hypot(dx,dz);if(d>2.9||Math.abs(ang(Math.atan2(dx,dz)-ayaw))>1.2||Math.random()>Math.min(.85,TUNE.dodgeOdds*(f.hp<TUNE.foeHP*TUNE.lowHP?TUNE.lowDodge:1))*Math.max(.3,1-TUNE.accDodge*acc))return;dodgeOut(f,dx/(d||1),dz/(d||1))}
/** A beaten stranger's weapon, left on the ground for a while for anyone to pick up (forest walk, hamilton). */
function dropWeapon(f: Foe){const x=Math.round((f.pos.x+(Math.random()-.5)*.8)*100)/100,z=Math.round((f.pos.z+(Math.random()-.5)*.8)*100)/100;
 const d=addDrop({id:'fd_'+Date.now().toString(36)+f.i,k:f.kind,x,z,age:DROP_LIFE-TUNE.dropLife*1000});if(d)pop(INAME[f.kind]||'Weapon',x,f.pos.y+1.4,z,'alert',.9)}
function dodgeOut(f: Foe,ux: number,uz: number){f.chain=0;f.dcd=(1.3+Math.random()*1.2)*(f.hp<TUNE.foeHP*TUNE.lowHP?.45:1);f.cd=Math.min(f.cd,.3);ev('dg',f,[Math.random()<.6?1:0,+ux.toFixed(2),+uz.toFixed(2)])}
function foeSwing(f: Foe,k: string){ev('sw',f,[kindSwing(f,k)])}

/* ---------- what strangers do, on every screen: the one running them sends each as it happens ---------- */
const ST=['idle','alert','draw','fight','return','dead'] as const;
/** Do it here and tell everyone else. */
function ev(k: string,f: Foe,a: any[]=[],by: string=''){applyEv(k,f,a,by);send({e:[k,f.i,a,by]})}
function applyEv(k: string,f: Foe,a: any[],by: string){const c=f.c;
 if(k==='al'){f.st='alert';pop('!',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.8)}
 else if(k==='sq'){pop('?',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.9)}/* hit from nowhere: where did that come from? */
 else if(k==='dr'){f.st='draw';if(f.kind==='bow'){c.swD=true;return}c.swD=true;if(f.kind==='dagger'){foeArm(f);return}startAct(c,'draw',()=>foeArm(f))}
 else if(k==='gu'){f.st='return';c.rbow=0;f.bowT=0;if(f.kind==='bow'){c.swD=false}else if(c.swD){c.swD=false;c.act=null;startAct(c,'sheathe',()=>swordToBack(c))}}
 else if(k==='sw'){const sk=String(a[0]);if(!SW[sk])return;if(!c.swIn)foeArm(f);f.glint=false;startAct(c,sk,()=>{foeStrike(f);slashFx(c,sk.endsWith('1')?1:2,'#ff8a8a');sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),rr(.08))})}
 else if(k==='dg'){const back=!!a[0];c.act=null;f.vy=back?5:8.5;f.jy=.001;c.air=0;c.jst=back?'flip':'kick';f.kb={x:a[1]*(back?9:2),z:a[2]*(back?9:2)};f.dodge=.34;sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),rr(.1)*.8)}
 else if(k==='ar'){c.rbow=0;f.bowT=0;const v=new THREE.Vector3(a[0],a[1],a[2]),p=new THREE.Vector3(f.pos.x+Math.sin(f.yaw)*.45,f.pos.y+1.45,f.pos.z+Math.cos(f.yaw)*.45);if(c.held&&c.heldK==='bow'){c.held.getWorldPosition(p)}spawnArrow(p,v,false,a[3]);sfx('swish',Math.max(.3,sfxVol(f.pos.x,f.pos.z)),1.3)}/* a stranger's arrow */
 else if(k==='bg'){f.block=TUNE.blockFor;c.act=null;if(!c.swIn)foeArm(f);startAct(c,'eblk')}
 else if(k==='bk'){blockFx(f,a[0],a[1]);if(by===myId()){ME.kb={x:-a[0]*5,z:-a[1]*5};ME.lunge=null}}
 else if(k==='hu'){if(by!==myId())hurtFx(f,a[0],a[1],a[2],a[3]|0);c.act=null;startAct(c,'hurt');f.kb={x:a[1]*7,z:a[2]*7}}
 else if(k==='po'){if(by!==myId())hurtFx(f,0,a[0],a[1],0);f.st='dead';f.t=0;c.act=null;f.bar.classList.add('hide');popFoe(f,a[0],a[1]);if(by===myId()){spawnOrbs(f.pos.x,f.pos.y+1,f.pos.z,Math.round(TUNE.xpKill*(1+TUNE.luckXP*tr('luck'))));const[lo,hi]=TUNE.coins;spawnCoins(f.pos.x,f.pos.y+1,f.pos.z,lo+Math.floor(Math.random()*(hi-lo+1)))}}/* XP only for whoever finished it */
 else if(k==='rs'){f.fy=undefined;f.stam=1;f.winded=0;f.st='idle';f.block=0;f.hits=[];f.hp=TUNE.foeHP;f.pos.set(f.home.x,groundY(f.home.x,f.home.z),f.home.z);f.nx=f.home.x;f.nz=f.home.z;c.emote=null;c.act=null;c.swD=false;c.rbow=0;f.bowT=0;swordToBack(c);c.g.visible=true;f.sus=0;f.q=false;f.search=0;f.plan=[];f.chain=0;f.jy=f.vy=0;c.air=-1;puff(f.pos.x,f.pos.z,f.cols[0],10)}}
/** A message about the strangers from another player. */
export function onFoeMsg(m: any){const host=isHost();
 if(m.e&&!host){const[k,i,a,by]=m.e,f=foes[i|0];if(f)applyEv(String(k),f,Array.isArray(a)?a:[],String(by||''))}
 else if(m.s&&!host){m.s.forEach((q: number[],i: number)=>{const f=foes[i];if(!f||!Array.isArray(q))return;f.nx=q[0]/100;f.nz=q[1]/100;f.nyaw=q[2]/100;f.hp=q[3];const st=ST[q[4]]||'idle';
   if(st==='dead'&&f.st!=='dead'){f.st='dead';f.c.g.visible=false}else if(st!=='dead'&&f.st==='dead'&&!f.c.g.visible)applyEv('rs',f,[],'');f.st=st;
   if(fighting(f)&&!f.c.swIn&&!f.c.act){f.c.swD=true;swordToHand(f.c)}else if(!fighting(f)&&f.c.swIn&&!f.c.act){f.c.swD=false;swordToBack(f.c)}})}/* catches up a late joiner too */
 else if(m.h&&host){const[i,dmg,ux,uz,heavy,rg]=m.h,f=foes[i|0];if(f&&isFinite(dmg)&&dmg>0&&dmg<=400)hurtApply(f,dmg,+ux||0,+uz||0,!!heavy,String(m.by||''),!!rg)}
 else if(m.a&&host){const[x,z,y,acc]=m.a;if([x,z,y].every(isFinite))for(const f of foes)maybeDodge(f,x,z,y,clamp(+acc||0,0,99))}}
let snapT=0;
function snapshot(dt: number){snapT-=dt;if(snapT>0||!NET.on||!foes.length)return;snapT=.1;send({s:foes.map(f=>[Math.round(f.pos.x*100),Math.round(f.pos.z*100),Math.round(ang(f.yaw)*100),Math.max(0,Math.round(f.hp)),ST.indexOf(f.st)])})}
/** Another player runs the strangers: glide to where they say, play what they do. */
function followTick(f: Foe,dt: number){const c=f.c;if(f.nx!=null&&f.nz!=null){const k=Math.min(1,dt*10),dx=f.nx-f.pos.x,dz=f.nz-f.pos.z;if(Math.hypot(dx,dz)>4){f.pos.x=f.nx;f.pos.z=f.nz}else{f.pos.x+=dx*k;f.pos.z+=dz*k}}
 if(f.nyaw!=null)f.yaw+=ang(f.nyaw-f.yaw)*Math.min(1,dt*12);if(f.dodge>0)f.dodge-=dt;
 if(f.jy>0||f.vy>0){f.vy-=26*dt;f.jy=Math.max(0,f.jy+f.vy*dt);if(f.jy===0){f.vy=0;c.air=-1}}
 const lx=c.g.position.x,lz=c.g.position.z,moved=Math.hypot(f.pos.x-lx,f.pos.z-lz)/Math.max(dt,1e-4);f.pos.y=groundY(f.pos.x,f.pos.z)+f.jy;c.g.position.copy(f.pos);c.g.rotation.y=f.yaw;animChar(c,dt,moved>.3,clamp(moved/4,.4,1.2))}
function foeStrike(f: Foe){const me=game.me;if(!me||!visible())return;const dx=me.pos.x-f.pos.x,dz=me.pos.z-f.pos.z,d=Math.hypot(dx,dz);
 if(d<2.6&&mySwinging()&&Math.abs(ang(Math.atan2(-dx,-dz)-me.yaw))<1.3){clash(f);return}/* both blades out at once: they meet */
 const K=KIND[f.kind];if(d<K.reach&&Math.abs(ang(Math.atan2(dx,dz)-f.yaw))<1.2&&!(me.jy>.35)){const[a,b]=TUNE.foeDmg;hurtMe(Math.max(1,Math.round((a+Math.floor(Math.random()*(b-a+1)))*K.dmg)),dx/(d||1),dz/(d||1))}}

/* ---------- getting around the forest (forest walk, hamilton): strangers hop onto rocks and logs and steer round trunks ---------- */
/** What's in the way a step ahead along (mx,mz): nothing, something to hop up on (a rock or log not much higher
    than its feet), or a wall (a trunk, or a boulder too tall). */
function probe(f: Foe,mx: number,mz: number,look=.95): 0|1|2{if(!forest.solids)return 0;const x=f.pos.x+mx*look,z=f.pos.z+mz*look,fy=f.fy??f.pos.y;let r: 0|1|2=0;
 forest.solids.query(x,z,2.5,(c: any)=>{if(r===2)return;const dx=x-c.x,dz=z-c.z,rr=c.r+.42;if(dx*dx+dz*dz>=rr*rr||!blocks(c,x,z,fy))return;
  const top=solidTop(c,c.x,c.z);r=isFinite(top)&&top<=fy+1.3?1:2});return r}
/** Steer round a wall: the nearest clear heading either side of the one it wants, leaning to its own side first. */
function detour(f: Foe,mx: number,mz: number){const a0=Math.atan2(mx,mz);for(const k of[.5,1,1.5,2.1]){for(const sd of[f.side,-f.side]){const a=a0+k*sd,x=Math.sin(a),z=Math.cos(a);if(probe(f,x,z)!==2){if(sd!==f.side&&k>1)f.side=-f.side;return[x,z]}}}return[mx,mz]}
/** A little hop up onto a rock or log (or over a log). */
function foeHop(f: Foe){if(f.jy>0||f.vy>0)return;f.vy=7.2;f.jy=.001;f.c.air=0;f.c.jst='kick';f.hop=true}

function foeTick(f: Foe,dt: number,ts: Tgt[]){if(!isHost()){followTick(f,dt);return}const c=f.c;let mx=0,mz=0,sp=0;
 /* who it's looking at: the player it's fighting, else the nearest */
 let p: Tgt|null=null;if(f.who)p=ts.find(t=>t.id===f.who)||null;if(!p){let bd=1e9;for(const t of ts){const dd=Math.hypot(t.pos.x-f.pos.x,t.pos.z-f.pos.z);if(dd<bd){bd=dd;p=t}}if(p&&fighting(f))f.who=p.id}
 const see=!!p,dx=see?p!.pos.x-f.pos.x:0,dz=see?p!.pos.z-f.pos.z:0,d=see?Math.hypot(dx,dz):1e9,toMe=Math.atan2(dx,dz);
 const turn=(to: number,k: number)=>{f.yaw+=ang(to-f.yaw)*Math.min(1,dt*k)};
 if(f.st==='dead'){f.t+=dt;
  if(f.t>TUNE.respawn)ev('rs',f)}
 else if((f.st==='idle'||f.st==='return')&&(f.search||0)>0){/* searching for an unseen archer: turning this way and that, edging toward where the arrow came from */
  f.search!-=dt;if(Math.random()<dt*1.4)f.side=-f.side;f.yaw+=f.side*dt*2.6;
  if(f.tgt){const tx=f.tgt.x-f.pos.x,tz=f.tgt.z-f.pos.z,td=Math.hypot(tx,tz);if(td<.35)f.tgt=null;else{mx=tx/td;mz=tz/td;sp=TUNE.foeWalk}}
  let close=false;for(const t of ts)if(Math.hypot(t.pos.x-f.pos.x,t.pos.z-f.pos.z)<2.4)close=true;/* bumping right into you gives you away */
  if(f.search!<=0||close){f.search=0;engage(f,f.sWho||null)}}
 else if(f.st==='idle'||f.st==='return'){/* minding its own business: wander near camp, stop, look around */
  if(f.tgt){const tx=f.tgt.x-f.pos.x,tz=f.tgt.z-f.pos.z,td=Math.hypot(tx,tz);if(td<.35){f.tgt=null;f.wait=2+Math.random()*4;if(f.st==='return'){f.st='idle';f.hp=TUNE.foeHP}}else{mx=tx/td;mz=tz/td;sp=TUNE.foeWalk*(f.st==='return'?1.6:1);turn(Math.atan2(tx,tz),6)}}
  else{f.wait-=dt;if(Math.random()<dt*.4)f.side=-f.side;f.yaw+=f.side*dt*.25;/* glancing around */if(f.wait<=0){const a=Math.random()*6.28,r=Math.random()*3.5,x=f.home.x+Math.cos(a)*r,z=f.home.z+Math.sin(a)*r;if(walkable(x,z)&&!isSwim(x,z))f.tgt={x,z};else f.wait=1}}
  /* noticing you: seen if you're in front of it, felt if you're close (closer still if you creep, further if you run) */
  let rate=0;for(const t of ts){const tx=t.pos.x-f.pos.x,tz=t.pos.z-f.pos.z,td=Math.hypot(tx,tz);let r=0;if(td<TUNE.sight&&Math.cos(ang(Math.atan2(tx,tz)-f.yaw))>TUNE.sightCos)r=5-3.8*td/TUNE.sight;
   if(t.sneak){/* sneaking (forest walk, hamilton): seen only close up, noticed slowly, and not at all from inside a bush */const sr=TUNE.sight*TUNE.sneakSight;r=t.hidden||td>sr||sightBlocked(f.pos.x,f.pos.z,t.pos.x,t.pos.z)?0:r*TUNE.sneakNotice;if(td<TUNE.senseSneak)r=Math.max(r,1.2)}
   else{const R=t.speed>7?TUNE.senseRun:t.speed>1?TUNE.senseWalk:TUNE.senseStill;if(td<R)r=Math.max(r,1.7)}if(r>rate){rate=r;p=t}}/* any player it sees or feels */
  const pa=p?Math.atan2(p.pos.x-f.pos.x,p.pos.z-f.pos.z):0;
  if(rate){f.sus+=rate*dt;if(f.sus>.35){if(!f.q){f.q=true;pop('?',f.pos.x,f.pos.y+2.15,f.pos.z,'alert',.7)}turn(pa,2.5);f.tgt=null;mx=mz=0;sp=0}}else{f.sus=Math.max(0,f.sus-dt*.35);if(!f.sus)f.q=false}
  if(f.sus>=1)engage(f,p?p.id:null)}
 else{/* the fight */
  const hid=(f.winded||0)>0&&see&&sightBlocked(f.pos.x,f.pos.z,p!.pos.x,p!.pos.z);/* out of breath and you ducked behind something */
  const slip=see&&!!p!.sneak&&d>TUNE.sneakLose&&(p!.hidden||sightBlocked(f.pos.x,f.pos.z,p!.pos.x,p!.pos.z));/* crept off out of sight */
  if(!see||d>18||p!.swim||slip){f.lost+=dt;if(f.lost>3){giveUp(f);return}}else if(!((f.winded||0)>0&&(d>7||hid)))f.lost=0;
  if(f.block<0&&f.stun<=0.05)ev('bg',f);/* guard up */
  if(f.stun>0)f.stun-=dt;
  else if(f.block>0){turn(toMe,12)}/* holding the guard: no swings */
  else if(f.st==='alert'){turn(toMe,9);f.t-=dt;if(f.t<=0&&!c.act)ev('dr',f)}
  else if(f.st==='draw'){turn(toMe,9);if(!c.act)f.st='fight'}
  else if(c.act&&SW[c.act.k]&&/^e(sw|c|dw|dc|dg)/.test(c.act.k)){if(c.act.t<SW[c.act.k].hit-.1)turn(toMe,9);if(f.dash>0){f.dash-=dt;if(d>1.3){mx=dx/d;mz=dz/d;sp=14*f.pers.spd}}/* committed once the wind-up is held */
   if(!f.glint&&c.act.t>SW[c.act.k].hit-.1){f.glint=true;c.sword.userData.tip.getWorldPosition(V);for(let i=0;i<3;i++)spark(V)}}
  else if(see&&f.kind==='bow'){/* an archer (forest walk, hamilton): keeps its distance, draws, looses, and backs off if you close in */
   turn(toMe,(f.bowT||0)>0?14:8);const P=f.pers,[near,far]=TUNE.foeBowRange;f.cd-=dt;
   if(d<near-1){mx=-dx/d;mz=-dz/d;sp=TUNE.foeRun*.85*P.spd}/* too close: back away */
   else if(d>far){const la=Math.atan2(dx,dz)+P.flank*.4;mx=Math.sin(la);mz=Math.cos(la);sp=(d>far+6?TUNE.foeSprint:TUNE.foeRun)*P.spd}
   else{mx=-dz/d*f.side;mz=dx/d*f.side;sp=1.3*P.spd;if(Math.random()<dt*.5)f.side=-f.side}/* drift sideways, hard to pin down */
   if((f.bowT||0)>0){f.bowT!+=dt;c.rbow=Math.min(1,f.bowT!/TUNE.foeBowDraw);sp*=.35;
    if(f.bowT!>=TUNE.foeBowDraw+.12){const spd=TUNE.arrowSpeed*.8,ox=f.pos.x+Math.sin(f.yaw)*.45,oy=f.pos.y+1.45,oz=f.pos.z+Math.cos(f.yaw)*.45,tt0=Math.hypot(p!.pos.x-ox,p!.pos.z-oz)/spd,lead=tt0*.7,miss=.45;
     const T=new THREE.Vector3(p!.pos.x+p!.vx*lead+(Math.random()-.5)*miss,p!.pos.y+1.05+(Math.random()-.5)*miss*.6,p!.pos.z+p!.vz*lead+(Math.random()-.5)*miss),tt=T.distanceTo(new THREE.Vector3(ox,oy,oz))/spd;T.y+=.5*ARROW_G*tt*tt;
     const v=T.sub(new THREE.Vector3(ox,oy,oz)).normalize().multiplyScalar(spd),[a,b]=TUNE.foeDmg;
     ev('ar',f,[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2),Math.max(1,Math.round((a+Math.random()*(b-a))*KIND.bow.dmg))]);f.cd=1.5+Math.random()*1.2}}
   else if(f.cd<=0&&d<far+4&&f.jy<=0&&!(f.winded||0)){f.bowT=.001}}
  else if(see&&f.chain>0&&d<2.7&&f.jy<=0){f.chain--;turn(toMe,30);foeSwing(f,f.chain%2?'ec2':'ec1');if(!f.chain)f.cd=.6+Math.random()*.4}/* the next hit of a combo, straight away */
  else if(see){turn(toMe,10);f.cd-=dt*(p!.tired?TUNE.tiredRush:1);/* you're spent: it presses in */f.chain=0;const busy=foes.some(o=>o!==f&&o.c.act&&/^e(sw|c|dw|dc|dg)/.test(o.c.act.k));/* they take turns, one attacker at a time */
   const want=f.cd<=0&&!busy?1.45:2.4,P=f.pers,away=(p!.vx*dx+p!.vz*dz)/(d||1)/* how fast you're getting away */;
   if(d>want+.25){/* the chase: aim where you're going, swing in from its own side, sprint when you run */
    const lead=clamp(d/7,.15,.6),lx=p!.pos.x+p!.vx*lead-f.pos.x,lz=p!.pos.z+p!.vz*lead-f.pos.z,la=Math.atan2(lx,lz)+P.flank*clamp((d-2.5)/6,0,1)+Math.sin(game.T*2.3+f.i*2)*.18*clamp(d/5,0,1);
    mx=Math.sin(la);mz=Math.cos(la);sp=(away>2.5||d>6?TUNE.foeSprint:TUNE.foeRun)*P.spd;
    if((f.winded||0)>0)sp=Math.min(sp,TUNE.foeWalk*1.4);/* out of breath: it can only trudge after you */
    if(f.cd<=0&&!busy&&d>2.4&&d<5.2&&f.jy<=0&&Math.random()<dt*P.agg*2.2){f.dash=.22;f.chain=0;foeSwing(f,'ec1');f.cd=.5+Math.random()*.4}}/* a dashing slash to close the gap */
   else if(d<want-.45){mx=-dx/d;mz=-dz/d;sp=2.6}else{mx=-dz/d*f.side;mz=dx/d*f.side;sp=1.6*P.spd;if(Math.random()<dt*.6)f.side=-f.side}/* circle you between swings */
   if(f.dash>0){f.dash-=dt;mx=dx/d;mz=dz/d;sp=14*P.spd;if(d<1.3)f.dash=0}
   if(f.cd<=0&&!busy&&d<2.1&&f.jy<=0){if(!f.plan.length)f.plan=RHYTHMS[Math.floor(Math.random()*RHYTHMS.length)].split(' ');let step=f.plan.shift();if(step==='d'&&p!.tired)step='a';
    if(step==='d'){dodgeOut(f,-dx/d,-dz/d);f.cd=.25}
    else if(step==='c'){f.chain=1+Math.floor(Math.random()*2);foeSwing(f,'ec1')}
    else{foeSwing(f,Math.random()<.5?'esw1':'esw2');f.cd=.35+Math.random()*.35}}}}
 {/* stamina (forest walk, hamilton): sprinting wears a stranger out, so a long chase ends and you can get away and hide */
  if(f.stam===undefined)f.stam=1;
  if((f.winded||0)>0){f.winded!-=dt;f.cd=Math.max(f.cd,.3);f.dash=0;c.tired=Math.min(1,(c.tired||0)+dt*3);if(fighting(f)&&(d>7||(see&&sightBlocked(f.pos.x,f.pos.z,p!.pos.x,p!.pos.z)))){f.lost+=dt*2;if(f.lost>3){giveUp(f);return}}/* winded and you're well away: it soon gives up */if(f.winded!<=0){f.winded=0;f.stam=.35}}
  else{c.tired=Math.max(0,(c.tired||0)-dt*2);
   f.stam+=sp>=TUNE.foeSprint*.85?-dt/TUNE.foeStamSprint:sp>=TUNE.foeRun*.85?-dt/TUNE.foeStamRun:dt/4;f.stam=Math.min(1,f.stam);
   if(f.stam<=0&&fighting(f)){f.winded=TUNE.foeWinded;pop('Huff…',f.pos.x,f.pos.y+2.15,f.pos.z,'tired',.9)}}}
 /* move: steering, knock-back, and staying out of each other's way and yours */
 if(sp>0&&(mx||mz)&&f.jy<=0&&f.dash<=0){const w=probe(f,mx,mz);if(w===1)foeHop(f);else if(w===2){[mx,mz]=detour(f,mx,mz)}
  /* still stuck (a corner of trunks): try the other way, or hop */f.stuck=(Math.hypot(f.vel.x,f.vel.z)<sp*.25)?(f.stuck||0)+dt:0;if(f.stuck>.7){f.stuck=0;f.side=-f.side;if(probe(f,mx,mz)===1)foeHop(f)}}
 {const k=Math.min(1,dt*(sp>f.pers.spd*6?7:10));f.vel.x+=(mx*sp-f.vel.x)*k;f.vel.z+=(mz*sp-f.vel.z)*k}/* momentum: they lean into a run and skid out of it */
 let ox=f.vel.x*dt,oz=f.vel.z*dt;if(f.kb.x||f.kb.z){ox+=f.kb.x*dt;oz+=f.kb.z*dt;const k=Math.exp(-dt*9);f.kb.x*=k;f.kb.z*=k;if(Math.hypot(f.kb.x,f.kb.z)<.05)f.kb.x=f.kb.z=0}
 if(f.st!=='dead'){for(const o of foes){if(o===f||o.st==='dead')continue;const ex=f.pos.x-o.pos.x,ez=f.pos.z-o.pos.z,ed=Math.hypot(ex,ez);if(ed<.9&&ed>1e-3){ox+=ex/ed*(.9-ed)*.5;oz+=ez/ed*(.9-ed)*.5}}
  if(see&&d<.95&&d>1e-3&&!(game.me&&game.me.jy>.9)){ox-=dx/d*(.95-d);oz-=dz/d*(.95-d)}/* forest walk: a double jump sails clean over their heads */}
 if(f.dodge>0)f.dodge-=dt;if(f.dcd>0)f.dcd-=dt;if((f.jy>0||f.vy>0)&&!f.hop)ox=f.kb.x*dt,oz=f.kb.z*dt;/* in the air: no steering (a hop keeps its run-up) */
 if(f.fy===undefined)f.fy=groundY(f.pos.x,f.pos.z);
 const was=f.pos.clone();if(!isSwim(f.pos.x+ox,f.pos.z+oz))moveBy(f.pos,ox,oz,.42,f.fy);
 {/* up and down, like you: feet height is absolute so it can stand on rocks and logs */const air=f.jy>0||f.vy>0,g=groundAt(f.pos.x,f.pos.z,f.fy,Math.max(STEP,-(f.vy||0)*dt+.05));
  if(air){f.vy-=26*dt;f.fy+=f.vy*dt;if(f.fy<=g){f.fy=g;f.vy=0;f.jy=0;c.air=-1;f.hop=false}else f.jy=Math.max(.001,f.fy-g)}
  else if(g<f.fy-.35){f.vy=0;f.jy=f.fy-g;c.air=0;c.jst='kick';f.hop=true}/* off the edge */
  else f.fy=g>f.fy?Math.min(g,f.fy+dt*6):g}
 const moved=Math.hypot(f.pos.x-was.x,f.pos.z-was.z)/Math.max(dt,1e-4);f.pos.y=f.fy;c.g.position.copy(f.pos);c.g.rotation.y=f.yaw;animChar(c,dt,moved>.3,clamp(moved/4,.4,1.2))}

/* ---------- each frame ---------- */
function barTick(){for(const f of foes){const show=f.st!=='dead'&&f.hp<TUNE.foeHP&&f.c.g.visible;/* only once you've landed a hit */if(!show){f.bar.classList.add('hide');continue}
  V.set(f.pos.x,f.pos.y+2.05,f.pos.z).project(cam);if(V.z>1){f.bar.classList.add('hide');continue}f.bar.classList.remove('hide');f.bar.style.left=(V.x*.5+.5)*gW()+'px';f.bar.style.top=(-V.y*.5+.5)*gH()+'px';(f.bar.firstChild as HTMLElement).style.width=(f.hp/TUNE.foeHP*100).toFixed(1)+'%'}
 let e=$('#enBar');if(!e){e=document.createElement('div');e.id='enBar';e.innerHTML='<b></b>';$('#app').appendChild(e)}const me=game.me;
 if(!me||game.mode!=='play'||(ME.en>=TUNE.enMax&&!ME.tired)){e.classList.add('hide');return}V.set(me.pos.x,me.pos.y+2.2,me.pos.z).project(cam);
 e.classList.remove('hide');e.classList.toggle('tired',ME.tired);e.style.left=(V.x*.5+.5)*gW()+'px';e.style.top=(-V.y*.5+.5)*gH()+'px';(e.firstChild as HTMLElement).style.width=(ME.en/TUNE.enMax*100).toFixed(1)+'%'}
export function combatTick(dt: number,raw=dt){for(const f of foes){if(f.fl>0){f.fl-=raw;if(f.fl<=0)unflash(f)}
  if(f.block>0){f.block-=dt;if(f.block<=0){f.block=0;f.cd=0;f.chain=1+(Math.random()<.5?1:0)}}}/* guard down: straight into a counter */bitTick(dt);weaponClock();
 const code=game.island&&game.mode!=='title'?game.island.code:null;if(code!==campOf){if(code)spawnCamp(code);else clearFoes()}
 arcTick(dt);const me=game.me;
 if(me&&game.mode==='play'&&ME.ko<=0){const c=me.c;
  const all=[...game.P.inv,...(game.P.packInv||[])],own=all.includes('sword')||all.includes('dual'),own2=all.includes('dual');/* the sheaths show while you own the blades, for everyone */
  if(c.swBack&&(c.swBack.visible!==own||(c.swBack2&&c.swBack2.visible!==own2))){c.swBack.visible=own;if(c.swBack2)c.swBack2.visible=own2;game.P.app.sword=own;game.P.app.dual=own2;NET.send({t:'look',app:game.P.app,name:game.P.username})}
  const bl=BLADE[game.P.eq||'']?game.P.eq:null,want=!!bl&&!game.indoor&&!c.swim;
  if(want&&c.swD&&c.wk!==bl)sheathe(true);/* switching blades: put one away, out comes the other */
  if(want&&!c.swD)drawSword();else if(!want&&c.swD)sheathe(game.indoor||c.swim);
  /* holding the action button with a blade out: guard */
  const g=ME.pend&&PRESS.on&&c.swD&&c.swIn&&!c.act&&!ME.tired&&ME.stun<=0&&performance.now()-ME.holdAt>180;if(g)ME.guarded=true;if(g!==ME.guard){ME.guard=g;c.guard=g;NET.fx(12,g?10:11);if(g)sfx('swish',.5,.7)}
  if(ME.guard){/* guarding: square up to the nearest stranger so the blade is between you */let best=null as Foe|null,bd=7;for(const f of foes){if(f.st==='dead')continue;const d=f.pos.distanceTo(me.pos);if(d<bd&&fighting(f)){bd=d;best=f}}
   if(best){const want=Math.atan2(best.pos.x-me.pos.x,best.pos.z-me.pos.z);me.yaw+=ang(want-me.yaw)*Math.min(1,dt*10);c.g.rotation.y=me.yaw}}
  if(c.swD&&!c.act&&me.comboQ){me.comboQ=false;swordAttack()}
  /* energy: refills fast after a short pause; once you're exhausted it must fill all the way */
  if(ME.stun>0)ME.stun-=dt;if(ME.tired!==ME.wasTired){ME.wasTired=ME.tired;NET.fx(12,ME.tired?8:9)}/* let the others' strangers know */
  const calm=!foes.some(f=>f.st!=='dead'&&(fighting(f)||f.pos.distanceTo(me.pos)<14));/* no strangers about: you get your breath back faster */
  ME.enT+=dt;if(ME.guard)ME.en=Math.min(TUNE.enMax,ME.en+dt*TUNE.guardRegen*regenX());/* guarding: a slow trickle back */
  else if(ME.enT>TUNE.enDelay||ME.tired)ME.en=Math.min(TUNE.enMax,ME.en+dt*(ME.tired?TUNE.tiredRegen:TUNE.enRegen)*regenX()*(calm?TUNE.calmX:1));if(ME.tired&&ME.en>=TUNE.enMax){ME.tired=false}c.tired=ME.tired?Math.min(1,(c.tired||0)+dt*6):Math.max(0,(c.tired||0)-dt*4);
  if(ME.lunge){const L=ME.lunge;L.t-=dt;moveBy(me.pos,L.x*dt,L.z*dt);if(L.t<=0)ME.lunge=null}
  if(ME.kb.x||ME.kb.z){moveBy(me.pos,ME.kb.x*dt,ME.kb.z*dt);const k=Math.exp(-dt*9);ME.kb.x*=k;ME.kb.z*=k;if(Math.hypot(ME.kb.x,ME.kb.z)<.05)ME.kb.x=ME.kb.z=0}
  me.c.g.position.x=me.pos.x;me.c.g.position.z=me.pos.z;
  ME.out=foes.some(fighting)?0:ME.out+dt;}/* no health regeneration: eat berries */
 bowTick(dt);arrowTick(dt);
 const ts=targets(dt);for(const f of foes)foeTick(f,dt,ts);if(isHost())snapshot(dt);orbTick(dt);ringTick(dt);soulTick(dt);barTick()}


/* ---------- the clock shows the weapon you're holding ---------- */
/** A weapon's stats, after your traits: damage range, attacks before you tire, crit chance. */
export function swordStats(k=game.P.eq||'sword'){const s=TUNE.str*tr('str'),crit=Math.round(Math.min(TUNE.critMax,TUNE.accCrit*tr('acc'))*100);
 if(k==='bow')return{dmg:[TUNE.bowDmg[0]+s,TUNE.bowDmg[1]+s+3],spd:Math.floor(TUNE.enMax/bowCost()),crit};
 const B=BLADE[k]||BLADE.sword;return{dmg:[B.dmg[1]+s,Math.round(B.dmg[3]*(k==='dual'?1.6:1))+s+3],spd:Math.floor(TUNE.enMax/(enCost()*B.cost)),crit}}
let wsKey='';
function weaponClock(){const k=game.P.eq||'',on=!!BLADE[k]||k==='bow',st=on?swordStats(k):null,key=on?k+JSON.stringify(st):'';if(key===wsKey)return;wsKey=key;
 $('#clock').classList.toggle('wpn',on);if(!st)return;$('#ckWn').textContent=INAME[k];$('#ckWs').innerHTML=`DMG <b>${st.dmg[0]}-${st.dmg[1]}</b><i>|</i>SPD <b>${st.spd}</b><i>|</i>CRIT <b>${st.crit}%</b>`}

/* ---------- other players' swords ---------- */
/** Effect 12 from another player: 1 draw, 2 put away, 3-5 swings, 6 hit, 7 knocked out. */
export function netSword(c: any,a: number){if(!c.sword)return;
 if(a>=140&&a<=260){c.rbow=0;netArrow(c,(a-200)/100);return}/* an arrow */
 if(a===20||a===22){c.rbow=a===20?1:0;return}/* drawing the bow, or easing off */
 if(a===10||a===11){c.guard=a===10;return}/* guard up, guard down */
 if(a===12){c.swD=true;startAct(c,'draw',()=>{swordToHand(c);sword2ToHand(c)});return}
 if(a===16){c.swD=true;c.act=null;swordToHand(c,.7);return}
 if(a>=13&&a<=15){if(!c.swIn){c.swD=true;swordToHand(c);sword2ToHand(c)}c.act=null;startAct(c,'dw'+(a-12));slashFx(c,a-12,'#eaf8ff');return}
 if(a>=17&&a<=19){if(!c.swIn){c.swD=true;swordToHand(c,.7)}c.act=null;startAct(c,'dg'+(a-16));slashFx(c,a-16,'#eaf8ff');return}
 if(a===1){c.swD=true;startAct(c,'draw',()=>swordToHand(c))}
 else if(a===2){c.swD=false;startAct(c,'sheathe',()=>swordToBack(c))}
 else if(a>=3&&a<=5){if(!c.swIn){c.swD=true;swordToHand(c)}c.act=null;startAct(c,'sw'+(a-2));slashFx(c,a-2,'#eaf8ff')}
 else if(a===6){c.act=null;startAct(c,'hurt')}
 else if(a===7)c.koUntil=performance.now()+2600
 else if(a===8||a===9)c.exh=a===8}/* exhausted, or rested again: strangers press harder while you're spent *//* knocked out: strangers leave them be */

/* add ?debug to the address to poke at fights from the browser console */
if(location.search.includes('debug'))(window as any).thDebug={game,foes,combat,TUNE,cam,healMe,popBirds,crit:()=>CRIT,swordAttack,drawSword,sheathe,view,gainXP,dropItem,ME:combat.ME,PRESS,actRelease,
 /* look at a character up close from angle a (radians around it) */orbit:(o: any,a: number,dist=3.2)=>{view.hook=o?(cm: any)=>{const p=o.c?o.c.g.position:o;cm.position.set(p.x+Math.sin(a)*dist,p.y+1.3,p.z+Math.cos(a)*dist);cm.lookAt(p.x,p.y+.75,p.z)}:null}};
