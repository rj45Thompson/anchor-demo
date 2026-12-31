# core/gfx: weather, light, water and picture size for WebGPU games

For games drawn with three.js `WebGPURenderer` (three 0.175 or newer). The same code runs on its WebGL 2 fallback. It does **not** run on the old `WebGLRenderer` or on r128: the node materials do not exist there.

| Module | What the player sees | First users to think of |
|---|---|---|
| `rain.js` | rain that stays in the world when the camera moves, lit by the street lamps, with splashes | night streets, D-Day storm |
| `wet.js` | puddles that mirror shop windows, signs and people, long smeared lights, drop rings | Suds & Thunder once it leaves r128 |
| `rays.js` | beams of light with real shadows in them | hangar, lamps, searchlights |
| `water.js` | beach, pool or sea: clear shallows, light on the floor, foam round things, waves you can float on | lobby beach and pool, D-Day sea |
| `upscale.js` | the same picture from about half (balanced) or a quarter (fast) of the pixels | scenes where the pixels are the slow part |

Try it: `core/gfx/demo/index.html?fx=street` (street, beams, hangar, beach, pool, sea, upscale; `&on=0` without, `&gl=1` for the fallback).

## Use

```js
import * as THREE from 'three/webgpu'; import * as TSL from 'three/tsl';
const K = { THREE, TSL };                                    // three is passed in, never imported by core

const wet = makeWet(K, { puddles: 0.8 }), rain = makeRain(K, { lamps: [{ x: 0, y: 4, z: -2, color: 0xffb35c, power: 1.5, reach: 9 }] });
const ground = new THREE.Mesh(flatPlane, wet.material); scene.add(ground, rain.group);
// each frame, after the camera moved, before drawing:
rain.update(dt, camera); wet.update(dt, renderer, scene, camera, [ground, rain.group]);   // the last list is not drawn in the mirror

const water = makeWater(K, { look: 'beach' }); mesh.material = water.material;             // each frame: water.update(dt)
boat.position.y = water.heightAt(boat.position.x, boat.position.z);                        // above the flat mesh

const view = TSL.pass(scene, camera), rays = makeRays(K, { depth: view.getTextureNode('depth'), camera, light: sun });
post.outputNode = rays.over(view.getTextureNode());

setPassScale(view, 'balanced'); const up = makeUpscale(K, view.getTextureNode(), { renderer, scale: 'balanced' });
post.outputColorTransform = false; post.outputNode = up.output;
```

Everything has `dispose()`. Settings are uniforms: change `.value` at any time (`wet.wet`, `wet.puddles`, `rain.amount`, `water.uniforms.clear`, `rays.density`).

A camera that looks down on a board from outside the rain (Tidewall, Bakudan Bash): `makeRain(K, { over: { x, z, wide, deep, high, crown, bright, thick, long } })` keeps the rain over the board instead of round the camera. `water.js` looks flat from straight above an even floor: give it a floor with banks and hollows (`bomber/pier.js`).

## Limits
- `wet.js`: one flat floor at one height; the mirror pass draws the scene a second time, so its price is the price of your scene. Weak device: `mirror: 0.33, every: 2`, or `mirror: 0` (lamps still shine on the wet ground, no reflections).
- `rays.js`: sun or spot light with a shadow, not point lights. With `logarithmicDepthBuffer` pass `logDepth: true`, sun only.
- `water.js`: its sky is two colours, it does not mirror things. The mesh lies flat and is not turned. With `logarithmicDepthBuffer` pass `logDepth: true`. Not for a view from under water. Shadows do not fall on the surface, only on the floor under it.
- `upscale.js`: helps only when the pixels are the slow part. A light scene gets slower. Thin rain breaks into dashes at half size.

- Suds & Thunder (r128), the lobby and Minebot (old `WebGLRenderer`) must change renderer before they can use any of this.

## Measured (2026-12-30)
Whole frame in ms, middle of 15 turns of 10 frames, waiting for the graphics card. RTX 2080, headless Chrome, three 0.175, the demo scenes. The PC was shared: a repeat differs by up to 1 ms, so read small differences as "about nothing". **No phone was measured**; the phone columns are only the phone's picture size on this PC.

| Scene | WebGPU 1920x1080 without / with | WebGL 2 | WebGPU 844x390 at DPR 2 | WebGL 2 |
|---|---|---|---|---|
| street (rain + wet) | 1.7 / 2.5 | 1.1 / 2.0 | 1.3 / 2.4 | 1.2 / 1.7 |
| street, `mirror: 0`, 40 % of the drops | 1.7 / 1.5 | 1.1 / 1.6 | 1.3 / 1.5 | 1.2 / 1.5 |
| lamp beams (24 steps) | 2.9 / 3.1 | 2.2 / 2.5 | 3.0 / 3.0 | 2.0 / 2.5 |
| hangar beams (40 steps) | 1.7 / 2.1 | 1.5 / 1.8 | 2.0 / 2.4 | 1.4 / 1.5 |
| beach | 1.7 / 2.0 | 1.4 / 1.7 | 1.7 / 2.0 | 1.5 / 1.7 |
| pool | 1.6 / 1.9 | 1.5 / 1.8 | 1.5 / 1.6 | 1.3 / 1.6 |
| sea | 1.4 / 2.1 | 1.0 / 1.5 | 1.4 / 2.0 | 0.9 / 1.5 |

"Without" for the water is one flat see-through colour.

`upscale.js` on the rainy street, full size / balanced (0.67) / fast (0.5), two runs:

| Case | WebGPU | WebGL 2 |
|---|---|---|
| light scene, 1920x1080 | 2.5, 2.7 / 2.8, 3.6 / 3.1, 3.0: **slower** | 1.9, 2.3 / 3.2, 2.1 / 2.8, 1.9: no gain |
| the same, 844x390 at DPR 2 (one run) | 2.1 / 3.1 / 2.6: **slower** | 2.6 / 3.1 / 3.2: **slower** |
| the same, 3840x2160 | 13.3, 7.7 / 5.5, 9.8 / 4.8, 4.3 | 4.1, 3.9 / 4.4, 3.8 / 3.4, 3.3 |
| made heavy (`&load=1500`), 1920x1080 | 9.6, 9.4 / 8.2, 5.1 / **3.4, 3.5** | 12.4, 9.2 / 7.2, 5.1 / 5.2, 5.3 |

So: turn it on only when `core/quality` finds the frame slow, and keep it only if the frame gets faster.

Tests: `node core/gfx/gfx.test.mjs` (numbers), `node core/gfx/demo/shots.mjs <dir> stills|check|times` (pictures, three 0.182 and logarithmic depth, times). Sources and licences: `THIRD_PARTY_GFX.md`.
