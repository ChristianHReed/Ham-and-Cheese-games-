// Weather is the forest's own; these are calm defaults for the ported code.
export const WX: any = { k: { c: 0, r: 0, s: 0, f: 0, b: 0 }, kind: 'sunny' };
import { forest } from './forest';
/** The forest's time of day, in minutes after midnight (main.ts keeps it in step with the sky). */
export const hostMinutes = () => forest.minutes;
