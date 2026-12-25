# Drag race, round two (12-23 evening): load, the night look, the garage

Measured the same way as round one (headless Chrome on a real GPU, CDP: 9 Mbit/s + 40 ms, CPU x4, cache off, phone 844x390, the page's own `INRUN` mark; the PC is shared, so
a pair of runs minutes apart is the comparison, not a run an hour away).

## 1. The sky probe baked: no saving, kept for night only
Asked: bake the paint's light probe to a small file instead of building it at the start. Done (`tools/bake_probe.mjs`, `fx.js fetchProbeFile / loadBakedProbe`, 64 px a face,
half floats, gzip: 131 KB day, 192 KB night). Measured at 9 Mbit + CPU x4, day look:
| | INRUN | `bt sky` mark | first warm step |
|---|---|---|---|
| probe built (before) | 21.5 s, 22.4 s | 7.3 - 8.8 s | 1.4 - 2.3 s |
| probe baked | 26.9 s, 24.3 s | 5.9 - 6.4 s | 5.2 - 5.3 s |
The probe was 2.8 s earlier, and the first warm step 3.9 s later: the scattering sky's shader (SkyMesh) is the same program the probe's own sky needed, so building the probe compiled
it for the camera's sky too. Baking moved the cost, it did not remove it. The day look builds its probe as before (the baked day file is not shipped). What does remove it: not
having that sky at all, which is what the night look does (a textured dome, no scattering shader): there the baked probe saves the PMREM shaders and render.

## 2. Counting the variants (what the strip builds)
Render pipelines after the staged picture is up, day look: 49 (844x390) / 58 (390x844) = 33 / 41 vertex and 41 / 43 fragment programs; after a whole run, night look: 55 / 65
(36 / 44 vertex, 45 / 48 fragment). The big ones are not the count but single materials: at CPU x4 the first warm step with the sky (day) 1.4 - 2.3 s, the road 4.3 s, the launch pad
3.3 s (night, first version). Merged or cut:
- night: the lighter launch pad is not drawn (one road material, one node build, one draw less): -3.3 s
- night: the road's lamp / tree / crowd reflections: 44 lobes cut to 24 (10 lamps, 6 crowd, 7 bulbs as one streak each, 1 finish): the road material 4.3 s -> 1.2 s

## 3. The night look (`?night`, opt-in; `NIGHT_DEFAULT` in index.html flips it for everyone, `?day` brings the old look back)
`houseofcars/night.js`: sky dome (horizon glow, stars, moon) + two skyline rings; a baked reflection probe; haze; the wet road made in its own shader (`nightRoad`: pools under the lamp
heads, the lamps', the tree's bulbs' and the crowd's reflections as streaks toward the camera, the puddles come and go along the strip), no extra draws and no lights; the stands lit by the
floodlights (`nightStands`, the crowd glows in its own colours); lamp glow (one Points draw); tyre smoke that glows (warm low, cooler as it climbs, `drag_fx.js`); the paint's lines unlit and dim.
Loading at 9 Mbit + CPU x4 (INRUN, page seconds; the PC was shared with a dozen other sessions and the same code swung 17 - 44 s, so every window is listed):
| window | day look | night look |
|---|---|---|
| quiet (18:5x UTC) | 21.5, 22.4 (9 min earlier) | **17.6, 17.8** |
| busy (19:12) | 22.1, 24.0 | 27.1, 26.0 |
| busier, 4 interleaved pairs (19:31) | 36.9, 25.4, 33.9, 28.4 | 44.3, 35.1, 24.4 |
Night is not slower in the quiet window and not clearly faster in the busy ones: it is about equal. Structurally it builds less (no scattering sky, one road material of 1.2 s node build). fps 58 - 60 phone
sideways and upright, both formats, a whole run; the bot's race times are the same in both looks (2.075 / 8.200 / 12.667 s). The 10 s goal is NOT met in either look.
The loading screen shows the finished picture (a still per car and per screen shape, `data/art/strip_still_*.webp`, ~50 KB each, one asked for with the page) behind the bar.
Dev knobs for tuning: `?night&nt=pool:0.1,env:3,lamp:5,tree:4,crowd:1.4,road:1,hemi:1,moon:2.2,cl:1,glow:1`.

