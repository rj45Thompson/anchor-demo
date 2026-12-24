# core/crowd

Where n foes stand round one hero, and which of them may attack. 100 lines, plain ES module, no imports, 2D (x, z), seeded by nothing (it is deterministic: same inputs, same answer).

- `crowd.js` the module, `crowd.test.mjs` tests (`node core/crowd/crowd.test.mjs`), `demo.html` (top view, arrow keys, switch between this and plain seek), `compare.mjs` (this module against Suds & Thunder's foe AI).

```js
import {Crowd} from '../core/crowd/crowd.js';
const crowd = new Crowd({ring: 1.4, maxAttackers: 1, gap: 0.6, bounds: {minX, maxX, minZ, maxZ}});
// every frame
crowd.update(dt, {x, z, face: angle | -1 | 1}, foes.map((f) => ({id: f.id, x: f.x, z: f.z, attacking: f.isAttacking})));
for (const f of foes) { const o = crowd.of(f.id); /* o.x, o.z: walk there; o.mayAttack: you may start an attack now; o.behind */ }
crowd.started(f.id);   // when a foe really starts its attack
```
- Slots: `slots` (8) on a ring round the hero, a second ring when the first is full; an outer foe moves in when an inner slot frees up; slots outside `bounds` are dropped.
- Foes keep their slot while the hero moves a little (no shuffling).
- At most `maxAttackers` attack at once, one start per `gap` seconds, longest waiting first. A foe in the rear `behindArc` (120 degrees) of the hero waits; it is only considered when no front foe is ready (after `behindWait` seconds).

## Measured against Suds & Thunder's foes (hero standing still facing right, 40 s, depth 4.2 m)
| 8 foes | Suds today (brawler/core.js run headless) | core/crowd (same speed, attack length) |
|---|---|---|
| frames in which two foes overlap | 45.5% (4 foes: 8.9%) | 2.2% (4 foes: 0%) |
| attacks from behind the hero | 21 of 46 | 0 of 55 |
| most attacking at once | 1 | 1 |
The crowd side is a stand-in simulation (same speeds), not Suds with the module plugged in. Nothing in Suds was changed. A foe that is behind the hero keeps waiting while a front foe is ready: in a real game that needs a rule so nobody waits forever (the hero turns, or `behindWait` is lowered).
