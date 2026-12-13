import * as THREE from 'three';
import { GeoBuilder, addTube, blobGeometry } from '../core/geometry.js';
import { mulberry32, noise2, smoothstep } from '../core/random.js';
import { patchMaterial, makeWindDepthMaterial } from '../render/shaderLib.js';

// Tree species. Each builds a trunk (with roots and branches) and a canopy
// of soft lumpy masses, at two levels of detail.
const V3 = THREE.Vector3;

const bark = {
  oak: new THREE.Color(0x5b4634),
  oakDark: new THREE.Color(0x3a2c21),
  birch: new THREE.Color(0xd8d2c2),
  birchMark: new THREE.Color(0x3b3530),
  pine: new THREE.Color(0x5a3f2e),
  moss: new THREE.Color(0x4d6a2c),
};

export const SPECIES = [
  { name: 'oak', leaf: 0x5e8a34, leafWarm: 0x8aa040, trunkH: 3.4, trunkR: 0.36, crownR: 3.1, crownH: 2.6, blobs: 11, conifer: false, branches: 5 },
  { name: 'beech', leaf: 0x6b9536, leafWarm: 0x9cac48, trunkH: 5.2, trunkR: 0.3, crownR: 2.5, crownH: 3.6, blobs: 10, conifer: false, branches: 4 },
  { name: 'pine', leaf: 0x3d6234, leafWarm: 0x5d7a3a, trunkH: 2.0, trunkR: 0.28, crownR: 2.4, crownH: 8.5, blobs: 6, conifer: true, branches: 0 },
  { name: 'birch', leaf: 0x86a43e, leafWarm: 0xb4b44e, trunkH: 4.6, trunkR: 0.17, crownR: 1.8, crownH: 3.2, blobs: 7, conifer: false, branches: 3, birch: true },
];

const tmpC = new THREE.Color();

