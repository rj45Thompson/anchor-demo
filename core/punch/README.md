# core/punch

A hit that feels like a hit, in one call: freeze, shake, squash, number, sparks, vibration. Plain ES module, no imports, no game words. It owns no loop and draws nothing: you hand it the parts your game already has, it fans the call out with weights taken from `power`, and it hands the hit-stop back to you as seconds.

- `punch.js` (`createPunch`, `weights`), `punch.test.mjs` (`node core/punch/punch.test.mjs`, 13 checks), `demo.html` (2D with `kit/juice.js`), `demo3d.html` (3D with `anim` createImpact and `vfx/lib/fx.js`).

```js
import {createPunch} from '../core/punch/punch.js';
const punch = createPunch({juice, impact, fx, seed: 7});      // any part may be left out: juice = kit/juice.js createJuice(), impact = anim createImpact(), fx = vfx/lib Fx
// 2D, pixels
const r = punch({x, y, power: 0.8, text: '-24', target: enemySpring, dir: {x: 1, y: 0}, frame});
// 3D, world units
const r = punch({point: [x, y, z], power: 0.8, dir: {x: 0, y: 0, z: -1}, frame});
// r.stop: seconds to freeze YOUR clock. Take the largest over the hits of a frame. It is 0 when you gave an `impact` part (createImpact freezes through impact.step()); r.hitStop is the number whatever the parts.
```
- `power` 0..1 (0.25 a jab, 0.6 a punch, 1 a finisher). `weights(power)` returns every number that follows from it: hit-stop 0.035 to 0.12 s, shake 3 to 26 px, 5 to 22 sparks, ring 36 to 110 px, number size 26 to 52 px, a screen flash above 0.8, a buzz of 10 to 45 ms (a pattern for a finisher).
- 2D: `juice.shake`, `flash`, `burst`, `ring`, `pop`. 3D: `impact.hit(power, dir)`, a slow-motion beat for a finisher (`impact.slow`), `fx.play('sparks'|'stars', {position, scale})`. `target`: a kit spring (`kick`), an object with `squash(power)` or a function.
- 3D has no number of its own: `text` is ignored there unless you give createPunch a `popText(point, text, size)` part (draw it yourself).
- Vibration works on Android only (iOS Safari ignores `navigator.vibrate`). It is used only if it exists, never throws, at most one buzz every 0.06 s, `vib: false` skips it, `vibrate: false` or your own function when creating.
- Many hits in one frame: pass `frame` (a number that changes each frame) and sparks are capped per frame (60) so a pile-up does not flood the screen.
- Seeded: the colour of the sparks, the offset of the number and the choice of spark effect come from a seeded generator: same seed and same calls, same choices. (The particles `juice.burst` itself draws still use `Math.random`; that is kit/juice.js.)

Not done: no sound (call your sound with `r.big` / power yourself); no camera shake in 3D beyond what createImpact does; the weights are one fixed feel, not per-game settings (pass your own numbers to juice directly if a game needs a different feel).

## In the games
- `shake.js` (`Shake`): `shake.add(px)` and `shake.draw(camera, w, h, dt, render)` shift the drawn picture of a three.js camera for 0.28 s; touches and signs stay where they are. Give it to createPunch as `juice: { shake: (px) => shake.add(px * 0.6), pop }`.
- Used by Coconuts, Beach Keeper, the party games and Minebot. `node core/punch/list.test.mjs` prints which action games still have to do it, and fails when one of the others stops calling it.
