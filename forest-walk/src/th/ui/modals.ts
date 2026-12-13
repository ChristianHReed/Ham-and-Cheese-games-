/* Modals (phase 2 split from main.ts, code moved verbatim): open, close and toasts. */
import { game } from '../core/state';
import { $$, $ } from '../core/util';
import { openCustom } from './customizer';
import { openPhotos } from '../world/rooms';
import { myId } from '../town/roles';
import { leaveIsland } from '../flow/titletown';
import { DB } from '../save/db';
import { removeBot, addBot } from '../net/party';
import { renderFList } from './passport';
import { toast } from '../entities/critters';

/* ---------- UI: modals ---------- */
game.mode='load';
export function openModal(id: string){$$('.modal').forEach(m=>m.classList.add('hide'));$('#'+id).classList.remove('hide');game.paused=true}
export function closeModals(){$$('.modal').forEach(m=>m.classList.add('hide'));game.paused=false;game.signEdit=null}
game.paused=false;
document.addEventListener('click',e=>{const t=(e.target as Element).closest('button');if(!t)return;
 
 if(t.hasAttribute('data-close')||(e.target as Element).classList.contains('modal'))closeModals();
 const go=t.dataset.go;if(go==='char'){closeModals();openCustom(false)}if(go==='share')openShare();if(go==='flist'){renderFList();openModal('mFList')}if(go==='photos')openPhotos();
 if(go==='leave'){const others=game.party.filter(p=>!p.you);$('#leaveTxt').textContent=others.length?`The host key will stay with ${others[0].name}. Your character and progress are saved.`:`You're the last one here, so the island gets saved to the database as you leave.`;openModal('mLeave')}
 if(t.dataset.kick)removeBot(t.dataset.kick)});
document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m&&!m.classList.contains('keep'))closeModals()}));
$('#bSim').onclick=()=>{addBot();renderFList()};
export function inviteText(){return`Hey! Come hang out on my island, ${game.island!.name} Open Tidehollow, tap "Join a friend's island" and type in code ${game.island!.code}. There's a spot on the dock with your name on it!`}
export function openShare(){$('#sName').textContent=game.island!.name;$('#sCode').textContent=game.island!.code;$('#sInvite').textContent=inviteText();$('#copied').textContent='';openModal('mShare');DB.op('Islands','read_code',{island_code:game.island!.code})}
export async function copy(txt: string){try{await navigator.clipboard.writeText(txt);$('#copied').textContent='Copied! Paste it to a friend.'}catch(e){const r=document.createRange();r.selectNodeContents($('#sInvite'));const s=getSelection()!;s.removeAllRanges();s.addRange(r);$('#copied').textContent='Copy was blocked here, so the invite is selected: copy it yourself.'}}
$('#bCopy').onclick=()=>copy(inviteText());
$('#bCopyCode').onclick=()=>copy(game.island!.code);
$('#bLeave').onclick=()=>{if(game.hall&&game.hall.by!==myId()){toast('You can leave once the town meeting is over');return}closeModals();leaveIsland()};
