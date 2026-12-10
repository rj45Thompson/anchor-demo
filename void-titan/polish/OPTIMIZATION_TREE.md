# R9.2 optimisation tree: where a Void Titan fight frame goes, and the cheapest way down (2026-12-10)

RJ: *"every requirement has a requirements chain ... all the way up and down, every possible solution ... find the most optimized path"*, then
*"take that down a level further into the actual shader code ... multiple different solutions for the same problem ... I'm sure there's prior art"*.
Data form: `polish/opt_tree.json` (goal graph, nodes with numbers, 20 solutions, 7 obstacles). Front and order: `py void-titan/polish/tools/tree_pareto.py`.
Every number says where it came from: **M** measured here with the named tool, **D** derived from measured numbers (arithmetic shown), **E** estimate (basis given).
Machine: RTX 2080, Windows 11, headless Chromium on ANGLE/D3D11, 1600x900 dpr 1, Champion against 3 CPU heroes. Not a phone.

## Prior art this follows

| Method | Source | Used here for |
|---|---|---|
| KAOS goal models, AND/OR refinement | A. van Lamsweerde, *Goal-Oriented Requirements Engineering: A Guided Tour*, RE 2001 (book: *Requirements Engineering*, 2009) | the goal graph from "players stay" down to draw calls: AND = all needed, OR = alternative ways |
| i* strategic dependency / rationale models | E. Yu, *Towards Modelling and Reasoning Support for Early-Phase Requirements Engineering*, RE 1997 | solutions as means-ends links, contributions to soft goals ("look stays") |
| Obstacle analysis | A. van Lamsweerde and E. Letier, *Handling Obstacles in Goal-Oriented Requirements Engineering*, IEEE TSE 2000 | the obstacle list: what blocks or interacts with each node, each with its own solutions |
| Top-Down Microarchitecture Analysis | A. Yasin, *A Top-Down Method for Performance Analysis and Counters Architecture*, ISPASS 2014 (Intel) | split the frame top-down into the bucket that is binding (CPU submit, not GPU) before looking inside any bucket |
| GPU frame analysis by what-if experiments | Intel GPA Frame Analyzer, Microsoft PIX, RenderDoc (per-draw timing, "disable this group and re-measure") | per-draw and per-group timing, group knock-outs, per-pass GPU timer queries |
| Morphological analysis | F. Zwicky, *Discovery, Invention, Research through the Morphological Approach*, 1969 | every node lists all candidate solutions as a row of one box, not the first idea |
| Pareto front | V. Pareto, *Cours d'economie politique*, 1896 | choosing among solutions on four axes without inventing a single score |

## 1. The goal graph (up the chain)

```
G0  Players stay: smooth play on mid phones and laptops, the online sim stays in step                      [AND]
 |-- G1  R9.2 fight frames stay cheap                                                                    [AND]
 |     |-- N.cpu  cut main-thread CPU per frame     (the binding bucket: GPU is 1.6 ms, CPU 7.2 ms)      [AND]
 |     |     |-- N.submit  three.js submission 5.1 ms  [AND] main 5.12 | shadow 0.62 | god-ray occlusion 0.72 | post ~1.2 | matrix walk 0.41
 |     |     `-- N.js      game JS 2.1 ms             (fx.update 0.76 = h-perf lane, gore 0.09, rest 1.26)
 |     `-- N.gpu    GPU per frame (1.6 ms here; the limit on phones)
 |-- G2  R9.3 resolution steps down on slow machines   [OR with N.gpu: fewer pixels is one way to cut GPU]
 `-- G3  CONSTRAINT: the look stays; no glow except burning/supers; never toggle light visibility or castShadow mid-game
