import * as THREE from 'three';
import { globalUniforms, noiseTexture } from './shaderLib.js';
import { smoothstep, lerp } from '../core/random.js';

// Day / night cycle, sun & moon light, sky dome, fog, cloud shadow drift and
// fireflies. A full loop is 20 minutes: 10 minutes of warm day, 10 of blue
// and violet night.

export const DAY_SECONDS = 600;
export const NIGHT_SECONDS = 600;
const CYCLE = DAY_SECONDS + NIGHT_SECONDS;

// Keyframes over the cycle (0 = sunrise, 0.5 = sunset).
const C = (h) => new THREE.Color(h);
const KEYS = [
  { t: 0.0, sun: C(0xff9a5c), sunI: 0.9, sky: C(0x6f78b4), hor: C(0xf4a679), hemiS: C(0xa89cc8), hemiG: C(0x5a4038), hemiI: 1.0, fog: C(0xdca58e), fogD: 0.016, exp: 1.05, stars: 0.15 },
  { t: 0.05, sun: C(0xffc184), sunI: 2.4, sky: C(0x7aa0d4), hor: C(0xf7d3a4), hemiS: C(0xbfcbe0), hemiG: C(0x6e5a3a), hemiI: 1.05, fog: C(0xe9d0ac), fogD: 0.0145, exp: 1.0, stars: 0 },
  { t: 0.25, sun: C(0xffe0b0), sunI: 3.0, sky: C(0x6c9bd6), hor: C(0xeee2c2), hemiS: C(0xc6d6ea), hemiG: C(0x726640), hemiI: 1.1, fog: C(0xdcdac6), fogD: 0.013, exp: 1.0, stars: 0 },
  { t: 0.43, sun: C(0xffb36e), sunI: 2.6, sky: C(0x7a92c6), hor: C(0xf9c189), hemiS: C(0xc8bcc6), hemiG: C(0x6e5238), hemiI: 1.0, fog: C(0xeac196), fogD: 0.0145, exp: 1.02, stars: 0 },
  { t: 0.5, sun: C(0xff7448), sunI: 0.8, sky: C(0x585a98), hor: C(0xf2876a), hemiS: C(0x9a84b4), hemiG: C(0x46323c), hemiI: 0.95, fog: C(0xc98a98), fogD: 0.015, exp: 1.08, stars: 0.1 },
  { t: 0.56, sun: C(0x9c9cff), sunI: 0.35, sky: C(0x1f1f52), hor: C(0x6c4a92), hemiS: C(0x7a70cc), hemiG: C(0x3a2e58), hemiI: 1.5, fog: C(0x4e4282), fogD: 0.016, exp: 1.45, stars: 0.8 },
  { t: 0.75, sun: C(0xa9b6ff), sunI: 0.95, sky: C(0x10163e), hor: C(0x3c3c82), hemiS: C(0x6470cc), hemiG: C(0x302a58), hemiI: 1.6, fog: C(0x33366f), fogD: 0.016, exp: 1.6, stars: 1.0 },
  { t: 0.94, sun: C(0xb6a2f2), sunI: 0.4, sky: C(0x272b62), hor: C(0x8a5a9e), hemiS: C(0x8070c4), hemiG: C(0x3a2e52), hemiI: 1.5, fog: C(0x5e4c86), fogD: 0.016, exp: 1.45, stars: 0.6 },
  { t: 1.0, sun: C(0xff9a5c), sunI: 0.9, sky: C(0x6f78b4), hor: C(0xf4a679), hemiS: C(0xa89cc8), hemiG: C(0x5a4038), hemiI: 1.0, fog: C(0xdca58e), fogD: 0.016, exp: 1.05, stars: 0.15 },
];

function sampleKeys(t, out) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const u = smoothstep(0, 1, (t - a.t) / (b.t - a.t));
  for (const k of ['sun', 'sky', 'hor', 'hemiS', 'hemiG', 'fog']) out[k].copy(a[k]).lerp(b[k], u);
  for (const k of ['sunI', 'hemiI', 'fogD', 'exp', 'stars']) out[k] = lerp(a[k], b[k], u);
  return out;
}

