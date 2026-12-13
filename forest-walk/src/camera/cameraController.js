import * as THREE from 'three';
import { heightAt } from '../world/layout.js';
import { damp, clamp } from '../core/random.js';

// Elevated, cinematic follow camera. It keeps a fixed distance and height
// behind the walker. There is no free orbit: the only rotation is a gentle
// yaw drift (max ~27 degrees) toward the side the character walks to, which
// eases back to neutral when the sideways motion stops.

const MAX_YAW = THREE.MathUtils.degToRad(27);

export class CameraController {
  constructor(camera, neutralYaw, solids) {
    this.camera = camera;
    this.neutralYaw = neutralYaw;
    this.yawOffset = 0;
    this.solids = solids;
    this.distance = 7.2;
    this.height = 3.5;
    this.focus = new THREE.Vector3();
    this.lead = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.extraLift = 0;
    this._look = new THREE.Vector3();
    this._p = { x: 0, z: 0 };
    this.initialised = false;
  }

  get yaw() { return this.neutralYaw + this.yawOffset; }

  setAspect(aspect) {
    // keep enough horizontal view in portrait by widening vertical FOV and
    // pulling back a little
    const portrait = aspect < 1;
    this.camera.fov = portrait ? clamp(50 / aspect * 0.62, 50, 68) : 45;
    this.distance = portrait ? 8.2 : 7.2;
    this.height = portrait ? 4.1 : 3.5;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt, player) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const rx = -fz, rz = fx;
    // sideways component of movement relative to the camera
    const side = (player.vel.x * rx + player.vel.y * rz) / 2.1;
    const target = -clamp(side, -1, 1) * MAX_YAW; // pan toward the walking side
    // follow slowly, return to neutral even more slowly; never snaps
    const k = Math.abs(target) > Math.abs(this.yawOffset) ? 0.9 : 0.45;
    this.yawOffset += (target - this.yawOffset) * damp(k, dt);
    this.yawOffset = clamp(this.yawOffset, -MAX_YAW, MAX_YAW);

    // focus point: chest height, leading slightly in the walking direction
    const p = player.pos;
    this.lead.x += (player.vel.x * 0.55 - this.lead.x) * damp(2.0, dt);
    this.lead.z += (player.vel.y * 0.55 - this.lead.z) * damp(2.0, dt);
    const fy = p.y + 1.25;
    if (!this.initialised) this.focus.set(p.x, fy, p.z);
    this.focus.x += (p.x + this.lead.x - this.focus.x) * damp(6, dt);
    this.focus.z += (p.z + this.lead.z - this.focus.z) * damp(6, dt);
    this.focus.y += (fy - this.focus.y) * damp(3.5, dt);

    // desired position, behind and above
    let cx = this.focus.x - fx * this.distance;
    let cz = this.focus.z - fz * this.distance;
    let cy = this.focus.y + this.height;

    // don't sit inside a trunk or rock: push the camera out of solids
    const pp = this._p;
    pp.x = cx; pp.z = cz;
    this.solids.resolve(pp, 0.6);
    cx = pp.x; cz = pp.z;

    // keep the view above terrain between camera and character
    let lift = 0;
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const sx = cx + (this.focus.x - cx) * t, sz = cz + (this.focus.z - cz) * t;
      const lineY = cy + (this.focus.y - cy) * t;
      const need = heightAt(sx, sz) + (i === 0 ? 0.9 : 0.5) - lineY;
      if (need > 0) lift = Math.max(lift, need / Math.max(1 - t, 0.25));
    }
    this.extraLift += (lift - this.extraLift) * damp(lift > this.extraLift ? 8 : 1.5, dt);
    cy += this.extraLift;

    if (!this.initialised) {
      this.pos.set(cx, cy, cz);
      this.initialised = true;
    }
    this.pos.x += (cx - this.pos.x) * damp(5, dt);
    this.pos.z += (cz - this.pos.z) * damp(5, dt);
    this.pos.y += (cy - this.pos.y) * damp(4, dt);
    // never under the ground
    const floor = heightAt(this.pos.x, this.pos.z) + 0.8;
    if (this.pos.y < floor) this.pos.y = floor;

    this.camera.position.copy(this.pos);
    this._look.copy(this.focus);
    this._look.y -= 0.15;
    this.camera.lookAt(this._look);
  }
}
