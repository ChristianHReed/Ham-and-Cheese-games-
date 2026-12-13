// Where things can stand in the forest, and where you wake up.
import { game } from '../core/state';
import { forest, fEdge, fHeight } from './forest';

export const walkable = (x: number, z: number) =>
  Math.hypot(x, z) < fEdge(x, z) - 1 && !(forest.solids && forest.solids.near(x, z, 0.5));
export function polar(r: number, a: number) { return [Math.cos(a) * r, Math.sin(a) * r]; }
export function spawnPt() { const s = forest.start; return { x: s.x, z: s.z, y: fHeight(s.x, s.z), yaw: s.yaw }; }
export function toSpawn() { const s = spawnPt(); game.me!.pos.set(s.x, s.y, s.z); game.me!.yaw = s.yaw; game.me!.by = undefined; (game.me as any).fy = undefined; }
