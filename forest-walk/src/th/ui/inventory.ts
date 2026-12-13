/* Inventory (phase 2 split from main.ts, code moved verbatim): pockets and backpack, equipping, dropping and picking up items, XP. */
import * as THREE from 'three';
import { game } from '../core/state';
import { NET } from '../net/room';
import { toast, puff, flashChar, shimmer } from '../entities/critters';
import { $, $$ } from '../core/util';
import { ICON } from './icons';
import { tapSound } from '../audio/sound';
import { BUILDS, setHeld, heldOf, itemMesh, startAct } from '../entities/character';
import { closeMap, mapTool } from './islandmap';
import { store } from '../save/store';
import { closeChat } from './chat';
import { view } from '../camera/view';
import { isPermit, permitHint } from '../world/permits';
import { cancelHousePlace, startHousePlace, renderRot, rotateBuild } from '../world/houses';
import { pathHL } from '../world/fence';
import { bagPick } from './passport';
import { OBJ_OF, OBJS } from '../world/objects';
import { isSwim, groundY } from '../world/terrain';
import { addOutline } from '../render/materials';
import { need, save, POCKETS, INV_N, shownLv } from '../save/profile';
import { stopEmote } from '../entities/emotes';
import { islandG } from '../world/island';
import { renderHUD, renderMyBars } from '../net/party';
import { gp } from '../core/keys';
import { makeMe, jump } from '../entities/player';
import { startPlacing, cancelPlacing } from '../world/signs';
import { INAME } from './icons';
import { ITEM_ID } from '../entities/actions';
import { dropFruit } from '../entities/fruit';

/* ---------- inventory ---------- */
export function gainXP(n: number){game.P.xp+=n;let up=false;while(game.P.xp>=need(game.P.level)){game.P.xp-=need(game.P.level);game.P.level++;up=true}NET.stats();
 if(up){toast('Level up! You are now level '+shownLv(game.P.level));puff(game.me!.pos.x,game.me!.pos.z,'#ffc93c',20);if(game.me){flashChar(game.me.c,'#4a9bff',3,.09,.09);shimmer(()=>game.me?game.me.pos:null)}save('level up',true);renderHUD()}
 else{renderMyBars();store.set('th_player',game.P)}}
export let bagOpen=false,emOpen=false;
/** Backpacks: the starter one opens 4 slots, the big one 7. Worn, P.pack names which ('brown' or 'big'). */
export const isPack=(k: any)=>k==='backpack'||k==='bigpack';
export const packSize=()=>game.P.pack==='big'?7:game.P.pack?4:0;
const packItem=()=>game.P.pack==='big'?'bigpack':'backpack';
export const slotOpen=(i: number)=>i<POCKETS||i<POCKETS+packSize();
export function freeSlot(){for(let i=0;i<INV_N;i++)if(slotOpen(i)&&!game.P.inv[i])return i;return-1}
/* the inventory button shows what you're holding, else your backpack, else nothing (an empty dashed box) */
/* new items (hamilton): a dot on the inventory button, and on the item itself while the inventory is open; seen once you close it, tap it or hold it */
game.invSnap=null;
export function invKnown(){const k=new Set([...game.P.inv,...(game.P.packInv||[])].filter(Boolean));if(game.P.pack)k.add(packItem());return k}
export function noteInv(){const cur=invKnown();game.P.newI=(game.P.newI||[]).filter((k)=>cur.has(k)&&k!==game.P.eq);if(game.invSnap)for(const k of cur)if(!game.invSnap.has(k)&&k!==game.P.eq&&!game.P.newI.includes(k!))game.P.newI.push(k!);game.invSnap=cur}
export function renderBagIcon(){noteInv();/* what you hold fills the button; else the worn pack; solid while the pack is on, dashed without it */const b=$('#bBag'),h=game.P.eq&&ICON[game.P.eq]?game.P.eq:null;b.innerHTML=h?ICON[h]+(h==='fruit'?'<i class="cnt">'+(game.P.fruit||0)+'</i>':''):game.P.pack?ICON[packItem()]:'';b.classList.toggle('worn',!!game.P.pack);b.classList.toggle('nopack',!game.P.pack&&!h);b.setAttribute('aria-label','Inventory');b.title='Inventory';if(game.P.newI!.length&&!bagOpen)b.insertAdjacentHTML('beforeend','<i class="nb" aria-hidden="true"></i>')}
export function renderBag(){noteInv();const cell=(i: number)=>{const k=game.P.inv[i];return k?`<button data-slot="${i}" class="slot full ${game.P.eq===k||(k==='map'&&game.mapOpen)?'on':''}" data-item="${k}" aria-label="${INAME[k]}${game.P.newI!.includes(k)?', new':''}${game.P.eq===k?', holding: tap to put away':''}" title="${INAME[k]}">${ICON[k]}${k==='fruit'?'<i class="cnt">'+(game.P.fruit||0)+'</i>':''}${game.P.newI!.includes(k)?'<i class="nb" aria-hidden="true"></i>':''}</button>`:`<div class="slot" data-slot="${i}" aria-hidden="true"></div>`};
 $('#bag').innerHTML=cell(0)+cell(1)+(game.P.pack?'<div class="bsep" aria-hidden="true"></div>'+Array.from({length:packSize()},(_,n)=>POCKETS+n).map(cell).join(''):'');renderBagIcon()}
