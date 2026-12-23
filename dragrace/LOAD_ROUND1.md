# Drag Race load, round one (12-23): what was measured, what changed

Goal from the lobby: ready to race in under 10 s on a 9 Mbit/s line with a 4x slower CPU. Measured first, then changed.

## How it is measured
`CDP Network.emulateNetworkConditions` (9 Mbit/s down and up, 40 ms) and `Emulation.setCPUThrottlingRate` 4, headless Chrome with the real GPU
(d3d11), phone 844x390, cache off, `?perf` marks. Ready = `body.inrun` (the staged picture, START pressable). A static server that gzips text types
only, like GitHub Pages (.bin / .glb / .webp go as they are). Run inside a GPU turn (`turn.mjs run gpu`). Other sessions load the same PC, so a
run moves by 10-20 %: compare runs of the same session, use more than one.

## Numbers (phone 844x390, 9 Mbit/s, CPU x4, real GPU, cache off; the PC was shared, so runs move by 10-30 %: read the pairs)
| | before (origin/main 4f2961b7) | after |
|---|---|---|
| ready (page seconds, end of the strip's warm-up / the page's own INRUN mark) | 45.1, 47.1, 67.1 | 24.5, 27.1, 27.6, 35.8 |
| bytes on the wire at ready | 13.7 MB (9.4 MB of it the circuit) | 4.05-4.27 MB |
| requests | 172-184 | 152-165 |
| ready, no throttle, loopback, same phone size | 6.7 s | 4.2-5.0 s |
Pairs taken minutes apart in one turn: 24.5 vs 45.1, and 35.8 / 27.6 vs 67.1 (busy PC). About 0.5-0.6 of the old time. NOT under 10 s: at x4 the page is
CPU-bound, about 24 s of main-thread work (page seconds, run n1): boot to the module body 5.2, sky + probe 3.8, strip build 3.0, car body 1.1, the player's
vehicle + three sims 3.6 (best 1.1, house 0.7, rival 1.2, settle 0.3), HUD 0.3, warm-up of what the staged picture shows 7.0. The next cuts, not done: the sims in
a worker (about 3.3 s), the scenery's build after START (about 1.4 s), a cheaper first warm step (2 s). Under 10 s needs about 60 % of that work gone or moved
to another thread.
After INRUN the late pieces (crowd, hills and groves, far models) take about 1.7 s unthrottled and about 10 s at x4; START waits for them at most 3 s, and
the late steps pause while a run is on (a step is a hitch on a slow phone) and go on at its end.

Physics (the proof the lobby asked for): the strip's run does not read any file that changed (flatStrip: z = 0, the road's grip), the sim and car files are
untouched; the house bot's run through the page gives the same marks before and after, unthrottled: 60 ft 2.075 s, 1/8 mile 8.200 s, 1/4 mile 12.667 s (both
trees, 0.000 s apart); node: `strip_times.test.mjs`, both cars stock and fully upgraded, 60 ft / 1/8 / 1/4 / 0-100 all 0.0000 s from the values recorded on
origin/main. Height along the lanes: z = 0 in both (drag.js flatStrip), not read from ground_height.bin.

## What was found
- The strip drives on `drag.js flatStrip` (a plane at z = 0) and draws its own planes. The circuit (ground heights, ground normals, ground holes, collision,
  track.glb, gates, minimap, dressing models) is built under it and then HIDDEN (`setDragScene`). `world` (collision.bin + ground) is read only by the
  circuit's physics step. So ?drag=only paid for 9.1 MB and about 20 s of CPU (at 4x) it never used. The lobby's two ideas (normals from the heights,
  a collision.bin cut to the corridor) would have shrunk files the strip does not need at all; the files are not changed, the strip does not load them.
- At 4x the page is CPU-bound, not network-bound: the whole strip is 4.3 MB, all of it down in about 4 s once it is asked for early.