## 4. The garage, played as a new player
What the sim says each upgrade does ALONE to the house run (`garage_gain.mjs`, held by `garage_gain.test.mjs`), seconds off the quarter / off 60 ft:
| | Muscle (stock 12.73 / 1.79) | Hot Rod (stock 13.53 / 2.27) |
|---|---|---|
| Tyres 1-3 ($1000, 2200, 4000) | 0.03, 0.05, 0.06 / 0.03 | 0.40, 0.74, 1.03 / 0.13, 0.25, 0.37 |
| Weight 1-3 | 0.18, 0.31, 0.48 / ~0 | 0.09, 0.20, 0.21 / ~0 |
| Engine 1-3 | 0.24, 0.48, 0.72 / ~0 | 0.13, 0.19, 0.32 / ~0 |
| Turbo 1-2 (on top of Engine 1) | 0.18, 0.13 / ~0 | -0.01, -0.01 / 0 |
- Muscle tyres do nothing (all-wheel drive already hooks up), Muscle turbo level 2 is slower than level 1, the Hot Rod's turbo does nothing, its weight level 3 and engine level 2 add next to nothing.
- 60 ft barely moves for anything but the Hot Rod's tyres.
- No upgrade changes the car's looks; the slip never said what the money did.
Done: each upgrade row in the garage says what the next level takes off the quarter (and 60 ft) from the sim, and a level that adds under 0.05 s says "adds nothing on this car" and is not
sold; the slip says "Your upgrades: 0.48 s quicker over the quarter than stock (12.25 s against 12.73 s)" (or that they do not change the time), also on a TRY IT test drive.
Not done (needs a decision: it moves the sim's numbers and `strip_times.golden.json`): rebalance the turbo (both cars) and the Muscle's tyres; a visible mark per upgrade on the car.

## 5. A bug found on the way
The Hot Rod chosen in the garage came back as the Muscle on every reload, and `?car=tripo_hotrod` too: `pickCar` asked `SIMS` (the ghosts' list: eight old cars) whether the key had a
sim, and the two strip cars are not in it. Fixed (`app.js`, the key is also accepted when it is one of `CLEAN_CARS`).

## 6. Traps
- Baked probes carry a key (`NIGHT_PROBE_KEY`, or sun / ground / gain for the day one) and are not used when it differs from the live one: change the probe scene, bump the key, re-run
  `tools/bake_probe.mjs` (`MODE=night` for the night one; needs a real GPU browser; WebGPU copies rows of 256 bytes, so a width of 336 px is read in two strips).
- A comment added at the END of a replaced line of app.js swallowed the rest of that line (the page died at parse time). `node --check` a copy named `.mjs` before any browser run.
- A test snapshot of the tree must be a whole worktree: `void-titan/backkey.js`, `arcade/`, `jukebox/` are read by the page; without them it reloaded itself every 5 s at CPU x4.
- A comparison of two builds is only fair in the same minutes on the shared PC (the same code gave 21 s and 35 s an hour apart).

## 7. The loading number (RJ 12-24: "loading the drag strip needs a number")
A big percent and the bar on the loading screen (`index.html`, `LP`; `app.js` calls `LPs(step, fraction)`), made of the real steps, weighted by where the seconds go at CPU x4 after the sims left for the worker:
files by bytes 6 (PerformanceObserver on the page's own requests, 4.3 MB expected, 165 requests; set to done when the strip's models are in), sky 3, strip 3 (now built in five sections with a frame
between them), car 1, rival sims 1 (the worker's real finish), warm-up of the staged picture 16 (each warm step, then the GPU's compile). It never goes back (the number is a running max), a started step
creeps on its own at its expected pace (linear to 80 %, then slower, never past 95 % of itself) so it keeps moving whenever the page is free to draw, and 100 is drawn once, right before the screen closes:
START works from there. The arcade shows the same screen: its overlay (`arcade/overlay.js`) has no loader of its own, the game's page paints the number from its first frame (the hall's own "Loading..." is the hall's, not a game's).
The number and the bar are moved by the compositor (a transform transition on a column of 0-100 % and on the bar), not by the page's script: a shader build blocks the page for seconds and a transition already
started goes on drawing during it. Each real step re-aims it, 5 s of the truth's own pace ahead (never past 99, never backwards). Measured from the compositor's own frames at 9 Mbit/s + CPU x4: the longest the
number and bar stood still was 0.56 s (night, sideways), 1.4 s (night, upright), 1.8 s (day, both; the day look has no still behind the number, the first seconds count) - before: 2.0 s / 4.2 s / 4.7 s. Never backwards, 100 % arrives with INRUN.
The 1 s rule is met sideways at night and missed by 0.4 - 0.8 s elsewhere; next: split the first warm step (4 - 5 s at CPU x4 on a busy PC, and NOT the bloom: with the bloom node removed it is the same).

## 8. Visible upgrades (RJ 12-24)
`dragrace/upgrade_marks.js`, added to the car's group in `startDrag` (app.js) from the car's bounds, with rays onto its body for the hood and the rear deck: engine 1-3 a hood scoop, two stacks, a chrome blower;
turbo 1-2 a blue-lit ring at the scoop; weight 1-3 carbon patches (hood, then the roof); nitrous 1-2 blue bottles on the rear deck; tyres 1-3 an orange ring of light on each wheel. Pictures: scratchpad marksshot.mjs
(`mk_*_{staged,side,mid}.png`). First version: rings and bottles read clearly, the hood marks are small from the strip's cameras.

## 9. Round three (12-24): the night list, and what the load did
- Night: upright camera low and close behind the car (the car about a third of the width; the lanes are 12 m apart, so "45 % and the rival beside it" cannot both be in one upright frame), Muscle paint lifted to gunmetal, a warm light behind it, glowing red tail lights (`night.js nightCar`), billowy smoke lit by the lamps and only in a real burnout (`drag_fx.js`, slip >= 0.5), lane paint lit, rubber a pale sheen, no roadside trees, MENU / AUTO / back in one row top left with the shift lights to their right.
- Load, two things measured at CPU x4: (1) warming the strip in two goes (the strip as it stands while the models arrive, then what joined): no gain I can prove on this PC (old 26.5 s, new 27.3 s in the one clean pair; the other old runs stalled 110 - 150 s on the PC's load); kept, it is never slower. (2) the moon's shadow map off at night: every lit material builds a depth pipeline for it too: first warm step 4.5 -> 2.8 s, 1.65 -> 2.3 s, ready 25.6 -> 21.1 s and 22.0 -> 19.4 s (interleaved pairs). 8 s is not reachable by reordering: boot alone is about 5 s at 4x.
- A browser (older Chromium, the Claude pane) throws "Failed to resolve module specifier three" from the modulepreload loop before the importmap: harmless, the preloads are wrapped in try/catch so the loading number still starts.

## 10. Round four (12-24)
- **Garage rebalanced** (lobby: every level on every car worth 0.05 s of the quarter or more, none refused). Old -> new, house run, each level against the one before: Muscle tyres 0.03 / 0.02 / 0.01 -> 0.10 / 0.075 / 0.067; Muscle turbo 0.17 / +0.04 (slower) -> 0.16 / 0.20;
  Hot Rod turbo 0.01 / 0.00 -> 0.075 / 0.092; Hot Rod weight L3 0.01 -> 0.067. How: tyres also lighten the wheels (1.5 % of the mass a level), the last two weight levels also cut the air drag (5 %, 20 %), the turbo is torque on top of the
  engine's (+7 %, +14 %). STOCK cars are untouched (0.0000 s off the recorded values): the first race and the rivals are as before; only upgraded runs are faster (all upgrades: Muscle 10.98 -> 10.69 s, Hot Rod 11.64 -> 11.35 s; `strip_times.golden.json` "all" rows re-recorded).
  `garage_gain.test.mjs` fails if any level adds under 0.05 s.
- **Wheel marks** sit on the model's own wheels (measured on the meshes: `upgrade_marks.js WHEELS`; the sim's bones are not where the baked wheels are): a wider slick, ten sidewall dashes (orange, yellow, white by level) that turn at the road's speed, a chrome / gold / lit-gold rim; all marks a third larger.
- **Loading**: the sky is one painted dome (the city ring joins late), the wet-road shader is a second plane that comes with the late pieces (the first picture has the plain wet black road), the lamp glow and the crowd's flashes are late. The 99 % stand is gone: the number stops at 98 and the warm-up's last third (the GPU's compile) moves it on.
- **`?clean=1`** (for filming): no HUD, no buttons, no plates; the loading number and picture stay; the house driver starts the run by itself and starts again after each run.
- Upright: the launch keeps the chase camera of the start (same distance behind the car), the horizon at a third from the top, START on the road. The 1/8 mile and the other boards read from both sides.
- **What boot's first 5 s are made of** (9 Mbit/s, the night page, wire sizes): index.html 30 KB, app.js 100 KB + 25 small modules, three.webgpu.js 250 KB and three.core.js 200 KB from the CDN (the critical path: they finished at 2.7 s and 2.4 s, then about 2.7 s of native parse + compile at CPU x4), and in the same pipe at the same time: two cars 0.9 MB, the start tree 0.36 MB, the gantry 0.37 MB, a light pole 0.28 MB, two roadside trees 0.9 MB (not even planted at night), the night probe 0.19 MB, the still 0.04 MB. 4 MB at 9 Mbit/s is 3.6 s on its own, so three.js came last of the first dozen. Now: the roadside trees are not asked for at night, the gantry and poles are `fetchpriority=low` (index.html).

## 11. Round five (12-24, the lobby's four fixes, the low tier, the garage close-up)

- **Boot by ms** (night, 9 Mbit/s, CPU x4, one run on a busy PC, the app's own marks): app.js running 5.6 s (download of three.js + parse), renderer ready 7.4 s (WebGPU init 1.7 s), strip built 11.4 s (4.0 s of JS: canvases, scenery, geometry), car + both sims 12.8 s, **first warm step 12.8 -> 16.5 s (3.6 s: the sky, the ground's grass shader and the post chain)**, the other 20 warm steps 16.5 -> 20.0 s (3.5 s of small pipeline builds), INRUN 20.9 s. Network is hidden inside the first 5.6 s (the files by KB are in section 10), the decode of the glb files is inside "car body" (0.5 s).
- At night the flat ground is a plain dark material now (the grass shader x 0.1 was black anyway): out of the first warm step. `?nt=grass:1` asks for the old one (A/B in `scratchpad/r8`).
- **Low tier** (measured, not named): a 0.5 M-step loop timed once at boot (this PC 20-25 ms, the same at CPU x4 about 90 ms); over 60 ms = no second wet-road plane, no bloom, 1x multisampling. `?tier=low` / `?tier=high` force it, `HOC.tier` / `HOC.benchMs` say what it chose.
- Reflections: the road's mirror of the probe's neon panels (a giant blurred cyan patch) is down: road roughness 0.2, env 0.5 (was 0.1 and 1.6); the lamps' / tree's / crowd's streaks are weaker and narrower (lamp 5 -> 3.2, crowd 1.4 -> 0.55, tree 2 -> 1.3, finish 2 -> 1.2).
- Dark contact patch under each tyre and a tight one under the body, day and night, both cars (upgrade_marks.js addTyreShadows).
- Upright burnout: from the green the camera drops to 55 cm, 4.4 m behind the rear tyres, the car 64 % of the width (checked with the real framing(): drag_cam.js `burn`).
- PERFECT SHIFT: a solid plate (not see-through), kept opaque until the last fifth; landscape phones: under the shift bar, the gauge 14 px higher over the times line; upright: at 27 % from the top, above the car.
- Garage: after buying an upgrade the car's marks are made again and the camera goes to the new part for 2.3 s (the panel steps aside): wheel, hood, deck.
- Recorded takes (audio session): a launch rev (3 takes) at the green and a damped ting on a PERFECT shift (audio/dragrace/sfx.json); the old synth bark stays when they are missing.
