# core/carve

Rocks made of cubes that can really be cut: a hit makes a hole where the beam lands, the surface closes at once, pieces that no longer hang on come loose, the removed blocks fly as chips and hidden gems show.

- `carve.js` the rock and the cutting (pure: no three.js, no DOM, no imports). `mesh.js` the triangles (pure arrays). `three.js` the three.js side (`RockMesh`, `Chips`, `makePiece`).
- `carve.test.mjs` (`node core/carve/carve.test.mjs`), `demo.html` (hold the mouse on the rock; `?auto` plays a scripted cut, `?seed=`).

```js
import {makeRock, Rock} from '../core/carve/carve.js';
import {RockMesh, Chips, makePiece, rockMaterial} from '../core/carve/three.js';
const rock = makeRock({seed: 7, size: 24, radius: 9, gems: 6});          // same seed = same rock on every device
const rm = new RockMesh(THREE, rock, rockMaterial(THREE), {cell: 0.2}); scene.add(rm.group);
const chips = new Chips(THREE, {max: 256, cell: 0.2}); scene.add(chips.mesh);
// a hit: position and radius in EIGHTHS of a cell (integers), a number in order
const res = rock.apply(Rock.encodeHit(rock.seq + 1, x8, y8, z8, r8));    // [seq, x8, y8, z8, r8]: this is the message you send
// res: {removed: [[x,y,z,kind]...], pieces: [{cells, mass, centre}...], exposed: gems now showing, gems: kinds of gems that were cut out}
chips.emit(rm, res.removed, hitPointInWorld);                            // blocks fly out
for (const p of res.pieces) scene.add(makePiece(THREE, rm, p, material)); // loose pieces: move them yourself (mesh.position, mesh.rotation)
// every frame, once: rm.update() remeshes every chunk that changed in one pass; chips.update(dt)
```
Where to aim: `rm.raycastWorld(origin, direction)` gives the first solid cell along a ray (`{x, y, z, nx, ny, nz, t}`); put the hit a little inside it.

## What it guarantees (tested)
- One hit removes exactly the cells whose centres are within the radius (integer arithmetic).
- Same seed, same rock; same hits in the same order, same rock on every device. `apply()` takes hits in order: a hit seen twice is ignored (returns null), one that arrives early returns false (keep it and try again when the missing one has come). A hit is five integers: `[1,57,73,91,14]` is 15 bytes as JSON.
- Cells are conserved: left + removed + loose pieces = what there was. Loose pieces (6-neighbour flood fill, the biggest piece stays the rock) leave the rock; a piece of one or two cells is just chips.
- Only faces that touch air are made, in chunks of 8 x 8 x 8, with ambient shade at each corner. A hit dirties 1 to 8 chunks; `takeDirty()` / `RockMesh.update()` rebuild them in one pass per frame, however many hits landed.
- A late joiner: `rock.toBytes()` is a snapshot as bytes, the smaller of two forms: the recipe (seed, size, radius, ... and every hit at 4 bytes each: 200 hits = 816 bytes, an uncut rock = 16 bytes) or the run-length coded cells (1,243 bytes after 200 hits). `Rock.fromBytes(bytes)` gives the same rock, same hash and the same hit number; the joiner then applies hit 201 like everyone else (tested). Send a snapshot with the current hit number, or let the host send hits since the joiner's last known number.
- Gems that become visible are reported once (`exposed`); a gem that is cut out is in `gems`.

## Cost (this PC, node; x4 for the phone)
- 24 x 24 x 24 grid, 1,500 to 6,000 cells (seeds 1, 2, 3, 7, 42: 2,605 to 4,106).
- One hit (cut + flood fill of the whole rock): 0.34 ms here, 1.4 ms at 4x slow (budget 1 ms here, 4 ms at 4x).
- One hit and the remesh of the chunk(s) it dirties: about 0.6 ms here, 2.5 ms at 4x (a hole in the middle touches 1 chunk). The mesher writes into arrays that are reused and `RockMesh` rewrites each chunk's buffers in place, so a remesh makes no garbage; 7 chunks after 12 hits take 0.6 ms here (it was 2.7 ms when the mesher built new arrays every time).
- Memory per rock: two byte arrays of 13.8 KB each (cells, gems-seen) = 28 KB; the flood fill's two 55 KB work arrays are shared by every rock of that size. The mesh of a whole fresh rock is about 2,000 faces = 300 KB in typed arrays (a rock being cut has less). Chips: a pool of 256 instances, about 10 KB.

## Not done / for the game
- Loose pieces are plain meshes: no physics, no collision (the demo drifts and spins them). Chips and pieces are cosmetic: they need not match between devices (the cuts, the gems and the cell counts do).
- Gems are cut out like any other cell; a game that wants them to need a stronger hit can skip them in its own radius rule (check `kind >= 3`) or move the hit.
- The mesher uses plain JS arrays then typed arrays: a remesh makes garbage. Fine at one pass per frame; if it shows in a profile, keep the arrays between calls.
- Other grid sizes work (the hit message is plain integers, no limit) but the numbers above are for 24 x 24 x 24; chunks are 8 cells.
