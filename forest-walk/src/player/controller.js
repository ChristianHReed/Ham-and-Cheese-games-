import * as THREE from 'three';
import { heightAt, boundaryRadius } from '../world/layout.js';
import { damp, clamp } from '../core/random.js';

// Movement: analog input -> smoothed velocity with gentle acceleration,
// collision against trunks / rocks / logs, kept on the terrain and inside
// the soft world boundary.

const MAX_SPEED = 2.1;    // a relaxed but purposeful walk
const RADIUS = 0.3;

export class PlayerController {
  constructor(start, solids) {
    this.solids = solids;
    this.pos = new THREE.Vector3(start.x, heightAt(start.x, start.z), start.z);
    this.vel = new THREE.Vector2();
    this.yaw = start.yaw;
    this.turnRate = 0;
    this.speed = 0;
    this.accel = 0;
    this._p = { x: 0, z: 0 };
    this._wish = new THREE.Vector2();
  }

  /** input: {x, y} in [-1,1] (x right, y forward), camYaw: camera azimuth */
  update(dt, input, camYaw) {
    // camera-relative wish direction; analog magnitude preserved, never > 1
    let ix = input.x, iy = input.y;
    const mag = Math.min(1, Math.hypot(ix, iy));
    if (mag > 1e-4) { const k = mag / Math.hypot(ix, iy); ix *= k; iy *= k; }
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);     // camera forward on ground
    const rx = -fz, rz = fx;                                // camera right
    const wish = this._wish.set(fx * iy + rx * ix, fz * iy + rz * ix).multiplyScalar(MAX_SPEED);

    // ease in and out
    const accelerating = wish.lengthSq() > this.vel.lengthSq();
    const k = damp(accelerating ? 3.2 : 5.0, dt);
    const prevSpeed = this.vel.length();
    this.vel.x += (wish.x - this.vel.x) * k;
    this.vel.y += (wish.y - this.vel.y) * k;

    // slow a little uphill
    const sp = this.vel.length();
    if (sp > 0.01) {
      const ahead = heightAt(this.pos.x + (this.vel.x / sp) * 0.5, this.pos.z + (this.vel.y / sp) * 0.5) - heightAt(this.pos.x, this.pos.z);
      const slope = ahead / 0.5;
      this.vel.multiplyScalar(clamp(1 - Math.max(0, slope) * 0.25 * dt * 10, 0.6, 1));
    }

    const p = this._p;
    p.x = this.pos.x + this.vel.x * dt;
    p.z = this.pos.z + this.vel.y * dt;
    this.solids.resolve(p, RADIUS);

    // soft boundary: the hills rise, and you're gently held inside
    const r = Math.hypot(p.x, p.z);
    const br = boundaryRadius(p.x, p.z) - 3;
    if (r > br) {
      p.x *= br / r;
      p.z *= br / r;
    }

    // actual velocity after collisions (so animation never slides)
    const ax = (p.x - this.pos.x) / Math.max(dt, 1e-4);
    const az = (p.z - this.pos.z) / Math.max(dt, 1e-4);
    this.pos.x = p.x;
    this.pos.z = p.z;
    const groundY = heightAt(p.x, p.z);
    this.pos.y += (groundY - this.pos.y) * damp(25, dt);
    const realSpeed = Math.hypot(ax, az);
    // keep velocity consistent with blocking, so we don't "push" into trees
    if (realSpeed < sp * 0.98 && sp > 0.01) this.vel.multiplyScalar(Math.max(0.2, realSpeed / sp));
    this.speed = realSpeed;
    this.accel = (this.vel.length() - prevSpeed) / Math.max(dt, 1e-4);

    // turn smoothly toward the direction of travel
    if (sp > 0.08) {
      const target = Math.atan2(this.vel.x, this.vel.y);
      let d = target - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const step = d * damp(7, dt);
      this.yaw += step;
      this.turnRate = step / Math.max(dt, 1e-4);
    } else {
      this.turnRate *= 1 - damp(6, dt);
    }
  }
}
