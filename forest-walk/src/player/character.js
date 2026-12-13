import * as THREE from 'three';
import { patchMaterial } from '../render/shaderLib.js';

// A simple, neutral walker built from soft procedural shapes: linen shirt,
// olive trousers, brown boots, short dark hair. Proportions ~1.75 m.
// The rig is a plain Object3D hierarchy driven by CharacterAnimator.

export const DIM = {
  hipY: 0.97,       // hip joint height when standing
  hipW: 0.095,      // half distance between hip joints
  thigh: 0.46,
  shin: 0.45,
  ankle: 0.085,     // ankle height above sole
  spine: 0.47,      // pelvis -> shoulder line
  shoulderW: 0.19,
  upperArm: 0.29,
  foreArm: 0.26,
};

const mat = (hex) => patchMaterial(new THREE.MeshLambertMaterial({ color: hex }), { cloud: true });

const M = {
  shirt: mat(0xd9ccb0),
  shirtShade: mat(0xc4b597),
  trousers: mat(0x5f6440),
  boots: mat(0x5a3a26),
  sole: mat(0x2e221a),
  skin: mat(0xd9a582),
  hair: mat(0x2f241c),
  belt: mat(0x3d2c20),
};

// Lathe with an elliptical cross-section (wider than deep).
function lathe(profile, sx = 1, sz = 1, segs = 14) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  g.scale(sx, 1, sz);
  g.computeVertexNormals();
  return g;
}

function capsule(r, len, sx = 1, sz = 1) {
  const g = new THREE.CapsuleGeometry(r, len, 5, 10);
  g.translate(0, -len / 2 - r * 0.6, 0);   // hang down from the joint
  g.scale(sx, 1, sz);
  return g;
}

function mesh(geo, m, parent, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  // tiny parts (eyes, ears, nose, hair tufts) skip the shadow pass
  geo.computeBoundingSphere();
  o.castShadow = geo.boundingSphere.radius > 0.055;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}

