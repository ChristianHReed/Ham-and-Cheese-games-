// Tide Hollow's ground questions, answered by the forest. There is no sea, dock or room here.
import { fHeight } from './forest';

export const ROOM = { x: 1e6, y: -40, z: 0, W: 10, D: 10 };
export const DOCK_L = 16;
export const G_SEA = 0, G_SAND = 1, G_GRASS = 2, G_PATH = 3, G_COBBLE = 4;
/** No ground grid: kickUp checks G.splat and does nothing without it. */
export const G: any = { splat: null, t: new Uint8Array(0), gs: new Float32Array(0) };
export const gCell = (_x: number, _z: number) => -1;
export const groundY = (x: number, z: number) => fHeight(x, z);
export const landY = groundY;
export const isSwim = (_x: number, _z: number) => false;
export const onDock = (_x: number, _z: number) => false;
export const onRamp = (_x: number, _z: number) => false;
export const near = (x: number, z: number, list: any[], d: number) => list.some((o: any) => Math.hypot(o.x - x, o.z - z) < d + (o.r || 0));
export const dockW = (u: number, v: number) => ({ x: u, z: v });