function buildSpecies(sp, seed, lod) {
  const rand = mulberry32(seed);
  const near = lod === 0;
  const trunk = new GeoBuilder();
  const leaves = new GeoBuilder();
  const sides = near ? 8 : 5;
  const segs = near ? 7 : 4;

  const barkColor = (t, a) => {
    if (sp.birch) {
      const mark = noise2(a * 3.0, t * 18.0, 9) > 0.35 ? 1 : 0;
      return tmpC.copy(bark.birch).lerp(bark.birchMark, mark * 0.85).lerp(bark.oakDark, (1 - smoothstep(0, 0.12, t)) * 0.5);
    }
    const base = sp.conifer ? bark.pine : bark.oak;
    tmpC.copy(base).lerp(bark.oakDark, (1 - smoothstep(0, 0.35, t)) * 0.5 + (noise2(a * 2, t * 10, 4) * 0.5 + 0.5) * 0.25);
    // moss creeping up the shaded side of the trunk base
    const mossAmt = (1 - smoothstep(0.0, 0.3, t)) * smoothstep(-0.2, 0.8, Math.cos(a - 2.2));
    return tmpC.lerp(bark.moss, mossAmt * 0.7);
  };

  // --- trunk -------------------------------------------------------------
  const totalH = sp.conifer ? sp.trunkH + sp.crownH * 0.85 : sp.trunkH + sp.crownH * 0.35;
  const lean = new V3((rand() - 0.5) * 0.6, 0, (rand() - 0.5) * 0.6);
  const pts = [], radii = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = -0.3 + t * totalH;
    const bend = Math.sin(t * Math.PI * 0.9) * (sp.conifer ? 0.15 : 0.5);
    pts.push(new V3(lean.x * bend + noise2(t * 3, seed, 2) * 0.08, y, lean.z * bend + noise2(seed, t * 3, 3) * 0.08));
    const flare = 1 + 0.55 * Math.pow(1 - smoothstep(0, 0.18, t), 2);
    radii.push(sp.trunkR * (1 - t * (sp.conifer ? 0.85 : 0.6)) * flare);
  }
  const lobes = (t, a) => 1 + (1 - smoothstep(0, 0.15, t)) * 0.25 * Math.max(0, Math.sin(a * 3 + seed));
  addTube(trunk, pts, radii, sides, barkColor, true, lobes);

  // roots spreading into the ground
  if (near) {
    const nRoots = sp.birch ? 3 : 4 + Math.floor(rand() * 2);
    for (let r = 0; r < nRoots; r++) {
      const a = (r / nRoots) * Math.PI * 2 + rand() * 0.6;
      const len = sp.trunkR * (3.2 + rand() * 2.0);
      const rp = [], rr = [];
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const d = sp.trunkR * 0.5 + t * len;
        rp.push(new V3(Math.cos(a) * d, 0.45 * (1 - t) * (1 - t) - 0.12 * t, Math.sin(a) * d));
        rr.push(sp.trunkR * 0.42 * (1 - t * 0.8));
      }
      addTube(trunk, rp, rr, 5, (t) => barkColor(t * 0.1, a), true);
    }
  }

  // --- canopy ------------------------------------------------------------
  const crownCenter = new V3(pts[segs].x * 0.8, sp.trunkH + sp.crownH * 0.5, pts[segs].z * 0.8);
  const leafBase = new THREE.Color(sp.leaf);
  const leafWarm = new THREE.Color(sp.leafWarm);
  const leafDark = new THREE.Color(sp.leaf).multiplyScalar(0.42);
  const detail = near ? 2 : 1;

  const addMass = (cx, cy, cz, r, squash, sseed, normalBlend) => {
    const g = blobGeometry(r, detail, sseed, sp.conifer ? 0.3 : 0.24, squash);
    const p = g.attributes.position, n = g.attributes.normal;
    const nn = new V3();
    for (let i = 0; i < p.count; i++) {
      const wx = p.getX(i) + cx, wy = p.getY(i) + cy, wz = p.getZ(i) + cz;
      p.setXYZ(i, wx, wy, wz);
      // blend toward crown-centred normals: soft, unified shading
      nn.set(wx - crownCenter.x, (wy - crownCenter.y) * (sp.conifer ? 0.35 : 0.8), wz - crownCenter.z).normalize();
      nn.lerp(new V3(n.getX(i), n.getY(i), n.getZ(i)), 1 - normalBlend).normalize();
      n.setXYZ(i, nn.x, nn.y, nn.z);
    }
    leaves.addGeometry(g, null, (x, y, z, nx, ny) => {
      const rel = (y - (crownCenter.y - sp.crownH * 0.55)) / (sp.crownH * 1.1);
      const out = Math.hypot(x - crownCenter.x, z - crownCenter.z) / (sp.crownR + 0.01);
      const ao = smoothstep(-0.1, 0.9, rel) * 0.7 + smoothstep(0.2, 1.0, out) * 0.3;
      tmpC.copy(leafDark).lerp(leafBase, ao);
      tmpC.lerp(leafWarm, smoothstep(0.3, 1.0, ny) * smoothstep(0.4, 1, rel) * 0.55);
      return tmpC;
    });
  };

  if (sp.conifer) {
    const tiers = near ? 8 : 5;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const y = sp.trunkH + Math.pow(t, 0.9) * sp.crownH * 0.9;
      const r = sp.crownR * (1 - t * 0.82) * (0.88 + rand() * 0.24);
      const ch = r * 1.15 + 0.35;
      const radial = near ? 16 : 9;
      const cone = new THREE.ConeGeometry(r, ch, radial, near ? 3 : 2, false);
      cone.deleteAttribute('uv');
      const p = cone.attributes.position;
      const twist = rand() * 6.28;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), yy = p.getY(k), z = p.getZ(k);
        const ang = Math.atan2(z, x);
        const down = Math.min(1, Math.max(0, 1 - (yy + ch / 2) / ch)); // 0 at tip, 1 at rim
        // branchy rim: lobes that droop at their tips, plus noise
        const lobe = Math.sin(ang * 7 + twist) * 0.5 + 0.5;
        const wob = 1 + noise2(ang * 2.2 + i * 7, yy * 2, seed) * 0.2 + lobe * 0.16 * down;
        const sag = Math.pow(down, 1.6);
        const droop = -lobe * 0.22 * r * sag - 0.12 * r * sag;
        // slightly concave silhouette, like real fir tiers
        const conc = 0.82 + 0.18 * Math.pow(down, 0.6);
        p.setXYZ(k, x * wob * conc + pts[segs].x * t, yy + y + droop, z * wob * conc + pts[segs].z * t);
      }
      const merged = cone.toNonIndexed();
      merged.computeVertexNormals();
      const nrm = merged.attributes.normal;
      const pp = merged.attributes.position;
      for (let k = 0; k < nrm.count; k++) {
        const dx = pp.getX(k) - pts[segs].x * t, dz = pp.getZ(k) - pts[segs].z * t;
        const v = new V3(dx, 0.7 * r, dz).normalize().lerp(new V3(nrm.getX(k), nrm.getY(k), nrm.getZ(k)), 0.3).normalize();
        nrm.setXYZ(k, v.x, v.y, v.z);
      }
      leaves.addGeometry(merged, null, (x, yy, z, nx, ny) => {
        const tier = (yy - y + ch * 0.6) / ch;
        tmpC.copy(leafDark).lerp(leafBase, 0.3 + smoothstep(0, 1, tier) * 0.7);
        tmpC.lerp(leafWarm, smoothstep(0.3, 1, ny) * 0.4 * (0.4 + t));
        return tmpC;
      });
    }
  } else {
    const masses = near ? sp.blobs : Math.ceil(sp.blobs * 0.6);
    // branch ends on a shell around the crown, plus a central core
    for (let i = 0; i < masses; i++) {
      const a = (i / masses) * Math.PI * 2 + rand() * 0.8;
      const elev = i === 0 ? 1 : rand() * 1.6 - 0.5;
      const rr = i === 0 ? 0 : sp.crownR * (0.45 + rand() * 0.45);
      const cx = crownCenter.x + Math.cos(a) * rr * Math.cos(elev * 0.6);
      const cz = crownCenter.z + Math.sin(a) * rr * Math.cos(elev * 0.6);
      const cy = crownCenter.y + elev * sp.crownH * 0.32 + (i === 0 ? sp.crownH * 0.1 : 0);
      const size = (i === 0 ? sp.crownR * 0.85 : sp.crownR * (0.48 + rand() * 0.25));
      addMass(cx, cy, cz, size, 0.82, seed * 13 + i * 7, 0.6);
      // branch toward this mass
      if (near && i > 0 && i <= sp.branches) {
        const bt = 0.6 + rand() * 0.25;
        const start = pts[Math.floor(bt * segs)];
        const bp = [start.clone(), new V3((start.x + cx) * 0.5, (start.y + cy) * 0.5 + 0.2, (start.z + cz) * 0.5), new V3(cx * 0.85 + crownCenter.x * 0.15, cy - size * 0.3, cz * 0.85 + crownCenter.z * 0.15)];
        addTube(trunk, bp, [sp.trunkR * 0.4, sp.trunkR * 0.25, sp.trunkR * 0.1], 5, (t) => barkColor(0.6 + t * 0.4, a), true);
      }
    }
  }

  return {
    trunk: trunk.build(),
    leaves: leaves.build(),
    crownCenter,
    crownR: sp.crownR * (sp.conifer ? 0.9 : 1.15),
    trunkTop: totalH,
  };
}

