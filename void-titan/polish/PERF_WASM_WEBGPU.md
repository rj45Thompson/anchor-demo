# Void Titan: would C++/WebAssembly or WebGPU make it faster? (2026-12-10)

RJ asked: *"Have another agent look at moving to c++ for more performance in webgpu."*

Branch `webgpu-perf` (worktree `D:/code/anchor-demo-webgpu`). Every number below was measured on this PC:
RTX 2080, Windows 11, headless Chromium through ANGLE/D3D11 (the WebGPU probe used the installed Chrome 158, see below).
The raw outputs are in `polish/perf/`. Where something was not measured, the text says so.

## Short answer

| Question | Measured answer | Recommendation |
|---|---|---|
| C++ to WebAssembly for the hot JS loops | Only the particle loop was worth a port. C++ makes it **3x** faster than it is today, but a plain-JS rewrite on the same flat arrays already gets **2x**. Per frame in a fight that is about 0.25 ms of fx update and 0.35 ms of fx draw work, in a 7.8-10.6 ms frame. The sim step (0.04-0.07 ms a tick on average) and gore (0.1 ms) are too small to bother with. | It is built and behind `?wasm`, and its output is bit-identical. Most of the win comes from the flat store, not from C++. Turning on the JS version (`?fxsoa`) by default would get that without a toolchain. Either way it is about 6% of the frame, not a step change. |
| three.js WebGPURenderer instead of WebGL2 | On the same frozen fight frame, the scene alone costs **4.7-5.6 ms CPU on WebGPU against 2.3-2.8 ms on WebGL2**. That is twice as slow, and that is with the 67-75 GLSL materials replaced by flat colour. The GPU is not the limit: the WebGPU timestamp puts the scene at 0.76 ms of GPU time. | **No.** It is slower in three 0.175, and the port would have to rewrite every custom shader, all 3 shader-patch sites and the whole post stack in TSL. |
| Where the frame actually goes | three.js CPU draw work: in the sampling profile, `three.module.js` and `three.core.js` together take 60% of main-thread time. Game JS (fx, view, sim, main, atmos, gore) takes about 11%. | Cut three.js per-object work: fewer draw calls and fewer matrix updates. Neither of those has been measured yet (see the end). |

## 1. Where a fight frame goes

Fight setup: the Champion against 3 CPU heroes (the local hero is switched to CPU), all unkillable, sampled after 6 s.
Desktop path at 1600x900, dpr 1. Tools: `polish/tools/perf_profile.py` (windows A, B and C below) and
`polish/tools/sim_bench.mjs` (sim, in node).

**A: inclusive CPU time per call, median of 300 frames** (performance.now has 0.1 ms resolution here). The two runs are two separate
fights, so their content differs.

| Subsystem | Baseline run 1 | Baseline run 2 |
|---|---|---|
| frame interval (rAF to rAF) | 8.8 ms (p90 12.2) | 10.6 ms (p90 15.3) |
| `view.render` total | 7.4 | 8.8 |
| of which `composer.render` (three.js CPU submit, all passes) | 5.5 | 6.4 |
| of which `fx.update` (particles) | 0.6 | 0.8 |
| of which `gore.frame` | 0.1 | 0.1 |
| draw calls per frame (summed over every `renderer.render` call: shadow map, god-ray occlusion, scene, post passes) | 308 (p90 545) | 297 (p90 552) |
| triangles per frame (same sum) | 180,548 | 152,104 |
| live particles | 448 | 451 |

**Sim, in node** (`sim_bench.mjs`, 3 runs, 3600 ticks each, same fight): `step()` + 3x `cpuInput()` averages **0.043-0.067 ms
per tick** (median 0.034-0.048, p99 0.30-0.53). `snapshot()` averages 0.043-0.062 ms. At 60 Hz against an 8.8 ms frame, that is about
0.5 ticks per drawn frame. The browser profile below puts `sim.js` at 1.4-1.6% of main-thread time.

**B: CPU sampling profile** (CDP, 100 us interval, about 4.2 s of fight). Self time as a share of main-thread wall time:

| File | Run 1 | Run 2 |
|---|---|---|
| three.module.js | 41.7% | 39.6% |
| three.core.js | 18.1% | 16.8% |
| (program): browser/GPU-process overhead | 15.8% | 19.7% |
| fx.js | 4.4% | 4.5% |
| view.js | 2.8% | 3.2% |
| WebGL calls in the top 16 (uniformMatrix4fv, bufferSubData, bindVertexArray, drawElements, texSubImage2D, uniform3f, bindBuffer) | 9.0% | 8.8% |
| sim.js | 1.6% | 1.4% |
| main.js | 1.2% | 1.4% |
| atmos.js | 0.6% | 0.7% |
| gore.js | 0.5% | 0.5% |

The top functions in run 1 are three.js `setProgram` 5.4%, `projectObject` 4.0%, `updateMatrixWorld` 3.6%, `renderBufferDirect` 3.5%,
`copyArray` 2.8% and `multiplyMatrices` 2.4%, then `fx.js update` at 2.4%.

**C: per post pass**, CPU and GPU together. `gl.finish()` runs before and after each pass, so the GPU work is serialised. Read this as which pass
costs most, not as frame time. Median of 150 frames:

| Pass | Run 1 | Run 2 |
|---|---|---|
| RenderPass (the scene) | 4.8 ms | 6.4 ms |
| UnrealBloomPass | 0.2 | 0.3 |
| OutputPass | 0.0 | 0.0 |
| god-ray composite (atmos.js ShaderPass) | 1.1 | 1.1 |
| grade ShaderPass | 0.0 | 0.0 |
| SMAAPass | 0.1 | 0.1 |
| whole composer | 6.2 | 7.7 |

GPU time on its own was not separated for WebGL; no timer query was used. For the same scene on WebGPU, timestamp queries give 0.76 ms of GPU
time (section 3). So this frame is CPU-bound, and the CPU time is three.js walking and drawing the scene.

## 2. C++ to WebAssembly: the particle loop

**Toolchain**: no emsdk, clang or zig was on PATH. Unity 6000.3.16f1's WebGL support ships Emscripten 3.1.39 with clang 17 and
wasm-ld (`D:/UnityEditor/6000.3.16f1/Editor/Data/PlaybackEngines/WebGLSupport/BuildTools/Emscripten`). `wasm/build.sh` uses that
copy with its own config and cache, so nothing was installed. Output: `wasm/fxkernel.wasm`, 10,753 bytes, standalone, no imports,
fixed 16 MB memory.

**What was ported**: the loop at the end of `fx.js update()`, per particle per frame. It covers age, gravity, movement (local-space layers
follow their effect), size over life, colour (start colour x layer tint x colour over life, with the sRGB to linear step, the event tint and the
hue-keeping cap) and the flipbook frame. Emission, effect timelines and special-move recipes stay in JS. The particles live in flat typed
arrays (`fxkernel.js`), not one object each. Both kernels write the instanced vertex data straight into one interleaved buffer per batch,
so three.js uploads it with one `bufferSubData` per batch instead of eight. In the WASM build that buffer is a view of WASM memory, so
nothing is copied between JS and WASM. Each frame costs one call into WASM, plus emission writing new particles into WASM memory from JS.
Both are inside the "update" numbers below and were not timed on their own.

**Three variants, same workload** (`polish/tools/fx_kernel_bench.py`). Each run spawns every fx.json effect round-robin from a seeded
random stream and attaches 6 moving looping effects. It times 600 frames after 120 warm-up frames, and reports ms per frame. The range covers 5 runs,
and `polish/perf/fx_kernel_bench.json` holds the last one.

| Load | Variant | `fx.step` (emit + loop + vertex data) | fx draw CPU (`renderer.render` of the fx scene, includes the upload) |
|---|---|---|---|
| fight-like, 360 live | as shipped (objects) | 0.355-0.416 ms | 0.692-0.760 ms |
| | flat arrays, JS (`?fxsoa`) | 0.177-0.203 | 0.325-0.367 |
| | flat arrays, C++ WASM (`?wasm`) | **0.122-0.156** | 0.315-0.416 |
| at the cap, 1362 live | as shipped | 1.607-1.892 | 1.489-1.754 |
| | flat arrays, JS | 0.705-0.878 | 0.602-0.769 |
| | flat arrays, C++ WASM | **0.525-0.620** | 0.623-0.782 |

