// Forest walk: the forest world, with Tide Hollow's character, HUD, traits, weapons and strangers living in it.
import * as THREE from 'three';
// @ts-ignore: plain JS modules
import { globalUniforms } from './render/shaderLib.js';
// @ts-ignore
import { Atmosphere } from './render/atmosphere.js';
// @ts-ignore
import { START } from './world/layout.js';
// @ts-ignore
import { populate } from './world/populate.js';
// @ts-ignore
import { CircleWorld } from './world/collision.js';
// @ts-ignore
import { buildTerrain } from './world/terrain.js';
// @ts-ignore
import { Forest } from './world/trees.js';
// @ts-ignore
import { buildRocks, buildLogsAndSticks } from './world/props.js';
// @ts-ignore
import { Plants } from './world/plants.js';
// @ts-ignore
import { Grass } from './world/grass.js';
// @ts-ignore
import { Occlusion } from './systems/occlusion.js';
// @ts-ignore
import { PerformanceManager } from './systems/performance.js';
// @ts-ignore
import { heightAt } from './world/layout.js';

// Tide Hollow, in the order its own game loads them: several set things up as they load.
import './th/entities/appearance';
import './th/save/db';
import './th/save/profile';
import './th/core/viewport';
import './th/entities/character';
import './th/net/party';
import './th/core/keys';
import './th/ui/traits';
import './th/entities/player';
import './th/ui/inventory';
import './th/entities/emotes';
import './th/ui/passport';
import './th/render/effects';
import './th/entities/critters';
import './th/ui/modals';
import './th/ui/customizer';
import './th/ui/classpick';
import './th/ui/tactile';
import './th/ui/icons';
import './th/entities/actions';
import './th/entities/combat';
import './th/ui/menu';

import { game } from './th/core/state';
import { gW, gH } from './th/core/screen';
import { R, scene, cam } from './th/render/scene';
import { resize, fit } from './th/core/viewport';
import { forest } from './th/world/forest';
import { makeMe, updateMe, moveFrame } from './th/entities/player';
import { toSpawn } from './th/world/grid';
import { animChar } from './th/entities/character';
import { combatTick, timeScale, foes, TUNE } from './th/entities/combat';
import { V, updateParts, critTick, floats } from './th/entities/critters';
import { updateDrops } from './th/ui/inventory';
import { renderPassport } from './th/ui/passport';
import { fruitTick } from './th/entities/fruit';
import { mulberry } from './th/core/util';
import { openCustom } from './th/ui/customizer';
import { startPlay } from './th/flow/flow';
import { FollowCam } from './th/camera/follow';
import { $ } from './th/core/util';

// ---- platform -----------------------------------------------------------------
const isMobile = matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
const params = new URLSearchParams(location.search);

const renderer = R;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x88a0c0);
const camera = cam;

// ---- performance ------------------------------------------------------------
const perf = new PerformanceManager(isMobile, (q: any) => applyQuality(q));
if (params.has('q')) perf.level = Math.max(0, Math.min(4, +params.get('q')!));

// ---- world --------------------------------------------------------------------
const data = populate();
forest.solids = data.solids;
// bushes don't stop you, but the camera keeps out of them (the bow's low camera would otherwise sit inside one)
forest.camSolids = new CircleWorld();
for (const b of data.bushes) forest.camSolids.add(b.x, b.z, 0.85 * b.s, b);
scene.add(buildTerrain(data.contactShadows));
const trees = new Forest(scene, data.trees, perf.quality);
buildRocks(scene, data.rocks);
buildLogsAndSticks(scene, data.logs, data.sticks, data.mushrooms, heightAt);
const plants = new Plants(scene, data);
const grass = new Grass(scene, data.noGrass, perf.quality, isMobile ? 34 : 44);

// ---- berry bushes: about one bush in five bears a cluster of berries (Tide Hollow's fruit trees, in the forest) ----
{
  const r = mulberry(91731);
  for (const b of data.bushes) {
    if (r() > 0.2) continue;
    const g = new THREE.Group(), a = r() * Math.PI * 2;
    g.position.set(b.x, b.y, b.z);
    scene.add(g);
    game.trees.push({ x: b.x, z: b.z, r: 0.7 * b.s, g, leaves: g, shake: 0, rest: 0, leafy: true,
      bx: Math.cos(a) * 0.72 * b.s, by: 0.78 * b.s, bz: Math.sin(a) * 0.72 * b.s });
  }
}

// ---- you ------------------------------------------------------------------------
game.island = { code: 'forest', name: 'the forest' } as any;
game.party = [{ id: game.P.id, you: true, name: game.P.username || 'You', level: game.P.level } as any];
makeMe();
toSpawn();
game.me!.c.g.position.copy(game.me!.pos);
game.me!.c.g.rotation.y = game.me!.yaw;

// ---- camera, light, systems ----------------------------------------------------
const NEUTRAL_YAW = START.yaw; // view direction: across the first meadow
const camCtl = new FollowCam(camera, NEUTRAL_YAW);
const startT = params.has('t') ? +params.get('t')! : 0.16;
const atmosphere = new Atmosphere(scene, renderer, startT);
const occlusion = new Occlusion(data.solids);

// Making your character: the camera comes round in front of you, and you sit on the left of the screen beside the card.
const CUST = new THREE.Vector3();
function customCam(dt: number) {
  const p = game.me!.pos, k = 1 - Math.exp(-dt * 4);
  CUST.set(p.x, p.y + 1.3, p.z + 4.6);
  camera.position.lerp(CUST, k);
  camera.lookAt(p.x, p.y + 0.72, p.z);
  const w = gW(), h = gH();
  if (w > h * 1.2) camera.setViewOffset(w, h, w * 0.2, 0, w, h); else camera.clearViewOffset();
}