```

Target numbers: 60 fps is 16.7 ms. This PC's fight frame is 8.8 ms between frames, `view.render` 7.2 (**M** `tree_probe.py` window A and
`PERF_WASM_WEBGPU.md`). A mid phone's single-thread speed is roughly 3-5x slower (**E**: typical mobile-to-desktop ratio; `phone_fps.py` was not re-run here),
so submission-bound CPU of 7.2 ms becomes about 22-37 ms there: that is why the CPU bucket, not the GPU, is the target. Online play is unaffected by
anything in `view.js` (the sim runs from `sim.js`); every step below is render-side, so "risk to online" is 0 except the hand-built renderer.

## 2. Down the chain: the frame, measured

One live fight, instrumented window (`tree_probe.py` window G wraps `renderBufferDirect` with a 5 us timer; COOP/COEP headers on the test server give
`performance.now()` 5 us resolution, printed as `timer_isolated_res_ms`). Per frame, before any change in this branch:

| Bucket | draws | CPU ms | what is in it (M) |
|---|---|---|---|
| main scene pass | 213 | 5.12 | draw calls themselves 2.73, shadow map 0.62, matrix walk 0.41, the remaining 1.36 = traversal, sorting, light state, uniforms (D) |
| shadow map | 33 | 0.62 | characters 21 draws, platforms 12; the spot's shadow has `autoUpdate=false` already |
| god-ray occlusion | 53/render, 0.5 renders/frame | 0.72 (1.4 per render) | it re-draws the scene with an override material: stage set 53, arena 31, platforms 20, characters 13, boss 1 |
| bloom | 13 | 0.33 | strength is 0 in a fight except supers, novas, holes, burns |
| god-ray composite / grade / SMAA / output | ~8 | 0.2 / 0.06 / 0.08 / 0.03 | |
| game JS outside three.js | - | 2.1 | fx.update 0.76, gore 0.09, other 1.26 |

Inside the main pass, by object group (draws per frame, CPU ms in the draw call, microseconds per draw; **M** window G):

| Group | draws | ms | us/draw |
|---|---|---|---|
| arena set (deck, rail, posts, caps, pylons, supports) | 35.2 | 0.625 | 17.7 |
| characters (heroes, minions) | 23.7 | 0.444 | 18.8 |
| stage deco (background silhouettes) | 54.3 | 0.431 | 7.9 |
| platforms | 20.1 | 0.300 | 14.9 |
| fx batches, beams, splats (ShaderMaterial; `fx.js`, not touched) | 25.6 | 0.286 | 11.1 |
| hero/mob markers, misc basic meshes | 15.6 | 0.193 | 12.4 |
| view particles + debris (instanced) | 3.0 | 0.190 | 62.9 |
| boss (skinned) | 3.0 | 0.139 | 46.1 |
| sprites (text, nebula) | 10.1 | 0.093 | 9.3 |

Two facts decide the order. A Standard-material draw costs 17.7 us against 7.9 us for a Basic one (13 point lights of uniforms), and a static prop
is drawn up to three times (main, shadow if it casts, occlusion every second frame). HUD is DOM, not in these buckets.

### Knock-out experiments are NOT trusted

Hiding one group at a time and re-measuring (`tree_knockout.sh`, results in `polish/out/tree/ko*_summary.txt`) gave swings of 0.5 ms for a one-draw group
(stars) because the frozen fight's particle state differs per run. They are listed in the out folder but not used. Only same-state A/B (section 5) is.

## 3. Down to the shader and GPU level

`tree_shaders.py` reads back the final GLSL of every linked program (`gl.getShaderSource`) and times each composer pass with
`EXT_disjoint_timer_query_webgl2`. Counts of text lines, texture fetches and lights are **M**. ALU instruction counts are **not** measured (ANGLE hides the
driver ISA); lines and fetches are proxies, labelled as such.

| Program family | programs | fragment lines | texture fetches | lights per fragment | used per frame (M) |
|---|---|---|---|---|---|
| MeshStandardMaterial (deck, platforms, posts, hero parts, boss) | 8 | 1949-1965 | 35-37 | 13 point + 3 directional + 3 spot, PCF-soft shadows (2 shadowed), env map | ~16 draws |
| MeshLambertMaterial (gore chunks) | 1 | 1197 | 16 | same light set | 1 |
| MeshBasicMaterial (stage set, trims, glows) | 8 | 452-454 | 6 | none | ~40 |
| MeshDepthMaterial (shadow map) | 2 | 390-391 | 2 | none | ~9 |
| SpriteMaterial | 1 | 334 | 2 | none | 10 |
| ShaderMaterial (sky, fx batches, post, god-ray blur) | 21 | 54-189 | 0-10 | none | ~54 (post passes included) |

GPU time per pass, median of 200 frames (**M** timer queries): RenderPass **0.90 ms** (p90 1.6), SMAA **0.26** (p90 0.79), bloom 0.15 when it runs, god-ray composite
0.15, the two grade passes 0.05 and 0.07, output 0.05. Sum ~1.6 ms. On this card the frame is CPU-bound by 4x. **A phone GPU is 10-30x slower (E)**, which is when the
following drivers bite:

- **Per-pixel light cost.** Every Standard fragment evaluates 19 lights and PCF-soft shadow taps. The deck alone covers about 43% of the screen (**M** coverage, `overdraw_coverage` in `shaders.json`; sky and mist planes are in the same figure, so read it as an upper bound). Solutions L1 (fewer point lights), L2 (Lambert for deck and platforms), L3 (PCF instead of PCF-soft).
- **Overdraw by additive layers.** Three nebula sprites plus the fx ShaderMaterial batches are full-quad blends; coverage per group is measured, **layer count is not** (WebGL2 has no sample-count query and overriding fx instanced shaders would change them). Solution V1 (bake nebulae into the sky texture).
- **Resolution per pass.** Bloom runs at half resolution (`bloom.resolution = w/2,h/2`), occlusion at its own small target; the scene, SMAA and grade run at full resolution. R9.3 steps all of them down together.
- **Blend-heavy transparent layers.** Bloom, the god-ray composite and SMAA are 3+1+3 full-screen draws every frame on a CPU-bound frame; D4 removes bloom's thirteen draws whenever its strength is 0.

## 4. Every solution, all four numbers, and the obstacles

Columns: ms = CPU ms per frame saved at fight load (basis letter in `opt_tree.json`), h = hours, look 0-3 (0 = pixel-identical), online 0-3.

| id | node | solution | ms | h | look | online | status |
|---|---|---|---|---|---|---|---|
| D1 | main | merge the stage set's flat boxes into one mesh per look | 0.70 D | 2 | 0 | 0 | **done** |
| D2 | main | merge arena rail/posts/caps/supports, one shared glow material | 0.35 D | 1.5 | 0 | 0 | **done** |
| D2b | main | platform glow edges merged (one mesh per platform set; edges are not part of the fade); each slab keeps its own side/face/top materials, faces drawn as 3 groups not 6 | 0.20 D | 1.5 | 0 | 0 | **done** |
| D3 | walk | scene root stops forcing matrices; statics `matrixAutoUpdate=false` | 0.20 E | 1 | 0 | 0 | **done** |
| D4 | post | skip bloom while strength < 0.001 | 0.15 E | 0.7 | 0 | 0 | **done** |
| M1 | walk | detach hidden stage/platform sets and hidden pooled fx meshes | 0.10 E | 2 | 0 | 0 | open (keep warm-up, R9.1) |
| O3 | post | fold god-ray composite into grade/output | 0.08 E | 3 | 0 | 0 | open |
| S4 | shadow | hero parts merged: a hero is 1-3 draws, not ~8 | 0.50 E | 14 | 0 | 0 | open, risk to destructible heroes (`gore.js` wounds are per material) |
| O1 | occl | god-ray occlusion every 4th frame | 0.36 D | 1 | 2 | 0 | design call |
| S1 | shadow | shadow map every 2nd frame (`autoUpdate`, never `castShadow`) | 0.31 D | 2 | 1 | 0 | design call |
| S2 | shadow | weapons and small parts stop casting | 0.16 E | 1 | 2 | 0 | design call |
| O2 | occl | occlusion draws a proxy list only | 0.15 E | 3 | 1 | 0 | design call |
| L1 | gpu | bake rim/fill lights, keep a small flash pool | 0.20 E (GPU more) | 8 | 3 | 0 | design call |
| L2 | gpu | Lambert for deck/platforms/posts | 0.10 E (GPU more) | 3 | 2 | 0 | design call |
| P1 | post | SMAA -> FXAA | 0.05 E (GPU more) | 1 | 2 | 0 | design call |
| V1 | gpu | nebula sprites baked into the sky | 0.03 E (GPU more) | 3 | 1 | 0 | design call |
| S3, L3, P2 | gpu | shadow 1024, PCF, bloom quarter-res | 0 CPU (GPU only) | 0.3-1 | 1-2 | 0 | design call |
| W1 | submit | hand-built batched renderer (C++/WASM + WebGPU bundles) | 1.5 E | 250 | 3 | 1 | not recommended |
| W2 | submit | three WebGPURenderer | -3.0 M | 60 | 3 | 0 | rejected by measurement (PERF_WASM_WEBGPU.md) |

**W1, estimated from per-draw cost, not built.** ~14 us all-in per draw call today (**D**: section 5 removed 105 calls and 1.49 ms). A bundled draw on WebGPU
costs of the order of 5 us (**E**, no measurement here). At 85-190 calls that is 1.0-2.0 ms, 250 hours of work, and a rewrite of 14 shader materials, the
post stack and the shader gate. Three steps in this tree already took 1.5 ms for 6 hours.

### Obstacles (both directions)

| id | between | the problem | solutions |
|---|---|---|---|
| X1 | main, shadow, occlusion | a prop is drawn up to 3 times (main, shadow if it casts, occlusion at half rate): merging a static prop pays 1 to 2.5x | D1 D2 D2b O2 M1 |
| X2 | draw calls, programs, lights | 53 programs; each Standard draw uploads 13 point lights (17.7 vs 7.9 us) | D2 L1 L2 |
| X3 | overdraw, particles, screen blood, bloom | bloom only on supers now; nebulae ~43% additive coverage; fx full-quad blends | D4 P2 V1, fx flat arrays (h-perf lane) |
| X4 | shadows, the look | S1 S2 S3 L3 are visible; `castShadow` must not toggle | S1 S2 S4 |
| X5 | hidden sets, R9.1 stalls | detaching hidden sets must keep their shader warm-up | M1 |
| X6 | D1, culling | a merged stage set cannot be culled per piece (1 draw beats 54) | accepted |
| X7 | D2, stage colours | merging by material value broke the void stage once (found by the look check): two trim colours equal on one stage, different on the next. The key now includes `trimMats` identity | fixed |

Also found: `matrixWorldAutoUpdate=false` on a group, which `view.js` set on hidden stage sets, **does nothing** in three 0.175: only the group's own matrix is skipped and
the scene root's forced update still walks every child (read from `three.core.js` `updateMatrixWorld`). Removed in effect by D3.

## 5. Implemented: what was measured, before and after

Same fight, same tool, 5 interleaved runs per side, medians (`tree_ab.sh`; `?nomerge` is the before switch, `?nomerge=faces,arena,deco,plat,freeze,root,bloom` toggles each part).
Live fights differ so much run to run (particle count 100-1000, draw calls 126-578) that they hide a 1 ms change; the first run (s1, live) shows it:
composer 4.95 -> 4.99 ms, calls 298 -> 238, which is **not** a measurement of the change, only proof of the noise. The controlled runs freeze the sim, silence fx
(`fx.update` replaced by a no-op) and hide fx and particle batches in both arms:

| Run | arm | composer.render ms (5 runs, median) | view.render ms | draw calls |
|---|---|---|---|---|
| s4 all steps vs `?nomerge` | before | 3.64 (3.45-3.86) | 4.47 | 190 (168-298) |
| | after | **2.15** (1.95-2.50) | 2.80 | **85** (66-88) |
| s3 merges+faces+freeze (no bloom skip) | before | 3.96 (3.66-4.34) | 4.85 | 206 |
| | after | 2.45 (2.31-2.62; one run 4.54 where fx hiding failed) | 3.30 | 98 |
| s5 bloom skip alone | before/after | within noise: after 2.47 at 86 calls (the one run with fx hidden), before 2.36-2.52 at 80-83 calls | | |

So steps D1-D4 together: **composer.render -1.49 ms (-41%), view.render -1.67 ms, 105 fewer draw calls (190 -> 85), 87 fewer scene objects** (691 -> 604 total, drawables
379 -> 298) in a quiet frozen fight. In a live fight the same steps remove the same objects and draws (the stage set, arena and platform meshes do not depend on the
fight), so the saving carries over but the live medians cannot confirm the figure; the doc does not claim one. The bloom skip's CPU part is below the noise; its GPU part
(0.15 ms median on this card, more on a phone) is measured only as the pass's own time.

Look check, three ways, all in `polish/out/` (PNGs read):
- **Same page, same frame, before/after the merges** (`tree_look_samepage.py`, 7 stages x 3 cameras): **89 pixels above 3/255 out of 19.4 million** (at most 9 in any one image, cause not traced); `polish/out/same/before_after.png` read side by side: no visible change.
- **Bloom skip** (`tree_bloom_check.py`, strength 0, pass on vs off, 21 frames): **0 differing pixels**.
- Cross-page builds (`tree_look.py`, seeded Math.random): differ at 0.1-2% of pixels at low amplitude for the freeze/root change, and heavily for the merges. The merge difference is a harness artefact, not the code: three's `generateUUID` consumes `Math.random`, so building extra geometry shifts the seeded stream and every later random texture (mist, deck lightning) differs. Same-page A/B is the authority. The freeze/root difference was not separately proven pixel-exact in a same-page test: **open item**.

### 5b. Rebased onto main's platform fade (2026-12-10, branch h-tree2)

main made each platform slab its own transparent side/face/top materials (`fadePlats`: opacity .22 while a hero stands under it). D2b is kept in a form that does not touch the fade: the slab keeps its three own materials and `mergeFaces` only reorders the index groups (side x4 / top / face = 3 draws instead of 6, per slab); the glow edges (not faded, as on main) share `platGlow` and `mergeStatic` makes them ONE mesh per platform set. Slabs themselves are never merged (array material).
Same method as section 5 (frozen sim, fx silenced, fx/particles/gore hidden, 5 interleaved runs, medians; before = `?nomerge`, which is main's draw path): composer.render **4.20 -> 3.02 ms**, view.render 5.35 -> 4.17 ms, draw calls **254 -> 69** (runs `polish/out/tree/m1_*`). Same-page look diff (`tree_look_samepage.py`, 7 stages x 3 cameras): 13 pixels above 3/255 of 19.4 million, max 8. Fade check (`tree_fade_check.py`): hero under the left slab -> that slab's materials read opacity 0.22, the other 1.0, and the reverse when the hero moves; frame read, slab see-through with the hero visible through it.

## 6. The path (Pareto front, then ms per hour)

Front over (ms up, hours down, look risk down, online risk down), computed by `tree_pareto.py`: **D1, D2, D3, D4, O1, W1**. The others are dominated on all four
by one of those, but savings add, so a dominated step is still worth taking when its look risk is 0 (D2b, M1, O3) or RJ accepts its trade (S1).

| Step | what | trades | view.render after (D = predicted from the table) |
|---|---|---|---|
| start | measured live fight | | 7.2 |
| 1-4 | **D1 D2 D2b D3 D4, done** | nothing visible (checked) | ~5.7 (D: -1.49 measured in the frozen fight) |
| 5 | M1 detach hidden sets (look-neutral, 2 h) | must keep the R9.1 warm-up | ~5.6 |
| 6 | O3 fold god-ray composite into output (3 h) | nothing | ~5.5 |
| 7 | **O1 occlusion every 4th frame (1 h)** | rays lag 4 frames: front item, needs RJ | ~5.1 |
| 8 | S1 shadows every 2nd frame (2 h) | shadows lag 1 frame | ~4.8 |
| 9 | S4 hero parts merged (14 h, look 0) | touches destructible-hero code | ~4.3 |
| phones | L2, L3, L1, P1 | each changes how surfaces or edges look: GPU numbers need `phone_fps.py` on a real phone | not predicted |
| never | W1, W2 | | |

I stopped at step 4 because steps 5 and 6 are open work, not design calls, but each needs its own measurement and the shader gate checked, and every step from 7 on changes the look.

## 7. Files

`view.js` (D1-D4: `mergeFaces`, `mergeStatic`, `freezeStatic`, `?nomerge`, `showcase.tree`), `polish/opt_tree.json`, tools `tree_probe.py`, `tree_shaders.py`,
`tree_ab.sh`, `tree_knockout.sh`, `tree_look.py`, `tree_look_diff.py`, `tree_look_samepage.py`, `tree_bloom_check.py`, `tree_pareto.py`, `tree_find.py`, `tree_fade_check.py`, `perf_profile.py` (copied), outputs in `polish/out/tree/` and `polish/out/same/`.