export function renderEq(){renderBagIcon();const c=$('#eqChip'),show=game.mode==='play'&&(!!game.P.eq||game.mapOpen)&&!bagOpen&&game.P.eq!=='sign'&&!game.hall;c.setAttribute('aria-label',game.mapOpen?'Put the map away':'Put away');c.classList.toggle('hide',!show);document.documentElement.classList.toggle('camon',game.P.eq==='camera');$('#bBag').classList.toggle('on',bagOpen)}
/* putting the backpack on: it leaves your pockets, shows on your back and opens 4 more slots */
export function wearPack(ground?: boolean | undefined,kind?: string){const i=kind?game.P.inv.indexOf(kind):game.P.inv.findIndex(isPack);if((i<0&&!ground)||game.P.pack)return;const k=kind||(i>=0?game.P.inv[i]:'backpack');if(i>=0&&!ground)game.P.inv[i]=null;game.P.pack=k==='bigpack'?'big':'brown';game.P.app.pack=game.P.pack;const pi=game.P.packInv||[];for(let n=0;n<packSize();n++)game.P.inv[POCKETS+n]=pi[n]||null;game.P.packInv=null;save('backpack on',true);
 if(game.me){makeMe();NET.send({t:'look',app:game.P.app,name:game.P.username})}renderBagIcon();renderBag();tapSound();const bb=$('#bBag');bb.classList.remove('boing');void bb.offsetWidth;bb.classList.add('boing');setTimeout(()=>bb.classList.remove('boing'),400);
 if(!bagOpen)toggleBag(true)}
export function packOff(){/* shared by taking the backpack off and dropping it: what's inside goes with it */
 const inside=game.P.inv.slice(POCKETS,INV_N);if(BUILDS.some(k=>inside.includes(k))){toast(inside.includes('house')?'Take your house out of the backpack first':'Take the town hall out of the backpack first');renderBag();return null}
 if(game.P.eq&&inside.includes(game.P.eq))equip(null);if(game.mapOpen&&inside.includes('map'))closeMap();for(let n=POCKETS;n<INV_N;n++)game.P.inv[n]=null;game.P.pack=null;game.P.app.pack=null;
 if(game.me){makeMe();NET.send({t:'look',app:game.P.app,name:game.P.username})}return inside}
