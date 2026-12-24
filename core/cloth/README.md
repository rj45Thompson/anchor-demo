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
- Lighting looks different on r128 (older light units); that is three.js, not the cloth.
