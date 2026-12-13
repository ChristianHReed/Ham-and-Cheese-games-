/* Tactile buttons (phase 2 split from main.ts, code moved verbatim): buttons press in and spring back with a haptic tick, and fast taps for phones. */
import { game } from '../core/state';
import { tapSound } from '../audio/sound';

/* ---------- tactile buttons: press in, spring back, a soft pop and a haptic tick ---------- */
// iPhone Safari has no vibration API, but toggling a native switch control gives a real haptic tick (iOS 18+)
export const hapSw=(()=>{const l=document.createElement('label');l.setAttribute('aria-hidden','true');l.style.cssText='position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
 const i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');i.tabIndex=-1;l.appendChild(i);document.body.appendChild(l);return l})();
export function haptic(){const ae=document.activeElement;if(ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'))return;// don't pull focus out of a text box
 if(navigator.vibrate){try{navigator.vibrate(12)}catch(e){}return}try{hapSw.click()}catch(e){}}
export const TACT='button,.pb,.slot.full';
game.pressedEl=null;
game.pressedId=null;
document.addEventListener('pointerdown',e=>{const b=(e.target as Element).closest<HTMLButtonElement>(TACT);if(!b||b.disabled||b.closest('label')===hapSw)return;game.pressedEl=b;game.pressedId=e.pointerId;b.classList.remove('boing');b.classList.add('press');tapSound();if((navigator as any).vibrate||e.pointerType!=='touch')haptic()},true);
export function unpress(e?: PointerEvent){if(!game.pressedEl||(e&&e.pointerId!==game.pressedId))return;/* only the finger that pressed it lets go */const b=game.pressedEl;game.pressedEl=null;b.classList.remove('press');void b.offsetWidth;b.classList.add('boing');setTimeout(()=>b.classList.remove('boing'),360);
 if(e&&e.type==='pointerup'&&e.pointerType==='touch'&&!navigator.vibrate)haptic()}
// iOS only lets the tick through on the finger lifting
document.addEventListener('pointerup',unpress,true);
document.addEventListener('pointercancel',unpress,true);
/* fast taps: phones drop the click on a second finger (say, a button tapped while your thumb is on the move stick),
   so a touch that starts and ends on a button fires it right away; the late native click, if any, is swallowed */
export const FAST='button,.pb';
export const fastPtr: Record<number, any>={};
document.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;const b=(e.target as Element).closest<HTMLButtonElement>(FAST);if(b&&!b.disabled&&!b.closest('#bag'))fastPtr[e.pointerId]={b,x:e.clientX,y:e.clientY}},true);
document.addEventListener('pointercancel',e=>{delete fastPtr[e.pointerId]},true);
document.addEventListener('pointerup',e=>{const f=fastPtr[e.pointerId];delete fastPtr[e.pointerId];if(!f||f.b.disabled||Math.hypot(e.clientX-f.x,e.clientY-f.y)>18)return;
 const over=document.elementFromPoint(e.clientX,e.clientY);if(!over||!f.b.contains(over))return;game.fastT=performance.now();game.fastXY=[e.clientX,e.clientY];f.b.click()},true);
game.fastT=0;
game.fastXY=[0,0];
document.addEventListener('click',e=>{if(e.isTrusted&&game.fastT&&performance.now()-game.fastT<800&&Math.hypot(e.clientX-game.fastXY[0],e.clientY-game.fastXY[1])<30){game.fastT=0;e.stopImmediatePropagation();e.preventDefault()}},true);
