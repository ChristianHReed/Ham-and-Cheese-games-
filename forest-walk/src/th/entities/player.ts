/* The player in the forest: Tide Hollow's character, jump, action button and combat hooks,
   walking camera-relative on the forest's ground and around its trunks, rocks and logs. */
import * as THREE from 'three';
import { game } from '../core/state';
import { scene } from '../render/scene';
import { buildChar, setHeld, animChar, startAct } from './character';
import { groundY } from '../world/terrain';
import { forest, fEdge, groundAt, blocks, STEP } from '../world/forest';
import { lerp, $ } from '../core/util';
import { sticks } from '../core/input';
import { view } from '../camera/view';
import { keys } from '../core/keys';
import { nearDrop, pickUp } from '../ui/inventory';
import { stopEmote } from './emotes';
import { koHold, moveScale, swordAction, tooTired, aimSteer, slamLand } from './combat';
import { knockFruit, eatFruit } from './fruit';

/** The camera's heading, set each frame by main.ts: the stick and WASD walk relative to it. */
export const moveFrame = { yaw: 0 };
const RADIUS = 0.42;
const P = { x: 0, z: 0 };

export function makeMe() {
  if (game.me) scene.remove(game.me.c.g);
  const c = buildChar(game.P.app, game.P.username || ' ');
  setHeld(c, game.P.eq);
  scene.add(c.g);
  game.me = { c, pos: game.me ? game.me.pos : new THREE.Vector3(), yaw: game.me ? game.me.yaw : 0, jy: 0, vy: 0, land: 0 } as any;
  c.g.position.copy(game.me!.pos);
  c.g.rotation.y = game.me!.yaw;
  if (!game.P.username && c.tag) c.tag.visible = false;
}

/** Keep a point inside the forest's soft edge. */
export function edge(x: number, z: number) {
  const d = Math.hypot(x, z), R = fEdge(x, z);
  if (d <= R) return [x, z];
  return [x * R / d, z * R / d];
}

export function baseY(o: any, dt: number) {
  const ty = groundY(o.pos.x, o.pos.z);
  o.by = o.by === undefined ? ty : lerp(o.by, ty, Math.min(1, dt * (ty > o.by ? 16 : 12)));
  return o.by;
}

/** First jump is a kick; jump again in the air for a double jump that flips. */
/* sneaking (forest walk, hamilton): hold Shift, tap C, or the phone's crouch button. Slower and much harder for strangers to notice, and tucked into a bush you're hidden */
export const sneak = { on: false, w: 0, hidden: false };
export function toggleSneak(v?: boolean) { sneak.on = v ?? !sneak.on; document.documentElement.classList.toggle('sneaking', sneak.on); }
$('#bSneak').addEventListener('pointerdown', (e: Event) => { e.preventDefault(); e.stopPropagation(); toggleSneak(); });
export const sneaking = () => (sneak.on || !!keys.ShiftLeft || !!keys.ShiftRight) && !!game.me && !(game.me.jy > 0);
export function jump() {
  if (!game.me || game.mode !== 'play') return;
  if (tooTired()) return;
  if (game.me.jy > 0) {
    if (game.me.dbl) return;
    game.me.dbl = true; game.me.vy = 8.2; game.me.c.air = 0; game.me.c.jst = 'flip'; return;
  }
  if (sneak.on) toggleSneak(false); /* jumping stands you up */
  game.me.vy = 8.5; game.me.jy = .001; game.me.slam = null; game.me.dbl = false; game.me.c.air = 0; game.me.c.jst = 'kick'; stopEmote();
}

/** Push a circle of radius r at x,z out of the forest's trunks, rocks and logs. With feet given, a rock or log you're
    up level with doesn't push: you can walk across its top. */
