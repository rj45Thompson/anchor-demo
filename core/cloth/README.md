# core/cloth

A small spring cloth for capes, flags, nets and torn shirts. Our own design (position-based points on a grid, distance links, a stretch limiter), no copied code, no download, no dependency.

- `cloth.js` the simulation. Plain ES module, no three.js, no DOM, runs in node and in any browser.
- `three.js` draws it with whatever three.js the game already has. It is handed `THREE`, so it works with r128 (global), 0.175 and 0.182 (modules). It only uses what r128 has.
- `cloth.test.mjs` tests, `node core/cloth/cloth.test.mjs` (about 5 s).
- `demo.html` a flag, a cape on a running body and a net over a ball. `demo.html?three=128`, `?three=175` or `?three=182`, `&wind=still|breeze|gale`. Serve the repo root (it loads `three.min.js` from the root and the vendored 0.182 from `volley/vendor`; 0.175 comes from the CDN).

## Use

```js
import {Cloth} from '../core/cloth/cloth.js';
import {makeClothMesh} from '../core/cloth/three.js';

// 12 x 16 points, 0.6 m wide, 0.9 m long, hanging down from y = 1.5 (origin is the middle of the top edge)
const cape = new Cloth({cols: 12, rows: 16, width: 0.6, height: 0.9, origin: [0, 1.5, 0], seed: 7});
const body = cape.addCapsule(0, 0.4, -0.25, 0, 1.2, -0.25, 0.2);      // a=(x,y,z) b=(x,y,z) radius
const mesh = makeClothMesh(THREE, cape, new THREE.MeshStandardMaterial({map, side: THREE.DoubleSide}));
scene.add(mesh);

// every frame
cape.pinTopEdge(x - 0.3, 1.5, z, x + 0.3, 1.5, z);                    // the shoulders move, the cape follows
cape.moveCapsule(body, x, 0.4, z - 0.25, x, 1.2, z - 0.25);
cape.setWind(2, 0, 3, 0.6);                                          // metres per second, and how gusty (0 to 1)
cape.step(dt);                                                       // any dt; it works in fixed 1/60 s steps and caps a long frame
mesh.update();                                                       // upload points and normals
```

Build the cloth where it will hang (set `origin`), then pin points to where they already are. Pinning a point far from where the cloth was built makes the cloth snap.

Other calls: `pin(i,x,y,z)` `unpin(i)` `pinTopEdge` `pinLeftEdge` `index(col,row)` `addSphere` `addCapsule` `moveSphere` `moveCapsule` `removeCollider` `clearColliders` `cut(i,j)` `cutBox(c0,r0,c1,r1)` (tear a patch free: a torn shirt) `maxStretch()` `maxSpeed()`.
Options: `plane: 'xy'` (hangs down) or `'xz'` (lies flat, for a net), `floorY`, `gravity`, `damping`, `stiffness`, `iterations`, `shear` and `bend` (0 by default; raise for a stiffer banner, costs time), `limit` (how far past its length a link may be pulled, 0.04), `seed`.

## What it costs (12 x 16 cape, two colliders, wind, this PC, node, best of five)

About 60 microseconds per step, one step per frame at 60 fps. At 4x slower that is about 0.25 ms. All three demo cloths together (646 points) take about 0.8 ms in headless Chrome here, with the machine busy. Memory is a few KB per cloth. Nothing is allocated per frame.

## What it does well and what it does not

- Deterministic: same seed and same inputs give identical points (tested). Gusts come from the seed.
- Pins stay put, stretch stays near the limit when hanging (4%), settles to rest, never explodes in an 8 minute torture run or a 5 second frame hitch.
- Spheres, capsules and a floor keep the cloth out (tested: never inside). 
- Not done: the cloth does not collide with itself, so a cape swung round a body can pass through its own folds. Colliders push points, so a thin collider moved faster than about its own radius per frame can be passed through. Wind is a simple push on the face it meets, not airflow. A violent yank of the pins (several m/s) stretches links for a few frames (up to about 15% without a body, 30% with one) before they recover.
- In a gale the free end of a flag sometimes crumples into itself (seen in the demo stills). Calm to fresh wind (a few m/s, gust under 0.6) looks right; for stronger wind give the cloth more stiffness at the free edge (`stiffness`, `shear`, `bend` above 0) or accept some crumpling.
- Lighting looks different on r128 (older light units); that is three.js, not the cloth.

# Strands: dreadlocks, braids, ponytails, ropes, bead curtains (`strands.js`)

