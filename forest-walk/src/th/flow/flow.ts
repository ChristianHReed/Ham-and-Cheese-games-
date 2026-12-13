// Game flow in the forest: make your character the first time, pick a class, then walk.
import { $ } from '../core/util';
import { sticks } from '../core/input';
import { game } from '../core/state';
import { needClass } from '../ui/classpick';
import { renderHUD } from '../net/party';
import { toggleBag, renderEq, clearBagDrag } from '../ui/inventory';
import { toggleEmotes } from '../entities/emotes';

const GAME_UI = ['#hud', '#side', '#act', '#tools', '#eqChip', '#clock'];
export function hideGameUI() {
  clearBagDrag(); toggleBag(false); toggleEmotes(false);
  GAME_UI.forEach(s => $(s).classList.add('hide'));
  sticks.L = null; $('#stickL').classList.add('hide');
}
export function startPlay() {
  game.mode = 'play';
  ['#hud', '#side', '#tools', '#clock'].forEach(s => $(s).classList.remove('hide'));
  renderHUD(); renderEq();
  needClass(() => {});
}