const SKY_VS = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY_FS = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunDirSky;
uniform vec3 uMoonDir;
uniform vec3 uSunCol;
uniform float uStars;
uniform float uSunVis;
uniform float uMoonVis;
uniform float uTime;
uniform sampler2D uNoise;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.2, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.02, 0.75, h), 0.75));
  // warm glow around the sun, low in the sky
  float sd = max(dot(d, uSunDirSky), 0.0);
  col += uSunCol * (pow(sd, 6.0) * 0.35 + pow(sd, 64.0) * 0.6) * uSunVis;
  col = mix(col, vec3(1.0, 0.96, 0.85) * 1.6, smoothstep(0.9993, 0.9997, sd) * uSunVis);
  // moon
  float md = max(dot(d, uMoonDir), 0.0);
  col += vec3(0.55, 0.6, 0.95) * pow(md, 24.0) * 0.25 * uMoonVis;
  col = mix(col, vec3(0.92, 0.93, 1.0), smoothstep(0.9989, 0.9993, md) * uMoonVis);
  // stars
  if (uStars > 0.01) {
    vec3 g = floor(d * 140.0);
    float s = hash(g);
    float tw = 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 40.0);
    col += vec3(0.85, 0.85, 1.0) * step(0.985, s) * smoothstep(0.02, 0.25, h) * uStars * tw * 0.9;
  }
  // soft drifting cloud wisps
  vec2 cuv = d.xz / max(d.y + 0.12, 0.05) * 0.18 + vec2(uTime * 0.0035, uTime * 0.002);
  float c = texture2D(uNoise, cuv).a * 0.65 + texture2D(uNoise, cuv * 2.7).g * 0.35;
  c = smoothstep(0.52, 0.8, c) * smoothstep(0.02, 0.25, h);
  vec3 cloudCol = mix(uHorizon * 1.08, vec3(1.0), 0.35) * mix(0.7, 1.05, uSunVis);
  col = mix(col, cloudCol, c * 0.6);
  // below the horizon, blend to fog-ish horizon colour
  col = mix(col, uHorizon, smoothstep(0.0, -0.15, d.y));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const FLY_VS = /* glsl */ `
uniform float uTime;
uniform vec3 uCenter;
uniform float uScale;
uniform float uNightFly;
attribute vec4 aSeed;
varying float vGlow;
void main() {
  // fireflies live in a 40 m box that wraps around the player
  vec3 base = aSeed.xyz * vec3(40.0, 1.0, 40.0);
  vec3 p = base;
  p.x = mod(base.x - uCenter.x + 20.0, 40.0) - 20.0 + uCenter.x;
  p.z = mod(base.z - uCenter.z + 20.0, 40.0) - 20.0 + uCenter.z;
  float t = uTime * (0.25 + aSeed.w * 0.25) + aSeed.w * 30.0;
  p.x += sin(t * 1.3) * 0.8 + sin(t * 0.7) * 0.5;
  p.z += cos(t * 1.1) * 0.8;
  p.y = uCenter.y + 0.35 + aSeed.y * 1.8 + sin(t * 1.7) * 0.25;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float blink = smoothstep(0.2, 0.9, sin(uTime * (0.8 + aSeed.w) + aSeed.w * 20.0) * 0.5 + 0.5);
  vGlow = blink * uNightFly;
  gl_PointSize = uScale * (0.9 + aSeed.w * 0.6) / -mv.z;
}`;
const FLY_FS = /* glsl */ `
varying float vGlow;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  a = a * a;
  gl_FragColor = vec4(vec3(1.0, 0.92, 0.55) * a * vGlow * 1.6, 1.0);
}`;

