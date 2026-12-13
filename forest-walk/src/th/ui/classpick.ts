// The class picker: shown the first time you play on an island (each island is its own world), before you customize
// your character on a brand-new one. Your pick sets the island's starting weapon and a head start in your traits.
import { game } from '../core/state';
import { $ } from '../core/util';
import { CLASSES, classOf } from '../core/classes';
import { ICON, INAME } from './icons';
import { TRAITS, refreshHPMax } from './traits';
import { giveSword, save } from '../save/profile';
import { renderBag, renderBagIcon } from './inventory';
import { makeMe } from '../entities/player';
import { NET } from '../net/room';
import { renderHUD } from '../net/party';
import { tapSound } from '../audio/sound';
import { toast } from '../entities/critters';

let then: (()=>void)|null=null;
function render(){$('#clsList').innerHTML=CLASSES.map(c=>`<button class="clsC" type="button" data-cls="${c.k}" style="--cc:${c.color}"><div class="ci">${ICON[c.weapon]||''}</div><b>${c.name}</b><span class="wp">Starts with: ${[INAME[c.weapon],c.extra?INAME[c.extra].toLowerCase():'',c.pack==='big'?'a big backpack (7 slots)':'a backpack (4 slots)'].filter(Boolean).join(', ').replace(/, ([^,]*)$/,' and $1')}</span><small>${c.blurb}</small><ul>`+
 TRAITS.map(t=>`<li><span>${t.name}</span><i>${[0,1,2,3].map(n=>`<u class="${n<(c.bonus[t.k]|0)?'on':''}"></u>`).join('')}</i></li>`).join('')+`</ul></button>`).join('')}
/** Runs next() once this island has a class, asking for one first if it hasn't. */
export function needClass(next: ()=>void){if(classOf(game.P.cls)){next();return}then=next;render();
 document.querySelectorAll('.modal').forEach(m=>m.classList.add('hide'));$('#mClass').classList.remove('hide');game.paused=true}
$('#clsList').addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-cls]');if(!b)return;const c=classOf(b.dataset.cls);if(!c)return;
 const P=game.P;P.cls=c.k;P.gotSword=false;giveSword();refreshHPMax();save('class',true);if(game.me&&game.mode!=='intro'){makeMe();NET.send({t:'look',app:P.app,name:P.username})}renderBagIcon();renderBag();renderHUD();tapSound();
 $('#mClass').classList.add('hide');game.paused=false;toast(`You're a ${c.name}! Check your pockets.`);const n=then;then=null;if(n)n()});
