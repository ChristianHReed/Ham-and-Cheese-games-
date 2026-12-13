import * as THREE from 'three';
import { DIM } from './character.js';
import { clamp, damp, smoothstep, lerp, noise2 } from '../core/random.js';

// Procedural walk cycle with analytic two-bone leg IK. The gait phase is
// advanced by distance travelled, and a stance foot moves backward at
// exactly the body's speed, so feet stay planted on the ground. Feet are
// placed on the real terrain under them, and the hips lower as needed so the
// legs never over-extend (that also gives the natural vertical bob).

const TAU = Math.PI * 2;
const STANCE = 0.58;
const REACH = (DIM.thigh + DIM.shin) * 0.985;

const _t = new THREE.Vector3();
const _inv = new THREE.Matrix4();

export class CharacterAnimator {
  constructor(rig) {
    this.rig = rig;
    this.phase = 0;
    this.walkW = 0;
    this.hipY = DIM.hipY;
    this.time = 0;
    this.lean = 0;
    this.sideLean = 0;
    this.lookYaw = 0;
    for (const l of rig.legs) l.thigh.rotation.order = 'ZXY';
    this.footTargets = rig.legs.map(() => ({ x: 0, y: 0, z: 0, pitch: 0 }));
    this.strideLen = 1.2;
  }

