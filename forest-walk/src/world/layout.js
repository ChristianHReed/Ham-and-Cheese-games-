import { fbm2, noise2, smoothstep, clamp, lerp } from '../core/random.js';

// The hand-authored shape of the world: clearings, the path, a few hills,
// and the soft bowl of hills that hides the edge. Everything else (terrain,
// trees, grass) reads these fields so the layout stays intentional.

export const WORLD_HALF = 128;          // terrain spans -128..128
export const PLAY_RADIUS = 60;          // walkable radius (irregular, see boundaryRadius)
export const FIELD_RES = 1;             // metres per field cell
const N = (WORLD_HALF * 2) / FIELD_RES + 1;

export const clearings = [
  { x: -6, z: 6, r: 17, flowers: 0.6 },    // the big meadow you start in
  { x: 26, z: -20, r: 12, flowers: 1.0 },  // flower meadow
  { x: -32, z: -26, r: 9, flowers: 0.4 },  // small glade
  { x: 30, z: 26, r: 10, flowers: 0.7 },   // hill-top clearing
  { x: -30, z: 32, r: 8, flowers: 0.5 },
];

// A few trees placed by hand inside clearings for composition.
export const loneTrees = [
  { x: 2, z: 13, type: 0, s: 1.25 },
  { x: 30, z: -15, type: 1, s: 1.05 },
  { x: 33, z: 29, type: 0, s: 1.1 },
  { x: -34, z: -23, type: 3, s: 1.0 },
  { x: -24, z: 4, type: 3, s: 0.9 },
];

const hills = [
  { x: 30, z: 26, r: 22, h: 4.2 },
  { x: -36, z: 12, r: 18, h: 2.6 },
  { x: 8, z: -36, r: 20, h: 3.0 },
  { x: -20, z: -10, r: 14, h: -1.4 },   // a soft hollow
];

// Path control points (closed loop) winding through the clearings.
const pathPts = [
  [-6, 22], [-20, 18], [-30, 28], [-38, 14], [-34, -6], [-32, -26],
  [-18, -36], [0, -30], [14, -26], [26, -20], [40, -6], [40, 12],
  [30, 26], [16, 34], [4, 30],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export const pathPolyline = [];
for (let i = 0; i < pathPts.length; i++) {
  const p0 = pathPts[(i - 1 + pathPts.length) % pathPts.length];
  const p1 = pathPts[i];
  const p2 = pathPts[(i + 1) % pathPts.length];
  const p3 = pathPts[(i + 2) % pathPts.length];
  for (let s = 0; s < 24; s++) {
    const t = s / 24;
    let x = catmull(p0[0], p1[0], p2[0], p3[0], t);
    let z = catmull(p0[1], p1[1], p2[1], p3[1], t);
    // gentle meander so it doesn't look drawn with a ruler
    x += noise2(x * 0.08, z * 0.08, 5) * 1.6;
    z += noise2(x * 0.08 + 9, z * 0.08, 6) * 1.6;
    pathPolyline.push(x, z);
  }
}

export function boundaryRadius(x, z) {
  const a = Math.atan2(z, x);
  return PLAY_RADIUS + noise2(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3, 77) * 7;
}

// ---- Rasterised fields ------------------------------------------------------
export const fields = {
  N,
  path: new Float32Array(N * N).fill(99),   // distance to path centre line
  meadow: new Float32Array(N * N),          // 1 in clearings, 0 in forest
  height: new Float32Array(N * N),
};

function idx(i, j) { return j * N + i; }

(function buildPath() {
  const P = pathPolyline, n = P.length / 2;
  const margin = 5;
  for (let s = 0; s < n; s++) {
    const ax = P[s * 2], az = P[s * 2 + 1];
    const bx = P[((s + 1) % n) * 2], bz = P[((s + 1) % n) * 2 + 1];
    const minX = Math.min(ax, bx) - margin, maxX = Math.max(ax, bx) + margin;
    const minZ = Math.min(az, bz) - margin, maxZ = Math.max(az, bz) + margin;
    const i0 = Math.max(0, Math.floor((minX + WORLD_HALF) / FIELD_RES));
    const i1 = Math.min(N - 1, Math.ceil((maxX + WORLD_HALF) / FIELD_RES));
    const j0 = Math.max(0, Math.floor((minZ + WORLD_HALF) / FIELD_RES));
    const j1 = Math.min(N - 1, Math.ceil((maxZ + WORLD_HALF) / FIELD_RES));
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = i * FIELD_RES - WORLD_HALF, pz = j * FIELD_RES - WORLD_HALF;
        const t = clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1);
        const qx = ax + dx * t - px, qz = az + dz * t - pz;
        const d = Math.sqrt(qx * qx + qz * qz);
        const k = idx(i, j);
        if (d < fields.path[k]) fields.path[k] = d;
      }
    }
  }
})();