export function unwearPack(j: number){const pk=packItem(),inside=packOff();if(!inside)return;game.P.inv[j]=pk;game.P.packInv=inside;save('backpack off',true);renderBagIcon();renderBag();tapSound()}
export function dropWornPack(){if(game.indoor){toast('Drop things outside');renderBag();return}const pk=packItem(),inside=packOff();if(!inside)return;save('backpack dropped',true);spawnDrops([pk,...inside.filter(Boolean)]);renderBagIcon();renderBag()}
export function toggleBag(v?: boolean){const was=bagOpen;bagOpen=v===undefined?!bagOpen:v;if(was&&!bagOpen&&game.P.newI&&game.P.newI.length){game.P.newI=[];store.set('th_player',game.P)}if(bagOpen&&!$('#chatBar').classList.contains('hide'))closeChat();renderBag();$('#bag').classList.toggle('hide',!bagOpen);document.documentElement.classList.toggle('bagopen',bagOpen);renderEq();placeBag()}
/* the bag sits right next to the backpack button, and steps left past any other buttons out along the bottom (hamilton) */
export function placeBag(){const bg=$('#bag');if(!bagOpen||bg.classList.contains('hide'))return;let left=innerWidth;for(const id of['#bBag','#eqChip','#bRot']){const e=$(id);if(!e||e.classList.contains('hide')||getComputedStyle(e).display==='none')continue;const r=e.getBoundingClientRect();if(r.width&&r.bottom>innerHeight-140)left=Math.min(left,r.left)}if(left<innerWidth){const rt=innerWidth-left+10;bg.style.right=rt+'px';bg.style.maxWidth=Math.max(160,innerWidth-rt-12)+'px'}}
addEventListener('resize',()=>placeBag())
export function equip(k: any){if(game.indoor&&k&&k!=='camera'&&k!==game.P.eq){toast('Only your camera works inside');return}/* indoors the bag is locked except the camera (hamilton) */if(isPack(k)){wearPack(false,k);return}if(k&&!game.P.inv.includes(k))k=null;view.camZoom=1;if(BUILDS.includes(k)&&game.P.eq!==k){if(game.hall){toast('Not during a town meeting');return}if(game.indoor){toast('Build outside');return}}if(game.indoor&&isPermit(k)){toast('Permits work outside');return}cancelHousePlace();if(k==='map'){toggleBag(false);mapTool();return}/* the map is read, not held */if(k)closeMap();view.camPitch=0;if(k&&k===game.P.eq)k=null;game.P.eq=k||null;store.set('th_player',game.P);if(game.me)setHeld(game.me.c,game.P.eq);NET.fx(7,ITEM_ID[heldOf(game.P.eq)!]||0);
 if(isPermit(game.P.eq)&&game.mode==='play')permitHint(game.P.eq);if(game.P.eq==='sign'&&game.mode==='play')startPlacing();else cancelPlacing();if(BUILDS.includes(game.P.eq!)&&game.mode==='play')startHousePlace(game.P.eq!);pathHL.visible=isPermit(game.P.eq)&&game.mode==='play';renderRot();if(!game.placing)$('#cancelPlace').classList.add('hide');/* the red X next to the bag puts the permit away */renderBag();renderEq()}
$('#bag').addEventListener('click',e=>{if(bagDrag.ate){bagDrag.ate=false;return}if(e.isTrusted&&bagDrag.tapT&&performance.now()-bagDrag.tapT<800){bagDrag.tapT=0;return}const b=(e.target as Element).closest<HTMLElement>('[data-item]');if(b)bagPick(b.dataset.item)});
/* drag an item: onto another slot to reorder, or out of the backpack to drop it on the ground */
export const bagDrag: any={el:null,ate:false};
/** Clears any drag in progress and every leftover ghost icon (a second finger, or dying mid-drag, used to strand one on screen). */
export function clearBagDrag(){bagDrag.src=null;bagDrag.el=null;document.querySelectorAll('.bagghost').forEach(g=>g.remove());$('#bBag').classList.remove('lift','drop');document.querySelectorAll('#bag .slot.lift').forEach(x=>x.classList.remove('lift'))}
$('#bBag').addEventListener('pointerdown',e=>{if(game.hall)return;if(bagDrag.src)return;clearBagDrag();const hi=game.P.eq?game.P.inv.indexOf(game.P.eq):-1;if(hi<0&&!game.P.pack)return;const g=gp(e);bagDrag.el=null;bagDrag.src={i:hi>=0?hi:'pk',k:hi>=0?game.P.eq:packItem(),b:$('#bBag'),x:g.x,y:g.y,id:e.pointerId}});
/* the worn backpack lives on the bag button: drag it off from there */
$('#bag').addEventListener('pointerdown',e=>{const b=(e.target as Element).closest<HTMLElement>('.slot.full');if(!b)return;if(bagDrag.src)return;clearBagDrag();const g=gp(e);bagDrag.el=null;bagDrag.src={i:+b.dataset.slot!,k:b.dataset.item,b,x:g.x,y:g.y,id:e.pointerId}});
addEventListener('pointermove',e=>{const d=bagDrag.src;if(!d||d.id!==e.pointerId)return;const g=gp(e);
 if(!bagDrag.el){if(Math.hypot(g.x-d.x,g.y-d.y)<10)return;const el=document.createElement('div');el.className='bagghost';el.innerHTML=ICON[d.k];$('#app').appendChild(el);bagDrag.el=el;d.b.classList.add('lift');d.b.classList.remove('press');if(d.b.id==='bBag'&&!bagOpen)toggleBag(true)}
 bagDrag.el.style.left=g.x+'px';bagDrag.el.style.top=g.y+'px';
 const over=document.elementFromPoint(e.clientX,e.clientY),sl=over&&over.closest<HTMLElement>('#bag .slot'),onBox=!!(over&&over.closest('#bBag'));$$('#bag .slot').forEach(x=>x.classList.toggle('hover',x===sl&&x.dataset.slot!==String(d.i)));
 $('#bBag').classList.toggle('drop',onBox&&isPack(d.k)&&d.i!=='pk');bagDrag.el.classList.toggle('out',!(over&&over.closest('#bag'))&&!onBox)});
