# CORE_GITHUB: game tools on GitHub that could improve the shared core (part 2 of CORE_ORDER.md)

Done 2026-12-24 . **Read only: nothing was downloaded, installed or copied.** Facts come from the GitHub API (licence, last push,
stars, archived), the npm registry (version, which three.js it asks for) and jsDelivr's file listing (what a phone would download, brotli). Nothing was
run in a browser: a TAKE below means "worth a one-tool trial", not "tested". Comparisons with "ours" are against what I know of our code (volley, and
the file names of the other games), not the full inventory (part 1, core owner).

## What we load today (looked up in the code on main)
three.js **0.175.0** is the main one (82 references), **0.182** is Saltwater Slam only (vendored in `volley/vendor`), and **r128** is the old root
`three.min.js` that a few older games still load (3 references to 0.128 in importmaps, plus the classic script tag). So "works with ours" is given for
all three. Anything that wants three 0.179 or newer fits Saltwater Slam only until the other games move up.

Licence rule from the order: MIT, BSD, Apache-2, ISC, CC0 are fine to copy; GPL, non-commercial or no licence is LEARN AT MOST. Two oddities are flagged.

## The best five: plain words, and the one thing a player notices
1. **cannon-es** (MIT, 59 KB sent, works with any three.js): real rigid bodies and joints. *Player notices: knocked-out kids and crates really tumble,
   pile up and wobble, instead of a canned fall.* One physics base could replace the two hand-made ragdolls (brawler, void-titan) and give the block
   games real breakables. Last release Jan 2024 but stable and widely used; not for hundreds of bodies on a phone, fine for a ragdoll and a stack.
2. **three-mesh-bvh** (MIT, 50 KB sent, three 0.159+, so 0.175 and 0.182, not r128): fast collision and ray tests against the real shape of a model.
   *Player notices: nothing clips through walls, the ball bounces off the real net and bleachers, shots hit what they appear to hit, and the camera stops
   going through scenery.* Very active (Dec 2026).
3. **postprocessing** (pmndrs, **Zlib licence**, three 0.168 to 0.188 so 0.175 and 0.182; the full build is about 120 KB sent, a chosen few effects
   less): bloom, colour grading, outline, anti-aliasing, tone mapping in one pass chain. *Player notices: lamps, explosions and magic actually glow,
   and every game gets the same warm trailer colour.* Zlib is as permissive as MIT but is not on the order's list: RJ's OK needed. Needs a LOW switch on phones.
4. **yuka** (MIT, 26 KB sent, no three.js needed so any version): steering, flocking, state machines, path following, perception. *Player notices:
   enemies and crowds that flank, avoid each other and give way instead of clumping and walking through each other.* Active (Dec 2026).
5. **three-simplecloth** (MIT, 4 KB sent, **three 0.182 only for now**, young: version 0.0.6, 70 stars, Feb 2026): cloth on a mesh. *Player notices: capes,
   flags, banners and nets that wave.* Cheapest way to get cloth into a game, but a one-man project: try it on Saltwater Slam first, where three 0.182 already
   loads. Close behind: **troika-three-text** (sharp 3D text for damage numbers and name tags, 29 KB, even r128), **camera-controls** (smooth camera with bounds,
   about 17 KB, even r128), **idb** (saves with versions, 2 KB), **fast-check** (random-input test finder, dev only).

