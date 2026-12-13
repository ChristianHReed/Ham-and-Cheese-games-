/* Emotes and reactions (phase 2 split from main.ts, code moved verbatim): the emote buttons, doing and stopping an emote, meeting reactions; plus a few item icons and names added here. */
import * as THREE from 'three';
import { ICON } from '../ui/icons';

import { game } from '../core/state';
import { $, cap } from '../core/util';

import { openChat, closeChat } from '../ui/chat';
import { closeMap } from '../ui/islandmap';
import { NET } from '../net/room';
import { INAME } from '../ui/icons';
import { EMOTES, REACTS } from './actions';
import type { Char } from '../core/types';

/* the red X also folds the map away */

/* ---------- emotes ---------- */
ICON.npchome=ICON.house;
/* clothing pictures for the Clothes grid, drawn in the colour you picked */
export function wearIcon(k: string,id: string,c: string){const S='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">',dk='#'+new THREE.Color(c).multiplyScalar(.78).getHexString(),jc=new THREE.Color(c),tie=jc.r>.6&&jc.g<.45?'#f2b705':'#d9213b';
 if(k==='shirt'&&id==='buttonup')return S+`<path d="M11 5h10l7 5-3 7-3-2v13H10V15l-3 2-3-7z" fill="${c}"/><path d="M12.5 5l3.5 11 3.5-11z" fill="#fbf6ec"/><path d="M12.5 5l3.5 11-5-5.5zM19.5 5L16 16l5-5.5z" fill="${dk}"/><path d="M15 7.5h2l.9 3.5L16 18l-1.9-7z" fill="${tie}"/><circle cx="16" cy="21.5" r=".9" fill="#3a2342" stroke="none"/><circle cx="16" cy="24.5" r=".9" fill="#3a2342" stroke="none"/></svg>`;
 if(k==='shirt')return S+`<path d="M11 5c1 2 3 3 5 3s4-1 5-3l7 5-3 6-3-2v14H10V14l-3 2-3-6z" fill="${c}"/><path d="M12.5 5.6c1 1.6 2 2.4 3.5 2.4s2.5-.8 3.5-2.4" fill="none" stroke="${dk}" stroke-width="1.4"/></svg>`;
 if(k==='pants')return S+`<path d="M9 5h14l2 22h-6l-3-14-3 14H7z" fill="${c}"/><path d="M9 8.5h14" stroke="${dk}"/></svg>`;
 if(k==='shoes'&&id==='dress'){const sc=c==='#fbf6ec'?'#3b2a2e':c;return S+`<path d="M3 21c0-4 3-6 7-6 3 0 5-3 6-6h3c0 4 2 6 6 7 3 1 4 3 4 5v3H3z" fill="${sc}"/><path d="M3 24h26" stroke-width="2.4"/></svg>`}
 if(k==='shoes')return S+`<path d="M3 20c0-5 3-8 6-8 2 0 3 2 6 2l3-5h4c1 4 4 6 7 7 1 .5 1 2 1 4H3z" fill="${c}"/><path d="M3 20h27v3.5c0 1-1 1.5-2 1.5H5c-1 0-2-.5-2-1.5z" fill="#fbf6ec"/><path d="M17 12l2 2M19.5 10.5l2 2" stroke-width="1.4"/></svg>`;
 if(k==='hat'&&id==='none')return S+`<circle cx="16" cy="16" r="10" fill="none" stroke="rgba(58,35,66,.45)" stroke-width="2.4"/><path d="M9 23L23 9" stroke="rgba(58,35,66,.45)" stroke-width="2.4"/></svg>`;
 return S+`<rect x="6" y="6" width="20" height="20" rx="5" fill="${c}"/></svg>`}