export class Atmosphere {
  constructor(scene, renderer, startT = 0.18) {
    this.scene = scene;
    this.renderer = renderer;
    this.t = startT;   // position in the cycle
    this.state = {
      sun: new THREE.Color(), sky: new THREE.Color(), hor: new THREE.Color(),
      hemiS: new THREE.Color(), hemiG: new THREE.Color(), fog: new THREE.Color(),
    };

    this.light = new THREE.DirectionalLight(0xffffff, 2);
    this.light.castShadow = true;
    this.light.shadow.bias = -0.0006;
    this.light.shadow.normalBias = 0.04;
    this.light.shadow.radius = 3;
    const sc = this.light.shadow.camera;
    sc.near = 1; sc.far = 160;
    this.shadowExtent = 34;
    scene.add(this.light, this.light.target);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    scene.add(this.hemi);

    scene.fog = new THREE.FogExp2(0xffffff, 0.01);

    this.skyUniforms = {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunDirSky: { value: new THREE.Vector3() },
      uMoonDir: { value: new THREE.Vector3() },
      uSunCol: { value: new THREE.Color() },
      uStars: { value: 0 },
      uSunVis: { value: 1 },
      uMoonVis: { value: 0 },
      uTime: globalUniforms.uTime,
      uNoise: { value: noiseTexture },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(500, 32, 16),
      new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: this.skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    sky.frustumCulled = false;
    sky.renderOrder = -1;
    this.sky = sky;
    scene.add(sky);

    // fireflies
    const n = 140;
    const seeds = new Float32Array(n * 4);
    let s = 12345;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      seeds[i * 4] = rnd(); seeds[i * 4 + 1] = rnd(); seeds[i * 4 + 2] = rnd(); seeds[i * 4 + 3] = rnd();
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    fg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    this.flyUniforms = {
      uTime: globalUniforms.uTime,
      uCenter: { value: new THREE.Vector3() },
      uScale: { value: 60 },
      uNightFly: { value: 0 },
    };
    this.flies = new THREE.Points(fg, new THREE.ShaderMaterial({
      vertexShader: FLY_VS, fragmentShader: FLY_FS, uniforms: this.flyUniforms,
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    this.flies.frustumCulled = false;
    scene.add(this.flies);

    this._sunDir = new THREE.Vector3();
    this._moonDir = new THREE.Vector3();
  }

  setShadowQuality(mapSize, extent) {
    this.shadowExtent = extent;
    const sh = this.light.shadow;
    if (sh.mapSize.x !== mapSize) {
      sh.mapSize.set(mapSize, mapSize);
      if (sh.map) { sh.map.dispose(); sh.map = null; }
    }
    const c = sh.camera;
    c.left = -extent; c.right = extent; c.top = extent; c.bottom = -extent;
    c.updateProjectionMatrix();
  }

  get isNight() { return this.t > 0.5; }

  update(dt, center, pixelRatio, viewHeight, cameraYaw) {
    this.t = (this.t + dt / CYCLE) % 1;
    const st = sampleKeys(this.t, this.state);
    const t = this.t;

    // Sun travels east -> overhead-ish (low, warm) -> west across the day half;
    // the moon does the same over the night half. Arcs stay fairly low so
    // light is always soft and raking.
    const dayU = t < 0.5 ? t / 0.5 : -1;
    const nightU = t >= 0.5 ? (t - 0.5) / 0.5 : -1;
    const az0 = cameraYaw;  // arc is centred ahead of the neutral view for backlit grass
    const arc = (u, maxEl, out) => {
      const az = az0 + (u - 0.5) * Math.PI * 1.15 + 0.5;
      const el = Math.sin(Math.max(0, Math.min(1, u)) * Math.PI) * maxEl + 0.05;
      return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    };
    arc(dayU < 0 ? (t < 0.75 ? 1 : 0) : dayU, 0.85, this._sunDir);
    arc(nightU < 0 ? (t < 0.25 ? 1 : 0) : nightU, 0.95, this._moonDir);

    const night = smoothstep(0.49, 0.56, t) * (1 - smoothstep(0.96, 1.0, t));
    globalUniforms.uNight.value = night;
    const lightDir = night > 0.5 ? this._moonDir : this._sunDir;
    // fade light at horizon to hide the sun/moon hand-over
    const horizonFade = smoothstep(0.03, 0.16, lightDir.y);

    this.light.color.copy(st.sun);
    this.light.intensity = st.sunI * horizonFade;
    this.hemi.color.copy(st.hemiS);
    this.hemi.groundColor.copy(st.hemiG);
    this.hemi.intensity = st.hemiI;
    this.scene.fog.color.copy(st.fog);
    this.scene.fog.density = st.fogD;
    this.renderer.toneMappingExposure = st.exp;

    globalUniforms.uSunDir.value.copy(lightDir);
    globalUniforms.uSunColor.value.copy(st.sun).multiplyScalar(horizonFade * (night > 0.5 ? 0.6 : 1));
    globalUniforms.uCloudStrength.value = lerp(0.42, 0.22, night) * horizonFade;
    globalUniforms.uCloudOffset.value.x += dt * 1.6;
    globalUniforms.uCloudOffset.value.y += dt * 0.9;

    // shadow camera follows the player, snapped to texels to avoid shimmer
    const ext = this.shadowExtent;
    const texel = (ext * 2) / this.light.shadow.mapSize.x;
    const lx = Math.round(center.x / texel) * texel;
    const lz = Math.round(center.z / texel) * texel;
    this.light.target.position.set(lx, center.y, lz);
    this.light.position.set(lx + lightDir.x * 70, center.y + lightDir.y * 70, lz + lightDir.z * 70);
    this.light.target.updateMatrixWorld();

    // sky
    const su = this.skyUniforms;
    su.uTop.value.copy(st.sky);
    su.uHorizon.value.copy(st.hor);
    su.uSunDirSky.value.copy(this._sunDir);
    su.uMoonDir.value.copy(this._moonDir);
    su.uSunCol.value.copy(st.sun);
    su.uStars.value = st.stars;
    su.uSunVis.value = smoothstep(-0.05, 0.08, this._sunDir.y) * (1 - night * 0.9);
    su.uMoonVis.value = smoothstep(-0.05, 0.08, this._moonDir.y) * night;
    this.sky.position.copy(center);

    this.flyUniforms.uCenter.value.copy(center);
    this.flyUniforms.uNightFly.value = smoothstep(0.53, 0.6, t) * (1 - smoothstep(0.92, 0.97, t));
    this.flyUniforms.uScale.value = 0.11 * viewHeight * pixelRatio;
  }
}
