// What an islander can look like: options for the character builder, clothes, and fixing up older saved looks.
// Moved out of main.ts unchanged (migration phase 2).
import type { Appearance } from '../core/types';
import { pick } from '../core/util';

export const OPT: Record<string, string[]>={gender:['boy','girl']};
export const HAIRS=['crop','messy','spiky','swoop','quiff','curly','bob','bangs','wavy','long','pony','bun','twinbuns','braid','pigtails','none'];
export const HAIR_OLD: Record<string, string>={tuft:'crop'};
export const SKIN=['#ffe3cc','#f6c9a0','#e3a878','#c4865a','#8d5a3b','#5e3a26','#a8dcff','#c8b6ff'];
export const HAIRC=['#2b1d16','#6b3e22','#c8742c','#f2c94c','#f7f1e3','#ff6fa8','#4fb6ff','#7a5cff','#3fbf7f'];
export const CLOTH=['#ff5d5d','#ff9f43','#ffd93d','#6bd968','#2ec4b6','#4d9bff','#8f6bff','#ff7ac6','#ffffff','#3a3a4a'];
export interface CusRow { k: string; t: string; l: string; min?: number; max?: number; p?: string[]; ck?: string }
export const CUS: { tab: string; ward?: boolean; rows: CusRow[] }[]=[
 {tab:'Body',rows:[{k:'gender',t:'opt',l:'Boy or girl'},{k:'height',t:'range',l:'Height',min:.8,max:1.25},{k:'skin',t:'col',l:'Skin tone',p:SKIN}]},
 {tab:'Hair',rows:[{k:'hair',t:'hair',l:'Hairstyle'},{k:'hairC',t:'col',l:'Hair colour',p:HAIRC}]},
 {tab:'Clothes',ward:true,rows:[{k:'shirt',t:'wear',l:'Shirt',ck:'topC'},{k:'pants',t:'wear',l:'Pants',ck:'botC'},{k:'shoes',t:'wear',l:'Shoes',ck:'shoeC'},{k:'hat',t:'wear',l:'Hat'}]}
];
export const WEAR: Record<string, Record<string, string>>={shirt:{tee:'T-shirt',buttonup:'Suit & tie'},pants:{pants:'Pants'},shoes:{sneakers:'Sneakers',dress:'Dress shoes'},hat:{none:'No hat'}},WEAR_DEF: Record<string, string>={shirt:'tee',pants:'pants',shoes:'sneakers',hat:'none'};
export function wearOf(a: Appearance | null,slot: string){const v=a&&a[slot];return WEAR[slot][v]?v:WEAR_DEF[slot]}
export const fixApp=(a: any)=>{if(a&&!a.legacy){if(a.gender!=='girl')a.gender='boy';a.hair=HAIR_OLD[a.hair]||a.hair;if(!HAIRS.includes(a.hair))a.hair='crop'}return a};
export function randomApp(r=Math.random){return{height:+(0.85+r()*.35).toFixed(2),gender:pick(r,OPT.gender),hair:pick(r,HAIRS.slice(0,-1)),skin:pick(r,SKIN.slice(0,6)),hairC:pick(r,HAIRC),topC:pick(r,CLOTH),botC:pick(r,CLOTH),shoeC:pick(r,CLOTH)}}
