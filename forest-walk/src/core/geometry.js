import * as THREE from 'three';
import { noise2 } from './random.js';

// Small procedural-geometry toolkit: everything is built as plain
// position / normal / color arrays and merged into one BufferGeometry.

export class GeoBuilder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.idx = [];
  }
  get count() { return this.pos.length / 3; }
  vertex(x, y, z, nx, ny, nz, r, g, b) {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.col.push(r, g, b);
    return this.count - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  addGeometry(geo, color, colorFn) {
    const base = this.count;
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const c = colorFn ? colorFn(x, y, z, n.getX(i), n.getY(i), n.getZ(i)) : color;
      this.vertex(x, y, z, n.getX(i), n.getY(i), n.getZ(i), c.r, c.g, c.b);
    }
    if (geo.index) {
      const ix = geo.index.array;
      for (let i = 0; i < ix.length; i++) this.idx.push(base + ix[i]);
    } else {
      for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/**
 * Tapered tube along a list of points.
 * pts: array of Vector3, radii: array of radius per point.
 * colorFn(t, angle) -> THREE.Color
 */
export function addTube(b, pts, radii, sides, colorFn, capEnd = true, radiusFn = null) {
  const n = pts.length;
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const tmp = new THREE.Vector3();
  const rings = [];
  let prevNormal = null;
  for (let i = 0; i < n; i++) {
    if (i < n - 1) tangent.subVectors(pts[i + 1], pts[i]).normalize();
    else tangent.subVectors(pts[i], pts[i - 1]).normalize();
    if (!prevNormal) {
      const ref = Math.abs(tangent.y) > 0.9 ? tmp.set(1, 0, 0) : up;
      normal.crossVectors(ref, tangent).normalize();
    } else {
      // parallel transport to avoid twisting
      normal.copy(prevNormal).addScaledVector(tangent, -prevNormal.dot(tangent)).normalize();
    }
    prevNormal = normal.clone();
    binormal.crossVectors(tangent, normal).normalize();
    const ring = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = normal.x * ca + binormal.x * sa;
      const ny = normal.y * ca + binormal.y * sa;
      const nz = normal.z * ca + binormal.z * sa;
      const r = radii[i] * (radiusFn ? radiusFn(i / (n - 1), a) : 1);
      const c = colorFn(i / (n - 1), a);
      ring.push(b.vertex(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r, nx, ny, nz, c.r, c.g, c.b));
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) {
    for (let s = 0; s < sides; s++) {
      const a = rings[i][s], c = rings[i][(s + 1) % sides];
      const d = rings[i + 1][s], e = rings[i + 1][(s + 1) % sides];
      b.tri(a, d, c);
      b.tri(c, d, e);
    }
  }
  if (capEnd) {
    const last = pts[n - 1];
    const c = colorFn(1, 0);
    const tip = b.vertex(last.x + tangent.x * radii[n - 1] * 0.6, last.y + tangent.y * radii[n - 1] * 0.6, last.z + tangent.z * radii[n - 1] * 0.6,
      tangent.x, tangent.y, tangent.z, c.r, c.g, c.b);
    const ring = rings[n - 1];
    for (let s = 0; s < sides; s++) b.tri(ring[s], tip, ring[(s + 1) % sides]);
  }
}

/**
 * Soft lumpy blob (for canopies, bushes, rocks).
 * Normals are blended toward the direction from `softCenter` so clusters
 * of blobs shade like one soft rounded mass.
 */
export function blobGeometry(radius, detail, seed, lumpiness = 0.22, squash = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const l = Math.hypot(x, y, z);
    x /= l; y /= l; z /= l;
    const n = noise2(x * 1.7 + y * 0.9 + seed, z * 1.7 - y * 0.6 + seed * 0.37, seed)
      + 0.5 * noise2(x * 3.9 + seed, z * 3.9 + y * 2.1, seed + 3);
    const r = radius * (1 + n * lumpiness);
    p.setXYZ(i, x * r, y * r * squash, z * r);
  }
  g.deleteAttribute('uv');
  // merge duplicated vertices so the lumps stay seamless
  const merged = mergeVertices(g);
  merged.computeVertexNormals();
  return merged;
}

// Minimal vertex welding (Icosahedron is non-indexed).
export function mergeVertices(geo, tol = 1e-4) {
  const p = geo.attributes.position;
  const map = new Map();
  const outPos = [];
  const idx = [];
  const mul = 1 / tol;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = `${Math.round(x * mul)}_${Math.round(y * mul)}_${Math.round(z * mul)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = outPos.length / 3;
      outPos.push(x, y, z);
      map.set(key, id);
    }
    idx.push(id);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  g.setIndex(idx);
  return g;
}

export function transformGeometry(geo, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  geo.applyMatrix4(m);
  return geo;
}
