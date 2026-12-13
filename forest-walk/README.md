# Forest walk

A peaceful third-person walk through a small handcrafted forest, in the browser.
Meadows, wildflowers, ferns and soft rounded trees; grass that sways in travelling
gusts of wind; cloud shadows drifting across the ground; and a 20 minute loop of
warm golden day (10 min) and blue-violet night with fireflies (10 min).

There are no menus, HUD or sound. The page opens straight into the forest.

## Play

| Platform | Controls |
| --- | --- |
| Desktop | `W A S D` or the arrow keys |
| Phone / tablet | Touch anywhere on the left half of the screen and drag: a joystick appears under your thumb and disappears when you let go |

The camera follows from behind and cannot be rotated. It drifts up to about 27°
toward the side you walk to and eases back to centre.

## Run it locally

ES modules need to be served over HTTP (opening the file directly won't work):

```sh
cd forest-walk
npx http-server -c-1 .     # or: python3 -m http.server
```

Then open `http://localhost:8080`. To try it on a phone, open the same address
using your computer's LAN IP while both are on the same Wi-Fi.

Optional URL parameters, handy while developing:

- `?q=0..4` force a quality level (0 lowest, 4 ultra)
- `?t=0..1` start at a time of day (0 sunrise, 0.25 midday, 0.5 sunset, 0.75 midnight)

## How it is built

Three.js r170 (vendored in `src/vendor`, MIT) and WebGL only. No external
assets: every mesh, texture and shader is generated in code from fixed seeds, so
the world is identical on every visit.

```
src/
  main.js                  wiring and the frame loop
  core/random.js           seeded RNG, value noise, tileable noise texture
  core/geometry.js         procedural geometry helpers (tubes, lumpy blobs)
  world/layout.js          hand-authored layout: clearings, path, hills, edge bowl;
                           rasterised height / meadow / path fields
  world/populate.js        deterministic placement of trees, rocks, logs, plants
  world/terrain.js         terrain mesh (tiled for culling), baked ground colour + AO
  world/trees.js           4 species, near / mid / far LOD instancing
  world/grass.js           instanced grass blades in lazily built chunks
  world/plants.js          bushes, ferns, wildflowers (near-set instancing)
  world/props.js           boulders, fallen logs, sticks, mushrooms
  world/collision.js       circle colliders in a spatial hash
  render/shaderLib.js      shared uniforms and shader patches: wind, gusts, cloud
                           shadows, dithered dissolve, colour grade
  render/atmosphere.js     day/night cycle, sun & moon, sky dome, fog, fireflies
  player/character.js      procedural character and rig
  player/animation.js      walk cycle with two-bone leg IK on real terrain
  player/controller.js     movement, acceleration, collisions, boundary
  camera/cameraController.js  follow camera with limited yaw drift
  systems/input.js         keyboard + floating touch joystick
  systems/occlusion.js     fades trees/rocks between camera and character
  systems/performance.js   adaptive quality levels and 30 fps fallback
```

### Notes on the techniques

- **Grass** is individual instanced blades (7 triangles each), generated per
  12 m chunk around the player. Blades are stored in random order, so distance
  LOD simply draws fewer of them, and the vertex shader shrinks blades at the
  density edge so nothing pops.
- **Wind** is one global system: a gust field (a noise texture scrolling along
  the wind direction) plus per-position flutter, evaluated in each vertex shader.
  Grass, flowers, ferns, bushes and trees respond with different stiffness.
- **Cloud shadows** are a world-space noise lookup that dims only direct light,
  so they look the same on every material.
- **Occlusion** uses a 4×4 Bayer dither driven by a per-instance fade value, so
  trees and rocks dissolve smoothly without transparency sorting.
- **Walking** advances the gait phase by distance travelled and plants each foot
  on the terrain under it with analytic two-bone IK. The hips lower as needed so
  legs never over-extend, which also produces the natural vertical bob.
- **Performance**: instancing everywhere, three tree LODs (only near and mid cast
  shadows), terrain tiles and grass chunks are frustum culled, capped pixel
  ratio, texel-snapped shadow camera that follows the player, and an adaptive
  quality manager that steps quality down on sustained slow frames and locks to
  a steady 30 fps on the lowest level if needed.
