import * as THREE from 'three';
import { globalUniforms } from './render/shaderLib.js';
import { Atmosphere } from './render/atmosphere.js';
import { heightAt, START } from './world/layout.js';
import { populate } from './world/populate.js';
import { buildTerrain } from './world/terrain.js';
import { Forest } from './world/trees.js';
import { buildRocks, buildLogsAndSticks } from './world/props.js';
import { Plants } from './world/plants.js';
import { Grass } from './world/grass.js';
import { buildCharacter } from './player/character.js';
import { CharacterAnimator } from './player/animation.js';
import { PlayerController } from './player/controller.js';
import { CameraController } from './camera/cameraController.js';
import { Input } from './systems/input.js';
import { Occlusion } from './systems/occlusion.js';
import { PerformanceManager } from './systems/performance.js';

// ---- platform -----------------------------------------------------------------
const isMobile = matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x88a0c0);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.15, 650);

// ---- performance ------------------------------------------------------------
const perf = new PerformanceManager(isMobile, (q) => applyQuality(q));
if (params.has('q')) perf.level = Math.max(0, Math.min(4, +params.get('q')));

// ---- world --------------------------------------------------------------------
const data = populate();
scene.add(buildTerrain(data.contactShadows));
const forest = new Forest(scene, data.trees, perf.quality);
buildRocks(scene, data.rocks);
buildLogsAndSticks(scene, data.logs, data.sticks, data.mushrooms, heightAt);
const plants = new Plants(scene, data);
const grass = new Grass(scene, data.noGrass, perf.quality, isMobile ? 34 : 44);

// ---- character ------------------------------------------------------------------
const rig = buildCharacter();
scene.add(rig.root, rig.blob);
const animator = new CharacterAnimator(rig);
const player = new PlayerController(START, data.solids);

// ---- camera, light, systems ----------------------------------------------------
const NEUTRAL_YAW = START.yaw; // view direction: across the first meadow
const camCtl = new CameraController(camera, NEUTRAL_YAW, data.solids);
const startT = params.has('t') ? +params.get('t') : 0.16;
const atmosphere = new Atmosphere(scene, renderer, startT);
const input = new Input(renderer.domElement);
const occlusion = new Occlusion(data.solids);

function applyQuality(q) {
  const pr = Math.min(window.devicePixelRatio || 1, q.pixelRatio);
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight, false);
  atmosphere.setShadowQuality(q.shadowMap, q.shadowExtent);
  forest.setQuality(q);
  plants.setQuality(q);
  grass.setQuality(q);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.domElement.style.width = innerWidth + 'px';
  renderer.domElement.style.height = innerHeight + 'px';
  camCtl.setAspect(innerWidth / innerHeight);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
applyQuality(perf.quality);
resize();

// ---- wind: slowly wandering direction and strength ------------------------------
const windAngle0 = 0.7;
function updateWind(t) {
  const a = windAngle0 + Math.sin(t * 0.011) * 0.5 + Math.sin(t * 0.037) * 0.2;
  globalUniforms.uWindDir.value.set(Math.cos(a), Math.sin(a));
  globalUniforms.uWindStrength.value = 0.55 + Math.sin(t * 0.05) * 0.18 + Math.sin(t * 0.13 + 1) * 0.1;
}

// ---- loop ---------------------------------------------------------------------
const clock = { last: performance.now(), time: 0 };
let skip = false;
const center = new THREE.Vector3();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - clock.last) / 1000;
  if (perf.halfRate) {
    skip = !skip;
    if (skip) return;
  }
  clock.last = now;
  dt = Math.min(Math.max(dt, 0), 0.1);
  step(dt);
  renderer.render(scene, camera);
  perf.sample(dt);
}

function step(dt) {
  clock.time += dt;
  globalUniforms.uTime.value = clock.time;
  updateWind(clock.time);

  const move = input.read();
  player.update(dt, move, camCtl.yaw);
  rig.root.position.copy(player.pos);
  rig.root.rotation.y = player.yaw;
  animator.update(dt, player.speed, player.turnRate, player.accel, player.pos, player.yaw, heightAt);
  rig.blob.position.set(player.pos.x, heightAt(player.pos.x, player.pos.z) + 0.03, player.pos.z);

  camCtl.update(dt, player);
  camera.updateMatrixWorld();

  center.copy(player.pos);
  globalUniforms.uPlayerPos.value.copy(center);
  atmosphere.update(dt, center, renderer.getPixelRatio(), innerHeight, NEUTRAL_YAW);
  occlusion.update(dt, camera.position, player.pos);
  forest.update(camera, center);
  plants.update(center);
  grass.update(center, 2);
}

// warm up: build the nearby grass before the first frame is shown
for (let i = 0; i < 60; i++) grass.update(player.pos, 4);
plants.update(player.pos);
step(1 / 60);
renderer.compile(scene, camera);
requestAnimationFrame((t) => { clock.last = t; requestAnimationFrame(frame); });
document.body.classList.add('ready');

// test hooks (no UI): let automated checks drive the walker
window.__forest = { player, camCtl, atmosphere, perf, input, step, renderer, scene, camera, setTime: (t) => { atmosphere.t = t; } };