export function resolve(x: number, z: number, r: number, feet = -Infinity) {
  P.x = x; P.z = z;
  if (!forest.solids) return [P.x, P.z];
  if (!isFinite(feet)) { forest.solids.resolve(P, r); return [P.x, P.z]; }
  for (let it = 0; it < 3; it++) {
    let moved = false;
    forest.solids.query(P.x, P.z, r + 2, (c: any) => {
      const dx = P.x - c.x, dz = P.z - c.z, rr = c.r + r, d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 < 1e-8 || !blocks(c, P.x, P.z, feet)) return;
      const d = Math.sqrt(d2), push = rr - d; P.x += dx / d * push; P.z += dz / d * push; moved = true;
    });
    if (!moved) break;
  }
  return [P.x, P.z];
}

export function updateMe(dt: number) {
  const me = game.me!;
  if (koHold(dt)) return;
  let mx = 0, mz = 0;
  if (keys.KeyW || keys.ArrowUp) mz -= 1; if (keys.KeyS || keys.ArrowDown) mz += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (sticks.L) { mx += sticks.L.dx / 50; mz += sticks.L.dy / 50; }
  let aiming = false;
  { /* drawing the bow: the arrow keys aim, WASD or the stick still walk (slowly) */
    let ax = 0, az = 0;
    if (keys.ArrowLeft) ax -= 1; if (keys.ArrowRight) ax += 1; if (keys.ArrowUp) az -= 1; if (keys.ArrowDown) az += 1;
    if (aimSteer(dt, ax, az)) {
      aiming = true; mx = mz = 0;
      if (keys.KeyW) mz -= 1; if (keys.KeyS) mz += 1; if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1;
      if (sticks.L) { mx += sticks.L.dx / 50; mz += sticks.L.dy / 50; }
    }
  }
  { /* screen to world: forward is where the camera looks */
    /* the bow's low camera: walk relative to where it looks, turning back to the usual frame as the camera eases home */
    const base = moveFrame.yaw, k = view.low * view.low * (3 - 2 * view.low), dy = view.aimYaw - base;
    const h = base + Math.atan2(Math.sin(dy), Math.cos(dy)) * k, f = -mz, r = mx;
    mx = f * Math.sin(h) - r * Math.cos(h);
    mz = f * Math.cos(h) + r * Math.sin(h);
  }
  let len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; len = 1; }
  const sn = sneaking(); sneak.w = lerp(sneak.w, sn ? 1 : 0, Math.min(1, dt * 10));
  sneak.hidden = sn && !!forest.camSolids && forest.camSolids.near(me.pos.x, me.pos.z, -0.15); document.documentElement.classList.toggle('hidden-in-bush', sneak.hidden); document.documentElement.classList.toggle('crouched', sn);
  const sp = 6 * (sn ? .5 : 1) * moveScale();
  { const ka = 1 - Math.exp(-dt * (len > .15 ? 11 : 14)); me.wx = lerp(me.wx || 0, mx * sp, ka); me.wz = lerp(me.wz || 0, mz * sp, ka); }
  let sx = me.wx * dt, sz = me.wz * dt;
  { /* the forest's edge: walking outward slows over the last stretch, so you glide along it */
    const x = me.pos.x, z = me.pos.z, d = Math.hypot(x, z);
    if (d > 1) {
      const Re = fEdge(x, z), soft = 3, ux = x / d, uz = z / d, out = sx * ux + sz * uz;
      if (out > 0 && d > Re - soft) { let k = Math.min(1, Math.max(0, (Re - d) / soft)); k = k * k * (3 - 2 * k); sx -= ux * out * (1 - k); sz -= uz * out * (1 - k); }
    }
  }
  let nx = me.pos.x + sx, nz = me.pos.z + sz;
  if (me.fy === undefined) me.fy = me.pos.y;
  [nx, nz] = resolve(nx, nz, RADIUS, me.fy);
  [nx, nz] = edge(nx, nz);
  const ox = me.pos.x, oz = me.pos.z;
  me.pos.x = nx; me.pos.z = nz;
  /* the real velocity after bumping into things, so the camera and feet never slide */
  (me as any).vx = (nx - ox) / Math.max(dt, 1e-4); (me as any).vz = (nz - oz) / Math.max(dt, 1e-4);
  const moving = len > .15 || Math.hypot(me.wx, me.wz) > 1;
  if (moving && me.c.emote) stopEmote();
  { /* up and down: jumps, falls, and standing on rocks and logs (feet height `fy` is absolute) */
    const air = me.jy > 0 || me.vy > 0;
    const g = groundAt(nx, nz, me.fy, Math.max(STEP, -(me.vy || 0) * dt + .05));
    if (air) {
      me.vy -= 26 * dt; me.fy += me.vy * dt;
      if (me.fy <= g) {
        me.fy = g; me.vy = 0; me.jy = 0; me.land = .18; me.c.air = -1; me.dbl = false;
        if (me.slam) slamLand();
      } else me.jy = Math.max(.001, me.fy - g);
    } else if (g < me.fy - .35) { /* walked off the edge of a rock or log: fall */
      me.vy = 0; me.jy = me.fy - g; me.c.air = 0; me.c.jst = 'kick';
    } else me.fy = g > me.fy ? Math.min(g, me.fy + dt * 6) : g; /* a small step up eases; down follows the ground */
    me.by = g;
  }
  me.c.swim = false;
  me.pos.y = me.fy;
  if (len > .15 && !aiming) {
    const ty = Math.atan2(mx, mz);
    let dy = ty - me.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    me.yaw += dy * Math.min(1, dt * 14);
  }
  me.c.g.position.copy(me.pos); me.c.g.rotation.y = me.yaw;
  animChar(me.c, dt, moving && me.jy === 0, len);
  if (me.land > 0) { me.land -= dt; const k = Math.sin(me.land / .18 * Math.PI) * .05; me.c.g.scale.set(1 + k, 1 - k, 1 + k); } else me.c.g.scale.set(1, 1, 1);
  if (sneak.w > .01) { const w = sneak.w; me.c.g.scale.y *= 1 - .24 * w; me.c.g.scale.x *= 1 + .05 * w; me.c.g.scale.z *= 1 + .05 * w; me.c.g.rotation.order = 'YXZ'; me.c.g.rotation.x = .16 * w; } else me.c.g.rotation.x = 0; /* a low crouch, leaning in */
  updateTarget();
}

