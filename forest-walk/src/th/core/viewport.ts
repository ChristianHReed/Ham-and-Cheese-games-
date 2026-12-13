/* Fitting the game to the screen (phase 2 split from main.ts, code moved verbatim): measuring the viewport (iOS quirks included), resizing the renderer, and blocking zoom and text selection gestures. */
import { game } from './state';
import { view } from '../camera/view';
import { $ } from './util';
import { gW, gH } from './screen';
import { R, cam } from '../render/scene';
/** forest walk: main.ts sets this to fit the forest camera to the new aspect. */
export const fit = { onAspect: (_a: number) => {} };
import { OL } from '../render/materials';

// Always sideways: a portrait touch screen turns the whole game 90 degrees, so it plays the same as landscape.
// iPhone home-screen app: iOS reports a viewport one status bar too short while the page is drawn from the very top,
// which left a blank strip and put the clock under the status bar. There the screen size is the truth.
export const IOS_APP=(navigator as any).standalone===true;
game.VW=innerWidth;
game.VH=innerHeight;
export function measure(){let w=innerWidth,h=innerHeight;const v=window.visualViewport;if(v){w=Math.max(w,Math.round(v.width));h=Math.max(h,Math.round(v.height))}
 /* iOS Safari: the toolbars float over the page, so fill the large viewport (behind them) instead of leaving a bar */
 if(!IOS_APP){const L=document.getElementById('lvh');if(L){w=Math.max(w,L.offsetWidth);h=Math.max(h,L.offsetHeight)}}
 if(IOS_APP){const a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height);if(h>=w){w=Math.max(w,a);h=Math.max(h,b)}else{w=Math.max(w,b);h=Math.max(h,a)}}game.VW=w;game.VH=h}
view.baseFov=42;
game.ROT=false;
game.SAFE_T=0;
export function resize(){const H=document.documentElement,st=H.style;
 measure();game.ROT=false;H.classList.toggle('portrait',game.VH>game.VW&&(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0));/* portrait phones get the Turn your phone card instead of a turned game */
 const cs=getComputedStyle($('#safe')),sa=[cs.paddingTop,cs.paddingRight,cs.paddingBottom,cs.paddingLeft];
 if(IOS_APP&&game.ROT)sa[0]=Math.max(parseFloat(sa[0])||0,54)+'px';// keep clear of the status bar (now on the game's left edge)
 const[t,r,b,l]=game.ROT?[sa[1],sa[2],sa[3],sa[0]]:sa;// game top/right/bottom/left = screen right/bottom/left/top when turned
 st.setProperty('--st',t);game.SAFE_T=parseFloat(t)||0;st.setProperty('--sr',r);st.setProperty('--sb',b);st.setProperty('--sl',l);
 st.setProperty('--sw',game.VW+'px');st.setProperty('--gw',gW()+'px');st.setProperty('--gh',gH()+'px');H.classList.toggle('short',gH()<=430);
 R.setSize(gW(),gH());OL.w.value=4/gH();OL.asp.value=gW()/gH();fit.onAspect(gW()/gH())}
addEventListener('resize',resize);
window.visualViewport&&window.visualViewport.addEventListener('resize',resize);
setInterval(()=>{const w=game.VW,h=game.VH;measure();if(w!==game.VW||h!==game.VH)resize()},1000);
/* forest walk: main.ts calls resize() once the forest camera is ready */
// iOS doesn't always fire resize after a turn
addEventListener('orientationchange',()=>setTimeout(resize,150));
// iPhone: no double-tap zoom, pinch zoom, long-press callouts or text highlighting outside text boxes
export const isField=(t: any)=>t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA');
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('dblclick',e=>e.preventDefault());
document.addEventListener('selectstart',e=>{if(!isField(e.target))e.preventDefault()});
document.addEventListener('contextmenu',e=>{if(!isField(e.target))e.preventDefault()});
document.addEventListener('touchstart',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
{let lastEnd=0;document.addEventListener('touchend',e=>{const n=e.timeStamp;if(n-lastEnd<350&&!isField(e.target)&&!(e.target as Element).closest('button,#crows'))e.preventDefault();lastEnd=n},{passive:false})}
