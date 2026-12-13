/* Keyboard and pointer input (phase 2 split from main.ts, code moved verbatim). */
import { game } from './state';
import { equip, toggleBag } from '../ui/inventory';
import { canRot, rotateBuild, hpDown, hpUp } from '../world/houses';
import { jump, doAction, toggleSneak } from '../entities/player';
import { PRESS, actRelease } from '../entities/combat';
import { openMine } from '../ui/passport';
import { cv } from '../render/scene';
import { missionOn, talkThomas } from '../entities/thomas';
import { gW } from './screen';
import { PLACE_WALK, pmOn, pmDown, pm, pmUp } from '../world/permits';
import { sticks } from './input';
import { mapTapAt } from '../ui/islandmap';
import { $ } from './util';
import { toggleEmotes } from '../entities/emotes';

/* ---------- input ---------- */
export const keys: Record<string, boolean>={};
game.touchMode=false;
if(matchMedia('(pointer:coarse)').matches)document.documentElement.classList.add('touch');
addEventListener('keydown',e=>{if((e.target as HTMLElement).tagName==='INPUT'||(e.target as HTMLElement).tagName==='TEXTAREA')return;keys[e.code]=true;if(game.mode!=='play'||game.paused)return;
 if(e.code==='Escape'&&game.placing){equip(null);return}
 if(e.code==='KeyR'&&canRot()){rotateBuild();return}
 if(e.code==='KeyI'){toggleBag();return}if(e.code==='KeyT'){toggleEmotes();return}if(e.code==='KeyQ'){equip(null);return}
 if(/^Digit[1-6]$/.test(e.code)){const k=game.P.inv[+e.code.slice(5)-1];if(k)equip(k);return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump()}if(e.code==='KeyC'&&!e.repeat)toggleSneak();if(e.code==='KeyE'||e.code==='Enter'){e.preventDefault();if(!e.repeat){PRESS.on=true;PRESS.id='key';doAction()}}/* held: guard, or draw the bow */if(e.code==='Escape')openMine()});
addEventListener('keyup',e=>{keys[e.code]=false;if((e.code==='KeyE'||e.code==='Enter')&&PRESS.on&&PRESS.id==='key')actRelease()});
for(const ev of['pointerup','pointercancel'])addEventListener(ev,e=>{if(PRESS.on&&PRESS.id===(e as PointerEvent).pointerId)actRelease()});/* only the finger that pressed action lets it go (not the one on the stick) */
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
// Screen -> game coordinates (the game turns itself sideways on a portrait screen)
export const gp=(e: any)=>game.ROT?{x:e.clientY,y:game.VW-e.clientX}:{x:e.clientX,y:e.clientY};
// taps: a tap or click is the action (never a jump)
export function tap(_fromTouch?: boolean){doAction()}
/* a tap or click is always the action, right away; jumping is only Space or the jump button */
cv.addEventListener('pointerdown',e=>{if(game.mode!=='play')return;
 if(missionOn()){if(e.pointerType!=='mouse'){game.touchMode=true;document.documentElement.classList.add('touch')}if(e.pointerType!=='mouse'||e.button===0)talkThomas();return}/* tutorial talk: any tap turns the page */
 if(game.hp&&!game.paused&&!(e.pointerType!=='mouse'&&gp(e).x<gW()*PLACE_WALK&&!sticks.L)){try{cv.setPointerCapture(e.pointerId)}catch(x){}hpDown(e);return}/* placing: only a narrow strip on the far left walks you *//* placing a house: the screen moves the plot */
 if(pmOn()&&pmDown(e))return;/* path maker: taps lay or lift tiles */
 if(e.pointerType==='mouse'){if(e.button===0&&!mapTapAt(gp(e))){PRESS.on=true;PRESS.id=e.pointerId;PRESS.x=e.clientX;PRESS.y=e.clientY;tap()}return}
 game.touchMode=true;document.documentElement.classList.add('touch');try{cv.setPointerCapture(e.pointerId)}catch(x){}const g=gp(e);
 if(g.x<gW()*.5&&!sticks.L){sticks.L={id:e.pointerId,x0:g.x,y0:g.y,dx:0,dy:0,t0:performance.now()};const el=$('#stickL');el.style.left=g.x+'px';el.style.top=g.y+'px';el.classList.remove('hide');(el.firstChild as HTMLElement).style.transform='';return}
 /* phones: the right side acts the instant your finger lands, even mid-run */if(!mapTapAt(g)){PRESS.on=true;PRESS.id=e.pointerId;PRESS.x=e.clientX;PRESS.y=e.clientY;tap(true)}});
export const tapStart: Record<number, any>={};
cv.addEventListener('pointermove',e=>{const st=sticks.L;if(!st||st.id!==e.pointerId)return;const g=gp(e);let dx=g.x-st.x0,dy=g.y-st.y0;const d=Math.hypot(dx,dy);if(d>50){dx*=50/d;dy*=50/d}st.dx=dx;st.dy=dy;($('#stickL').firstChild as HTMLElement).style.transform=`translate(${dx}px,${dy}px)`});
export function endPtr(e: any){if(game.hp&&game.hp.drag){hpUp(e);return}if(pm.drag&&pm.drag.id===e.pointerId){pmUp(e);return}const st=sticks.L;if(st&&st.id===e.pointerId){sticks.L=null;$('#stickL').classList.add('hide');if(game.mapOpen&&e.type!=='pointercancel'&&Math.hypot(st.dx,st.dy)<10&&performance.now()-st.t0<350)mapTapAt({x:st.x0,y:st.y0});return}
 const t=tapStart[e.pointerId];delete tapStart[e.pointerId];if(!t||e.type==='pointercancel')return;const g=gp(e);if(Math.hypot(g.x-t.x,g.y-t.y)<24&&performance.now()-t.t<450&&!mapTapAt(g))tap(true)}
cv.addEventListener('pointerup',endPtr);
cv.addEventListener('pointercancel',endPtr);