export function buildCharacter() {
  const root = new THREE.Group();          // at the ground, faces +z
  const body = new THREE.Group();          // for whole-body lean
  root.add(body);

  const pelvis = new THREE.Group();
  pelvis.position.y = DIM.hipY;
  body.add(pelvis);
  // hips / seat of the trousers
  mesh(lathe([[0.0, -0.1], [0.12, -0.09], [0.155, -0.03], [0.16, 0.04], [0.15, 0.09], [0.0, 0.1]], 1.0, 0.72), M.trousers, pelvis);
  mesh(lathe([[0.152, 0.05], [0.155, 0.085], [0.0, 0.09]], 1.0, 0.72, 14), M.belt, pelvis);

  const spine = new THREE.Group();
  spine.position.y = 0.07;
  pelvis.add(spine);
  const chest = new THREE.Group();
  chest.position.y = 0.2;
  spine.add(chest);
  // shirt: untucked hem, soft waist, broader chest
  mesh(lathe([[0.0, -0.22], [0.165, -0.23], [0.158, -0.12], [0.15, -0.02], [0.17, 0.12], [0.185, 0.2], [0.16, 0.26], [0.07, 0.3], [0.0, 0.3]], 1.0, 0.66), M.shirt, chest);
  // collar
  mesh(lathe([[0.065, 0.27], [0.072, 0.31], [0.0, 0.31]], 1.0, 0.9, 10), M.shirtShade, chest);

  const neck = new THREE.Group();
  neck.position.y = 0.3;
  chest.add(neck);
  mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.09, 8).translate(0, 0.03, 0), M.skin, neck);
  const head = new THREE.Group();
  head.position.y = 0.075;
  neck.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.1, 16, 12), M.skin, head, 0, 0.1, 0.005);
  skull.scale.set(0.93, 1.13, 1.02);
  // jaw/chin to break the sphere
  mesh(new THREE.SphereGeometry(0.068, 10, 8), M.skin, head, 0, 0.045, 0.035).scale.set(1, 0.8, 0.9);
  mesh(new THREE.SphereGeometry(0.018, 6, 5), M.skin, head, 0, 0.09, 0.104).scale.set(0.9, 1.2, 1);   // nose
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.022, 6, 5), M.skin, head, s * 0.094, 0.095, -0.005).scale.set(0.5, 1, 0.8); // ears
  // short hair: a slightly larger cap, tousled with a few lumps
  const hair = mesh(new THREE.SphereGeometry(0.106, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), M.hair, head, 0, 0.115, -0.006);
  hair.scale.set(0.98, 1.1, 1.06);
  hair.rotation.x = -0.28;
  for (const [x, y, z, r] of [[0.04, 0.215, 0.05, 0.04], [-0.05, 0.21, 0.03, 0.042], [0.0, 0.225, -0.02, 0.05], [0.06, 0.18, -0.06, 0.04], [-0.06, 0.17, -0.07, 0.042]]) {
    mesh(new THREE.SphereGeometry(r, 8, 6), M.hair, head, x, y, z).scale.set(1, 0.7, 1);
  }
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.011, 6, 4), M.hair, head, s * 0.035, 0.115, 0.095); // eyes

  // arms
  const arms = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * DIM.shoulderW, 0.23, -0.01);
    chest.add(shoulder);
    mesh(new THREE.SphereGeometry(0.062, 10, 8), M.shirt, shoulder, 0, -0.01, 0).scale.set(1, 0.9, 0.95);
    const upper = new THREE.Group();
    shoulder.add(upper);
    mesh(capsule(0.052, DIM.upperArm - 0.07, 1, 1), M.shirt, upper, 0, 0.02, 0);
    const fore = new THREE.Group();
    fore.position.y = -DIM.upperArm;
    upper.add(fore);
    // rolled sleeve cuff then forearm skin
    mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.06, 10).translate(0, -0.02, 0), M.shirtShade, fore);
    mesh(capsule(0.038, DIM.foreArm - 0.08, 1, 0.9), M.skin, fore, 0, -0.01, 0);
    const hand = new THREE.Group();
    hand.position.y = -DIM.foreArm;
    fore.add(hand);
    mesh(new THREE.SphereGeometry(0.045, 8, 6), M.skin, hand, 0, -0.035, 0.005).scale.set(0.62, 1.15, 0.95);
    mesh(new THREE.SphereGeometry(0.018, 6, 4), M.skin, hand, -s * 0.022, -0.03, 0.03); // thumb
    arms.push({ shoulder, upper, fore, hand, side: s });
  }

  // legs
  const legs = [];
  for (const s of [-1, 1]) {
    const thigh = new THREE.Group();
    thigh.position.set(s * DIM.hipW, 0, 0);
    pelvis.add(thigh);
    mesh(capsule(0.078, DIM.thigh - 0.1, 1, 1.05), M.trousers, thigh, 0, 0.03, 0);
    const shin = new THREE.Group();
    shin.position.y = -DIM.thigh;
    thigh.add(shin);
    mesh(capsule(0.06, DIM.shin - 0.11, 1, 1.05), M.trousers, shin, 0, 0.02, 0);
    // trouser hem flare
    mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.08, 10).translate(0, -DIM.shin + 0.13, 0), M.trousers, shin);
    const foot = new THREE.Group();
    foot.position.y = -DIM.shin;
    shin.add(foot);
    // boot shaft + foot + sole, toe pointing +z
    mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.14, 10).translate(0, 0.0, 0), M.boots, foot);
    const toe = mesh(new THREE.SphereGeometry(0.06, 10, 8), M.boots, foot, 0, -0.045, 0.07);
    toe.scale.set(0.95, 0.72, 1.75);
    const sole = mesh(new THREE.BoxGeometry(0.1, 0.022, 0.27), M.sole, foot, 0, -DIM.ankle + 0.011, 0.055);
    sole.castShadow = false;
    legs.push({ thigh, shin, foot, side: s });
  }

  // soft contact shadow blob under the feet (shadow map adds the rest)
  const blobTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)');
    gr.addColorStop(0.6, 'rgba(0,0,0,0.22)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 1.0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  blob.renderOrder = 1;

  return { root, body, pelvis, spine, chest, neck, head, arms, legs, blob };
}
