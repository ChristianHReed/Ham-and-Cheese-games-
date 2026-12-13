// Player traits: HP, STR, DEX, ACCURACY and LUCK, raised with skill points (one per level gained). Opened from the
// passport, next to Customize character; the passport's details make way for the traits while it's open. Points are
// staged first (+1, or take them back), then spent for good after a confirm. Closing with points staged asks first.
import { game } from '../core/state';
import { classOf } from '../core/classes';
import { $ } from '../core/util';
import { save } from '../save/profile';
import { renderHUD } from '../net/party';
import { tapSound } from '../audio/sound';
import { toast } from '../entities/critters';

export const HP_PER=10;
export const TRAITS: {k:string;name:string;what:string;icon:string}[]=[
 {k:'hp',name:'HP',what:'Each point adds '+HP_PER+' max health.',icon:'<svg viewBox="0 0 32 32"><path d="M16 27C9 22 4 17.5 4 12a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 5.5-5 10-12 15z" fill="#ff4d5e" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round"/><path d="M9 11a3 3 0 0 1 3-3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>'},
 {k:'str',name:'STR',what:'Each point adds 2 damage to every sword hit.',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.4" stroke-linejoin="round"><path d="M11 11a5 5 0 0 1 10 0" fill="none"/><path d="M7 14h18l-2 13H9z" fill="#5b6b8c"/><circle cx="16" cy="20" r="2.2" fill="#dfe6f3" stroke="none"/></svg>'},
 {k:'dex',name:'DEX',what:'Swings cost less energy, and energy refills faster.',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="M5 22C9 10 18 6 28 6c-3 4-6 6-10 7 3 0 6-1 8-2-3 5-8 8-14 9 2 0 4 0 6-1-4 3-9 4-13 3z" fill="#4fb6ff"/><path d="M5 22l7-7" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/></svg>'},
 {k:'acc',name:'ACCURACY',what:'More critical hits (+3% each), and enemies dodge you less.',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3"><circle cx="16" cy="16" r="11" fill="#fff7e8"/><circle cx="16" cy="16" r="7" fill="#ff8fa8"/><circle cx="16" cy="16" r="3" fill="#e8505b"/></svg>'},
 {k:'luck',name:'LUCK',what:'More XP from enemies, and trees sometimes drop an extra fruit.',icon:'<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round"><circle cx="11.5" cy="11.5" r="5" fill="#6bd968"/><circle cx="20.5" cy="11.5" r="5" fill="#6bd968"/><circle cx="11.5" cy="20.5" r="5" fill="#6bd968"/><circle cx="20.5" cy="20.5" r="5" fill="#6bd968"/><path d="M16 16l5 11" fill="none" stroke-linecap="round"/></svg>'}];

/** Points spent on a trait, for good. */
const spentOn=(k: string)=>((game.P.tr||{})[k]|0);
/** The head start this island's class gives a trait. */
export const clsBonus=(k: string)=>{const c=classOf(game.P.cls);return c?c.bonus[k]|0:0};
/** A trait's level: points spent plus the class's head start. */
export const tr=(k: string)=>spentOn(k)+clsBonus(k);
const spent=()=>TRAITS.reduce((s,t)=>s+spentOn(t.k),0);
/** Skill points earned and not yet spent: one per level past the first. */
export const spFree=()=>Math.max(0,(game.P.level|0)-1-spent());
export const hpMaxOf=()=>100+HP_PER*tr('hp');
game.P.tr=game.P.tr||{};game.P.hpMax=hpMaxOf();
/** Max health follows the traits (and the class, which changes from island to island). */
export function refreshHPMax(){const P=game.P,was=P.hpMax||100;P.hpMax=hpMaxOf();P.hp=Math.min(P.hpMax,(P.hp??was)+Math.max(0,P.hpMax-was))}

const stage: Record<string,number>={};
const staged=()=>TRAITS.reduce((s,t)=>s+(stage[t.k]|0),0);
let mode: 'edit'|'confirm'|'guard'='edit',open=false;
const ARROW='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2 3 8h3v6h4V8h3z" fill="#2ec4b6" stroke="#3a2342" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const MINUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>';
const PLUS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>';
function render(){const el=$('#pTr'),free=spFree()-staged(),n=staged(),pts=`${n} point${n===1?'':'s'}`;
 el.innerHTML=`<div class="trHead">${ARROW}<span>Points</span><b>${free}</b></div>`+TRAITS.map((t,i)=>{const v=tr(t.k),s=stage[t.k]|0;
  return`<div class="trRow"><button class="trIc" type="button" data-tip="${t.k}" aria-label="What ${t.name} does">${t.icon}</button>`+
   `<button class="trSub" type="button" data-sub="${t.k}" ${s?'':'disabled'} aria-label="Take a point back from ${t.name}">${MINUS}</button>`+
   `<button class="trBar" type="button" data-tip="${t.k}" aria-label="What ${t.name} does"><span class="trN">${t.name}</span><b>${v}${s?`<em>+${s}</em>`:''}</b></button>`+
   `<button class="trAdd" type="button" data-add="${t.k}" ${free>0?'':'disabled'} aria-label="Add a point to ${t.name}">${PLUS}</button>`+
   (tipK===t.k?`<div class="trTip${i>2?' up':''}" role="status">${t.what}${clsBonus(t.k)?` Your ${classOf(game.P.cls)!.name} class gives +${clsBonus(t.k)}.`:''}</div>`:'')+`</div>`}).join('')+
  `<div class="trFoot">${mode==='edit'?`<button class="btn ghost" type="button" data-tr="back">Back</button><button class="btn sun" type="button" data-tr="ask" ${n?'':'disabled'}>Spend${n?' '+pts:''}</button>`:
   `<button class="btn ghost" type="button" data-tr="${mode==='guard'?'discard':'cancel'}">${mode==='guard'?'Discard':'Not yet'}</button><button class="btn trGo" type="button" data-tr="spend">Spend ${pts}</button>`}</div>`;
 renderTraitDot()}
let tipK='',tipT=0;
/** The new-points dot on the Player traits button (the HUD's passport card gets one in renderHUD). */
export function renderTraitDot(){const b=$('#pTraits');if(!b)return;let d=b.querySelector('.nb');if(spFree()>0&&!d){d=document.createElement('i');d.className='nb';b.append(d)}else if(spFree()<=0&&d)d.remove()}
function show(on: boolean){open=on;mode='edit';$('#pTraits').classList.toggle('on',on);$('.pinfo').classList.toggle('tron',on);for(const k in stage)stage[k]=0;$('#pTr').classList.toggle('hide',!on);$('.pinfo dl').classList.toggle('hide',on);$('#pActs').classList.toggle('hide',on);tipK='';if(on)render()}/* (the add-friend button is never shown on your own passport, so it's left alone) */
/** Called whenever the passport opens: it always starts on the details. */
/** Opening traits (or going back) never resizes the passport: the card keeps the taller of its two layouts (hamilton). */
export function lockPassHeight(you: boolean){const card=document.querySelector<HTMLElement>('#mPass .card.pass');if(!card)return;card.style.minHeight='';if(!you||open)return;
 const a=card.offsetHeight;show(true);const b=card.offsetHeight;show(false);card.style.minHeight=Math.max(a,b)+'px'}
export function resetTraits(){if(open)show(false);renderTraitDot()}
function spend(){const n=staged();if(!n)return;if(n>spFree()){toast('Not enough points');return}const P=game.P;P.tr=P.tr||{};let addHP=0;
 for(const t of TRAITS){const s=stage[t.k]|0;if(s){P.tr[t.k]=spentOn(t.k)+s;if(t.k==='hp')addHP+=s*HP_PER}stage[t.k]=0}
 const was=P.hpMax||100;P.hpMax=hpMaxOf();P.hp=Math.min(P.hpMax,(P.hp??was)+addHP);save('traits',true);renderHUD();tapSound();toast(n===1?'Point spent':n+' points spent');mode='edit';render();burst()}
/** Burst & Shine (hamilton): the passport flashes white, a shine sweeps across in 0.33 s and 14 sparks fly out. */
export function burst(){const card=document.querySelector<HTMLElement>('#mPass .card.pass');if(!card)return;card.classList.remove('burst');void card.offsetWidth;card.classList.add('burst');setTimeout(()=>card.classList.remove('burst'),700);
 const r=card.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;for(let i=0;i<14;i++){const sp=document.createElement('i');sp.className='pspark';const a=i/14*Math.PI*2+Math.random()*.3,d=Math.min(r.width,r.height)*.45+Math.random()*90;
  sp.style.left=cx+'px';sp.style.top=cy+'px';sp.style.setProperty('--dx',Math.cos(a)*d+'px');sp.style.setProperty('--dy',Math.sin(a)*d+'px');sp.style.background=['#fff','#ffd84a','#7cc0ff'][i%3];document.body.appendChild(sp);setTimeout(()=>sp.remove(),750)}}
$('#pTraits').addEventListener('click',()=>show(!open));
$('#pTr').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLButtonElement>('button');if(!b||b.disabled)return;
 if(b.dataset.add){if(spFree()-staged()>0){stage[b.dataset.add]=(stage[b.dataset.add]|0)+1;tapSound();mode='edit';render()}return}
 if(b.dataset.sub){stage[b.dataset.sub]=Math.max(0,(stage[b.dataset.sub]|0)-1);tapSound();mode='edit';render();return}
 if(b.dataset.tip){tipK=tipK===b.dataset.tip?'':b.dataset.tip;clearTimeout(tipT);if(tipK)tipT=window.setTimeout(()=>{tipK='';if(open)render()},3500);render();return}
 const a=b.dataset.tr;if(a==='back'){if(staged()){mode='guard';render()}else show(false)}else if(a==='ask'){mode='confirm';render()}else if(a==='cancel'){mode='edit';render()}
 else if(a==='discard'){show(false)}else if(a==='spend'){spend()}});
/* closing the passport (a tap outside it, or leaving for another screen) with points staged: confirm first */
const blocked=(e: Event)=>{if(!open||!staged()||$('#mPass').classList.contains('hide'))return false;const t=e.target as Element;
 return !t.closest('.card.pass')||!!t.closest('#pCustom,#bSet,#bAdmin')};
for(const ev of ['pointerdown','click'])document.addEventListener(ev,e=>{if(blocked(e)){e.stopImmediatePropagation();e.preventDefault();if(mode!=='guard'){mode='guard';render()}}},true);