**Equivalence**: the shipped path and each flat variant run 300 frames from the same seed. All 1,078 instances in 95 batches
match exactly: instance counts are equal and the max abs difference of the vertex data is **0**. `--selftest` gives the variants a different seed,
and the check refuses them (19 count mismatches), so it can fail. In the real game, `?wasm` and `?wasm&shadercheck` played a fight with no
page errors and 542-1382 live particles (`polish/perf/wasm_fight.jpg`).

**In the real fight** (perf_profile, one run each, different fight content each time): `fx.update` median was 0.6-0.8 ms as shipped,
0.3 ms with `?fxsoa` and 0.3 ms with `?wasm`. The frame medians (8.8 and 10.6 shipped, 8.3 fxsoa, 7.8 wasm) moved with draw calls
(297-308 shipped, 205 and 224 in the variant runs), so they do **not** measure the kernel.

**Reading**: the flat store, in plain JS, is worth about 0.55 ms a frame at fight load (0.2 of update and 0.35 of fx draw/upload). C++
adds another 0.05-0.07 ms at fight load and 0.15-0.3 ms at the particle cap. That is the honest size of "move to C++" for this game.

## 3. WebGPURenderer on the same frame

`polish/tools/webgpu_probe.py` freezes the fight: sim paused, effect time 0, and the game's own draw switched off. Then it draws the same
scene graph with each renderer, scene only with no post stack: 40 warm-up and 200 timed frames, medians. Playwright's headless shell could
not create a WebGPU device (`requestDevice` failed with "DynamicLib.Open: dxil.dll Windows Error: 87"), so this probe runs in the installed
Chrome 158, headless, for both renderers.

| Renderer | CPU per `render()` | CPU + wait for GPU | GPU (timestamp query) |
|---|---|---|---|
| WebGLRenderer (the game's) | run 1: 2.3 ms (p90 3.2) / run 2: 2.8 (p90 4.4) | 2.3 / 2.9 (`gl.finish`) | not measured |
| WebGPURenderer, WebGPU backend | run 1: **4.7** (p90 6.4) / run 2: **5.6** (p90 7.5) | 10.3 / 11.2 (`onSubmittedWorkDone`, includes its latency) | run 2: 0.76 ms (p90 1.57) |
| WebGPURenderer, its WebGL2 backend (`forceWebGL`) | run 2: 3.5 (p90 4.7) | 3.6 | not available |

WebGL drew 162-168 calls and 131-158k triangles per frame. WebGPU's `renderer.info` did not report per-frame draw counts here, so its
count is **not** compared. The WebGL2-backend row shows that most of the extra cost is three.js's node renderer itself (3.5 ms on the same
WebGL2 API), and the WebGPU API path adds more on top. This is three **0.175**, the version the game ships. Newer three releases were not
tested.

The comparison favours WebGPU, if anything: its 67-75 GLSL `ShaderMaterial`s were replaced by a flat `MeshBasicNodeMaterial`
(magenta in `polish/perf/webgpu_probe_webgpu.jpg`), which is cheaper than the real shaders.

**What breaks on WebGPU, read from the code and from three.webgpu.js 0.175:**

