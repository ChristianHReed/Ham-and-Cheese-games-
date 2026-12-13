// The shared stage: one scene and camera that both the forest and the ported Tide Hollow code draw into.
import * as THREE from 'three';
export const cv = document.getElementById('c') as HTMLCanvasElement;
export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.15, 650);
export const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', stencil: false });