## TAKE (adopt after RJ approves; one tool, one game, one commit as in the order)
| Tool | Area | Licence | Last push | Sent to phone | Works with our three? | Better than ours because |
|---|---|---|---|---|---|---|
| [cannon-es](https://github.com/pmndrs/cannon-es) | physics, ragdoll, boxes | MIT | 2024-01 (stable) | 59 KB | any | one tested engine instead of per-game ragdolls |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | collision, raycast | MIT | 2026-12 | 50 KB | 0.175, 0.182 (not r128) | exact shapes, fast; we use boxes and circles |
| [postprocessing](https://github.com/pmndrs/postprocessing) | bloom, grading, outline | Zlib (needs RJ OK) | 2026-12 | ~120 KB full | 0.175, 0.182 | we have no post effects at all |
| [yuka](https://github.com/Mugen87/yuka) | enemy AI, steering, FSM | MIT | 2026-12 | 26 KB | any | each game hand-writes chase logic |
| [three-simplecloth](https://github.com/bandinopla/three-simplecloth) | cloth | MIT | 2026-02 | 4 KB | 0.182 only | we have no cloth |
| [troika-three-text](https://github.com/protectwise/troika) | text in 3D | MIT | 2026-11 | 29 KB + a worker | any (0.125+) | ours is a canvas or bitmap font per game |
| [camera-controls](https://github.com/yomotsu/camera-controls) | cameras | MIT | 2026-10 | ~17 KB | any (0.126+) | damping, bounds, fit-to-box tested for years; 4 hand-written cameras today |
| [three-pathfinding](https://github.com/donmccurdy/three-pathfinding) | navmesh walking | MIT | 2026-10 | ~3 KB | any | needs a navmesh model per level |
| [idb](https://github.com/jakearchibald/idb) | saves | ISC | 2026-10 | 2 KB | any | bigger and versioned saves than localStorage |
| [matter-js](https://github.com/liabru/matter-js) | 2D physics | MIT | 2026-09 | 22 KB | any | for the 2D games (smaller than planck.js, 44 KB) |
| [easystarjs](https://github.com/prettymuchbryce/easystarjs) | 2D grid pathfinding | MIT | 2024-01 (stable) | 3 KB | any | grid games (arena, Bakudan) |
| [rot.js](https://github.com/ondras/rot.js) | mazes, dungeons, sight, A* | BSD-3 | 2024-11 | 19 KB | any | level generation we do not have |
| [fast-check](https://github.com/dubzzz/fast-check) | random-input tests (node only) | MIT | 2026-12 | none | n/a | finds the bugs a scripted test misses; fits the "random-play bug finder" on the brainstorm list |
| [lil-gui](https://github.com/georgealways/lil-gui), [stats.js](https://github.com/mrdoob/stats.js) | tuning panel, frame meter (dev only) | MIT | 2025-10, 2024-10 | 6 KB, 1 KB | any | the "frame-time meter" and live tuning from the brainstorm |
| [three-custom-shader-material](https://github.com/FarazzShaikh/THREE-CustomShaderMaterial) | extend any material with a shader | MIT | 2025-10 | small | 0.175, 0.182 | the clean way to build the material set (wet, toon, triplanar); I wrote this by hand with onBeforeCompile |

Already in use and fine: **Trystero** (MIT, online pairing, Suds and Saltwater Slam), **meshoptimizer** (decoder in the three addons), **glTF-Transform**
(MIT, our build tool). DecalGeometry and the glTF/KTX2 loaders come free inside three.js's own examples (MIT).

## LEARN FROM (good ideas or too heavy / too young / one catch; do not copy)
| Tool | Licence | What to learn | Why not adopt now |
|---|---|---|---|
| [three-bvh-csg](https://github.com/gkjohnson/three-bvh-csg) | MIT | cutting holes and splitting solid boxes cleanly: the answer to "block rocks that break where you hit" | needs three 0.179+, so only after the games move up from 0.175 (or on Saltwater Slam first); ~30 KB sent |
| [three-pinata](https://github.com/dgreenheck/three-pinata) | npm says MIT, **no LICENSE file in the repo** | Voronoi fracture of a mesh | the order says no licence on the repo = learn only; ask the author or RJ |
| [pixiv three-vrm springbone](https://github.com/pixiv/three-vrm) | MIT | spring bones: the standard trick for hair, tails and capes on a skinned model (6 KB) | needs hair bones in the model; Meshy/Tripo rigs have none |
| [closed-chain-ik-js](https://github.com/gkjohnson/closed-chain-ik-js) | Apache-2 | IK for feet on slopes and hands on things; the closest thing found to foot placement | version 0.0.3, three math dependencies, no foot-placement recipe; try on one rig |
| [THREE.IK](https://github.com/jsantell/THREE.IK) | MIT | a plain FABRIK solver | last touched 2023 |
| [three.quarks](https://github.com/Alchemist0823/three.quarks) | MIT | node-based particle editor and runtime | needs three 0.182+; our baked `vfx/` library already covers the need |
| [Jolt Physics for JS](https://github.com/jrouwe/JoltPhysics.js) | MIT | very fast physics, character controller, vehicles | 3 MB with its wasm: only for a physics-heavy game that loads it on demand |
| [N8AO](https://github.com/N8python/n8ao) | **CC0** | good soft shadows in corners (ambient occlusion) | about 290 KB and heavy on phones: desktop-only option |
| [three-csm](https://github.com/StrandedKitty/three-csm) | MIT | cascaded shadows for big outdoor scenes | last push 2023, phone-heavy |
| [three-stylized-water](https://github.com/norio/three-stylized-water) | MIT | a toon water shader (Saltwater Slam's sea is still cubes) | no npm package, 91 stars: read its shader, write ours |
| [recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js) | MIT | builds a navmesh from level geometry at run time | wasm; take three-pathfinding unless levels are generated |
| [netplayjs](https://github.com/rameshvarun/netplayjs) | ISC | rollback netcode: online fighters that feel instant | pulls in React and more; the idea fits because our sims are already seeded and deterministic |
| [PeerJS](https://github.com/peers/peerjs) | MIT | simple data channels | needs a broker server; Trystero needs none |
| [wavefunctioncollapse](https://github.com/kchapelier/wavefunctioncollapse) | MIT | make levels from a sample picture | nothing needs it yet; last push 2023 |
| [basis_universal](https://github.com/BinomialLLC/basis_universal) | Apache-2 | KTX2 textures that stay compressed on the GPU: less memory on phones | a build-step change, not a library; the `gltf-transform` we use can do it |
| [voxelize](https://github.com/voxelize/voxelize), [greedy-mesher](https://github.com/mikolalysenko/greedy-mesher) | MIT | chunked voxel meshes, merging cube faces | full engine is too big; greedy-mesher (19 KB repo, 2016) is the 100-line idea if breakable voxel terrain ever needs it |
| [planck.js](https://github.com/piqnt/planck.js) | MIT | a faithful Box2D port | 44 KB sent against matter-js's 22 KB for 2D |
| [lo-th/phy](https://github.com/lo-th/phy) | MIT | ready-made ragdoll and joint presets over several engines | large; read the ragdoll setups |
| [nipplejs](https://github.com/yoannmoinet/nipplejs) | MIT | the floating-stick edge cases | ours (image stick, lost-finger safety) already does this |
| [howler.js](https://github.com/goldfire/howler.js) | MIT | sound sprites, a fallback chain | `audio/sound.js` already has buses, 3D and takes |

## NO
| Tool | Why |
|---|---|
| [rapier.js](https://github.com/dimforge/rapier.js) | **archived** repo, and 4 MB with its wasm: too heavy for a phone's first load |
| [enable3d](https://github.com/enable3d/enable3d) | **LGPL**: not on the list |
| [ZzFX](https://github.com/KilledByAPixel/ZzFX), [Tone.js](https://github.com/Tonejs/Tone.js) | they make sound with oscillators: RJ's rule is recorded sound only |
| [resonance-audio](https://github.com/resonance-audio/resonance-audio-web-sdk) | **archived** 2022, and the browser's own HRTF panner does the job |
| [geckos.io](https://github.com/geckosio/geckos.io) | needs a Node server we do not have |
| [three-nebula](https://github.com/creativelifeform/three-nebula) | older API; `vfx/` covers it |
| [seedrandom](https://github.com/davidbau/seedrandom) | no LICENSE file in the repo, and we already ship a seeded random |
| anything with a "dino3d" / GPL licence in the discovery pass | not on the list |

## Gaps: asked for, no good permissive library found
- **Hair and rope physics for a skinned model**: spring bones (above) is the standard answer but needs bones in the models. A 30-line Verlet rope is not worth a library.
- **Ragdoll blending back to animation**: no library; build on cannon-es plus our `anim/` (the part that is hard is ours to write).
- **Foot placement**: closed-chain-ik-js is the nearest; nothing ready to drop in.
- **Triplanar and procedural textures**: write as a three-custom-shader-material shader (about 20 lines).
- **Weather, day/night, crowds that never pop in**: nothing worth adopting; the crowd in Saltwater Slam (one model drawn 100 times with a hue-turn shader) is a pattern worth putting in core.
- **Replays**: none found; our seeded, deterministic sims already give replay by re-running the inputs (and rollback netcode if wanted).

## Checks I did and did not do
Done: licences (the repo's own, plus npm's when GitHub shows none), last push, archived flag, three.js peer range from npm, download sizes from jsDelivr
headers. Not done: running any of it in a browser or on a phone; reading the code for quality beyond its descriptions; counting GitHub repos beyond one
search per area plus the candidates I already knew (some areas, like decals and water, returned only tiny projects). Star counts and "last push"
are the numbers on the day.

## 2026-12-24 addendum: clipping + missing tool types
three-mesh-bvh 0.10.1 (MIT, npm tarball, scripts not run): capsule collide-and-slide and a spring-arm camera give 0 clipping frames on a Don't Move style corridor where doing nothing gives 16 (body) and 367 (camera). Cost is real (capsule 24 us, ray 8 us here) so grid clamp stays for the player camera.
