// The game's drawing area. On a portrait touch screen the game turns sideways (game.ROT), so its width is the screen's height.
import { game } from './state';

/** Game width and height in CSS pixels. */
export const gW = (): number => game.ROT ? game.VH : game.VW, gH = (): number => game.ROT ? game.VW : game.VH;