function rawMeadow(x, z) {
  let m = 0;
  for (const c of clearings) {
    const dx = x - c.x, dz = z - c.z;
    const wob = 1 + noise2(x * 0.09, z * 0.09, 41) * 0.28;
    const d = Math.sqrt(dx * dx + dz * dz) / (c.r * wob);
    m = Math.max(m, 1 - smoothstep(0.7, 1.15, d));
  }
  return m;
}

function rawHeight(x, z) {
  let h = fbm2(x * 0.016, z * 0.016, 4, 3) * 3.2 + fbm2(x * 0.055, z * 0.055, 3, 9) * 0.7;
  for (const hl of hills) {
    const dx = x - hl.x, dz = z - hl.z;
    h += hl.h * Math.exp(-(dx * dx + dz * dz) / (hl.r * hl.r));
  }
  // rising bowl beyond the walkable area hides the edge of the world
  const r = Math.sqrt(x * x + z * z);
  const br = boundaryRadius(x, z);
  const over = Math.max(0, r - br + 4);
  h += over * over * 0.045 + over * 0.12 * (1 + fbm2(x * 0.04, z * 0.04, 3, 13));
  return h;
}

(function buildFields() {
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = i * FIELD_RES - WORLD_HALF, z = j * FIELD_RES - WORLD_HALF;
      const k = idx(i, j);
      fields.meadow[k] = rawMeadow(x, z);
      let h = rawHeight(x, z);
      const pd = fields.path[k];
      h -= 0.16 * (1 - smoothstep(0.6, 1.8, pd));   // path is worn slightly into the ground
      fields.height[k] = h;
    }
  }
})();

// Bilinear sample of any field at world x,z.
export function sampleField(arr, x, z) {
  const fx = clamp((x + WORLD_HALF) / FIELD_RES, 0, N - 1.001);
  const fz = clamp((z + WORLD_HALF) / FIELD_RES, 0, N - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz);
  const u = fx - i, v = fz - j;
  const a = arr[idx(i, j)], b = arr[idx(i + 1, j)];
  const c = arr[idx(i, j + 1)], d = arr[idx(i + 1, j + 1)];
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

export const heightAt = (x, z) => sampleField(fields.height, x, z);
export const meadowAt = (x, z) => sampleField(fields.meadow, x, z);
export const pathDistAt = (x, z) => sampleField(fields.path, x, z);

export function normalAt(x, z, out) {
  const e = 0.6;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  out.set(-hx, 2 * e, -hz).normalize();
  return out;
}

// How "forest" a point is (0 in meadow / on path / outside the world)
export function forestAt(x, z) {
  const m = meadowAt(x, z);
  const p = smoothstep(1.6, 3.6, pathDistAt(x, z));
  return (1 - m) * p;
}

// Where the walk begins, and the camera's neutral viewing direction
// (looking across the first meadow toward the low sun).
export const START = { x: -18, z: 16, yaw: 2.2 };
export const START_CAMERA = { x: START.x - Math.sin(START.yaw) * 8, z: START.z - Math.cos(START.yaw) * 8 };