function applyQuality(q: any) {
  const pr = Math.min(window.devicePixelRatio || 1, q.pixelRatio);
  game.prNow = pr;
  renderer.setPixelRatio(pr);
  atmosphere.setShadowQuality(q.shadowMap, q.shadowExtent);
  trees.setQuality(q);
  plants.setQuality(q);
  grass.setQuality(q);
}
fit.onAspect = (a: number) => camCtl.setAspect(a);
applyQuality(perf.quality);
resize();

// ---- wind: slowly wandering direction and strength ------------------------------
const windAngle0 = 0.7;
function updateWind(t: number) {
  const a = windAngle0 + Math.sin(t * 0.011) * 0.5 + Math.sin(t * 0.037) * 0.2;
  globalUniforms.uWindDir.value.set(Math.cos(a), Math.sin(a));
  globalUniforms.uWindStrength.value = 0.55 + Math.sin(t * 0.05) * 0.18 + Math.sin(t * 0.13 + 1) * 0.1;
}

// ---- the clock: the forest's own time of day ----------------------------------------
let clockTxt = '';
function updateClock() {
  const m = Math.floor((360 + atmosphere.t * 1440) % 1440);
  forest.minutes = m;
  const hr = Math.floor(m / 60), mi = Math.floor(m / 10) * 10 % 60;
  const txt = `${(hr % 12) || 12}:${String(mi).padStart(2, '0')} ${hr < 12 ? 'am' : 'pm'}`;
  if (txt === clockTxt) return;
  clockTxt = txt;
  $('#ckT').textContent = txt.slice(0, -3);
  $('#ckA').textContent = txt.slice(-2);
  $('#ckD').textContent = atmosphere.isNight ? 'Night' : 'Day';
  $('#ckW').textContent = 'Forest';
}

// ---- loop ---------------------------------------------------------------------
const clock = { last: performance.now(), time: 0 };
let skip = false;
const center = new THREE.Vector3();

function frame(now: number) {
  requestAnimationFrame(frame);
  let raw = (now - clock.last) / 1000;
  if (perf.halfRate) {
    skip = !skip;
    if (skip) return;
  }
  clock.last = now;
  raw = Math.min(Math.max(raw, 0), 0.1);
  step(raw);
  renderer.render(scene, camera);
  perf.sample(raw);
}

function step(raw: number) {
  const dt = Math.min(raw, 0.05) * timeScale(raw); /* hit-stop: a blow freezes everything for a few frames */
  game.T += dt;
  clock.time += dt;
  globalUniforms.uTime.value = clock.time;
  updateWind(clock.time);

  const me = game.me!;
  if (game.mode === 'play' && !game.paused) { moveFrame.yaw = camCtl.yaw; updateMe(dt); }
  if (!game.paused) combatTick(dt, Math.min(raw, 0.05));
  if (game.mode === 'custom') animChar(me.c, dt, false);
  if (!game.paused) fruitTick(dt);
  for (const t of game.trees) {
    t.g.visible = Math.hypot(t.x - me.pos.x, t.z - me.pos.z) < 40;
    if (t.shake > 0) { t.shake -= dt; t.leaves.rotation.z = Math.sin(t.shake * 40) * t.shake * 0.15; } else t.leaves.rotation.z = 0;
  }
  updateDrops(dt);
  updateParts(dt);
  critTick(dt);
  renderPassport(dt);

  if (game.mode === 'custom') { customCam(dt); camCtl.snap = true; }
  else { if (camera.view && camera.view.enabled) camera.clearViewOffset(); camCtl.update(dt); }
  camera.updateMatrixWorld();

  // strangers far away aren't drawn
  // strangers far away aren't drawn (a beaten one stays hidden: its pieces fly apart instead)
  for (const f of foes) {
    const far = Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z) > 60;
    if (far && f.c.g.visible) { f.c.g.visible = false; (f as any).culled = true; }
    else if (!far && (f as any).culled) { (f as any).culled = false; if (f.st !== 'dead') f.c.g.visible = true; }
  }

  // damage numbers and labels float above the world
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.life -= dt;
    V.set(f.x, f.y + (1.2 - f.life) * 1.2, f.z).project(camera);
    f.d.style.left = (V.x * 0.5 + 0.5) * gW() + 'px'; f.d.style.top = (-V.y * 0.5 + 0.5) * gH() + 'px'; f.d.style.opacity = String(Math.min(1, f.life * 2));
    if (f.life <= 0) { f.d.remove(); floats.splice(i, 1); }
  }

  center.copy(me.pos);
  center.y -= me.jy || 0; // the ground under you: fireflies, sky and the sun's shadow box don't jump with you
  globalUniforms.uPlayerPos.value.copy(center);
  atmosphere.update(dt, center, renderer.getPixelRatio(), gH(), NEUTRAL_YAW);
  updateClock();
  occlusion.update(dt, camera.position, me.pos);
  trees.update(camera, center);
  plants.update(center);
  grass.update(center, 2);
}

// first visit: make your character; after that, straight into the forest
if (!game.P.username) openCustom(true); else startPlay();

// warm up: build the nearby grass before the first frame is shown
for (let i = 0; i < 60; i++) grass.update(game.me!.pos, 4);
plants.update(game.me!.pos);
step(1 / 60);
renderer.compile(scene, camera);
requestAnimationFrame((t) => { clock.last = t; requestAnimationFrame(frame); });
document.body.classList.add('ready');

// test hooks: let automated checks drive the game
(window as any).__forest = { THREE, forestTrees: data.trees, forestSolids: data.solids, game, camCtl, atmosphere, perf, step, renderer, scene, camera, foes, TUNE, setTime: (t: number) => { atmosphere.t = t; } };