export function endBagDrag(e: any){const d=bagDrag.src;if(!d||d.id!==e.pointerId)return;bagDrag.src=null;$('#bBag').classList.remove('lift');if(!bagDrag.el){if(e.type==='pointerup'&&e.pointerType==='touch'&&d.b.id!=='bBag'){bagDrag.tapT=performance.now();bagPick(d.k)}return}
 clearBagDrag();bagDrag.ate=true;setTimeout(()=>bagDrag.ate=false,0);if(e.type==='pointercancel'){$('#bBag').classList.remove('drop');renderBag();return}
 const over=document.elementFromPoint(e.clientX,e.clientY),sl=over&&over.closest<HTMLElement>('#bag .slot');$('#bBag').classList.remove('drop');
 if(d.i==='pk'){/* the worn backpack: into an empty pocket takes it off, out of the bar drops it with everything inside */
  const j=sl?+sl.dataset.slot!:NaN;if(sl&&j<POCKETS&&!game.P.inv[j])unwearPack(j);else if(!(over&&(over.closest('#bag')||over.closest('#bBag'))))dropWornPack();else renderBag();return}
 if(over&&over.closest('#bBag')){if(isPack(d.k))wearPack(false,d.k);else renderBag();return}
 if(sl&&isPack(d.k)&&+sl.dataset.slot!>=POCKETS){renderBag();return}/* no backpack inside the backpack */
 if(sl){const j=+sl.dataset.slot!;if(j!==d.i){const t=game.P.inv[j];game.P.inv[j]=d.k;game.P.inv[d.i]=t;store.set('th_player',game.P)}renderBag();return}
 if(over&&over.closest('#bag')){renderBag();return}
 dropItem(d.i)}
addEventListener('pointerup',endBagDrag);
addEventListener('pointercancel',endBagDrag);
game.drops=[];
export const DROP_LIFE=300e3;
/* dropped items vanish after 5 minutes if nobody picks them up */
export function dropItem(i: number){const k=game.P.inv[i];if(!k||!game.me)return renderBag();if(game.indoor){toast('Drop things outside');return renderBag()}if(k==='fruit'){dropFruit(i);return}/* one at a time, off the stack */if(k==='npchome'||k==='dock'||OBJ_OF(k)){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast((OBJ_OF(k)?OBJS[OBJ_OF(k)!].name:k==='dock'?'The dock':'Thomas\'s house permit')+' went back to the town hall');return}if(k==='house'){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast('The house permit went back to the town hall');return}if(k==='townhall'){toast('The town hall can\'t be dropped. Hold it and press action to build it.');return renderBag()}
 if(isPermit(k)){if(game.P.eq===k)equip(null);game.P.inv[i]=null;store.set('th_player',game.P);renderBag();renderEq();toast('The '+INAME[k].toLowerCase()+' permit went back to the town hall');return}/* permits don't drop: they just go back */if(game.P.eq===k)equip(null);if(k==='map'&&game.mapOpen)closeMap();game.P.inv[i]=null;
 const ks=[k];if(isPack(k)){ks.push(...(game.P.packInv||[]).filter(Boolean) as string[]);game.P.packInv=null}store.set('th_player',game.P);spawnDrops(ks);renderBag()}
