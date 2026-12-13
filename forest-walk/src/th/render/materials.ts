// Shared materials and mesh helpers: toon colours, the ink outline on characters, and the felt texture.
// Moved out of main.ts unchanged (migration phase 2).
import * as THREE from 'three';
// @ts-ignore: plain JS module
import { patchMaterial } from '../../render/shaderLib.js';

/* ---------- ink outline on characters ---------- */
/** Outline width and aspect, updated on resize (and while drawing the small portrait renders). */
export const OL = { w: { value: .004 }, asp: { value: 1 } };
export const olMat = new THREE.ShaderMaterial({
  uniforms: { w: OL.w, asp: OL.asp, col: { value: new THREE.Color('#3a2342') } }, side: THREE.BackSide,
  vertexShader: 'uniform float w;uniform float asp;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);vec2 o=n.xy*w;o.x/=asp;p.xy+=o*p.w;gl_Position=p;}',
  fragmentShader: 'uniform vec3 col;void main(){gl_FragColor=vec4(col,1.);}',
});

/** Each solid part gets a slightly fattened black-plum copy drawn inside-out behind it. Small face pieces stay unlined. */
export function addOutline(root: THREE.Object3D): void {
  const ms: THREE.Mesh[] = [];
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.castShadow !== false && !m.userData.ol && !m.userData.isOl && !(m.material && (m.material as THREE.Material).transparent)) ms.push(m);
  });
  for (const o of ms) {
    let geo = o.geometry as THREE.BufferGeometry;
    if (geo.type === 'BoxGeometry') {
      geo = geo.clone();
      const ps = geo.attributes.position, nm = geo.attributes.normal, v = new THREE.Vector3();
      for (let i = 0; i < ps.count; i++) { v.set(ps.getX(i), ps.getY(i), ps.getZ(i)).normalize(); nm.setXYZ(i, v.x, v.y, v.z); }
    }
    const l = new THREE.Mesh(geo, olMat);
    l.userData.isOl = true; l.castShadow = false; l.receiveShadow = false; o.userData.ol = true; o.add(l);
  }
}

/* ---------- toon colours ---------- */
const MC: Record<string, THREE.MeshToonMaterial> = {};
/** One shared toon material per colour (ds = double-sided). Shared with characters: clone before changing one. */
export const tm = (c: string | number | THREE.Color, ds?: boolean): THREE.MeshToonMaterial => {
  const k = c + (ds ? 'd' : '');
  if (MC[k]) return MC[k];
  const m = new THREE.MeshToonMaterial({ color: c, side: ds ? THREE.DoubleSide : THREE.FrontSide });
  patchMaterial(m, { cloud: true }); /* forest walk: the forest's cloud shadows and day/night colour grade */
  return (MC[k] = m);
};
/** A unit sphere shared by many small round parts. */
export const SPH = new THREE.SphereGeometry(1, 18, 14);

export function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], cast = true): THREE.Mesh {
  const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o;
}
export function clearGroup(g: THREE.Object3D): void {
  for (let i = g.children.length - 1; i >= 0; i--) g.remove(g.children[i]);
}

/* ---------- felt ---------- */
/** The felt fibre texture for the island (one shared 128px canvas; fibres are short so it tiles without visible seams). */
export function feltCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!; x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 5000; i++) {
    const v = Math.random();
    x.strokeStyle = v < .5 ? `rgba(255,255,255,${.1 + Math.random() * .2})` : `rgba(60,60,60,${.06 + Math.random() * .12})`;
    x.lineWidth = .5 + Math.random() * .6;
    const px = Math.random() * 128, py = Math.random() * 128, a = Math.random() * 6.28, l = 2 + Math.random() * 7;
    x.beginPath(); x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(a + 1) * l * .5, py + Math.sin(a + 1) * l * .5, px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  return c;
}
