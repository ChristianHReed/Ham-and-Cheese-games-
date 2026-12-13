// Tide Hollow's follow camera, walking through the forest: a damped spring trails you and leans a little ahead of
// where you run; running sideways slowly turns the view up to 30 degrees that way; stand still a few seconds and it
// settles lower. The forest adds two things: the view looks across the first meadow (not north), and the camera
// never sinks into a hill or a trunk.
import * as THREE from 'three';
import { game } from '../core/state';
import { clamp, lerp } from '../core/util';
import { sticks } from '../core/input';
import { view } from './view';
import { sm } from './camera';
import { fHeight, forest } from '../world/forest';

export class FollowCam {
  cam: THREE.PerspectiveCamera;
  /** The view's heading: the direction the camera looks along the ground. The stick walks relative to it. */
  yaw: number;
  F = { x: 0, y: 0, z: 0, vx: 0, vz: 0, on: false, lean: 0 };
  still = 0;
  idle = 0;
  run = 0;
  T = new THREE.Vector3();
  L = new THREE.Vector3();
  P = { x: 0, z: 0 };
  LT = new THREE.Vector3();
  LL = new THREE.Vector3();
  snap = true;
  constructor(cam: THREE.PerspectiveCamera, yaw: number) { this.cam = cam; this.yaw = yaw; }

  setAspect(a: number) {
    view.baseFov = a < 1.2 ? 55 : 42;
    this.cam.aspect = a; this.cam.fov = view.baseFov; this.cam.updateProjectionMatrix();
  }

  update(dt: number) {
    const me = game.me!, p = me.pos, cam = this.cam, F = this.F;
    const far = cam.aspect < 1.4 ? 1.25 : 1;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = -fz, rz = fx;
    { /* soft follow: a damped spring */
      const lx = p.x + (me.wx || 0) * .2, lz = p.z + (me.wz || 0) * .2;
      if (!F.on || Math.hypot(F.x - lx, F.z - lz) > 9) { F.x = lx; F.z = lz; F.y = p.y; F.vx = F.vz = 0; F.on = true; }
      const om = 4.5, n = Math.ceil(Math.min(dt, .25) / .02), e = Math.min(dt, .25) / n;
      for (let i = 0; i < n; i++) {
        F.vx += (om * om * (lx - F.x) - 2 * om * F.vx) * e; F.x += F.vx * e;
        F.vz += (om * om * (lz - F.z) - 2 * om * F.vz) * e; F.z += F.vz * e;
      }
      F.y = lerp(F.y, p.y, 1 - Math.exp(-dt * 3));
    }
    const T = this.T, L = this.L;
    T.set(F.x - fx * 10.5 * far, F.y + 6.5 * far, F.z - fz * 10.5 * far);
    L.set(F.x, F.y, F.z);
    { /* running left or right: the camera slowly turns that way, up to 30 degrees; stop and it eases back */
      const side = (me.wx || 0) * rx + (me.wz || 0) * rz, run = Math.hypot(me.wx || 0, me.wz || 0) > 1.5;
      const want = run ? clamp(side / 6, -1, 1) * Math.PI / 6 : 0;
      F.lean += (want - F.lean) * Math.min(1, dt * (run ? .9 : .7));
      const a = F.lean;
      if (Math.abs(a) > 1e-4) { const ox = T.x - L.x, oz = T.z - L.z, c = Math.cos(a), s = Math.sin(a); T.x = L.x + ox * c - oz * s; T.z = L.z + ox * s + oz * c; }
    }
    { /* stand still a few seconds: the camera settles lower */
      const moving = Math.hypot(me.wx || 0, me.wz || 0) > .25 || (!!sticks.L && Math.hypot(sticks.L.dx, sticks.L.dy) > 8) || me.c.air >= 0;
      this.still = moving ? 0 : this.still + dt;
      this.idle = this.still > 3 ? Math.min(1, this.idle + dt / 3) : Math.max(0, this.idle - dt * 2);
      if (this.idle > .002) {
        const k = sm(this.idle), bx = T.x - L.x, bz = T.z - L.z, d = Math.hypot(bx, bz) || 1;
        T.y = lerp(T.y, F.y + 3.7 * far, k);
        T.x = lerp(T.x, L.x + bx / d * 8.6 * far, k); T.z = lerp(T.z, L.z + bz / d * 8.6 * far, k);
        L.y = lerp(L.y, F.y + 1.1, k);
      }
    }
    { /* running forward (hamilton): the camera eases lower behind you, so you see more of what's ahead */
      const fwd = ((me.wx || 0) * fx + (me.wz || 0) * fz) / 6, want = clamp((fwd - .3) / .6, 0, 1);
      this.run += (want - this.run) * Math.min(1, dt * (want > this.run ? 1.2 : .8));
      if (this.run > .002) {
        const k = sm(this.run) * (1 - sm(this.idle)), bx = T.x - L.x, bz = T.z - L.z, d = Math.hypot(bx, bz) || 1;
        T.y = lerp(T.y, F.y + 4.3 * far, k);
        T.x = lerp(T.x, L.x + bx / d * 9.2 * far, k); T.z = lerp(T.z, L.z + bz / d * 9.2 * far, k);
        L.y = lerp(L.y, F.y + .9, k);
      }
    }
    if (view.low > .001) { /* the bow: blend toward a low camera over your left shoulder (the bow hand), looking where you aim */
      const lk = sm(view.low), h = view.aimYaw, ax = Math.sin(h), az = Math.cos(h), bx = -Math.cos(h), bz = Math.sin(h), a = sm(view.aim), cp = Math.cos(view.aimPitch), sp = Math.sin(view.aimPitch);
      const D = lerp(3.4, 2.4, a), Hh = lerp(1.8, 1.12, a) - sp * 1.1 * a, side = -lerp(.35, .85, a);
      this.LT.set(p.x - ax * D * cp + bx * side, p.y + Hh, p.z - az * D * cp + bz * side);
      this.LL.set(p.x + ax * 14 * cp + bx * side * .5, p.y + 1.4 + 14 * sp, p.z + az * 14 * cp + bz * side * .5);
      T.lerp(this.LT, lk); L.lerp(this.LL, lk);
    }
    { /* the forest: out of trunks and rocks, and above the hills between the camera and you */
      const P = this.P; P.x = T.x; P.z = T.z;
      if (forest.solids) forest.solids.resolve(P, .6);
      if (forest.camSolids) forest.camSolids.resolve(P, .5);
      T.x = P.x; T.z = P.z;
      for (let i = 0; i <= 4; i++) { const t = i / 4, x = lerp(T.x, L.x, t), z = lerp(T.z, L.z, t), y = lerp(T.y, L.y + 1, t), need = fHeight(x, z) + .9 - y; if (need > 0) T.y += need / Math.max(1 - t, .3); }
    }
    if (this.snap) { cam.position.copy(T); this.snap = false; } else cam.position.lerp(T, 1 - Math.exp(-dt * (view.aim > .5 ? 18 : 10)));
    cam.position.y = Math.max(cam.position.y, fHeight(cam.position.x, cam.position.z) + .8);
    if (view.camShake > 0) { view.camShake -= dt; const k = view.camShake * .9; L.x += (Math.random() - .5) * k; L.y += (Math.random() - .5) * k; }
    cam.lookAt(L);
  }
}