## What changed (houseofcars/app.js, houseofcars/index.html; the circuit and the old lot pages are untouched)
1. `buildTrack(stripOnly)` / `prepareTrack`: with ?drag=only only the sky, sun, haze and skid pool are built; no ground bins, no track.glb, no collision,
   no minimap, no gate points, no racing line, no dressing models. (`window.HOC.track` keeps the same fields; the parts setDragScene switches are empty groups.)
2. Preload hints for the strip's own models (two cars, start lights, gantry, pole, two trees) in index.html, so they are asked for with the page's scripts.
3. Early START: the warm-up is split (`warmSplit`). The pieces the staged picture shows are built behind the loading screen exactly as before; then the
   page opens (START pressable) and the late pieces (the crowd and its figures, the hills and groves, the far gantry, poles, trees and boards) are built
   one step a frame inside the page's own frame loop, each drawn once the GPU has its pipelines. START then waits for them: the tree starts when they
   are built, at the latest 3 s after START (`armDrag`, armHold/armGo). Marks: `INRUN`, `warmed strip late`.
4. No showroom probe (`studioEnvironment`) in ?drag=only.
5. `strip_times.test.mjs` (+ `strip_times.golden.json`): 60 ft / 1/8 / 1/4 / 0-100 of both strip cars, stock and fully upgraded, against the values recorded on
   origin/main 4f2961b7, within 0.005 s. `no_circuit_data.browser.mjs`: the strip requests none of the circuit's data and loads under 6 MB.

## Traps
- A port another session already uses: my server failed to start and the browser test read ANOTHER tree (an old one that still loaded the real-make models).
  Take a free port (listen on 0) and print it.
- Polling `body.inrun` from outside is late by up to a second while late warm steps run (each step blocks the main thread at 4x). Read the page's own `INRUN` mark.
- `meshopt` repack of strip cars (HANDOVER trap) not touched.

## Round 1.5 (12-23): where the seconds go, and the first cut
CPU profile of the pushed strip, 9 Mbit/s + CPU x4, phone 844x390, page seconds by phase (a busy PC: this run reached INRUN at 27.2 s). Milliseconds of main-thread
time by kind (Chrome profiler, 1 ms samples; "native" = parse, compile, layout, GPU calls the profiler cannot name; "idle" = waiting, i.e. the network):
| phase | s | what the time was |
|---|---|---|
| boot: download, parse, init | 4.9 | native parse/compile 2.7, waiting for the network 1.7, other scripts 0.6, three init 0.3 |
| sky + the paint's light probe | 4.5 | three shader/node build 2.8, three render/PMREM 1.9 |
| strip build | 3.6 | scenery, crowd, batching, canvases 3.3 |
| car body + files | 0.9 | |
| the player's best + house run, the rival's house run | 3.8 | physics 3.6 (moved to a worker in 1.5) |
| HUD + post | 0.3 | |
| strip models in + start of warm | 0.5 | |
| warm-up of the staged picture | 8.7 | three shader/node build 5.3, three render/pipelines 3.5 |
By kind: shader/node build 8.1 s + three render, PMREM and pipeline creation 6.3 s = about 14.4 s (53 %, the largest block: sky probe + warm-up); physics sims 3.9 (14 %);
strip/scene build 3.4 (13 %); native parse 3.8; waiting for the network 1.9 (7 %: the downloads are not the problem any more).
Done in 1.5: the sims run in a worker (`strip_sims.js`, `sim_worker.js`; the same functions run on the page if no worker starts; `strip_sims.test.mjs` holds them
identical to the old sequence, both cars, paddles and clutch road, rival recording included), asked for before the track builds; the module graph's later levels
(three.core.js, tsl, GLTFLoader, SkyMesh...) are `modulepreload`ed. Measured at 9 Mbit/s, CPU x4 (the throttle may not slow the worker; on a phone the worker
is on another core, which is the same gain): INRUN 23.0 s on a busy PC (the same code before: 24.5-27.6). Bot marks 2.075 / 8.200 / 12.667 s unchanged.
Not done, in order of size: the sky probe + first warm step (shader build: fewer distinct materials, or a baked probe), the scenery's build after START (1.4 s +),
the first warm step (2 s).
