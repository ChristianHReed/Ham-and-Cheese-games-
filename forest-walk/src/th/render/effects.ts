/* Effects (phase 2 split from main.ts, code moved verbatim): particles, puffs, sparks and floating text. */
import * as THREE from 'three';
import { scene } from './scene';

/* ---------- effects ---------- */
/* particles (efficiency pass 2026-12-07): every speck of dust, splash and puff is one instance of ONE mesh, so they cost a single draw call and no new materials */
export const pg=new THREE.SphereGeometry(.12,6,5),PMAX=256,parts: any[]=[],PM=new THREE.Matrix4(),PTS=(()=>{const m=new THREE.InstancedMesh(pg,new THREE.MeshBasicMaterial({color:0xffffff}),PMAX);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.setColorAt(0,new THREE.Color());m.count=0;m.frustumCulled=false;scene.add(m);return m})();
