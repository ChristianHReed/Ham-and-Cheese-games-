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
