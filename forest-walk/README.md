# Forest walk

A peaceful third-person walk through a small handcrafted forest, in the browser.
Meadows, wildflowers, ferns and soft rounded trees; grass that sways in travelling
gusts of wind; cloud shadows drifting across the ground; and a 20 minute loop of
warm golden day (10 min) and blue-violet night with fireflies (10 min).

Your character, its customizer, classes, traits, XP and levels, health, the
weapons-only inventory, the strangers you fight and the HUD all come from
[Tide Hollow](https://github.com/hamiltonneumann/tide-hollow), ported into the
forest (offline, no sound). The game is landscape only, like Tide Hollow:
phones held upright show a "turn your phone" card.

## Play

| | Desktop | Phone (landscape) |
| --- | --- | --- |
| Walk | `W A S D` | Left thumb: a stick appears where you touch |
| Act, swing, draw the bow | `E` or click | Tap the right side of the screen |
| Aim the bow | Hold `E` (the camera drops over your shoulder), aim with the arrow keys or the mouse, let go to shoot | Hold on the right side, drag to aim, let go to shoot |
| Sneak (slower, much harder to notice; in a bush you're hidden) | `C` to toggle, or hold `Shift` | The crouching-figure button |
| Jump (twice for a flip, high enough to clear a stranger) | `Space` | The arrow button |
| Air slam (attack in the air with a blade out) | `E` mid-jump | Tap the right side mid-jump |
| Pockets and backpack | `I`, or `1`-`6` to hold an item, `Q` to put it away | The bag button |
| Passport and traits | `Esc`, or click your card | Tap your card |
| Menu (passport, settings, restart) | The ☰ button | The ☰ button |

The first visit opens the character maker, then you pick a class (Scout, Bandit
or Ranger), which sets your starting weapon and gives your traits a head start.
A camp of three strangers waits in each of three quieter clearings; they come
back a while after you beat them. Health doesn't come back by itself: shake the
berry bushes (or hit them), pick up the berries, hold them and press act to eat.
You can jump up onto rocks and fallen logs and walk along their tops. Small
stones you just step onto.

## Run it locally

```sh
cd forest-walk
npm install
npm run dev        # Vite dev server
npm run build      # type-check and build to dist/
```

Optional URL parameters, handy while developing:

- `?q=0..4` force a quality level (0 lowest, 4 ultra)
- `?t=0..1` start at a time of day (0 sunrise, 0.25 midday, 0.5 sunset, 0.75 midnight)

## How it is built

Three.js r170 (npm, MIT), TypeScript and Vite. No external
assets: every mesh, texture and shader is generated in code from fixed seeds, so
the world is identical on every visit.

```
src/
  main.ts                  wiring and the frame loop
  th/                      Tide Hollow's character, HUD, combat and UI (see below)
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
- **Performance**: instancing everywhere, three tree LODs (only near and mid cast
  shadows), terrain tiles and grass chunks are frustum culled, capped pixel
  ratio, texel-snapped shadow camera that follows the player, and an adaptive
  quality manager that steps quality down on sustained slow frames and locks to
  a steady 30 fps on the lowest level if needed.

### The Tide Hollow port (`src/th/`)

Tide Hollow's files are copied with their own names and folders, mostly
unchanged, so fixes can move between the two games. Where the island game asked
about its world, small stand-ins answer for the forest:

- `world/forest.ts` is the bridge: the forest's height, edge, solids and time of day.
- `world/terrain.ts`, `world/grid.ts`: ground height, where things can stand, where you wake up.
- `entities/player.ts`: your walking, jumping and action button, relative to the camera, around trunks and rocks.
- `camera/follow.ts`: Tide Hollow's spring-follow camera (lean into sideways runs, settle lower when idle, and lower while running forward), kept out of trunks, bushes and hills.
- `world/forest.ts` also knows the tops of rocks and logs (`solidTop`, `groundAt`), so you can stand on them.
- `entities/fruit.ts`: Tide Hollow's fruit as berry bushes.
- `entities/combat.ts`: strangers camp in the clearings, steer round trunks and hop onto rocks and logs (`probe`, `detour`, `foeHop`). The bow works as in Tide Hollow, and `camera/follow.ts` carries its low over-the-shoulder camera.
- `ui/menu.ts`: the ☰ menu. Restart clears this game's save (`fw.*` keys) and returns to the character maker.
- Multiplayer, islands, houses, Thomas, chat, the map, photos and sound are stubbed out (`net/room.ts`, `audio/sound.ts` and the small files under `world/`, `town/`, `ui/`).

Characters use toon materials with ink outlines, patched with the forest's
shader so cloud shadows and the day/night colour grade fall on them too.
Trees (including the long cone of a pine) dissolve when they come between the
higher camera and you.
- Strangers tire: about 5 s of sprinting (or 12 s of running) leaves them winded for 3.5 s, trudging and panting with no swings. If you're more than 7 m away while they catch their breath, they give up and head home. Duck behind a trunk, a rock or into a bush while they're winded and they lose you even quicker.
- Four kinds of stranger, three to a camp, told apart by scarf colour: sword (red), twin blades (purple, quicker, softer hits), dagger (orange, fastest, shortest reach) and archers (green) who keep 8 to 14 m away, draw, loose and back off when you close in.
- A beaten stranger drops its weapon about one time in three. It lies there for 45 s (blinking near the end) for you to pick up, then fades.