/**
 * Trees are instanced per species with a near LOD (detailed, casts shadows,
 * can dissolve) and a far LOD (lighter, frustum-culled, no shadow).
 */
export class Forest {
  constructor(scene, trees, quality) {
    this.trees = trees;
    this.scene = scene;
    this.nearRadius = quality.treeNear;
    this.shadowRadius = quality.shadowExtent + 8;
    this.species = SPECIES.map((sp, si) => {
      const near = buildSpecies(sp, 1000 + si * 97, 0);
      const far = buildSpecies(sp, 1000 + si * 97, 1);
      const count = trees.filter((t) => t.type === si).length;
      const trunkMat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: 0.06, windHeight: 10, windCurve: 2, fade: true });
      const leafMat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: sp.conifer ? 0.12 : 0.2, windHeight: 9, windCurve: 1.6, fade: true, foliage: 1 });
      const trunkFar = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: 0.06, windHeight: 10, windCurve: 2 });
      const leafFar = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: sp.conifer ? 0.12 : 0.2, windHeight: 9, windCurve: 1.6, foliage: 1 });
      const mk = (geo, mat, cap, shadow, fade, depthOpts) => {
        const m = new THREE.InstancedMesh(geo, mat, Math.max(cap, 1));
        m.count = 0;
        m.frustumCulled = false;
        m.castShadow = shadow;
        m.receiveShadow = true;
        if (fade) {
          const fa = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(cap, 1)).fill(1), 1);
          fa.setUsage(THREE.DynamicDrawUsage);
          geo.setAttribute('instanceFade', fa);
        }
        if (shadow) m.customDepthMaterial = makeWindDepthMaterial(depthOpts);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        scene.add(m);
        return m;
      };
      const s = {
        def: sp,
        geo: near,
        nearTrunk: mk(near.trunk, trunkMat, count, true, true, { wind: 0.06, windHeight: 10, windCurve: 2 }),
        nearLeaf: mk(near.leaves, leafMat, count, true, true, { wind: sp.conifer ? 0.12 : 0.2, windHeight: 9, windCurve: 1.6 }),
        midTrunk: mk(far.trunk, trunkFar, count, true, false, { wind: 0.06, windHeight: 10, windCurve: 2 }),
        midLeaf: mk(far.leaves, leafFar, count, true, false, { wind: sp.conifer ? 0.12 : 0.2, windHeight: 9, windCurve: 1.6 }),
        farTrunk: mk(far.trunk, trunkFar, count, false, false),
        farLeaf: mk(far.leaves, leafFar, count, false, false),
        nearList: [],
      };
      s.nearLeaf.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(count, 1) * 3).fill(1), 3);
      s.farLeaf.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(count, 1) * 3).fill(1), 3);
      s.midLeaf.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(count, 1) * 3).fill(1), 3);
      s.midLeaf.instanceColor.setUsage(THREE.DynamicDrawUsage);
      s.nearLeaf.instanceColor.setUsage(THREE.DynamicDrawUsage);
      s.farLeaf.instanceColor.setUsage(THREE.DynamicDrawUsage);
      return s;
    });

    // per-tree matrices and occlusion shapes
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new V3(), p = new V3();
    for (const t of trees) {
      const sg = this.species[t.type].geo;
      e.set(t.tiltX, t.rot, t.tiltZ);
      q.setFromEuler(e);
      sc.set(t.scale, t.scale * t.hScale, t.scale);
      p.set(t.x, t.y, t.z);
      t.matrix = m.compose(p, q, sc).clone();
      t.fade = 1;
      t.targetFade = 1;
      const cc = sg.crownCenter.clone().applyMatrix4(t.matrix);
      t.crown = { x: cc.x, y: cc.y, z: cc.z, r: sg.crownR * t.scale };
      t.trunkTop = t.y + sg.trunkTop * t.scale * t.hScale * (this.species[t.type].def.conifer ? 0.5 : 0.75);
      t.boundR = Math.max(sg.crownR * t.scale * 1.3, 2) + (cc.y - t.y) * 0.5;
      t.cy = (cc.y + t.y) * 0.5;
    }

    this._frustum = new THREE.Frustum();
    this._pm = new THREE.Matrix4();
    this._sphere = new THREE.Sphere();
    this._frame = 0;
  }

  setQuality(q) {
    this.nearRadius = q.treeNear;
    this.shadowRadius = q.shadowExtent + 8;
  }

  update(camera, center) {
    this._frame++;
    // reassign LODs every few frames (cheap: a few hundred distance checks)
    if (this._frame % 3 === 1) this._assign(camera, center);
    // per-frame dissolve on near trees
    for (const s of this.species) {
      const fa = s.nearTrunk.geometry.attributes.instanceFade;
      const fl = s.nearLeaf.geometry.attributes.instanceFade;
      let changed = false;
      for (let i = 0; i < s.nearList.length; i++) {
        const t = s.nearList[i];
        if (fa.array[i] !== t.fade) {
          fa.array[i] = t.fade;
          fl.array[i] = t.fade;
          changed = true;
        }
      }
      if (changed) { fa.needsUpdate = true; fl.needsUpdate = true; }
    }
  }

  _assign(camera, center) {
    this._pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._pm);
    const nr2 = this.nearRadius * this.nearRadius;
    const sr2 = this.shadowRadius * this.shadowRadius;
    // trees close to the lens also get the near model, so they can dissolve out of the way of a high camera
    const cpx = camera.position.x, cpz = camera.position.z, cr2 = 14 * 14;
    for (const s of this.species) {
      s.nearList.length = 0;
      s.farCount = 0;
      s.midCount = 0;
    }
    for (const t of this.trees) {
      const s = this.species[t.type];
      const dx = t.x - center.x, dz = t.z - center.z;
      const d2 = dx * dx + dz * dz;
      const cx = t.x - cpx, cz = t.z - cpz;
      if (d2 < nr2 || cx * cx + cz * cz < cr2) {
        const i = s.nearList.length;
        s.nearList.push(t);
        s.nearTrunk.setMatrixAt(i, t.matrix);
        s.nearLeaf.setMatrixAt(i, t.matrix);
        s.nearLeaf.instanceColor.setXYZ(i, t.tint.r, t.tint.g, t.tint.b);
      } else if (d2 < sr2) {
        // mid ring: light geometry, still casts shadows (even off-screen)
        t.fade = 1;
        const i = s.midCount++;
        s.midTrunk.setMatrixAt(i, t.matrix);
        s.midLeaf.setMatrixAt(i, t.matrix);
        s.midLeaf.instanceColor.setXYZ(i, t.tint.r, t.tint.g, t.tint.b);
      } else {
        t.fade = 1;
        this._sphere.center.set(t.x, t.cy, t.z);
        this._sphere.radius = t.boundR;
        if (!this._frustum.intersectsSphere(this._sphere)) continue;
        const i = s.farCount++;
        s.farTrunk.setMatrixAt(i, t.matrix);
        s.farLeaf.setMatrixAt(i, t.matrix);
        s.farLeaf.instanceColor.setXYZ(i, t.tint.r, t.tint.g, t.tint.b);
      }
    }
    for (const s of this.species) {
      s.nearTrunk.count = s.nearLeaf.count = s.nearList.length;
      s.farTrunk.count = s.farLeaf.count = s.farCount;
      s.midTrunk.count = s.midLeaf.count = s.midCount;
      s.midTrunk.instanceMatrix.needsUpdate = true;
      s.midLeaf.instanceMatrix.needsUpdate = true;
      s.midLeaf.instanceColor.needsUpdate = true;
      s.nearTrunk.instanceMatrix.needsUpdate = true;
      s.nearLeaf.instanceMatrix.needsUpdate = true;
      s.nearLeaf.instanceColor.needsUpdate = true;
      s.farTrunk.instanceMatrix.needsUpdate = true;
      s.farLeaf.instanceMatrix.needsUpdate = true;
      s.farLeaf.instanceColor.needsUpdate = true;
      // force fade re-upload since order may have changed
      s.nearTrunk.geometry.attributes.instanceFade.array.fill(-1);
    }
  }
}