| What | Where | Why it breaks |
|---|---|---|
| 6 GLSL `ShaderMaterial` definitions (67-75 objects in the two probed frames) | fx.js:75 (particles), fx.js:179 (beams), gore.js:126 (splats), view.js:118 (sky), atmos.js:53 (god-ray blur), projector.js:42 | three.webgpu.js:45045 rejects them: `NodeMaterial: Material "ShaderMaterial" is not compatible`. Each must be rewritten in TSL. |
| 3 `onBeforeCompile` shader patches (5 materials in the frame) | view.js:103 `voidClip` (boss cut below y=-8.5), gore.js:60 (wound mask, chained onto voidClip), projector.js:52 | three.webgpu.js has no reference to `onBeforeCompile`, so the patch is silently skipped. It must become node code (`positionNode`/`colorNode`/discard). |
| The post stack: EffectComposer, RenderPass, UnrealBloomPass, OutputPass, 2 ShaderPasses (grade, god rays), SMAAPass | view.js:35-40, atmos.js:55 | WebGL-only addons. They would have to become `PostProcessing` with TSL `bloom()`/`smaa()` plus custom grade and god-ray nodes. |
| Shader-ready gate and warm-up | view.js:267-288 (`props.get(x).currentProgram.isReady()`, `renderer.info.programs`, `compileAsync` into `composer.readBuffer`) | Reads WebGLRenderer program internals. |
| God-ray occlusion pass | atmos.js:50-78 (`WebGLRenderTarget`, `overrideMaterial`, `readRenderTargetPixels`) | Its blur is GLSL. The rest needs WebGPU `RenderTarget` equivalents. |
| Hero portraits | view.js:672 (a second `WebGLRenderer`) | A second renderer and device. |
| Environment map | view.js:42 (WebGL `PMREMGenerator`) | A WebGL render-target texture cannot be shared, so it has to be rebuilt with WebGPU's PMREMGenerator (the probe did that). |

Porting cost: 6 shader materials, 3 patch sites, the post stack and the shader gate. That is every visual system the polish loop has tuned,
and each would need a parity check. I have not put hours on it; that would be a guess. The measurement says the result would run slower.

## 4. Recommendation and cost

1. **Do not move to WebGPU** on three 0.175. It doubles the scene's CPU cost on this machine, and the port is a rewrite of every custom shader
   and post pass.
2. **C++/WASM: built and verified, but the gain is small.** `?wasm` is in, it is bit-identical, and it costs 10.7 KB plus an optional build step
   through Unity's Emscripten. Most of its win comes from the flat store, which `?fxsoa` gets in plain JS. If one of them becomes the default,
   `?fxsoa` is the cheaper one to own: no toolchain and one language. Switching it on is a one-line change in view.js and is RJ's call; the
   default path is unchanged here. The cost of keeping C++: `fxkernel.cpp` and `fxkernel.js` must stay the same maths, and
   `fx_kernel_bench.py` (exit 1 on any difference) is the guard for that.
3. **Do not port the sim or gore.** Sim is 0.04-0.07 ms a tick and gore 0.1 ms a frame.
4. **Where a real win is likely, NOT measured yet**: three.js per-object CPU. Ideas are fewer draw calls (the summed 297-308 includes
   shadow and occlusion passes, which redraw the scene), `matrixAutoUpdate = false` on static arena meshes (`updateMatrixWorld` plus
   `multiplyMatrices` is about 6%), and fewer shadow casters. Each needs its own before and after with `perf_profile.py`.

## Also found (not changed)

`fx.js update()` line 113 (on main) ends `// swap-remove: splice shifted the whole array per dead particlep.I.n++;`. The `p.I.n++` sits
inside the comment, so it never runs, and `lint.test.mjs` does not catch it (its pattern does not match `p.I.n++;`). The effect today:
`I.n` is always 0, so an effect instance leaves `insts` as soon as it stops emitting, even while its particles live. Those particles still
draw through their own reference. The kernel path keeps that exact behaviour, so the outputs stay identical. Restoring the statement would
change behaviour, so that is for the owner of fx.js to decide.

## Files

- `wasm/fxkernel.cpp`, `wasm/build.sh`, `wasm/fxkernel.wasm`: the C++ kernel, its build and the binary
- `fxkernel.js`: flat store, WASM loader, JS twin
- `fx.js`: `kernel` option (null = unchanged path). `view.js`: `?wasm` / `?fxsoa`
- `polish/tools/perf_profile.py`, `sim_bench.mjs`, `fx_kernel_bench.py` (`--selftest`), `webgpu_probe.py`
- `polish/perf/`: the outputs quoted above
