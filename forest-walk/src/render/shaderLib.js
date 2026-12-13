import * as THREE from 'three';
import { makeNoiseData } from '../core/random.js';

// Uniforms shared by every patched material. One update per frame drives
// wind, gusts, cloud shadows and the day/night light on the whole world.
const noiseTex = new THREE.DataTexture(makeNoiseData(256), 256, 256, THREE.RGBAFormat);
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
noiseTex.magFilter = THREE.LinearFilter;
noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
noiseTex.generateMipmaps = true;
noiseTex.needsUpdate = true;

export const globalUniforms = {
  uTime: { value: 0 },
  uNoise: { value: noiseTex },
  uWindDir: { value: new THREE.Vector2(0.8, 0.6).normalize() },
  uWindStrength: { value: 0.6 },
  uCloudOffset: { value: new THREE.Vector2() },
  uCloudStrength: { value: 0.45 },
  uCloudCover: { value: 0.5 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uPlayerPos: { value: new THREE.Vector3() },
  uGrassRadius: { value: 40 },
  uGrassThin: { value: 1 },
  uNight: { value: 0 },
};

export const noiseTexture = noiseTex;

const COMMON = /* glsl */ `
uniform float uTime;
uniform sampler2D uNoise;
uniform vec2 uWindDir;
uniform float uWindStrength;
uniform vec2 uCloudOffset;
uniform float uCloudStrength;
uniform float uCloudCover;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uPlayerPos;
uniform float uGrassRadius;
uniform float uGrassThin;
uniform float uNight;
`;

// Wind: a slow travelling gust field (visible waves across grass) plus
// per-position flutter. "stiffness" scales the response per plant type.
const WIND_FN = /* glsl */ `
float fwGust(vec2 p) {
  vec2 uv = (p - uWindDir * uTime * 5.5) * 0.011;
  float g = texture2D(uNoise, uv).r * 0.7 + texture2D(uNoise, uv * 2.7 + 0.37).g * 0.3;
  return smoothstep(0.42, 0.78, g);
}
vec3 fwWind(vec3 wp, float h, float stiffness) {
  float gust = fwGust(wp.xz);
  float phase = dot(wp.xz, vec2(0.61, 0.43));
  float sway = sin(uTime * 1.7 + phase) * 0.55 + sin(uTime * 2.9 + phase * 1.7) * 0.3;
  float amt = uWindStrength * (0.28 + 1.25 * gust + sway * (0.18 + 0.3 * gust)) * stiffness * h;
  vec2 perp = vec2(-uWindDir.y, uWindDir.x);
  vec2 d = uWindDir * amt + perp * sin(uTime * 3.1 + phase * 2.3) * 0.12 * stiffness * h * uWindStrength;
  return vec3(d.x, -0.35 * dot(d, d) / max(h, 0.05), d.y);
}
`;

const CLOUD_FN = /* glsl */ `
float fwCloud(vec3 wp) {
  vec2 uv = (wp.xz + uCloudOffset) * 0.0045;
  float n = texture2D(uNoise, uv).a * 0.7 + texture2D(uNoise, uv * 2.3 + 0.31).r * 0.3;
  float c = smoothstep(uCloudCover - 0.06, uCloudCover + 0.16, n);
  return 1.0 - c * uCloudStrength;
}
`;

const DITHER_FN = /* glsl */ `
float fwBayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float fwBayer(vec2 p) { return fwBayer2(0.5 * p) * 0.25 + fwBayer2(p) + 0.03125; }
`;

/**
 * Patch a built-in material (Lambert / depth / distance) with world systems.
 * opts:
 *   wind: stiffness (0 = none)
 *   windHeight: object-space height that maps to full sway
 *   windCurve: exponent for height falloff
 *   cloud: apply cloud shadows to direct light
 *   fade: per-instance dithered dissolve via `instanceFade` attribute
 *   grass: grass blade instancing path
 *   terrain: terrain detail shading
 *   foliage: soft translucency for leaves
 */
export function patchMaterial(material, opts = {}) {
  const o = {
    wind: 0, windHeight: 1, windCurve: 2, cloud: true, fade: false,
    grass: false, terrain: false, foliage: 0, ...opts,
  };
  const key = JSON.stringify(o);
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, globalUniforms);
    shader.uniforms.uStiffness = { value: o.wind };
    shader.uniforms.uWindHeight = { value: o.windHeight };
    shader.uniforms.uFoliage = { value: o.foliage };

    let vs = shader.vertexShader;
    let fs = shader.fragmentShader;
    const defs = [];
    if (o.wind > 0) defs.push('#define FW_WIND');
    if (o.fade) defs.push('#define FW_FADE');
    if (o.grass) defs.push('#define FW_GRASS');

    vs = defs.join('\n') + '\n' + COMMON + WIND_FN + `
uniform float uStiffness;
uniform float uWindHeight;
varying vec3 vFwWorld;
#ifdef FW_FADE
attribute float instanceFade;
varying float vFade;
#endif
#ifdef FW_GRASS
attribute vec4 aOffset;
attribute vec4 aParams;
varying float vBladeH;
varying float vGust;
#endif
` + vs;

    if (o.grass) {
      // Blade local: x across, y up (0..1). aOffset = world xyz + yaw,
      // aParams = height, width, lean, rank.
      vs = vs.replace('#include <begin_vertex>', /* glsl */ `
        float fwDist = distance(aOffset.xz, uPlayerPos.xz);
        float fwDens = (1.0 - smoothstep(uGrassRadius * 0.35, uGrassRadius, fwDist) * 0.85) * uGrassThin;
        float fwVis = 1.0 - smoothstep(fwDens - 0.12, fwDens, aParams.w);
        fwVis *= 1.0 - smoothstep(uGrassRadius - 6.0, uGrassRadius, fwDist);
        float fwH = position.y;
        float cs = cos(aOffset.w), sn = sin(aOffset.w);
        float fwW = aParams.y * mix(1.45, 1.0, uGrassThin);
        vec3 transformed = vec3(position.x * fwW, 0.0, 0.0);
        // natural curve: blades bend forward along their own z with height
        transformed.z += aParams.z * fwH * fwH * aParams.x;
        transformed.y = fwH * aParams.x * fwVis;
        transformed = vec3(transformed.x * cs - transformed.z * sn, transformed.y, transformed.x * sn + transformed.z * cs);
        transformed += aOffset.xyz;
        vBladeH = fwH;
        vGust = fwGust(aOffset.xz);
      `);
      vs = vs.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    }

    vs = vs.replace('#include <project_vertex>', /* glsl */ `
      vec4 fwWorld = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        fwWorld = instanceMatrix * fwWorld;
      #endif
      fwWorld = modelMatrix * fwWorld;
      #ifdef FW_WIND
        #ifdef FW_GRASS
          float fwWh = pow(fwH, 1.6) * aParams.x * 0.55;
        #else
          float fwWh = pow(clamp(position.y / uWindHeight, 0.0, 1.5), ${o.windCurve.toFixed(2)});
        #endif
        fwWorld.xyz += fwWind(fwWorld.xyz, fwWh, uStiffness);
      #endif
      vFwWorld = fwWorld.xyz;
      #ifdef FW_FADE
        vFade = instanceFade;
      #endif
      vec4 mvPosition = viewMatrix * fwWorld;
      gl_Position = projectionMatrix * mvPosition;
    `);
    vs = vs.replace('#include <worldpos_vertex>', /* glsl */ `
      #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
        vec4 worldPosition = fwWorld;
      #endif
    `);

    fs = defs.join('\n') + '\n' + COMMON + CLOUD_FN + DITHER_FN + `
uniform float uFoliage;
varying vec3 vFwWorld;
#ifdef FW_FADE
varying float vFade;
#endif
#ifdef FW_GRASS
varying float vBladeH;
varying float vGust;
#endif
` + fs;

    if (o.fade) {
      fs = fs.replace('#include <clipping_planes_fragment>', /* glsl */ `
        #include <clipping_planes_fragment>
        if (vFade < 0.995 && fwBayer(gl_FragCoord.xy) > vFade) discard;
      `);
    }

    if (o.grass || o.noFlip) {
      // thin double-sided plants: light both faces as if facing up/out
      fs = fs.replace('#include <normal_fragment_begin>', `
        #include <normal_fragment_begin>
        normal = normalize(vNormal);
      `);
    }

    if (o.grass) {
      fs = fs.replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        float fwAo = mix(0.38, 1.0, smoothstep(0.0, 0.85, vBladeH));
        diffuseColor.rgb *= fwAo;
        // warm dry tips, slight sheen as gusts pass through
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.12, 0.82), smoothstep(0.55, 1.0, vBladeH) * 0.6);
        diffuseColor.rgb *= 1.0 + vGust * vBladeH * 0.22;
      `);
    }

    if (o.foliage > 0 && !o.grass) {
      // leafy breakup: clusters of lighter and darker leaves in world space
      fs = fs.replace('#include <color_fragment>', `
        #include <color_fragment>
        float fwL1 = texture2D(uNoise, vFwWorld.xz * 0.35 + vFwWorld.y * 0.21).b;
        float fwL2 = texture2D(uNoise, vFwWorld.zy * 0.22 + vFwWorld.x * 0.13).g;
        diffuseColor.rgb *= 0.8 + 0.42 * mix(fwL1, fwL2, 0.5);
      `);
    }

    if (o.terrain) {
      fs = fs.replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        float fwN1 = texture2D(uNoise, vFwWorld.xz * 0.021).g;
        float fwN2 = texture2D(uNoise, vFwWorld.xz * 0.13).b;
        diffuseColor.rgb *= 0.84 + 0.3 * fwN1;
        diffuseColor.rgb *= 0.92 + 0.16 * fwN2;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.04, 0.8), smoothstep(0.55, 0.8, fwN1) * 0.5);
      `);
    }

    if (o.cloud || o.foliage > 0 || o.grass) {
      fs = fs.replace('#include <lights_fragment_end>', /* glsl */ `
        #include <lights_fragment_end>
        float fwC = fwCloud(vFwWorld);
        reflectedLight.directDiffuse *= fwC;
        #if defined(FW_GRASS)
          vec3 fwV = normalize(cameraPosition - vFwWorld);
          float fwBack = pow(max(dot(-fwV, uSunDir), 0.0), 3.0);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunColor * (0.18 + fwBack * 0.9) * vBladeH * fwC * 0.35;
        #endif
        if (uFoliage > 0.0) {
          vec3 fwV2 = normalize(cameraPosition - vFwWorld);
          float fwBack2 = pow(max(dot(-fwV2, uSunDir), 0.0), 2.0);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunColor * (0.12 + fwBack2 * 0.5) * uFoliage * fwC;
        }
      `);
    }

    // gentle colour grade: warm highlights / cool shadows by day, blue and
    // violet moonlight by night (before fog so the haze keeps its colour)
    fs = fs.replace('#include <opaque_fragment>', `
      {
        float fwLum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        vec3 fwDay = outgoingLight * mix(vec3(0.9, 0.96, 1.1), vec3(1.06, 1.0, 0.9), smoothstep(0.02, 0.45, fwLum));
        vec3 fwNight = fwLum * vec3(0.62, 0.62, 1.25) * 1.25 + outgoingLight * vec3(0.35, 0.3, 0.55);
        outgoingLight = mix(fwDay, fwNight, uNight * 0.75);
      }
      #include <opaque_fragment>
    `);

    shader.vertexShader = vs;
    shader.fragmentShader = fs;
  };
  return material;
}

// Depth material for shadow casters that sway in the wind, so shadows move
// with the leaves.
export function makeWindDepthMaterial(opts) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  patchMaterial(m, { ...opts, cloud: false, fade: false, foliage: 0 });
  return m;
}
