import * as THREE from 'three';
import { fields, WORLD_HALF, FIELD_RES, sampleField } from './layout.js';
import { fbm2, smoothstep, lerp } from '../core/random.js';
import { patchMaterial } from '../render/shaderLib.js';

const lin = (hex) => new THREE.Color(hex); // Color() converts sRGB hex to linear working space

export const palette = {
  meadow: lin(0x7f9a45),
  meadowDry: lin(0xa3a052),
  forest: lin(0x55703a),
  moss: lin(0x4a6a30),
  litter: lin(0x6e5a3a),
  dirt: lin(0x8d6e4a),
  dirtDark: lin(0x6b5238),
  slope: lin(0x5e7438),
};

// Ground colour at a point; grass blades also sample this so the blades and
// the ground under them always agree.
const _c = new THREE.Color();
export function groundColor(x, z, out = _c) {
  const m = sampleField(fields.meadow, x, z);
  const pd = sampleField(fields.path, x, z);
  const n1 = fbm2(x * 0.05, z * 0.05, 3, 101) * 0.5 + 0.5;
  const n2 = fbm2(x * 0.18, z * 0.18, 2, 103) * 0.5 + 0.5;
  out.copy(palette.forest).lerp(palette.moss, smoothstep(0.4, 0.7, n2) * 0.7);
  out.lerp(palette.litter, smoothstep(0.55, 0.85, n1) * 0.45);
  const meadowCol = _m.copy(palette.meadow).lerp(palette.meadowDry, smoothstep(0.45, 0.85, n1) * 0.55);
  out.lerp(meadowCol, m);
  const pathMix = 1 - smoothstep(0.5, 1.9 + n2 * 0.8, pd);
  out.lerp(_d.copy(palette.dirt).lerp(palette.dirtDark, n2 * 0.6), pathMix);
  return out;
}
const _m = new THREE.Color();
const _d = new THREE.Color();

export function buildTerrain(contactShadows) {
  const N = fields.N;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * N * 3);
  const col = new Float32Array(N * N * 3);
  const c = new THREE.Color();
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const x = i * FIELD_RES - WORLD_HALF, z = j * FIELD_RES - WORLD_HALF;
      pos[k * 3] = x;
      pos[k * 3 + 1] = fields.height[k];
      pos[k * 3 + 2] = z;
      groundColor(x, z, c);
      // baked contact shadow / ambient occlusion under trees and rocks
      const ao = contactShadows ? contactShadows(x, z) : 1;
      col[k * 3] = c.r * ao;
      col[k * 3 + 1] = c.g * ao;
      col[k * 3 + 2] = c.b * ao;
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // normals from the full grid, then split into tiles that share the
  // vertex buffers, so the camera frustum can skip most of the ground
  const full = [];
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) pushQuad(full, i, j, N);
  geo.setIndex(full);
  geo.computeVertexNormals();
  geo.setIndex(null);

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  patchMaterial(mat, { terrain: true, cloud: true });
  const group = new THREE.Group();
  group.name = 'terrain';
  const TILE = 32;
  for (let tj = 0; tj < N - 1; tj += TILE) {
    for (let ti = 0; ti < N - 1; ti += TILE) {
      const idx = [];
      for (let j = tj; j < Math.min(tj + TILE, N - 1); j++) for (let i = ti; i < Math.min(ti + TILE, N - 1); i++) pushQuad(idx, i, j, N);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', geo.attributes.position);
      g.setAttribute('normal', geo.attributes.normal);
      g.setAttribute('color', geo.attributes.color);
      g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
      let minY = 1e9, maxY = -1e9;
      for (let k = 0; k < idx.length; k++) { const y = pos[idx[k] * 3 + 1]; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      const cx = (ti + TILE / 2) * FIELD_RES - WORLD_HALF, cz = (tj + TILE / 2) * FIELD_RES - WORLD_HALF;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, (minY + maxY) / 2, cz), Math.hypot(TILE * FIELD_RES * 0.71, (maxY - minY) / 2) + 1);
      const mesh = new THREE.Mesh(g, mat);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  }
  return group;
}

function pushQuad(out, i, j, N) {
  const a = j * N + i, b = a + 1, d = a + N, e = d + 1;
  // alternate the diagonal for a less regular look
  if ((i + j) & 1) out.push(a, d, b, b, d, e);
  else out.push(a, d, e, a, e, b);
}
