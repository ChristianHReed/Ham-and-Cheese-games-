// Local saves only. The profile itself is saved by save/profile.ts (localStorage key th_player).
import { store } from './store';
export const DB = {
  session: (..._a: any[]): any => null,
  islands: (): Record<string, any> => ({}),
  putIsland: (_i: any) => {},
  dropIsland: (_c: string) => {},
  op: (..._a: any[]) => {},
  savePlayer: (p: any, _why?: string) => store.set('th_player', p),
};