One solver family, second shape. `Cloth` is a sheet; `Strands` is chains of points hanging from a moving body. Same rules: plain ES module, no imports, seeded, fixed 1/60 s steps, tested in node.

- `strands.js` the simulation. `STYLES` holds one settings object per hairstyle (`dreadlocks`, `braid`, `ponytail`, `rope`, `beads`); copy one and change it.
- `three.js` also has the helpers for a rigged body: `bodyColliders` (capsules and a skull sphere from the skeleton, sized from the head height), `followHead` (feeds the head bone to the strands), `makeStrandMesh` (a tube per lock), `aimChain` (if your locks are real bones: turn them along the simulated strand).
- `strands.test.mjs` tests (`node core/cloth/strands.test.mjs`), `strands-demo.html` (sliders for every setting, a running character, the body colliders on a button), `strands-film.html` (the three-view recording page).

## Put dreadlocks on a rigged character in five steps
1. Load the model and make sure it faces +z in its bind pose (turn the glTF scene if it does not; `mags.glb` needs `rotation.y = -Math.PI / 2`). Do this before anything reads the pose.
2. `const strands = new Strands({...STYLES.dreadlocks, count: 16}, {seed: 7});`
3. `const body = bodyColliders(THREE, root, strands);` finds Head, HeadTop_End, Neck, Spine1/2, shoulders, arms and hands (Mixamo names, with or without `mixamorig:`). `const feed = followHead(THREE, strands, body.head, body.unit);`. The head height is the only measurement; locks are sized in head heights so they fit any character.
4. `const hair = makeStrandMesh(THREE, strands, material, {sides: 6}); scene.add(hair);`
5. Every frame, after the animation and `root.updateMatrixWorld(true)`: `body.update(); feed(); strands.setWind(x, y, z, gust); strands.step(dt); hair.update();`

Size and look are in the style object: `count`, `joints`, `length` and `radius` (head heights), `droop` and `out` (rest shape), `stiffRoot` to `stiffTip` (how hard each lock is pulled back to its rest shape, root to tip), `weight`, `damping`, `drag` (wind), `rows`/`from`/`to`/`lat` (where on the scalp).

Looks (all optional, all in `three.js`): `makeStrandMaterial` (twisted rope texture and normal map from `tex/`, made by `tools/make_rope_tex.py`, tinted by `color`; vertex colours darken the roots and vary each lock), rounded thin tips, `varyLength` / `varyRadius` in the style (each lock a little different), `rootSink` (roots start inside the scalp so they come out from under hair), `makeBeads(THREE, strands, {every, at, size, material})` (gold beads, one instanced mesh) and `makeBand(THREE, strands, material, {latitude})` (a band that covers the roots). Tip: set `hair.receiveShadow = true` and pick a colour close to the character's own hair; the model must be bald or wear a cap or band for the roots to be hidden. Joints are straight segments, so 6 joints show small kinks on a sharp bend: raise `joints` (and lower `length / joints`) for smoother curves.

What it guarantees (all tested): same picture at 30, 60 and 120 fps (the head and colliders glide across the fixed steps); a teleport snaps instead of stretching; a 0.5 s hitch is capped, a long pause settles instead of fast-forwarding; a 1900 degree-a-second spin keeps lengths within about 1.5% and nothing is NaN; locks are pushed out of the head, neck, back, shoulders and arms; `strands.lod = 1` steps every second frame (far away), `2` freezes (very far, costs nothing).

Cost (22 locks of 6 joints, 6 colliders, wind, smooth Catmull-Rom tubes with 13 rings each): about 55 microseconds a step and 30 for the tube mesh in node (best of 8), so about 0.35 ms at 4x slow plus 0.04 for moving the colliders; the older 0.23 ms figure below was for 16 straight-piece locks. In headless Chrome with the CPU throttled 4x, on the rigged `mags.glb` running, turning, jumping and being knocked down: about 0.23 ms per frame in all, of which 0.13 ms is the simulation, 0.06 ms the tube mesh and 0.04 ms the colliders (`strands-film.html`, `cost` figures from two runs: 0.24 and 0.22 ms; the largest single frame was 16 and 28 ms, one-off hitches while the machine was busy).

Not done yet: strands do not collide with each other; points only collide (a segment is 6 cm, a neck is 8 cm radius: a lock cannot slip through a collider unless something moves faster than 3 m/s into it between two steps); no skinning (the tube is a world-space mesh, not bones, unless you use `aimChain`); the locks are flat-coloured tubes (no bead or wrap texture); the knock-down check is a ragdoll from `anim/` with plain colliders that do not follow its limbs perfectly.
