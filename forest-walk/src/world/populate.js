import * as THREE from 'three';
import { mulberry32, fbm2, noise2, smoothstep } from '../core/random.js';
import {
  heightAt, meadowAt, pathDistAt, forestAt, boundaryRadius, loneTrees, START, START_CAMERA, clearings,
} from './layout.js';
import { CircleWorld } from './collision.js';

// Deterministic placement of every object in the world. Produces plain
// data; the renderers (trees, props, plants, grass) consume it.

export function populate() {
  const rand = mulberry32(20261213);
  const solids = new CircleWorld();      // blocks the player
  const noGrass = new CircleWorld();     // grass doesn't grow here
  const trees = [];
  const rocks = [];
  const logs = [];
  const sticks = [];
  const bushes = [];
  const ferns = [];
  const flowers = [];
  const mushrooms = [];

  const startClear = (x, z, r) => Math.hypot(x - START.x, z - START.z) < r || Math.hypot(x - START_CAMERA.x, z - START_CAMERA.z) < r;

  // ---- trees -------------------------------------------------------------
  const treeGrid = new CircleWorld();
  const pickSpecies = (x, z) => {
    const pineZone = fbm2(x * 0.02 + 40, z * 0.02, 3, 61);
    const m = meadowAt(x, z);
    if (m > 0.02 && m < 0.6 && rand() < 0.45) return 3;      // birches love clearing edges
    if (pineZone > 0.18) return rand() < 0.8 ? 2 : 1;
    if (pineZone < -0.25) return rand() < 0.65 ? 1 : 0;
    const r = rand();
    return r < 0.5 ? 0 : r < 0.8 ? 1 : r < 0.9 ? 3 : 2;
  };
  const tintFor = (type) => {
    const c = new THREE.Color();
    const v = rand();
    c.setRGB(0.88 + v * 0.22, 0.9 + rand() * 0.18, 0.82 + rand() * 0.2);
    if (type === 3) c.multiplyScalar(1.05);
    return c;
  };
  const addTree = (x, z, type, scale) => {
    const y = heightAt(x, z) - 0.05;
    const t = {
      x, y, z, type, scale,
      hScale: 0.9 + rand() * 0.25,
      rot: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.07,
      tiltZ: (rand() - 0.5) * 0.07,
      tint: tintFor(type),
    };
    trees.push(t);
    treeGrid.add(x, z, 0.1);
    const trunkR = [0.36, 0.3, 0.28, 0.17][type] * scale * 1.1;
    t.collider = solids.add(x, z, trunkR + 0.05, t);
    noGrass.add(x, z, trunkR * 1.2);
  };

  for (const lt of loneTrees) addTree(lt.x, lt.z, lt.type, lt.s);

  for (let attempt = 0; attempt < 16000; attempt++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 108;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const br = boundaryRadius(x, z);
    const outside = r > br - 2;
    let density = outside ? 1 : forestAt(x, z);
    // thin, airy groves vs dense thickets
    density *= 0.55 + 0.45 * smoothstep(-0.3, 0.4, fbm2(x * 0.03, z * 0.03, 3, 71));
    if (!outside && pathDistAt(x, z) < 2.6) continue;
    if (startClear(x, z, 6)) continue;
    if (rand() > density) continue;
    const spacing = outside ? 3.4 : 4.4 + fbm2(x * 0.05, z * 0.05, 2, 73) * 1.6;
    if (treeGrid.near(x, z, spacing)) continue;
    const type = pickSpecies(x, z);
    addTree(x, z, type, 0.8 + rand() * 0.45 + (outside ? 0.15 : 0));
  }

  // ---- rocks -------------------------------------------------------------
  const addRock = (x, z, size, variant) => {
    if (treeGrid.near(x, z, size + 0.4)) return;
    const y = heightAt(x, z);
    rocks.push({
      x, y: y - size * 0.25, z, size, variant,
      rot: rand() * Math.PI * 2, sy: 0.55 + rand() * 0.35,
      tiltX: (rand() - 0.5) * 0.3, tiltZ: (rand() - 0.5) * 0.3,
    });
    if (size > 0.45) rocks[rocks.length - 1].collider = solids.add(x, z, size * 0.92, rocks[rocks.length - 1]);
    noGrass.add(x, z, size * 0.85);
  };
  // boulder clusters
  for (let c = 0; c < 22; c++) {
    const a = rand() * Math.PI * 2, r = 12 + rand() * 46;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (pathDistAt(cx, cz) < 3.5 || startClear(cx, cz, 7)) continue;
    const n = 1 + Math.floor(rand() * 4);
    for (let i = 0; i < n; i++) {
      const x = cx + (rand() - 0.5) * 4, z = cz + (rand() - 0.5) * 4;
      if (pathDistAt(x, z) < 2.5) continue;
      addRock(x, z, i === 0 ? 0.8 + rand() * 1.0 : 0.3 + rand() * 0.5, Math.floor(rand() * 3));
    }
  }
  // pebbles and small stones, often along the path verge
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 64;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const pd = pathDistAt(x, z);
    if (pd < 1.0) continue;
    if (pd > 3 && rand() < 0.6) continue;
    addRock(x, z, 0.1 + rand() * 0.22, Math.floor(rand() * 3));
  }

  // ---- fallen logs and sticks ---------------------------------------------
  for (let i = 0; i < 60 && logs.length < 9; i++) {
    const a = rand() * Math.PI * 2, r = 10 + rand() * 48;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (forestAt(x, z) < 0.6 || pathDistAt(x, z) < 4.5 || startClear(x, z, 8)) continue;
    const len = 3 + rand() * 3, rot = rand() * Math.PI;
    const dx = Math.cos(rot), dz = Math.sin(rot);
    let blocked = false;
    for (let s = -0.5; s <= 0.5; s += 0.25) if (treeGrid.near(x + dx * len * s, z + dz * len * s, 1.0)) blocked = true;
    if (blocked) continue;
    const radius = 0.22 + rand() * 0.12;
    const log = { x, z, len, rot, radius, y0: heightAt(x - dx * len / 2, z - dz * len / 2), y1: heightAt(x + dx * len / 2, z + dz * len / 2), seed: i };
    logs.push(log);
    for (let s = -0.5; s <= 0.5001; s += 0.2) {
      solids.add(x + dx * len * s, z + dz * len * s, radius + 0.08, log);
      noGrass.add(x + dx * len * s, z + dz * len * s, radius * 0.9);
    }
  }
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 62;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (forestAt(x, z) < 0.4 && rand() < 0.8) continue;
    sticks.push({ x, y: heightAt(x, z), z, rot: rand() * Math.PI * 2, len: 0.6 + rand() * 1.1, seed: i });
  }

  // ---- bushes ---------------------------------------------------------------
  for (let i = 0; i < 3500 && bushes.length < 340; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 78;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const m = meadowAt(x, z);
    const edge = smoothstep(0.0, 0.25, m) * (1 - smoothstep(0.45, 0.75, m));
    const p = edge * 0.9 + forestAt(x, z) * 0.12 + (r > boundaryRadius(x, z) - 4 ? 0.6 : 0);
    if (rand() > p) continue;
    if (pathDistAt(x, z) < 2.2 || startClear(x, z, 4) || treeGrid.near(x, z, 0.8)) continue;
    bushes.push({ x, y: heightAt(x, z) - 0.1, z, s: 0.55 + rand() * 0.7, rot: rand() * 6.28, variant: Math.floor(rand() * 2), tint: 0.85 + rand() * 0.3 });
  }

  // ---- ferns (forest floor, clustered) -----------------------------------
  for (let i = 0; i < 9000 && ferns.length < 1300; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 70;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const clump = smoothstep(0.0, 0.35, fbm2(x * 0.07, z * 0.07, 3, 81));
    if (rand() > forestAt(x, z) * clump * 1.4) continue;
    if (pathDistAt(x, z) < 1.6 || noGrass.near(x, z, 0.2)) continue;
    ferns.push({ x, y: heightAt(x, z) - 0.02, z, s: 0.6 + rand() * 0.6, rot: rand() * 6.28, tint: 0.85 + rand() * 0.3 });
  }

  // ---- wildflowers (meadows, in drifts) ----------------------------------
  const flowerColors = [
    new THREE.Color(0xf4efe2), new THREE.Color(0xf6d65a), new THREE.Color(0xb7a0e0),
    new THREE.Color(0xeea7b8), new THREE.Color(0xf0a24a), new THREE.Color(0x9cb8ee),
  ];
  for (let i = 0; i < 40000 && flowers.length < 5200; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 62;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const m = meadowAt(x, z);
    let boost = 0;
    for (const c of clearings) if (Math.hypot(x - c.x, z - c.z) < c.r) boost = Math.max(boost, c.flowers);
    const drift = smoothstep(0.05, 0.45, fbm2(x * 0.09, z * 0.09, 3, 91));
    const p = m * drift * (0.4 + boost) + (pathDistAt(x, z) < 2.6 ? 0.05 : 0) + forestAt(x, z) * 0.01;
    if (rand() > p) continue;
    if (pathDistAt(x, z) < 1.0 || noGrass.near(x, z, 0.1)) continue;
    // drifts tend to be one colour
    const ci = Math.floor((noise2(x * 0.06, z * 0.06, 93) * 0.5 + 0.5) * flowerColors.length * 1.3 + rand() * 1.6) % flowerColors.length;
    flowers.push({ x, y: heightAt(x, z), z, s: 0.7 + rand() * 0.6, rot: rand() * 6.28, color: flowerColors[ci] });
  }

  // ---- mushrooms near trunks and logs --------------------------------------
  for (const t of trees) {
    if (mushrooms.length > 140) break;
    if (Math.hypot(t.x, t.z) > 60 || rand() > 0.22) continue;
    const n = 1 + Math.floor(rand() * 4);
    const a0 = rand() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = a0 + (rand() - 0.5) * 1.2, d = 0.55 + rand() * 0.7;
      const x = t.x + Math.cos(a) * d * t.scale, z = t.z + Math.sin(a) * d * t.scale;
      mushrooms.push({ x, y: heightAt(x, z), z, s: 0.6 + rand() * 0.7, rot: rand() * 6.28 });
    }
  }

  // Ambient-occlusion style contact darkening baked into the ground.
  const contactShadows = (x, z) => {
    let ao = 1;
    solids.query(x, z, 4, (c) => {
      const d = Math.hypot(x - c.x, z - c.z);
      if (c.data && c.data.type !== undefined) {
        ao *= 1 - 0.32 * (1 - smoothstep(c.r * 0.6, c.r * 5 + 1.2, d));
      } else {
        ao *= 1 - 0.38 * (1 - smoothstep(c.r * 0.7, c.r * 1.9 + 0.2, d));
      }
    });
    return ao;
  };

  return { trees, rocks, logs, sticks, bushes, ferns, flowers, mushrooms, solids, noGrass, contactShadows };
}
