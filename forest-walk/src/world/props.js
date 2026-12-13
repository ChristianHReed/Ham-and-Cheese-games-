import * as THREE from 'three';
import { GeoBuilder, addTube, blobGeometry } from '../core/geometry.js';
import { mulberry32, noise2, smoothstep } from '../core/random.js';
import { patchMaterial } from '../render/shaderLib.js';

const V3 = THREE.Vector3;
const tmpC = new THREE.Color();
const rockCol = new THREE.Color(0x8a8578);
const rockDark = new THREE.Color(0x4f4b44);
const mossCol = new THREE.Color(0x5d7a33);
const barkCol = new THREE.Color(0x5a4633);
const barkDark = new THREE.Color(0x3a2d22);
const woodCol = new THREE.Color(0xb89a6e);

function rockGeometry(seed) {
  const g = blobGeometry(1, 2, seed, 0.18, 1);
  const rand = mulberry32(seed);
  // chisel: clamp the blob with a few random planes for facets
  const planes = [];
  for (let i = 0; i < 7; i++) {
    const n = new V3(rand() - 0.5, (rand() - 0.3) * 0.8, rand() - 0.5).normalize();
    planes.push({ n, d: 0.72 + rand() * 0.2 });
  }
  const p = g.attributes.position;
  const v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i));
    for (const pl of planes) {
      const dd = v.dot(pl.n);
      if (dd > pl.d) v.addScaledVector(pl.n, -(dd - pl.d) * 0.85);
    }
    p.setXYZ(i, v.x, Math.max(v.y, -0.6), v.z);
  }
  g.computeVertexNormals();
  const b = new GeoBuilder();
  b.addGeometry(g, null, (x, y, z, nx, ny) => {
    const n = noise2(x * 2.3 + seed, z * 2.3 + y, seed) * 0.5 + 0.5;
    tmpC.copy(rockDark).lerp(rockCol, smoothstep(-0.6, 0.4, y) * 0.8 + n * 0.25);
    tmpC.lerp(mossCol, smoothstep(0.45, 0.85, ny) * smoothstep(0.3, 0.6, n + 0.2) * 0.85);
    return tmpC;
  });
  return b.build();
}

export function buildRocks(scene, rocks) {
  const variants = [0, 1, 2].map((v) => rockGeometry(300 + v * 17));
  const meshes = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3();
  variants.forEach((geo, vi) => {
    const list = rocks.filter((r) => r.variant === vi);
    const mat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { fade: true });
    const fade = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(list.length, 1)).fill(1), 1);
    fade.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('instanceFade', fade);
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(list.length, 1));
    mesh.count = list.length;
    list.forEach((r, i) => {
      e.set(r.tiltX, r.rot, r.tiltZ);
      q.setFromEuler(e);
      s.set(r.size * 1.15, r.size * r.sy * 1.4, r.size);
      p.set(r.x, r.y, r.z);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      r.fadeIndex = i;
      r.fadeAttr = fade;
      r.fade = 1;
      r.targetFade = 1;
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    meshes.push(mesh);
  });
  return meshes;
}

export function buildLogsAndSticks(scene, logs, sticks, mushrooms, heightAt) {
  const b = new GeoBuilder();
  for (const log of logs) {
    const rand = mulberry32(log.seed + 500);
    const dx = Math.cos(log.rot), dz = Math.sin(log.rot);
    const pts = [], radii = [];
    const segs = 8;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = log.x + dx * log.len * (t - 0.5);
      const z = log.z + dz * log.len * (t - 0.5);
      const y = heightAt(x, z) + log.radius * 0.7 + Math.sin(t * Math.PI) * 0.05;
      pts.push(new V3(x + noise2(t * 4, log.seed, 1) * 0.05, y, z));
      radii.push(log.radius * (1 - t * 0.25) * (1 + noise2(t * 6, log.seed, 2) * 0.08));
    }
    addTube(b, pts, radii, 9, (t, a) => {
      // moss on top, darker underside
      const up = Math.sin(a);
      tmpC.copy(barkDark).lerp(barkCol, 0.5 + up * 0.4 + noise2(t * 9, a * 2, log.seed) * 0.2);
      return tmpC.lerp(mossCol, smoothstep(0.2, 0.9, up) * 0.65);
    }, false);
    // cut ends showing pale wood
    for (const endT of [0, 1]) {
      const c = endT ? pts[segs] : pts[0];
      const r = endT ? radii[segs] : radii[0];
      const dir = endT ? 1 : -1;
      const center = b.vertex(c.x, c.y, c.z, dx * dir, 0, dz * dir, woodCol.r * 0.8, woodCol.g * 0.8, woodCol.b * 0.8);
      const ring = [];
      for (let s = 0; s < 9; s++) {
        const a = (s / 9) * Math.PI * 2;
        // perpendicular basis to the log direction
        const px = -dz * Math.cos(a), py = Math.sin(a), pz = dx * Math.cos(a);
        ring.push(b.vertex(c.x + px * r, c.y + py * r, c.z + pz * r, dx * dir, 0, dz * dir, woodCol.r, woodCol.g, woodCol.b));
      }
      for (let s = 0; s < 9; s++) {
        if (endT) b.tri(center, ring[s], ring[(s + 1) % 9]);
        else b.tri(center, ring[(s + 1) % 9], ring[s]);
      }
    }
    // a stub branch
    const mid = pts[Math.floor(segs * (0.3 + rand() * 0.4))];
    addTube(b, [mid, new V3(mid.x + dz * 0.6, mid.y + 0.35, mid.z - dx * 0.6)], [log.radius * 0.35, log.radius * 0.15], 5, () => barkCol, true);
  }
  for (const s of sticks) {
    const dx = Math.cos(s.rot), dz = Math.sin(s.rot);
    const pts = [];
    for (let i = 0; i <= 3; i++) {
      const t = i / 3;
      const x = s.x + dx * s.len * (t - 0.5) + noise2(t * 3, s.seed, 4) * 0.08;
      const z = s.z + dz * s.len * (t - 0.5);
      pts.push(new V3(x, heightAt(x, z) + 0.03, z));
    }
    addTube(b, pts, [0.035, 0.03, 0.025, 0.015], 4, () => tmpC.copy(barkCol).lerp(barkDark, 0.3), true);
    const fork = pts[1];
    addTube(b, [fork, new V3(fork.x + dz * 0.3 + dx * 0.15, fork.y + 0.02, fork.z - dx * 0.3 + dz * 0.15)], [0.02, 0.01], 4, () => barkCol, true);
  }
  // mushrooms: pale stems, warm caps
  const capCols = [new THREE.Color(0xb4643c), new THREE.Color(0xd8b27a), new THREE.Color(0xa83a2a)];
  const stemCol = new THREE.Color(0xe8dcc4);
  mushrooms.forEach((mu, i) => {
    const h = 0.09 * mu.s, r = 0.06 * mu.s;
    const base = new V3(mu.x, mu.y - 0.01, mu.z);
    addTube(b, [base, new V3(mu.x, mu.y + h, mu.z)], [r * 0.35, r * 0.3], 5, () => stemCol, false);
    const cap = new THREE.SphereGeometry(r, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.5);
    cap.scale(1, 0.75, 1);
    cap.translate(mu.x, mu.y + h * 0.9, mu.z);
    cap.deleteAttribute('uv');
    const cc = capCols[i % 3];
    b.addGeometry(cap, null, (x, y, z, nx, ny) => tmpC.copy(cc).multiplyScalar(0.75 + ny * 0.35));
  });

  const geo = b.build();
  const mat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), {});
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
