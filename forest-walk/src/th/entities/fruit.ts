// Berries (Tide Hollow's fruit, grown in the forest): the only way to get health back. Some of the forest's bushes bear a
// cluster (the same bushes every visit), and it takes a long while to grow back. Shake or hit the bush to knock it loose,
// walk over it to pick it up, carry up to 5 in one slot, then hold it and press action to eat it.
// The item keeps Tide Hollow's key, 'fruit', so its saves, icons and the eating animation all carry over.
import * as THREE from 'three';
import { game } from '../core/state';
import { hash } from '../core/util';
import { tm, mesh, SPH, addOutline } from '../render/materials';
import { groundY, isSwim } from '../world/terrain';
import { scene } from '../render/scene';
import { toast, puff, floatAt } from './critters';
import { startAct } from './character';
import { freeSlot, renderBag, equip } from '../ui/inventory';
import { store } from '../save/store';
import { healMe, hpFull } from './combat';
import { sfx, rr } from '../audio/sound';
import { tr } from '../ui/traits';

/** Numbers to play with. */
export const FRUIT={max:5,heal:30,odds:5/* one tree in this many bears fruit */,regrow:300/* seconds */,life:180/* seconds a fallen fruit lasts */,luck:.08/* chance of a second fruit per LUCK point */};
interface Fallen{g:THREE.Group;v:THREE.Vector3;t:number;landed:boolean}
const fallen: Fallen[]=[];
let lastWarn=0;

const BERRY=[[0,0,0],[.09,.02,.04],[-.08,.01,.05],[.01,.03,-.09],[.02,.1,.01]];
export function fruitMesh(){const g=new THREE.Group();for(const[i,[x,y,z]]of BERRY.entries()){const b=mesh(SPH,tm(i%2?'#7b3fb8':'#d9213b'));b.scale.setScalar(.075);b.position.set(x,y,z);g.add(b)}
 const lf=mesh(SPH,tm('#6bd968'));lf.scale.set(.07,.018,.04);lf.position.set(.05,.16,0);lf.rotation.z=-.5;g.add(lf);addOutline(g);return g}
/** Every bush in game.trees bears berries (main.ts picks which bushes those are). */
function bears(_t: any){return true}
function grow(t: any){const m=fruitMesh();m.position.set(t.bx,t.by,t.bz);m.scale.setScalar(.01);t.leaves.add(m);t.fruitM=m;t.fruitGrow=0}
/** A whack or shake: a ripe fruit drops toward whoever hit the tree. */
export function knockFruit(t: any){if(!t.fruitM||t.fruitGrow<1)return;const m=t.fruitM as THREE.Object3D;m.updateMatrixWorld(true);const p=new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
 t.leaves.remove(m);t.fruitM=null;t.regrowAt=game.T+FRUIT.regrow;
 const n=Math.random()<FRUIT.luck*tr('luck')?2:1;/* LUCK: now and then a second one falls too */
 for(let k=0;k<n;k++){const g=fruitMesh();g.position.copy(p);scene.add(g);let ux=Math.random()-.5,uz=Math.random()-.5;if(game.me){ux=game.me.pos.x-t.x+(k?Math.random()-.5:0);uz=game.me.pos.z-t.z+(k?Math.random()-.5:0)}const d=Math.hypot(ux,uz)||1,s=1.4+Math.random()*.6+k*.5;
  fallen.push({g,v:new THREE.Vector3(ux/d*s,2,uz/d*s),t:0,landed:false})}}
function take(f: Fallen){const P=game.P,n=P.fruit||0;
 if(n>=FRUIT.max){if(performance.now()-lastWarn>2500){lastWarn=performance.now();toast('You can only carry '+FRUIT.max+' berries')}return false}
 if(!P.inv.includes('fruit')){const i=freeSlot();if(i<0){if(performance.now()-lastWarn>2500){lastWarn=performance.now();toast(P.pack?'Your backpack is full':'Your pockets are full')}return false}P.inv[i]='fruit'}
 P.fruit=n+1;store.set('th_player',P);renderBag();sfx('tap',1,rr(.05)*1.2);floatAt('+1',f.g.position.x,f.g.position.y+.6,f.g.position.z);return true}
/** Drop one fruit from the stack (dragging it out of the bag). */
export function dropFruit(i: number){const P=game.P,me=game.me;if(!me)return;P.fruit=Math.max(0,(P.fruit||1)-1);if(!P.fruit){if(P.eq==='fruit')equip(null);P.inv[i]=null}store.set('th_player',P);renderBag();
 let x=me.pos.x+Math.sin(me.yaw)*1.3,z=me.pos.z+Math.cos(me.yaw)*1.3;for(let m=0;m<40&&isSwim(x,z);m++){x*=.97;z*=.97}
 const g=fruitMesh();g.position.set(x,groundY(x,z)+1,z);scene.add(g);fallen.push({g,v:new THREE.Vector3(0,0,0),t:-1.5,landed:false})}/* a moment before you can pick it back up */
/** Action while holding fruit: eat one (hand to mouth, a few bites) and get some health back. */
export function eatFruit(){const me=game.me;if(!me||me.c.act)return;if(hpFull()){toast('Your health is already full');return}
 startAct(me.c,'eat',()=>{healMe(FRUIT.heal);sfx('munch',1,rr(.06));const P=game.P;P.fruit=Math.max(0,(P.fruit||1)-1);
  if(!P.fruit){const i=P.inv.indexOf('fruit');if(i>=0)P.inv[i]=null;equip(null)}store.set('th_player',P);renderBag();floatAt('+'+FRUIT.heal,me.pos.x,me.pos.y+2,me.pos.z)})}
export function clearFruit(){for(const f of fallen)scene.remove(f.g);fallen.length=0}
let islandOf: string|null=null;
export function fruitTick(dt: number){const code=game.island?game.island.code:null;if(code!==islandOf){islandOf=code;clearFruit()}if(!code)return;
 for(const t of game.trees){if(!bears(t))continue;if(!t.fruitM&&game.T>=(t.regrowAt||0))grow(t);if(t.fruitM&&t.fruitGrow<1){t.fruitGrow=Math.min(1,t.fruitGrow+dt*1.5);t.fruitM.scale.setScalar(Math.max(.01,t.fruitGrow))}}
 const me=game.me;for(let i=fallen.length-1;i>=0;i--){const f=fallen[i],g=f.g;f.t+=dt;
  if(!f.landed){f.v.y-=18*dt;g.position.addScaledVector(f.v,dt);const gy=groundY(g.position.x,g.position.z)+.15;if(g.position.y<=gy){g.position.y=gy;if(f.v.y<-2.5){f.v.y*=-.35;f.v.x*=.5;f.v.z*=.5}else{f.landed=true;puff(g.position.x,g.position.z,'#fff4dc',4)}}}
  else{g.rotation.y+=dt*1.5;g.position.y=groundY(g.position.x,g.position.z)+.15+Math.max(0,Math.sin(f.t*3))*.05}
  if(f.t>FRUIT.life){scene.remove(g);fallen.splice(i,1);continue}
  if(me&&f.landed&&f.t>0&&game.mode==='play'&&Math.hypot(me.pos.x-g.position.x,me.pos.z-g.position.z)<1&&take(f)){scene.remove(g);fallen.splice(i,1)}}/* walk over it to pick it up */
 if(me&&me.c.heldK==='fruit'&&me.c.held&&!me.c.act&&me.c.held.scale.x<1)me.c.held.scale.setScalar(1);/* the next one, back in hand after a bite */
}
