// The menu (hamilton): a hamburger button in the corner opens it. Passport, settings, and Restart, which wipes this
// forest's save and takes you back to making your character.
import { $ } from '../core/util';
import { game } from '../core/state';
import { openModal, closeModals } from './modals';
import { openMine } from './passport';

const view = (sure: boolean) => { $('#mnMain').classList.toggle('hide', sure); $('#mnSure').classList.toggle('hide', !sure); };
$('#bMenu').onclick = () => { if (game.mode !== 'play') return; view(false); openModal('mMenu'); };
$('#mnPass').onclick = () => { closeModals(); openMine(); };
$('#mnRestart').onclick = () => view(true);
$('#mnKeep').onclick = () => view(false);
$('#mnGo').onclick = () => {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('fw.')) localStorage.removeItem(k); } catch (e) { /* storage unavailable */ }
  location.reload();
};
