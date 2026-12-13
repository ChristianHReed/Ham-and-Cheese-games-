// There is no paper map in the forest.
import * as THREE from 'three';
export const closeMap = () => {};
export const mapTool = () => {};
export const mapTapAt = (_p?: any) => false;
export function mapMesh(_c?: any) { const g = new THREE.Group(); g.userData.paper = new THREE.Object3D(); g.userData.rolls = []; g.visible = false; return g; }
