# vfx

A small Unity-Shuriken-style particle player for three.js, and a converter from a Unity particle prefab to the JSON it plays.
Open `index.html` over http to see the two sample effects. Where each effect could go is in [`../VFX_AUDIT.md`](../VFX_AUDIT.md).

## Ready-made effects: `lib/`

28 effects baked from the owner's purchased packs, one atlas per family. Watch them at [`lib/demo/`](lib/demo/); credits and terms in [`lib/CREDITS.md`](lib/CREDITS.md).

```js
import {loadFx} from '../vfx/lib/fx.js';
const fx = await loadFx(THREE, scene, ['fire', 'impact']);   // fire impact shock magic reward pixel
fx.play('explosion', {position: p, scale: 4});               // scale 1 is about 2 world units across
fx.update(dt, camera);                                       // every frame
```

| Family | Effects | Phone download |
|---|---|---|
| `fire` | explosion, explosion-small, flak, muzzle, fire (loop), smoke (loop) | 100 KB |
| `impact` | sparks, stars, blood, splash, dust | 77 KB |
| `shock` | zap, discharge, tesla (loop), orb (loop) | 43 KB |
| `magic` | hit-water, hit-ice, hit-nature, hit-poison, hit-light, hit-dark | 85 KB |
| `reward` | pickup, levelup, heal | 31 KB |
| `pixel` | px-explosion, px-hit, px-splash, px-fire (loop) | 5 KB |

Phone budget: a touch device gets the half-size atlas (512 px, about 1 to 1.4 MB of texture memory per family), 700 live particles,
16 effects at once and 55% emission. A family is two draw calls at most. Works on three r128, r175 and `three.webgpu.js`.

## Play an effect

```js
import {Shuriken} from '../vfx/shuriken.js';
const vfx = new Shuriken(THREE, {parent: scene});        // THREE: the build the game already uses, module or webgpu
await vfx.load('boom', new URL('../vfx/effects/explosion.json', import.meta.url));
await vfx.warm(renderer, scene, camera);                 // behind the loading screen

vfx.play('boom', {position: p, scale: 2, tint: [1, 0.9, 0.8], gain: 1});
const h = vfx.play('smoke', {follow: enginePart}); h.stop();   // looping effects: stop when done
vfx.update(dt, camera);                                  // every frame, after the camera has moved
```

## Convert a prefab

```sh
python vfx/unity2vfx.py path/to/Effect.prefab --assets path/to/PackFolder --out some/folder --name boom
```

It reads the prefab's YAML directly (no Unity), bakes each material to one `.webp`, and prints what it could not carry over.
`--overrides tweaks.json` thins or resizes emitters by name: `{"Smoke*": {"alpha": 0.5}, "Ring": {"skip": true}}`.

**The output contains the source pack's textures and numbers. Do not commit converted output from a purchased pack to this public
repo unless the pack's licence has been checked and allows it.**

## What it does and does not do

| Does | Does not (yet) |
|---|---|
| rate and rate over distance, bursts with cycles and probability | trails and ribbons, beams |
| sphere, hemisphere, cone, box, circle, donut, edge, rectangle shapes | mesh and skinned-mesh shapes (emits from a point) |
| lifetime, speed, size, rotation, colour: constant, random, curve, gradient | sub-emitters, collision, particle lights |
| size, colour and rotation over life; gravity; force | orbital velocity, by-speed modules, prewarm |
| velocity over life, radial, limit velocity, drag | Unity's exact noise field (a cheap stand-in) |
| texture sheets (whole sheet or one row), pixel textures kept crisp | mesh particles (converted as round impostors), 3D rotation |
| billboard, stretched, horizontal, vertical; additive and alpha | custom shader work: UV panning, distortion, soft particles |
| a simple per-particle dissolve; per-play tint, scale, gain, follow | depth sorting between particles |
| one draw call per texture and blend; pooled; a lower budget on touch devices | GPU simulation (it is CPU: hundreds of particles, not tens of thousands) |

Defaults: 2400 live particles and 48 effects at once; on a touch device 700, 16 effects and 55% emission. All are constructor options.
On `three.webgpu.js` additive effects blend in linear space and read brighter; start those with `gain: 0.7`.

## Credits

All code here was written for this site. The sample textures (`effects/*.webp`) are drawn from nothing by
`effects/draw_textures.py`, and they and the two sample effects are released as CC0. Nothing in this folder comes from a
third-party asset pack.