ICON.w_buttonup=wearIcon('shirt','buttonup','#2b3a67');
ICON.w_dress=wearIcon('shoes','dress','#3b2a2e');
ICON.shovel='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-linejoin="round" stroke-linecap="round"><path d="M26 5 13 18" stroke-width="5"/><path d="M26 5 13 18" stroke="#a8743f" stroke-width="2.4"/><path d="M23 3l6 6" stroke-width="4.4"/><path d="M23 3l6 6" stroke="#a8743f" stroke-width="1.8"/><path d="M15 12l5 5-7 8c-2.4 2.4-5.6 2.4-7.4.6S4 20.4 6.6 18z" fill="#c9ced6" stroke-width="2.2"/></svg>';
ICON.water='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.3" stroke-linejoin="round"><rect x="5" y="5" width="22" height="22" rx="4" fill="#26c6da"/><path d="M9 13c2-2 3.5 2 5.5 0s3.5 2 5.5 0 3 2 3 0M9 20c2-2 3.5 2 5.5 0s3.5 2 5.5 0 3 2 3 0" fill="none" stroke="#e8fbff" stroke-width="1.8" stroke-linecap="round"/></svg>';
ICON.dock='<svg viewBox="0 0 32 32" stroke="#3a2342" stroke-width="2.2" stroke-linejoin="round"><rect x="3" y="20" width="26" height="9" rx="1" fill="#26c6da" stroke="none"/><rect x="4" y="11" width="24" height="8" rx="1.5" fill="#c98d5a"/><path d="M10 11v8M16 11v8M22 11v8" stroke-width="1.6"/><path d="M8 19v8M24 19v8" stroke="#8b5a3c" stroke-width="3"/></svg>';
Object.assign(INAME,{shovel:'Shovel',water:'Water',dock:'Dock'});
export const EICON: Record<string, string>={wave:'<svg viewBox="0 0 24 24" fill="#ffd2a8" stroke="#3a2342" stroke-width="2" stroke-linejoin="round"><path d="M7 21c-3-3-4-6-4-9l2-1 3 3V4a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8c0 4-3 8-7 8z"/></svg>',
 dance:'<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linecap="round"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="3" fill="#ff7ac6"/><circle cx="17.5" cy="16" r="3" fill="#ff7ac6"/></svg>',
 sleep:'<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h7l-7 8h7M14 4h6l-6 7h6"/></svg>',
 sit:'<svg viewBox="0 0 24 24" fill="none" stroke="#3a2342" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v10h11v8M7 13v8M7 9h9"/></svg>'};
export function renderEmotes(){const cur=game.me&&game.me.c.emote&&game.me.c.emote.k;$('#emotes').innerHTML=EMOTES.map(k=>`<button type="button" class="btn ghost ${cur===k?'on':''}" data-em="${k}">${EICON[k]}${cap(k)}</button>`).join('')}
// emotes sit in the chat panel now: T opens it without the keyboard
export function toggleEmotes(v?: boolean){const open=!$('#chatBar').classList.contains('hide'),want=v===undefined?!open:v;if(want)openChat(true);else if(open)closeChat()}
export function doEmote(k: string){if(!game.me||game.hall)return;closeMap();if(game.me.c.emote&&game.me.c.emote.k===k){stopEmote();return}game.me.c.act=null;game.me.c.emote={k,t:0};NET.fx(6,EMOTES.indexOf(k)+1)}
export function react(c: Char,k: string){c.react={k,t:0,d:(<Record<string, number>>{clap:2.2,wave:2.4,shake:1.6,nod:1.6,facepalm:2.4,laugh:2.2})[k]||2}}
export function doReact(k: string){if(!game.me||!game.hall||game.hall.phase!=='meet')return;react(game.me.c,k);NET.fx(10,REACTS.indexOf(k)+1)}
export function stopEmote(){if(game.me&&game.me.c.emote){game.me.c.emote=null;NET.fx(6,0)}}
$('#emotes').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-em]');if(!b)return;e.preventDefault();doEmote(b.dataset.em!);closeChat()});