  /**
   * speed: horizontal speed (m/s), turnRate: rad/s, accel: forward accel,
   * pos: root world position, yaw: facing, heightAt: terrain sampler.
   */
  update(dt, speed, turnRate, accel, pos, yaw, heightAt) {
    const r = this.rig;
    this.time += dt;
    const t = this.time;

    // blend between idle and walking
    const targetW = smoothstep(0.05, 0.55, speed);
    this.walkW += (targetW - this.walkW) * damp(targetW > this.walkW ? 6 : 4.5, dt);
    const w = this.walkW;

    // stride grows with speed; cadence follows from it (distance based)
    const stride = 0.72 + 0.42 * Math.min(speed, 2.6);
    this.strideLen += (stride - this.strideLen) * damp(4, dt);
    const D = this.strideLen;
    if (speed > 0.02) this.phase = (this.phase + (speed * dt) / D) % 1;
    else if (w > 0.02) this.phase = (this.phase + dt * 0.9 * w) % 1; // finish the step gently
    const half = (STANCE * D) / 2;

    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const rootY = pos.y;

    // ---- feet --------------------------------------------------------------
    r.legs.forEach((leg, i) => {
      const s = leg.side;
      const p = (this.phase + (s < 0 ? 0 : 0.5)) % 1;
      let z, lift = 0, pitch = 0;
      if (p < STANCE) {
        const u = p / STANCE;
        z = lerp(half, -half, u);
        pitch = u < 0.16 ? -0.28 * (1 - u / 0.16) : u > 0.68 ? 0.55 * Math.pow((u - 0.68) / 0.32, 1.6) : 0;
      } else {
        const u = (p - STANCE) / (1 - STANCE);
        const e = u * u * (3 - 2 * u);
        z = lerp(-half, half, e);
        lift = (0.07 + 0.05 * Math.min(speed, 2)) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.08)), 0.9);
        pitch = u < 0.5 ? lerp(0.55, 0.05, u / 0.5) : lerp(0.05, -0.28, (u - 0.5) / 0.5);
      }
      // idle stance: feet slightly apart, one a touch forward
      const ix = s * 0.115, iz = s < 0 ? 0.045 : -0.03;
      const fx = lerp(ix, s * DIM.hipW * 1.02, w);
      const fz = lerp(iz, z, w);
      lift *= w;
      pitch *= w;
      // ground under this foot (world space)
      const wx = pos.x + fx * cy + fz * sy;
      const wz = pos.z - fx * sy + fz * cy;
      const gy = heightAt(wx, wz) - rootY;
      // heel-off pivots on the toe, heel-strike pivots on the heel
      let ay = gy + DIM.ankle + lift;
      if (pitch > 0) ay += Math.sin(pitch) * 0.13;
      else ay += Math.sin(-pitch) * 0.05;
      // match the slope under the foot
      const ahead = heightAt(wx + sy * 0.15, wz + cy * 0.15) - heightAt(wx - sy * 0.15, wz - cy * 0.15);
      const slopePitch = -Math.atan2(ahead, 0.3);
      const ft = this.footTargets[i];
      ft.x = fx; ft.y = ay; ft.z = fz; ft.pitch = pitch + slopePitch * (p < STANCE || w < 0.5 ? 1 : 0.4);
    });

    // ---- pelvis ------------------------------------------------------------
    const ph = this.phase * TAU;
    const shift = Math.cos(ph - 0.28 * TAU);
    const breath = Math.sin(t * TAU / 4.2);
    const idleSway = Math.sin(t * 0.47) * 0.6 + Math.sin(t * 0.23 + 1.3) * 0.4;

    // highest hip that keeps both legs within reach
    let hip = DIM.hipY - 0.012 * w;
    for (const ft of this.footTargets) {
      const dx = ft.x * 0.5, dz = ft.z;
      const h = ft.y + Math.sqrt(Math.max(0.01, REACH * REACH - dx * dx - dz * dz));
      if (h < hip) hip = h;
    }
    hip += breath * 0.003 * (1 - w);
    this.hipY += (hip - this.hipY) * damp(this.hipY > hip ? 30 : 14, dt);

    r.pelvis.position.set(
      -0.024 * w * shift + idleSway * 0.016 * (1 - w),
      this.hipY,
      0,
    );
    const twist = 0.11 * w * Math.cos(ph) * Math.min(1, speed / 1.2 + 0.4);
    r.pelvis.rotation.set(0, twist, -0.045 * w * shift - idleSway * 0.02 * (1 - w));

    // ---- legs (two-bone IK in pelvis space) -------------------------------
    r.pelvis.updateMatrix();
    _inv.copy(r.pelvis.matrix).invert();
    r.legs.forEach((leg, i) => {
      const ft = this.footTargets[i];
      _t.set(ft.x, ft.y, ft.z).applyMatrix4(_inv);
      const dx = _t.x - leg.thigh.position.x, dy = _t.y, dz = _t.z;
      const a = DIM.thigh, b = DIM.shin;
      const L = clamp(Math.sqrt(dx * dx + dy * dy + dz * dz), 0.25, a + b - 1e-4);
      const alpha = Math.asin(clamp(-dz / L, -1, 1));
      const gamma = Math.atan2(dx, -dy);
      const beta = Math.acos(clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1));
      const kappa = Math.PI - Math.acos(clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1));
      leg.thigh.rotation.set(alpha - beta, 0, gamma);
      leg.shin.rotation.set(kappa, 0, 0);
      leg.foot.rotation.set(ft.pitch - (alpha - beta + kappa), 0, -gamma);
    });

    // ---- upper body -------------------------------------------------------
    const turnLean = clamp(-turnRate * speed * 0.035, -0.12, 0.12);
    this.sideLean += (turnLean - this.sideLean) * damp(5, dt);
    const fwdLean = 0.03 + 0.035 * Math.min(speed, 2.5) + clamp(accel * 0.025, -0.05, 0.06);
    this.lean += (fwdLean - this.lean) * damp(4, dt);
    r.spine.rotation.set(
      this.lean + 0.012 * w * Math.cos(ph * 2) + breath * 0.008 * (1 - w),
      -twist * 1.45,
      this.sideLean + 0.045 * w * shift * 0.6 + idleSway * 0.012 * (1 - w),
    );
    // breathing lifts the chest slightly
    r.chest.position.y = 0.2 + breath * 0.004;
    r.chest.scale.set(1 + breath * 0.008, 1, 1 + breath * 0.018);

    // head stays level and calm, gently looks around when idle
    const lookTarget = (1 - w) * (noise2(t * 0.11, 3.7, 5) * 0.6);
    this.lookYaw += (lookTarget - this.lookYaw) * damp(1.5, dt);
    r.neck.rotation.set(-this.lean * 0.6 - 0.02, twist * 0.35 + this.lookYaw * 0.4, -this.sideLean * 0.5);
    r.head.rotation.set(0.04 * w * Math.cos(ph * 2 + 0.5) + noise2(t * 0.2, 7.1, 6) * 0.04 * (1 - w), this.lookYaw * 0.6, 0);

    // arms swing opposite to the legs, relaxed elbows
    const armAmp = w * (0.22 + 0.16 * Math.min(speed, 2.4));
    for (const arm of r.arms) {
      const s = arm.side;
      const p = (this.phase + (s < 0 ? 0 : 0.5)) % 1;
      const fwd = -Math.cos(p * TAU) * armAmp;           // + = forward
      const idle = Math.sin(t * 0.8 + s) * 0.02 * (1 - w);
      arm.shoulder.rotation.set(0, 0, s * (0.02 + breath * 0.006 * (1 - w)));
      arm.upper.rotation.set(-fwd + 0.04 + idle, 0, s * (0.09 + 0.02 * w));
      arm.fore.rotation.set(-(0.18 + 0.12 * w + Math.max(0, fwd) * 0.55), 0, 0);
      arm.hand.rotation.set(-0.08 - 0.08 * w, s * -0.25, 0);
    }
  }
}
