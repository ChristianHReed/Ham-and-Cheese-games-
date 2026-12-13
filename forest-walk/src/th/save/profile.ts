/* Your player profile (phase 2 split from main.ts, code moved verbatim): loading and fixing the saved profile, pockets, the world reset, levels and saving. */
import { classOf } from '../core/classes';
import { game } from '../core/state';
import type { Profile } from '../core/types';
import { ROOM } from '../world/terrain';
import { store } from './store';
import { uid } from '../core/util';
import { randomApp, fixApp } from '../entities/appearance';
import { NET } from '../net/room';
import { DB } from './db';

/* ---------- player profile ---------- */
game.roomG=null;
game.indoor=null;
/* the town hall's own room (hamilton 2026-12-07): bigger, taller, with a permit desk inside. RM is whichever room you're in */
game.hallCols=[];
game.hallG=null;
game.RM=ROOM;
/* inside a home: see the room code below */
game.P=store.get('th_player',null as unknown as Profile);
if(!game.P||!game.P.app){game.P={id:uid(),username:'',app:randomApp(),level:1,xp:0,visited:{},created:Date.now()} as Profile;store.set('th_player',game.P)}
delete game.P.bag;
game.P.visited=game.P.visited||{};
fixApp(game.P.app);
game.P.ward=game.P.ward||{shirt:['tee'],pants:['pants'],shoes:['sneakers'],hat:['none']};
game.P.wNew=game.P.wNew||[];
/* 2 pockets you always have, plus 4 backpack slots once you wear a backpack (P.pack). null = empty */
export const POCKETS=2,INV_N=9;/* 2 pockets, then up to 7 backpack slots (the big backpack) */
{const ok=(k: string)=>k==='backpack'||k==='sword'||k==='dual'||k==='bow'||k==='dagger'||k==='bigpack'||k==='fruit';/* forest walk: weapons, berries, and the backpack that holds them */let inv=Array.isArray(game.P.inv)?game.P.inv.slice(0,INV_N).map((k: string|null)=>k&&ok(k)?k:null):[];while(inv.length<INV_N)inv.push(null);
 if((game.P.invV|0)<4){/* 2026-12-06: everyone starts over with empty pockets and gets the starter backpack from Thomas */inv=inv.map(()=>null);game.P.pack=null;game.P.metThomas=false;game.P.gotKit=false;game.P.tipN=0;game.P.thomasQ=[];game.P.gotSword=false;game.P.invV=4}game.P.inv=inv}
/* world reset (hamilton 2026-12-06): every island, kit and item starts over; your account, looks, level, friends and photos stay */
export const WORLD_EPOCH=2;
if((store.get('th_world',1) as number)!==WORLD_EPOCH){store.set('th_islands',{});store.set('th_town',null);game.P.kits={};game.P.kitCode=null;game.P.inv=Array(INV_N).fill(null);game.P.pack=null;game.P.packInv=null;game.P.metThomas=false;game.P.gotKit=false;game.P.thomasQ=[];game.P.newI=[];game.P.tipN=0;game.P.gotSword=false;game.P.visited={};store.set('th_player',game.P);store.set('th_world',WORLD_EPOCH)}
/* combat (hamilton 2026-12-09): everyone starts with a sword in their pockets, once */
/** Every island's kit gets its class's starting weapon once (pockets are per island), as soon as a class is picked.
    Waits for a free slot if they're all full. */
export function giveSword(){const P=game.P,cl=classOf(P.cls);if(P.gotSword||!cl)return;
 /* everyone starts wearing their class's backpack (hamilton): a Bandit's big one, a plain one for the rest */
 if(!P.pack){const loose=P.inv.findIndex((k,n)=>n<POCKETS&&(k==='backpack'||k==='bigpack'));if(loose>=0)P.inv[loose]=null;P.pack=cl.pack;if(P.app)P.app.pack=P.pack}
 else if(P.pack==='brown'&&cl.pack==='big'){P.pack='big';if(P.app)P.app.pack='big';const i=P.inv.findIndex((k,n)=>!k&&n<INV_N);if(i>=0)P.inv[i]='backpack'}/* trade up, keeping the old one */
 const size=P.pack==='big'?7:P.pack?4:0;
 for(const w of [cl.weapon,cl.extra].filter(Boolean)){const all=[...P.inv,...(P.packInv||[])];if(all.includes(w))continue;
  const i=P.inv.findIndex((k,n)=>!k&&n<POCKETS+size);if(i>=0)P.inv[i]=w;else{const j=P.packInv?P.packInv.indexOf(null):-1;if(j<0)return;P.packInv![j]=w}}
 P.gotSword=true;store.set('th_player',P)}
giveSword();
if(!game.P.inv.includes('fruit'))game.P.fruit=0;
if(game.P.app)game.P.app.pack=game.P.pack||null;
game.P.eq=null;
/* settings (moved here from the passport so they exist before any module reads them) */
game.P.set=Object.assign({sound:true,keepBag:false},game.P.set||{});
/* you always arrive on an island empty-handed */
/** Levels are counted from 0 on screen (a fresh world starts you at 0); inside, the first level is still 1. */
export const shownLv=(l: any)=>Math.max(0,(l|0)-1);
export const need=(l: number)=>Math.round(30*Math.pow(l,1.35));
export let lastSave=0;
export function save(why?: string,force?: boolean){NET.stats();const n=Date.now();if(force||n-lastSave>6000){DB.savePlayer(game.P,why);lastSave=n}else store.set('th_player',game.P)}