/* set items down in front of you, fanned out a little; everyone sees them and anyone can pick them up */
export function spawnDrops(ks: any[]){if(!game.me)return;ks.forEach((k: any,n: any)=>{const a=game.me!.yaw+(n?(n%2?1:-1)*Math.ceil(n/2)*.55:0),r=1.3+(n?.35:0);let x=game.me!.pos.x+Math.sin(a)*r,z=game.me!.pos.z+Math.cos(a)*r;for(let m=0;m<40&&isSwim(x,z);m++){x*=.97;z*=.97}
  const item={id:'d_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+n,k,x:Math.round(x*100)/100,z:Math.round(z*100)/100,by:NET.pid||game.P.id};const d=addDrop(item);if(d)d.mine=true;NET.send({t:'drop',...item})});
 toast(ks.length>1?'Backpack dropped, with everything in it':INAME[ks[0]]+' dropped. Anyone can pick it up with action.')}
/* dropped items are shared: everyone on the island sees them and the first to press action next to one gets it */
export function addDrop(item: any){if(game.drops.some((d)=>d.id===item.id))return game.drops.find((d)=>d.id===item.id);if(!ITEM_ID[item.k]&&item.k!=='map'&&!isPack(item.k))return null;
 const g=new THREE.Group(),it=itemMesh(item.k);if(item.k==='axe'||item.k==='bow')it.rotation.z=Math.PI/2;it.position.set(0,.14,-.3);g.add(it);addOutline(it);
 const sh=new THREE.Mesh(new THREE.CircleGeometry(.42,20),new THREE.MeshBasicMaterial({color:0x3a2342,transparent:true,opacity:.18,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.03;g.add(sh);
 g.scale.setScalar(1.35);g.position.set(item.x,groundY(item.x,item.z),item.z);islandG.add(g);const now=performance.now(),d={...item,g,it,t:0,born:now-(item.age||0),exp:now+DROP_LIFE-(item.age||0)};game.drops.push(d);return d}
export function removeDrop(id: string){const d=game.drops.find((q)=>q.id===id);if(!d)return null;islandG.remove(d.g);game.drops.splice(game.drops.indexOf(d),1);return d}
export function nearDrop(){if(!game.me)return null;let best=null,bd=1.9;for(const d of game.drops){if(d.pending)continue;const dd=Math.hypot(d.x-game.me.pos.x,d.z-game.me.pos.z);if(dd<bd){bd=dd;best=d}}return best}
export function grantItem(k: string | null,at?: number | null | undefined){const i=at!=null?at:freeSlot();if(i<0)return false;if(k)game.P.inv[i]=k;store.set('th_player',game.P);renderBag();tapSound();const bb=$('#bBag');bb.classList.remove('boing');void bb.offsetWidth;bb.classList.add('boing');setTimeout(()=>bb.classList.remove('boing'),400);return true}
export function packStraightOn(k: string){return isPack(k)&&!game.P.pack&&freeSlot()<0}
/* hamilton: full pockets + a backpack on the ground = wear it */
export function takeItem(k: any){if(packStraightOn(k)){wearPack(true,k);toast('Backpack on: more room!');return true}return grantItem(k)}
export function pickUp(d: any){if(freeSlot()<0&&!packStraightOn(d.k)){toast(game.P.pack?'Your backpack is full':'Your pockets are full');return}
 /* reach down with a hand, same as a whack, so everyone sees the grab */stopEmote();game.me!.yaw=Math.atan2(d.x-game.me!.pos.x,d.z-game.me!.pos.z);game.me!.c.act=null;startAct(game.me!.c,'whack',()=>{});NET.fx(4);
 if(NET.on&&NET.ws&&NET.ws.readyState===1){d.pending=true;NET.send({t:'pick',id:d.id});setTimeout(()=>{d.pending=false},3000);return}
 removeDrop(d.id);takeItem(d.k)}
export function updateDrops(dt: number){const now=performance.now();for(const d of[...game.drops]){if(now>d.exp){removeDrop(d.id);puff&&puff(d.x,d.z,'#fff7e8',8);if(d.mine)toast('Your '+INAME[d.k].toLowerCase()+' washed away');continue}d.g.visible=d.exp-now>20e3||Math.floor(now/180)%2===0;d.t+=dt;d.it.position.y=.14+Math.max(0,Math.sin(d.t*2.2))*.06;d.g.rotation.y+=dt*.6}}
$('#bBag').onclick=()=>{if(bagDrag.ate){bagDrag.ate=false;return}toggleBag()};
renderBagIcon();
$('#bJump').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();jump()});
$('#eqChip').onclick=()=>{if(game.mapOpen){closeMap();return}equip(null)};
$('#bRot').onclick=e=>{e.stopPropagation();rotateBuild()};