export let target: any = null;
/** The action button's label: pick up what's at your feet, shake a berry bush, eat, or swing what you hold. */
export function updateTarget() {
  target = null;
  const act = $('#act'), k = game.touchMode ? 'Tap: ' : 'E: ', me = game.me!;
  const show = (t: string) => { act.textContent = k + t; act.classList.remove('hide'); };
  if (nearDrop()) { show('pick up'); return; }
  let best: any = null, bd = 1.2;
  for (const t of game.trees) { const d = Math.hypot(t.x - me.pos.x, t.z - me.pos.z) - t.r; if (d < bd) { bd = d; best = t; } }
  target = best;
  if (best && !(game.P.eq && game.P.eq !== 'fruit')) { show('shake bush'); return; }
  if (game.P.eq === 'fruit') { show('eat berries'); return; }
  act.classList.add('hide');
}
$('#act').addEventListener('click', () => doAction());

export function shakeTree(t: any) { t.shake = .6; }
export function doAction() {
  if (game.mode !== 'play' || !game.me || game.paused) return;
  if (swordAction(false)) return; /* a weapon out: the action button swings it */
  { const dp = nearDrop(); if (dp) { pickUp(dp); return; } }
  if (game.P.eq === 'fruit' && !target) { eatFruit(); return; }
  if (game.me.c.act) return;
  const t = target; stopEmote();
  startAct(game.me.c, 'whack', () => { if (t) hitTree(t); });
}
/** A whack, a sword or an arrow landing on a berry bush: it shakes, and ripe berries fall. */
export function hitTree(t: any) { shakeTree(t); knockFruit(t); }
