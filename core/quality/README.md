# core/quality
How much picture a device gets. The module times the real frames and gives a level (0 is the best); the game decides what a level means. Pure logic, no imports. `node core/quality/quality.test.mjs`.

```js
import {createQuality, firstLevel} from '../core/quality/quality.js';
const q = createQuality({levels: 4, start: firstLevel(4), key: 'mygame-quality', sig: screenSizeAsText, store: localStorage});
let shown = 0; if (q.level) apply(shown = q.level);            // before the first drawing: a known phone starts at its own level
const l = q.frame(msSinceLastFrame, playing); if (l !== shown) apply(shown = l);   // every frame; playing: false in menus and films
```
Rules for `apply`: small steps (a quarter of the pixel ratio, one effect), nothing that builds a new shader, everything can come back. `?quality=2` in a game: `q.force(2)`.

## How the games chose before (12-28, read from the code)
| game | start | goes down | comes back | remembers | what a level is |
|---|---|---|---|---|---|
| D-Day | full | average of 45 frames over 21 ms | only under 15.5 ms: never on a 60 Hz screen | no | pixel ratio 2 to 0.7 |
| Juke Box | processor probe | average of 60 frames over 60 ms in a song (30 outside) | under 24 ms in a song, three windows, not twice to one that failed | lowest level only, 3 days | reflections and crowd, bloom and shadows, pixels |
| Void Titan | 1.5 on phones, `DETAIL` | moving average over 24 ms for 2.5 s; median over 21 ms for 2 s (two systems on one pixel ratio) | never | no | pixels and light shafts, shadows |
| Tidewall | high; low without WebGPU | never by itself (a menu row) | by hand | the menu's choice | MSAA, AO, shadows, pixels |
| Suds & Thunder (brawler) | 1.35 on touch | never | - | no | pixel ratio |

Next users, in order of gain: Suds & Thunder (nothing today), Tidewall (nothing automatic), Void Titan (one system in place of two), Juke Box (its own rule works; keep its processor probe as `start`).

## Proof so far
Simulated devices only (frame = processor + pixels, shown in the screen's own rhythm), the D-Day rule against this one over 90 s. Printed by the test. Real recordings go into `recordings/<device>.json` as `{"ms": [16.7, ...], "level": 2}`; the test plays them all. There is one so far, and not from a phone: a PC with its processor slowed 4 times. It showed what the simulated devices did not: uneven frames made the picture change 37 times in 82 s.
