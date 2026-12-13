// Shapes of the game's shared state (see core/state.ts). Types only: nothing here exists at run time.
import type * as THREE from 'three';

/** A built character: the scene group, rig, parts and per-frame animation state (entities/character.ts buildChar).
 *  It carries many animation fields set from several modules, so only the common ones are named. */
export interface Char {
  g: THREE.Group;
  rig: THREE.Group;
  head: THREE.Object3D;
  tag: THREE.Sprite | null;
  name: string;
  [k: string]: any;
}

/** How a character looks: body, hair, clothes and their colours (entities/appearance.ts). The customizer
 *  and the wardrobe read and write it by key, so other keys are allowed. */
export interface Appearance {
  gender?: string;
  height?: number;
  hair?: string;
  hairC?: string;
  skin?: string;
  topC?: string;
  botC?: string;
  shoeC?: string;
  head?: string;
  nose?: string;
  pack?: string | null;
  username?: string;
  legacy?: boolean;
  [k: string]: any;
}

/** An item kit: what you carry on one island (flow/flow.ts KIT_KEYS). */
export interface Kit {
  ward?: Record<string, string[]>;
  wNew?: string[];
  gotSuit?: boolean;
  inv?: (string | null)[];
  pack?: string | null;
  packInv?: (string | null)[] | null;
  eq?: string | null;
  metThomas?: boolean;
  gotKit?: boolean;
  /** Tips Thomas still has to tell (indexes into TIPS; -1 = done). */
  thomasQ?: number[];
  newI?: string[];
  /** this island's kit has been handed its class's starting weapon */
  gotSword?: boolean;
  /** the class picked for this island (core/classes.ts) */
  cls?: string | null;
  /** progress is per island too: every world is a fresh start */
  level?: number;
  xp?: number;
  tr?: Record<string, number>;
  hp?: number;
  hpMax?: number;
  coins?: number;
  fruit?: number;
}

/** Your saved profile (save/profile.ts; stored as th_player). */
export interface Profile extends Kit {
  id: string;
  username: string;
  app: Appearance;
  level: number;
  xp: number;
  created?: number;
  visited: Record<string, any>;
  ward: Record<string, string[]>;
  wNew: string[];
  inv: (string | null)[];
  /** Counters that older saves may not have yet: always read them with `|0`. */
  invV: number;
  tipN: number;
  thomasMail: number;
  fenceC: number;
  kits?: Record<string, Kit>;
  kitCode?: string | null;
  set: { sound: boolean; keepBag: boolean; [k: string]: any };
  friends?: any[];
  /** Removed when the profile loads (old saves had it). */
  bag?: unknown;
  hint?: Record<string, any>;
  objC?: Record<string, number>;
  fenceRot?: number;
  lampC?: number;
  treeRot?: number;
  gotSuit?: boolean;
  hallTried?: boolean;
  coins?: number;
  hp?: number;
  hpMax?: number;
  /** combat: fruit carried (0 to 5, in one inventory slot) */
  fruit?: number;
  /** player traits: skill points spent on each (hp, str, dex, acc, luck), for good */
  tr?: Record<string, number>;
}

/** You: your character and how you're moving (entities/player.ts makeMe). */
export interface LocalPlayer {
  c: Char;
  pos: THREE.Vector3;
  yaw: number;
  /** forest walk: feet height (absolute, so you can stand on rocks and logs), and a dive in progress. */
  fy?: number;
  slam?: { k: string } | null;
  jy: number;
  vy: number;
  land: number;
  wx?: number;
  wz?: number;
  sit?: any;
  by?: any;
  /** Seated camera: look-around angle and pitch. */
  sc?: { a: number; p: number };
  spl?: number;
  /** The double jump is used up. */
  dbl?: boolean;
  comboQ?: any;
  lastAxe?: number;
}

/** Someone on the island: you, another player, or an offline demo friend (net/room.ts netAdd). */
export interface Member {
  id: string;
  you?: boolean;
  name?: string;
  joined?: number;
  waveCD?: number;
  [k: string]: any;
}

/** Island-wide build state (world/fence.ts setCivic). */
export interface Civic {
  th: { x: number; z: number; [k: string]: any } | null;
  thReady: boolean;
  objs?: any[];
  npc?: Record<string, any>;
  dock?: any;
  notes?: any[];
  npcNoteAt?: number;
  npcUsed?: any;
  fence?: Record<string, any>;
}

/** The island you're on (flow/flow.ts enter, net/room.ts). */
export interface Island {
  code: string;
  name: string;
  seed: number;
  owner?: string;
  title?: string;
  remote?: boolean;
  members?: Record<string, any>;
  last?: number;
  items?: any[];
  civic?: any;
}

/** A town meeting in the hall (town/meeting.ts). */
export interface Hall {
  by: string;
  name?: string;
  role?: string;
  seats: any[];
  phase: string;
  t: number;
  t0: number;
  talk: number;
  orbit: number;
  floor: string;
  at?: any;
  base?: any;
  spot?: any;
  vote?: any;
  welcome?: { id: string; [k: string]: any } | null;
}

/** Thomas the cat (entities/thomas.ts). */
export interface ThomasState {
  c: Char;
  path: any;
  pos: THREE.Vector3;
  yaw: number;
  talk: number;
  flee: number;
  cat: boolean;
  /** Following, chasing and listening. */
  fol?: { q: any; [k: string]: any } | null;
  folMv?: boolean;
  folSp?: number;
  lagT?: number;
  chasedMe?: number;
  scaredOf?: any;
  nearQ?: any;
  listen?: number;
  listenTo?: any;
  talkYaw?: number;
  /** What he's saying: the open dialogue pages, a pinned line, and yelling. */
  pages?: any[] | null;
  sticky?: any;
  mim?: boolean;
  yell?: number;
  lastYell?: string;
  lastNew?: number;
  waveCD?: number;
  camUp?: number;
  col?: { x: number; z: number; r: number; cat?: boolean };
  sit?: any;
  by?: any;
}

/** A house, the town hall or Thomas's home on the island (world/houses.ts, world/townhall.ts). */
export interface Building {
  x: number;
  z: number;
  rot?: number;
  g: THREE.Group;
  /** It's the town hall. */
  townhall?: boolean;
  /** Colours and the parts that get recoloured. */
  col?: any;
  wall?: any;
  roof?: any;
  /** Its floating name label (a DOM element over the canvas) and that label's last measured size. */
  lab: HTMLElement;
  lw?: number;
  lh?: number;
  /** Its colliders, mailbox and door key. */
  mail?: any;
  mb?: any;
  hk?: string;
  /** Thomas's or another helper's home: whose it is. */
  npc?: string;
}

/** The town hall: a building with its own colliders. */
export interface TownHall extends Building {
  townhall: true;
  nohit?: boolean;
  cols: any[];
  /** The label floats at this height over the hall. */
  lab: HTMLElement & { y: number };
}
