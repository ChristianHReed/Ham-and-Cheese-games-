import * as THREE from 'three';
import { mulberry32, fbm2, noise2, smoothstep } from '../core/random.js';
import { heightAt, meadowAt, pathDistAt, boundaryRadius } from './layout.js';
import { groundColor } from './terrain.js';
import { patchMaterial, globalUniforms } from '../render/shaderLib.js';

// Grass is made of individual instanced blades, generated lazily in square
// chunks around the player. Each chunk's blades are stored in random order,
// so drawing fewer of them (by distance) thins the field evenly; the vertex
// shader shrinks blades smoothly at the density edge so nothing pops.

const CHUNK = 12;

function bladeGeometry(segments) {
  const g = new THREE.InstancedBufferGeometry();
  const pos = [];
  const idx = [];
  for (let i = 0; i < segments; i++) {
    const t = i / segments;
    const w = 0.5 * (1 - Math.pow(t, 1.4));
    pos.push(-w, t, 0, w, t, 0);
  }
  pos.push(0, 1, 0);
  for (let i = 0; i < segments - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const a = (segments - 1) * 2;
  idx.push(a, a + 1, segments * 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

export class Grass {
  constructor(scene, noGrass, quality, genDensity) {
    this.genDensity = genDensity;
    this.scene = scene;
    this.noGrass = noGrass;
    this.chunks = new Map();
    this.base = bladeGeometry(4);
    this.material = patchMaterial(
      new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      { grass: true, wind: 1.0, cloud: true },
    );
    this.setQuality(quality);
    this._queue = [];
    this._c = new THREE.Color();
  }

  setQuality(q) {
    // density changes need no rebuild: blades are thinned by rank
    this.thin = q.grassDensity;
    this.radius = q.grassRadius;
    globalUniforms.uGrassRadius.value = q.grassRadius;
    globalUniforms.uGrassThin.value = q.grassDensity;
  }

  _key(i, j) { return `${i},${j}`; }

  _build(ci, cj) {
    const rand = mulberry32((ci * 73856093) ^ (cj * 19349663) ^ 0x5bd1e995);
    const x0 = ci * CHUNK, z0 = cj * CHUNK;
    const attempts = Math.floor(CHUNK * CHUNK * this.genDensity);
    const offs = new Float32Array(attempts * 4);
    const params = new Float32Array(attempts * 4);
    const cols = new Uint8Array(attempts * 3);
    let n = 0;
    let minY = 1e9, maxY = -1e9;
    const c = this._c;
    for (let k = 0; k < attempts; k++) {
      const x = x0 + rand() * CHUNK, z = z0 + rand() * CHUNK;
      const m = meadowAt(x, z);
      const pd = pathDistAt(x, z);
      const r = Math.hypot(x, z);
      // clumpy density: lush in meadows, patchy on the forest floor
      const clump = fbm2(x * 0.11, z * 0.11, 3, 201) * 0.5 + 0.5;
      let dens = m * 0.95 + (1 - m) * (0.18 + smoothstep(0.45, 0.75, clump) * 0.55);
      dens *= smoothstep(0.55, 1.5, pd);                         // bare path
      dens *= 1 - smoothstep(boundaryRadius(x, z) + 6, boundaryRadius(x, z) + 14, r);
      if (rand() > dens) continue;
      if (this.noGrass.near(x, z, 0.02)) continue;
      const y = heightAt(x, z);
      const tall = smoothstep(0.3, 0.8, fbm2(x * 0.05, z * 0.05, 2, 203) * 0.5 + 0.5);
      let h = (0.22 + m * 0.3 + tall * 0.32 * m) * (0.6 + rand() * 0.6);
      h *= 0.55 + 0.45 * smoothstep(0.6, 2.2, pd);               // trodden near the path
      h *= 0.8 + 0.4 * clump;
      const i4 = n * 4, i3 = n * 3;
      offs[i4] = x; offs[i4 + 1] = y - 0.02; offs[i4 + 2] = z; offs[i4 + 3] = rand() * Math.PI * 2;
      params[i4] = h;
      params[i4 + 1] = 0.05 + rand() * 0.035 + m * 0.01;
      params[i4 + 2] = 0.15 + rand() * 0.35;                    // natural curl
      params[i4 + 3] = 0;                                       // rank, filled below
      groundColor(x, z, c);
      const v = 0.9 + rand() * 0.3;
      const hue = noise2(x * 0.35, z * 0.35, 207) * 0.06;
      // blades a touch lighter and more saturated than the ground
      cols[i3] = Math.min(255, Math.max(0, (c.r * v * 1.12 + hue) * 255));
      cols[i3 + 1] = Math.min(255, Math.max(0, c.g * v * 1.18 * 255));
      cols[i3 + 2] = Math.min(255, Math.max(0, (c.b * v * 0.9 - hue) * 255));
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      n++;
    }
    for (let k = 0; k < n; k++) params[k * 4 + 3] = k / Math.max(n - 1, 1);

    const g = new THREE.InstancedBufferGeometry();
    g.index = this.base.index;
    g.setAttribute('position', this.base.attributes.position);
    g.setAttribute('normal', this.base.attributes.normal);
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offs.subarray(0, n * 4), 4));
    g.setAttribute('aParams', new THREE.InstancedBufferAttribute(params.subarray(0, n * 4), 4));
    g.setAttribute('color', new THREE.InstancedBufferAttribute(cols.subarray(0, n * 3), 3, true));
    g.instanceCount = n;
    const cy = n ? (minY + maxY) * 0.5 : 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + CHUNK / 2, cy, z0 + CHUNK / 2), CHUNK * 0.75 + (maxY - minY) * 0.5 + 1);
    const mesh = new THREE.Mesh(g, this.material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.visible = n > 0;
    this.scene.add(mesh);
    return { mesh, total: n, ci, cj };
  }

  _dispose(chunk) {
    this.scene.remove(chunk.mesh);
    const g = chunk.mesh.geometry;
    // keep shared base attributes alive
    g.deleteAttribute('position');
    g.deleteAttribute('normal');
    g.index = null;
    g.dispose();
  }

  update(center, maxBuildsPerFrame = 2) {
    const R = this.radius;
    const i0 = Math.floor((center.x - R) / CHUNK), i1 = Math.floor((center.x + R) / CHUNK);
    const j0 = Math.floor((center.z - R) / CHUNK), j1 = Math.floor((center.z + R) / CHUNK);
    // build missing chunks nearest-first, a few per frame
    const want = this._queue;
    want.length = 0;
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const d = this._chunkDist(i, j, center);
        if (d > R) continue;
        if (!this.chunks.has(this._key(i, j))) want.push([d, i, j]);
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < Math.min(maxBuildsPerFrame, want.length); k++) {
      const [, i, j] = want[k];
      this.chunks.set(this._key(i, j), this._build(i, j));
    }
    // density LOD + eviction
    for (const [key, ch] of this.chunks) {
      const d = this._chunkDist(ch.ci, ch.cj, center);
      if (d > R + CHUNK * 1.5) {
        this._dispose(ch);
        this.chunks.delete(key);
        continue;
      }
      if (d > R) { ch.mesh.visible = false; continue; }
      const dens = 1 - smoothstep(R * 0.35, R, d) * 0.85;
      ch.mesh.geometry.instanceCount = Math.min(ch.total, Math.ceil(ch.total * Math.min(1, dens * this.thin + 0.02)));
      ch.mesh.visible = ch.total > 0;
    }
  }

  _chunkDist(i, j, c) {
    const x0 = i * CHUNK, z0 = j * CHUNK;
    const dx = Math.max(x0 - c.x, 0, c.x - (x0 + CHUNK));
    const dz = Math.max(z0 - c.z, 0, c.z - (z0 + CHUNK));
    return Math.hypot(dx, dz);
  }
}
