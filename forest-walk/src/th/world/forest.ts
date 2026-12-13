// The bridge between Tide Hollow's game code and the forest: the forest's ground, solids and edge.
// main.ts fills `forest.solids` once the world is populated.
// @ts-ignore: plain JS module
import { heightAt, boundaryRadius, START, clearings } from '../../world/layout.js';

export const forest: { solids: any; camSolids: any; minutes: number; start: { x: number; z: number; yaw: number }; clearings: { x: number; z: number; r: number }[] } = {
  solids: null,
  camSolids: null,
  minutes: 720,
  start: START,
  clearings,
};
export const fHeight = (x: number, z: number): number => heightAt(x, z);
/** How far out you can walk at this angle (the forest's soft edge, less a margin). */
export const fEdge = (x: number, z: number): number => boundaryRadius(x, z) - 3;

/** How much higher than your feet a rock or log can be and still be stepped onto without jumping. */
export const STEP = 0.3;
/** The top of a rock or a fallen log at x,z (they're what you can stand on), or -Infinity if this solid isn't
    one of those or x,z isn't over it. Rocks are domes; a log is a row of circles with a rounded top. */
export function solidTop(c: any, x: number, z: number): number {
  const o = c.data; if (!o) return -Infinity;
  const dx = x - c.x, dz = z - c.z, d2 = dx * dx + dz * dz;
  if (o.len !== undefined) { // a log
    const R = c.r; if (d2 > R * R) return -Infinity;
    return fHeight(c.x, c.z) + o.radius * 0.7 + o.radius * (0.55 + 0.45 * Math.sqrt(1 - d2 / (R * R)));
  }
  if (o.sy !== undefined && o.size !== undefined) { // a rock
    const R = o.size * 1.05; if (d2 > R * R) return -Infinity;
    return o.y + o.size * o.sy * 1.33 * Math.sqrt(1 - d2 / (R * R));
  }
  return -Infinity;
}
/** The ground under x,z for feet at height `feet`: the terrain, or the top of a rock or log you're on (or close enough
    above to land on / step up onto). `reach` widens the catch for a fast fall. */
export function groundAt(x: number, z: number, feet: number, reach = STEP): number {
  let g = fHeight(x, z);
  if (forest.solids) forest.solids.query(x, z, 2.5, (c: any) => {
    const t = solidTop(c, x, z);
    if (t > g && feet >= t - reach) g = t;
  });
  return g;
}
/** Is this solid a wall for feet at this height? Rocks and logs aren't once you're up level with them. */
export function blocks(c: any, x: number, z: number, feet: number): boolean {
  if (!isFinite(feet)) return true;
  const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), o = c.data;
  if (!o || (o.len === undefined && o.sy === undefined)) return true; // trunks are always walls
  const R = o.len !== undefined ? c.r : o.size * 1.05, k = d > R * 0.85 ? R * 0.85 / (d || 1) : 1;
  const t = solidTop(c, c.x + dx * k, c.z + dz * k);
  return feet < t - STEP;
}

/** Is the straight line between a and b hidden by a trunk, a rock or a log, or is b tucked in a bush? (forest walk, hamilton) */
export function sightBlocked(ax: number, az: number, bx: number, bz: number): boolean {
  if (forest.camSolids && forest.camSolids.near(bx, bz, 0)) return true;
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
  if (!forest.solids || L < 2) return false;
  for (let s = 1; s < L - 0.6; s += 0.5) {
    const x = ax + dx * s / L, z = az + dz * s / L;
    if (forest.solids.near(x, z, 0)) return true;
    if (forest.camSolids && forest.camSolids.near(x, z, -0.2)) return true;
  }
  return false;
}
