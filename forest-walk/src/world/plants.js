import * as THREE from 'three';
import { GeoBuilder, blobGeometry } from '../core/geometry.js';
import { mulberry32, smoothstep } from '../core/random.js';
import { patchMaterial } from '../render/shaderLib.js';

const V3 = THREE.Vector3;
const tmpC = new THREE.Color();

// ---- geometry ---------------------------------------------------------------
function bushGeometry(seed) {
  const rand = mulberry32(seed);
  const b = new GeoBuilder();
  const dark = new THREE.Color(0x2f4a22), mid = new THREE.Color(0x587d30), warm = new THREE.Color(0x8b9c3e);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand();
    const r = i === 0 ? 0 : 0.35 + rand() * 0.2;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = 0.45 + (i === 0 ? 0.15 : rand() * 0.15);
    const size = i === 0 ? 0.62 : 0.38 + rand() * 0.15;
    const g = blobGeometry(size, 1, seed + i * 5, 0.28, 0.85);
    const p = g.attributes.position, nn = g.attributes.normal;
    const v = new V3();
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k) + cx, y = p.getY(k) + cy, z = p.getZ(k) + cz;
      p.setXYZ(k, x, y, z);
      v.set(x, (y - 0.4) * 0.8, z).normalize().lerp(new V3(nn.getX(k), nn.getY(k), nn.getZ(k)), 0.4).normalize();
      nn.setXYZ(k, v.x, v.y, v.z);
    }
    b.addGeometry(g, null, (x, y, z, nx, ny) => {
      tmpC.copy(dark).lerp(mid, smoothstep(0.0, 0.9, y));
      return tmpC.lerp(warm, smoothstep(0.4, 1, ny) * smoothstep(0.6, 1.1, y) * 0.5);
    });
  }
  return b.build();
}

function fernGeometry() {
  const b = new GeoBuilder();
  const base = new THREE.Color(0x2e4a1f), tip = new THREE.Color(0x7a9a3a);
  const fronds = 7, segs = 6;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + (f % 2) * 0.3;
    const L = 0.75 + (f % 3) * 0.12;
    const dx = Math.cos(a), dz = Math.sin(a);
    const px = -dz, pz = dx;
    const spine = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const r = t * L;
      const y = Math.sin(t * Math.PI * 0.75) * 0.42 * L - t * t * 0.18;
      spine.push([dx * r, y, dz * r, t]);
    }
    const sIdx = spine.map(([x, y, z, t]) => {
      const c = tmpC.copy(base).lerp(tip, t);
      return b.vertex(x, y, z, 0, 1, 0, c.r, c.g, c.b);
    });
    for (let i = 0; i < segs; i++) {
      const s0 = spine[i], s1 = spine[i + 1];
      const t = (s0[3] + s1[3]) * 0.5;
      const w = 0.16 * L * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.02;
      const mx = (s0[0] + s1[0]) * 0.5, my = (s0[1] + s1[1]) * 0.5 - 0.03, mz = (s0[2] + s1[2]) * 0.5;
      const c = tmpC.copy(base).lerp(tip, t + 0.15);
      const l = b.vertex(mx + px * w + dx * 0.03, my - w * 0.2, mz + pz * w + dz * 0.03, 0, 1, 0, c.r, c.g, c.b);
      const r = b.vertex(mx - px * w + dx * 0.03, my - w * 0.2, mz - pz * w + dz * 0.03, 0, 1, 0, c.r, c.g, c.b);
      b.tri(sIdx[i], l, sIdx[i + 1]);
      b.tri(sIdx[i], sIdx[i + 1], r);
    }
  }
  return b.build();
}

function flowerStemGeometry() {
  const b = new GeoBuilder();
  const c0 = new THREE.Color(0x3d5a26), c1 = new THREE.Color(0x6d8a38);
  const h = 0.34, w = 0.012;
  const ids = [];
  for (let i = 0; i <= 3; i++) {
    const t = i / 3;
    const c = tmpC.copy(c0).lerp(c1, t);
    const bend = t * t * 0.04;
    ids.push(b.vertex(-w * (1 - t * 0.5), t * h, bend, 0, 1, 0, c.r, c.g, c.b));
    ids.push(b.vertex(w * (1 - t * 0.5), t * h, bend, 0, 1, 0, c.r, c.g, c.b));
  }
  for (let i = 0; i < 3; i++) {
    b.tri(ids[i * 2], ids[i * 2 + 1], ids[i * 2 + 2]);
    b.tri(ids[i * 2 + 1], ids[i * 2 + 3], ids[i * 2 + 2]);
  }
  // a pair of small leaves
  const lc = c0;
  const l0 = b.vertex(0, 0.08, 0, 0, 1, 0, lc.r, lc.g, lc.b);
  const l1 = b.vertex(0.07, 0.13, 0.015, 0, 1, 0, c1.r, c1.g, c1.b);
  const l2 = b.vertex(0.02, 0.11, 0.03, 0, 1, 0, lc.r, lc.g, lc.b);
  b.tri(l0, l1, l2);
  const l3 = b.vertex(-0.06, 0.18, -0.01, 0, 1, 0, c1.r, c1.g, c1.b);
  const l4 = b.vertex(-0.015, 0.16, 0.02, 0, 1, 0, lc.r, lc.g, lc.b);
  b.tri(l0, l4, l3);
  return b.build();
}

