// The game's shared, changing state: the values that most of the game reads and many parts change.
// It lives on one object so that modules split out of main.ts can read and set it
// (an imported `let` can't be reassigned from another module).
//
// The shapes of the bigger objects live in core/types.ts.
import type * as THREE from 'three';
import type { Profile, Island, LocalPlayer, Member, Civic, Hall, ThomasState, Appearance, Building, TownHall } from './types';

export type Mode = 'load' | 'title' | 'intro' | 'custom' | 'play' | string;

export interface GameState {
  /** What the game is doing: title screen, wake-up intro, character builder, playing... */
  mode: Mode;
  /** Menu open: the world keeps drawing but you don't move. */
  paused: boolean;
  /** Your saved profile: name, looks, level, pockets, kits, visited islands (saved to th_player). */
  P: Profile;
  /** The island you're on (null on the title screen before the background island loads). */
  island: Island | null;
  /** You: your character, position and movement; null on the title screen. */
  me: LocalPlayer | null;
  /** Everyone on the island including you, in arrival order (shown as the HUD's player boxes). */
  party: Member[];
  /** The other characters on screen: other players (net) or simulated friends in the offline demo. */
  bots: Member[];
  /** Player id of the host (whose clock sets the time of day). */
  hostId: string | null;
  /** The home or hall you're inside, or null outdoors. */
  indoor: { h: Building; leaving?: boolean; back?: { x: number; z: number } } | null;
  /** The room layout in use (a home's room or the town hall's). */
  RM: { x: number; y: number; z: number; W: number; D: number; [k: string]: number } | null;
  /** Seconds since the game started (drives animations). */
  T: number;
  /** Touch controls are in use. */
  touchMode: boolean;
  /** Thomas, the island's helper, once he exists. */
  thomas: ThomasState | null;
  /** Island-wide build state: town hall, paths, dock, ground, trees. */
  civic: Civic;
  /** The island outline's three wave offsets, from the island seed (see world/terrain shapeF). */
  S: { a: number; b: number; c: number };
  /** Where the dock sits: position, rotation and its cos/sin, or null when there's none. */
  dock: { x: number; z: number; rot: number; c: number; s: number } | null;
  /** Placed bridges, with their deck shape (see world/terrain bridgeY). */
  bridges: any[];
  /** The town meeting in the hall, while one is on. */
  hall: Hall | null;
  /** Built rooms (scene groups) for a home and the town hall, made once on first visit. */
  roomG: THREE.Group | null;
  hallG: THREE.Group | null;
  /** The paper map is open. */
  mapOpen: boolean;
  /** Character builder: how far you've spun the preview, and the look being edited. */
  cYaw: number;
  A: Appearance | null;
  /** Something being placed (a building, sign or object) and the permit being placed, if any. */
  placing: any;
  hp: any;
  /** Things you bump into, and the island's trees. */
  colliders: any[];
  trees: any[];
  /** Placed objects (lamps, fountains, bridges...) with their scene groups. */
  objList: any[];
  /** The town hall once built; players' homes and Thomas's, by id. */
  townhall: TownHall | null;
  houses: Record<string, Building>;
  npcHouses: Record<string, Building>;
  /** Screen: true when the game is turned sideways on a portrait screen; the measured viewport; the safe-area top inset. */
  ROT: boolean;
  VW: number;
  VH: number;
  SAFE_T: number;
  /** The shared felt-wool canvas, made the first time something felted is drawn. */
  FELT: HTMLCanvasElement | null;
  /** Every place you can sit or lie in the rooms that are built: {x, z, y, yaw, room, furn, lie}. */
  seatSpots: any[];
  /** Island map redraw counter; the walkable paths Thomas follows; painted ground cells ("x,z" -> kind); tree edits {rm, add}. */
  mapV: number;
  pathSet: Set<string>;
  gOv: Map<string, string>;
  treeEd: { rm: string[]; add: [number, number, string, number?][] };
  /** Island scenery: fence cells, mesh and colliders; placed-object index key; the sand-path mesh; the dock's start and group. */
  fenceMap: Map<string, any>;
  fenceG: THREE.Object3D | null;
  fenceCols: any[];
  objKey: string;
  pathMesh: THREE.Mesh | null;
  DOCK0: { x: number; z: number; rot: number } | null;
  dockG: THREE.Group | null;
  /** Buttons and taps: the last fast tap (time, place) and the button being pressed. */
  fastT: number;
  fastXY: [number, number];
  pressedEl: HTMLElement | null;
  pressedId: number | null;
  /** Homes and rooms: the home-door timer, the town hall's colliders, notice-board colour, mail count. */
  homeT: ReturnType<typeof setTimeout> | 0;
  hallCols: any[];
  nbColor: number;
  mailN: number;
  /** Photos: the snapshot queue and cooldown, the album, the one open, the delete armed. */
  snapQ: boolean;
  snapCD: number;
  photos: any[];
  curPhoto: any;
  delArm: boolean;
  /** UI: map marker, pocket snapshot, delete-island code and callback, customizer tab, sign being edited, dropped items. */
  mark: { x: number; z: number } | null;
  invSnap: Set<string | null> | null;
  delCode: string | null;
  delFn: (() => void) | null;
  cTab: number;
  signEdit: any;
  drops: any[];
  /** Render resolution right now (drops on slow frames). */
  prNow: number;
}

/** Placeholder for fields the module that owns them sets while it loads (see each module), so the
 *  values stay exactly as before: the game never reads them before then. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const unset: any = undefined;

export const game: GameState = {
  mode: 'load', paused: false, P: null as unknown as Profile, island: null, me: null, party: [], bots: [], hostId: null,
  indoor: null, RM: null, T: 0, touchMode: false, thomas: null, civic: null as unknown as Civic,
  S: { a: 0, b: 0, c: 0 }, dock: null, bridges: [],
  hall: null, roomG: null, hallG: null, mapOpen: false, cYaw: 0, A: null, placing: null, hp: null,
  colliders: [], trees: [], objList: [], townhall: null, houses: {}, npcHouses: {},
  ROT: false, VW: 0, VH: 0, SAFE_T: 0, FELT: null, seatSpots: [],
  mapV: unset, pathSet: unset, gOv: unset, treeEd: unset,
  fenceMap: unset, fenceG: unset, fenceCols: unset, objKey: unset, pathMesh: unset, DOCK0: unset, dockG: unset,
  fastT: unset, fastXY: unset, pressedEl: unset, pressedId: unset,
  homeT: unset, hallCols: unset, nbColor: unset, mailN: unset,
  snapQ: unset, snapCD: unset, photos: unset, curPhoto: unset, delArm: unset,
  mark: unset, invSnap: unset, delCode: unset, delFn: unset, cTab: unset, signEdit: unset, drops: unset,
  prNow: unset,
};
