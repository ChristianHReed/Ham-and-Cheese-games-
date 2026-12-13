// Softly dissolves trees and rocks that block the camera's view of the
// walker. Only objects on the camera -> character line fade; they ease to a
// dithered partial transparency and ease back when clear (with hysteresis so
// nothing flickers at the edge).

const FADED = 0.22;
const SPEED = 3.2; // fade units per second

export class Occlusion {
  constructor(solids) {
    this.solids = solids;
    this.active = new Set();
    this._seen = new Set();
    this._blocked = new Set();
  }

  update(dt, cam, target) {
    const ax = cam.x, ay = cam.y, az = cam.z;
    const bx = target.x, by = target.y + 1.0, bz = target.z;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const seen = this._seen;
    seen.clear();
    const blocked = this._blocked;
    blocked.clear();

    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const reach = Math.sqrt(len2) / 2 + 4;
    this.solids.query(mx, mz, reach, (c) => {
      const o = c.data;
      if (!o || seen.has(o) || o.fade === undefined) return;
      seen.add(o);
      // closest point on the camera->target segment (ground plane)
      const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.z - az) * dz) / len2));
      if (t > 0.93) return;
      const px = ax + dx * t - o.x, pz = az + dz * t - o.z;
      const lineY = ay + dy * t;
      const hyst = o.targetFade < 1 ? 1.2 : 1.0;
      let blocks = false;
      if (o.crown) {
        // trunk: vertical column
        const tr = c.r * 1.6 * hyst + 0.15;
        if (px * px + pz * pz < tr * tr && lineY < o.trunkTop && lineY > o.y - 0.5) blocks = true;
        // canopy: sphere vs segment (3D)
        if (!blocks) {
          // the crown as a short column of spheres, so a pine's long cone of low branches counts too
          const cx = o.crown.x, cz = o.crown.z;
          const l3 = dx * dx + dy * dy + dz * dz;
          const rr = o.crown.r * 0.95 * hyst;
          for (let k = 0; k < 4 && !blocks; k++) {
            const cy = o.y + (o.crown.y - o.y) * (0.4 + 0.2 * k);
            const u = Math.max(0, Math.min(0.93, ((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / l3));
            const qx = ax + dx * u - cx, qy = ay + dy * u - cy, qz = az + dz * u - cz;
            if (qx * qx + qy * qy + qz * qz < rr * rr) blocks = true;
          }
        }
      } else if (o.size !== undefined) {
        const rr = o.size * 1.25 * hyst + 0.2;
        const ry = o.y + o.size * o.sy * 0.9 - lineY;
        if (px * px + pz * pz + ry * ry * 0.5 < rr * rr) blocks = true;
      }
      // anything right in front of the lens fades too
      const cd = (o.x - ax) * (o.x - ax) + (o.z - az) * (o.z - az);
      if (cd < 3.2 * 3.2) blocks = true;
      if (o.crown) {
        const ex = o.crown.x - ax, ey = o.crown.y - ay, ez = o.crown.z - az;
        const rr = o.crown.r + 1.2;
        if (ex * ex + ey * ey + ez * ez < rr * rr) blocks = true;
      }
      if (blocks) {
        blocked.add(o);
        this.active.add(o);
      }
    });

    for (const o of this.active) o.targetFade = blocked.has(o) ? FADED : 1;
    for (const o of this.active) {
      const step = SPEED * dt;
      if (o.fade < o.targetFade) o.fade = Math.min(o.targetFade, o.fade + step);
      else if (o.fade > o.targetFade) o.fade = Math.max(o.targetFade, o.fade - step);
      if (o.fadeAttr) {
        o.fadeAttr.array[o.fadeIndex] = o.fade;
        o.fadeAttr.needsUpdate = true;
      }
      if (o.fade >= 1 && o.targetFade >= 1) this.active.delete(o);
    }
  }
}