function flowerHeadGeometry() {
  const b = new GeoBuilder();
  const h = 0.34;
  const petals = 6, rim = petals * 2;
  const center = b.vertex(0, h + 0.012, 0.04, 0, 1, 0, 0.95, 0.75, 0.25);
  const ring = [];
  for (let i = 0; i < rim; i++) {
    const a = (i / rim) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.055 : 0.028;
    const y = h + Math.sin(a) * 0.012;
    ring.push(b.vertex(Math.cos(a) * r, y, 0.04 + Math.sin(a) * r * 0.85, 0, 1, 0, 1, 1, 1));
  }
  for (let i = 0; i < rim; i++) b.tri(center, ring[(i + 1) % rim], ring[i]);
  return b.build();
}

// ---- near-set instancer ------------------------------------------------------
// Fills an InstancedMesh with only the items within `radius` of the player,
// rebuilt when the player has moved a few metres.
class NearInstancer {
  constructor(meshes, items, radius, colorFn) {
    this.meshes = meshes;
    this.items = items;
    this.radius = radius;
    this.colorFn = colorFn;
    this.last = new V3(1e9, 0, 1e9);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), p = new V3(), e = new THREE.Euler();
    for (const it of items) {
      e.set(0, it.rot, 0);
      q.setFromEuler(e);
      s.setScalar(it.s);
      p.set(it.x, it.y, it.z);
      it.m = m.compose(p, q, s).clone();
    }
  }
  update(center, force = false) {
    const dx = center.x - this.last.x, dz = center.z - this.last.z;
    if (!force && dx * dx + dz * dz < 9) return;
    this.last.copy(center);
    const r2 = this.radius * this.radius;
    let n = 0;
    for (const it of this.items) {
      const ex = it.x - center.x, ez = it.z - center.z;
      if (ex * ex + ez * ez > r2) continue;
      for (const mesh of this.meshes) {
        mesh.setMatrixAt(n, it.m);
        if (mesh.instanceColor && this.colorFn) {
          const c = this.colorFn(it, mesh);
          if (c) mesh.instanceColor.setXYZ(n, c.r, c.g, c.b);
        }
      }
      n++;
    }
    for (const mesh of this.meshes) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}

function makeMesh(geo, mat, cap, withColor) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(cap, 1));
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (withColor) {
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(cap, 1) * 3).fill(1), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  return mesh;
}

export class Plants {
  constructor(scene, data) {
    const leafy = (wind, h, foliage = 0.7) => patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { wind, windHeight: h, windCurve: 1.5, foliage, noFlip: true });

    // bushes
    const bushMat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: 0.3, windHeight: 1.2, windCurve: 1.5, foliage: 0.8 });
    this.bushMeshes = [0, 1].map((v) => {
      const items = data.bushes.filter((b) => b.variant === v);
      const mesh = makeMesh(bushGeometry(700 + v * 31), bushMat, items.length, true);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      scene.add(mesh);
      return new NearInstancer([mesh], items, 58, (it) => tmpC.setRGB(it.tint, it.tint * 1.02, it.tint * 0.95));
    });

    // ferns
    const fernMesh = makeMesh(fernGeometry(), leafy(0.55, 0.5, 0.9), data.ferns.length, true);
    fernMesh.receiveShadow = true;
    scene.add(fernMesh);
    this.ferns = new NearInstancer([fernMesh], data.ferns, 42, (it) => tmpC.setRGB(it.tint * 0.95, it.tint, it.tint * 0.9));

    // flowers: stems keep their green, heads take the bloom colour
    const stemMesh = makeMesh(flowerStemGeometry(), leafy(0.9, 0.34, 0.5), data.flowers.length, false);
    const headMat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { wind: 0.9, windHeight: 0.34, windCurve: 1.5, foliage: 0.6, noFlip: true });
    const headMesh = makeMesh(flowerHeadGeometry(), headMat, data.flowers.length, true);
    stemMesh.receiveShadow = headMesh.receiveShadow = true;
    scene.add(stemMesh, headMesh);
    this.flowers = new NearInstancer([stemMesh, headMesh], data.flowers, 46, (it, mesh) => (mesh === headMesh ? it.color : null));

    this.all = [...this.bushMeshes, this.ferns, this.flowers];
  }
  setQuality(q) {
    this.ferns.radius = q.plantRadius;
    this.flowers.radius = q.plantRadius + 4;
  }
  update(center) {
    for (const inst of this.all) inst.update(center);
  }
}
