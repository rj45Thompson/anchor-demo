# Index of the shared game library

**Made by `node core/tools/index.mjs`. Do not edit by hand.** Look here before writing anything that is not special to your game; how to start a game: [NEW_GAME.md](NEW_GAME.md). Longer notes: [README.md](README.md).

"Games" counts folders that load the module directly; names in (brackets) are other shared folders. "Tests" counts test files that load it.

## I need ...

| I need | take | |
|---|---|---|
| a new small game: menu, seats, count-in, pause, results | `kit/index.js`, `kit/game.js`, `kit/match.js` | <!-- start boot loop rematch players --> |
| a loading screen with a real percent | `core/loading/loading.js` | <!-- bar progress wait black screen --> |
| sound effects, loops, 3D sound, ducking | `audio/sound.js` | <!-- audio play noise sfx music volume --> |
| one mute for the whole arcade, silence in a hidden tab | `audio/mute.js`, `audio/hidden.js`, `arcade/mutebtn.js` | <!-- sound off background tab --> |
| ready recorded sounds for cabinet or puzzle games | `audio/arcade/api.js`, `audio/puzzle/api.js` | <!-- beep jingle cue sample --> |
| movements from the camera: throw, swing, punch, jump, squat, lean, copy a pose | `core/motion/motion.js` | <!-- gesture body pose slash roll reach block step hold still --> |
| leaving a game: loop, sound and graphics given back | `core/leave/leave.js` | <!-- pagehide dispose memory back forward --> |
| stick and buttons on a phone | `kit/pad.js`, `kit/input.js`, `gameui/touch.js` | <!-- touch thumb joystick controls swipe tap drag --> |
| body tracking through the phone camera | `gameui/camsetup.js` | <!-- pose webcam motion wave --> |
| online rooms: everyone has the same rules, or PLEASE UPDATE | `core/rooms/version.js`, `core/rooms/live.js` | <!-- online multiplayer join room version old page trystero --> |
| phones as controllers: the relay address | `gameui/relay-url.js` | <!-- online multiplayer room code join network --> |
| a camera that follows, shakes and fits upright and sideways | `camkit/camkit.js` | <!-- view zoom portrait landscape frame --> |
| a wall or thing between camera and player fades | `arcade/clearview.js` | <!-- occlusion hidden behind transparent --> |
| the first minute: one hand shows the gesture, more time for a new player, help after failures | `core/first/first.js` | <!-- tutorial hint onboarding teach finger learn slow motion first visit --> |
| hits with weight: freeze, shake, sparks, number, buzz | `core/punch/punch.js`, `core/punch/shake.js`, `kit/juice.js`, `vfx/lib/fx.js` | <!-- impact juice hitstop vibration slow motion combo --> |
| explosions, fire, dust, sparks in 3D | `vfx/lib/fx.js`, `vfx/shuriken.js` | <!-- particles effect burst smoke --> |
| moving people: clips, blending, ragdoll | `anim/anim.js`, `anim/state.js`, `anim/life.js`, `kit/charmotion.js` | <!-- animation walk run mocap fall knockout body character --> |
| a walk and a way to stand with character: heavy, proud, sneaky, hands in pockets | `anim/style.js` | <!-- personality walking style idle posture gait people --> |
| feet that stay on the ground, hands on things, turning with steps | `core/ik/ik.js`, `core/ik/three.js`, `core/ik/turn.js`, `core/ik/stride.js` | <!-- foot slide skating stairs legs --> |
| capes, flags, nets, hair, ropes | `core/cloth/cloth.js`, `core/cloth/strands.js`, `core/cloth/three.js`, `core/skeleton/capsules.js` | <!-- fabric dreadlocks physics --> |
| enemies that stand round the hero and take turns | `core/crowd/crowd.js` | <!-- ai foes surround attack slots --> |
| people watching: beach crowd, stands | `kit/fans.js`, `gameui/stands.js` | <!-- audience spectators crowd background --> |
| a world behind a toy style game: sky, sea, street | `kit/stage3d.js`, `kit/harbour.js`, `gameui/toyworld.js`, `kit/gull.js`, `kit/backdrop.js` | <!-- scenery background beach --> |
| rain, a wet street with puddles and mirrored lamps | `core/gfx/rain.js`, `core/gfx/wet.js` | <!-- weather night city neon reflection splash webgpu tsl shader --> |
| beams of light in the air: sun through a window, a lamp in the rain | `core/gfx/rays.js` | <!-- godrays volumetric fog searchlight shaft webgpu tsl shader --> |
| water: beach, pool, sea, and its height for things that float | `core/gfx/water.js` | <!-- ocean waves foam caustics swim boat webgpu tsl shader --> |
| a heavy scene drawn small and enlarged sharply | `core/gfx/upscale.js` | <!-- fsr upscaling resolution slow phone fps webgpu tsl shader --> |
| block shapes merged into one mesh | `kit/voxel.js`, `arcade/merge.js` | <!-- cubes minecraft draw calls performance --> |
| rock that can be cut and broken | `core/carve/carve.js`, `core/carve/mesh.js`, `core/carve/three.js` | <!-- destruction mining voxel --> |
| picture buttons, panels, results | `kit/ui.js` | <!-- menu interface hud --> |
| play again after a round | `arcade/again.js`, `gameui/again.js` | <!-- restart rematch --> |
| title screen, short help, count-in, podium for a cabinet game | `gameui/title.js`, `gameui/helpline.js`, `gameui/countin.js`, `gameui/endstage.js`, `gameui/fewer.js` | <!-- intro tutorial 321 winner --> |
| computer rivals and a ladder of rivals | `gameui/cpu.js`, `kit/ladder.js` | <!-- bot opponent level progress difficulty --> |
| challenge a friend by link | `gameui/challenge.js`, `gameui/friend.js` | <!-- share score invite --> |
| less picture on a weak phone: pixels, shadows, effects stepped by the real frame time and remembered | `core/quality/quality.js` | <!-- slow phone lag fps resolution pixel ratio graphics settings low high performance adaptive --> |
| saving that never throws | `gameui/safestore.js` | <!-- save store keep best high score localstorage progress settings private mode --> |
| the picture fits every phone, a small ARCADE button | `arcade/fit.js` | <!-- fullscreen rotate back safe area --> |
| the same random numbers on every phone | `kit/rng.js` | <!-- seed random deterministic --> |
| a game tested by bots without a browser | `kit/sim.js`, `kit/short.js` | <!-- simulate balance win rate node --> |

## anim/

| module | what it does | what it exports | lines | tests | games |
|---|---|---|---|---|---|
| `anim/anim.js` | anim: motion capture + active ragdoll for the arcade's three.js games. No dependencies: you pass THREE in. | BONES, bendBone(pose, name, rx = 0, ry = 0, rz = 0, k = 1), loadClips(...sources), clipUrl, makeSkeleton(THREE, { height = 1.75, proportions = {} } = {}), Actor, createImpact({ stopMin = 0.06, stopMax = 0.1, kick = 0.055 } = {}) | 1061 | 7 | 6: (core), animlib, arcade, brawler, ogtd, severance |
| `anim/life.js` | the small things that make a body read as alive, on top of whatever clip is playing (AAA_STANDARD M03, M07, M08, M09). | Life | 98 | - | 1: (anim) |
| `anim/state.js` | A small animation state machine on top of Actor. The graph is data (anim/graphs/*.json): states, transitions, blend times, notifies. | Machine | 68 | 1 | 1: brawler |
| `anim/style.js` | Walking styles laid over a game's own movement. A style is the DIFFERENCE between a person who walks "like a heavy man" and the same person walking | styleUrl, poseAt(clip, u, out = new Float32Array(POSE), stepPhase(clip), makeStyle(lib, name, base), styledLegs(lib, name, base, rename = 'legs_' + name), wholeStyle(lib, name, base, stand, k = 1) | 91 | - | 2: arcade, brawler |

## arcade/

| module | what it does | what it exports | lines | tests | games |
|---|---|---|---|---|---|
| `arcade/again.js` | For pages without fit.js (which carries the same lines): first script in <head>. | plain script, load it with a script tag | 17 | - | 13: games/tidepals, kitgames/sumo, kitgames/sumo3d, kitgames/tower, kitgames/tower3d, ogtd, party, rimriot, ringroll, severance, swarmbreak, undertow, whomp |
| `arcade/clearview.js` | clear view: nothing stands between the camera and the player. A door frame, a machine on the open floor or a board that comes between | between(o, p, cam), createClearView() | 31 | 1 | 1: arcade |
| `arcade/fit.js` | One small script for every page a link can land on (the arcade, a cabinet's own page, Boss Ripper): fill the screen, | plain script, load it with a script tag | 360 | - | 59: (core), (home page), 3d, air-hockey, animlib, arcade, arena, blueprint, bomber, brawler, camera, casement, dday, dragcars, dragrace, dragstory, games/2048, games/_planetlab, games/doom, games/doommods, games/index, games/jazz, games/omf, games/openarena, games/quake, games/quakemods, games/resume-arkanoid, games/starfighter, games/tami-ropes, games/tyrian, gga, guitar, harness, headhunt, hockey, houseofcars-demo, jukebox, karaoke, memsentinel, minebot, options-bot, partyroom, phonepad, priorgpt, proof, puzzle, quake, school, shatterbelt, snipershot, solar, teach, tidewall, toolkit, u2ue, vecscope, void-titan, void-titan-duel, volley |
| `arcade/merge.js` | phone-speed: many small static pieces, one draw. The hall's neon tubes and glows and each cabinet's screen backs, lit edges and floor | mergeStatic(T, into, from), mergeStaticAsync(T, into, from, slice) | 50 | - | 1: arcade |
| `arcade/mutebtn.js` | One speaker button for games that have no mute of their own. Loaded only by pages that ask for it: | plain script, load it with a script tag | 35 | - | 15: air-hockey, arcade, dragstory, games/2048, games/resume-arkanoid, kitgames/sumo3d, kitgames/tower3d, party, partyroom, puzzle, rimriot, ringroll, tidewall, undertow, whomp |
| `arcade/overlay.js` | A game in a full-screen frame over whatever walked up to it: the arcade room (main.js) and the town street (void-titan/hubarcade.js). | createGameOverlay({onOpen = () | 127 | 1 | 1: arcade |
| `arcade/quiet.js` | A hidden tab (another tab, a locked phone) makes no sound: Web Audio plays on there unless it is stopped. Load this as a | plain script, load it with a script tag | 28 | - | 11: arcade, camera, dragcars, games/resume-arkanoid, gga, partyroom, puzzle, quake, school, shatterbelt, void-titan |

## audio/

| module | what it does | what it exports | lines | tests | games |
|---|---|---|---|---|---|
| `audio/arcade/api.js` | Arcade cabinet sound pack. Drop-in for gameui/sfx.js: same beep/noise/jingle/thunk, now played from recorded samples (audio/arcade/sfx), plus cue() and music(). | cue(n, o = {}), music(name), beep(f, dur = 0.12, type = 'square', vol = 0.05, when = 0, slide = 0), noise(dur = 0.15, vol = 0.06, when = 0, lp = 2000), jingle, thunk | 31 | 1 | 10: (gameui), grabnight, kitgames/sumo, kitgames/sumo3d, kitgames/tower, kitgames/tower3d, party, rimriot, ringroll, whomp |
| `audio/hidden.js` | Silence in a background tab, for any game: put <script src="../audio/hidden.js"></script> in <head> BEFORE the game's own scripts. | plain script, load it with a script tag | 32 | 1 | 14: (core), brawler, games/2048, guitar, kitgames/sumo, kitgames/sumo3d, kitgames/tower, kitgames/tower3d, ogtd, party, swarmbreak, tidewall, void-titan, void-titan-duel |
| `audio/mute.js` | One Sound on/off for every game (plan: games-polish/SHARED_MUTE_PLAN.md, pilots 12-25). Classic script: put | plain script, load it with a script tag | 78 | - | 25: (core), air-hockey, arcade, bomber, brawler, dday, games/2048, games/resume-arkanoid, games/tidepals, hockey, jukebox, kitgames/sumo3d, kitgames/tower3d, minebot, ogtd, party, partyroom, puzzle, rimriot, ringroll, swarmbreak, tidewall, undertow, volley, whomp |
| `audio/puzzle/api.js` | Puzzle-game sound: drop-in for the `Sfx` object in puzzle/shared/ui.js (same method names), played from recordings (audio/puzzle/sfx), plus music(). | toggleMute(), isMuted(), music(name), Sfx, Words | 38 | - | 1: puzzle |
| `audio/sound.js` | Sound effects for the games on this site: named events with several recorded takes each. | Sound | 356 | 1 | 18: (audio), (core), beachkeeper, bomber, coconuts, dragstory, games/tidepals, hockey, kitgames/tower3d, minebot, party, puzzle, rimriot, ringroll, severance, swarmbreak, volley, whomp |

## camkit/

| module | what it does | what it exports | lines | tests | games |
|---|---|---|---|---|---|
| `camkit/camkit.js` | camkit: the camera rules every 3D game here shares. No three.js in it, so any game can import it and node can test it. | ease, damp, shake(amount, cap = Infinity, t = performance.now(), fitFov(vfov, aspect, minH, maxV = 90), distToFit | 31 | 1 | 11: (core), air-hockey, bomber, brawler, dday, party, severance, swarmbreak, void-titan, volley, whomp |

## core/

| module | what it does | what it exports | lines | tests | games |
|---|---|---|---|---|---|
| `core/art/loader.js` | A tiny art loader for every game: a texture or a model reaches the scene only when it is really there. | createArt() | 52 | 1 | 1: jukebox |
| `core/carve/carve.js` | rocks made of cubes that can really be cut. Plain ES module, no imports, no three.js, no DOM. | CHUNK, EMPTY, hash3(seed, x, y, z), Rock, makeRock() | 231 | 2 | 1: (core) |
| `core/carve/mesh.js` | turns cells into triangles: only faces that touch air, ambient shade at every corner, a little unevenness in colour. Pure arrays, no three.js. | PALETTE, meshRegion(), meshChunk(rock, id, opts = {}), meshPiece(piece, opts = {}) | 68 | 1 | 1: (core) |
| `core/carve/three.js` | draws a Rock with three.js (any version from r128), flies the removed blocks as instanced chips, makes loose pieces into small meshes. | rockMaterial(THREE, {roughness = 0.95} = {}), RockMesh, Chips, makePiece(THREE, rm, piece, material), CHUNK | 96 | 1 | **nobody yet** |
| `core/cloth/cloth.js` | core/cloth: a small spring cloth for capes, flags, nets and torn shirts. See README.md. | STEP, Cloth | 304 | 2 | 1: (core) |
| `core/cloth/strands.js` | hanging strands on a moving rigged body. Dreadlocks, braids, ponytails, ropes, bead curtains. | STEP, STYLES, Strands | 295 | 2 | 1: (core) |
| `core/cloth/three.js` | draws a Cloth with three.js. It is given THREE rather than importing it, so it works with whichever | makeClothMesh(THREE, cloth, material), makeStrandMesh(THREE, strands, material, {sides = 5, rings = 9} = {}), loadRopeTextures(THREE, base = new URL('./tex/', import.meta.url), makeStrandMaterial(THREE, {color = 0x2a1a10, roughness = 0.85} = {}), makeBeads(), makeBand(THREE, strands, material, {latitude = 22, thickness = 0.11} = {}), bodyColliders(THREE, root, strands, {radiusScale = 1, set = 'upper'} = {}), followHead(THREE, strands, headBone, unit, bindPose = null), aimChain(THREE, strands, i, chain) | 203 | 3 | 1: (core) |
| `core/crowd/crowd.js` | where n foes stand round one hero, and which of them may attack. Plain ES module, no imports, works in 2D (x, z). | Crowd | 78 | 2 | 1: (core) |
| `core/facing/draw.js` | the ONE place that turns a fighter's root. drawFacing sets the whole rotation from a yaw (rotation.set(0, yaw, 0)), never adds to the | wrap, drawFacing(root, s, target, now, turnTime = 0.12), snapFacing(root, s, target), turnThrough(root, s, from, to, u, sign) | 22 | 2 | 2: (core), brawler |
| `core/facing/face.js` | ONE function writes which way a fighter faces. face(f, dir, why) sets f.face to -1 or +1 (0 or NaN changes nothing) and remembers why. | face(f, dir, why = '?'), measuredYaw(P), angleBetween, FacingGuard | 27 | 1 | 2: (core), brawler |
| `core/first/first.js` | the first minute of a game: shows ONE gesture, gives a new player more time, and comes back with help when somebody keeps failing. Plain ES module, no imports, no game words. | First, gestureAt(), Hand | 71 | 2 | 8: beachkeeper, bomber, brawler, coconuts, hockey, party, severance, volley |
| `core/gfx/noise.js` | the small helpers of core/gfx: seeded noise that repeats without a seam (made here, no picture files), its texture, and hashes for shaders. Own code, except the sine-free hashes: "Hash without Sine", ... | SIZE, cellHash, valueNoise(u, v, cells, seed), fbm(u, v, cells, seed, octaves = 5), web(u, v, cells, seed), noisePixels(size = SIZE, seed = 5), noiseTexture(THREE), hashes({ TSL }) | 62 | 1 | 1: (core) |
| `core/gfx/rain.js` | falling rain with splashes, drawn only by the graphics card: no work per drop in the game, drops stay where they are in the world when the camera moves, and lamps colour them. WebGPU and WebGL 2. | lensPull, dropCounts, makeRain() | 82 | 2 | 3: bomber, dragcars, tidewall |
| `core/gfx/rays.js` | beams of light in the air (sun through girders, a lamp through rain, a searchlight): marches through the light's own shadow map at half size, then blends it without bleeding over edges. WebGPU and ... | outwardPlanes(m, z0 = 0, out = []), clipRay(o, d, far, planes), makeRays() | 92 | 2 | **nobody yet** |
| `core/gfx/upscale.js` | draw the scene with fewer pixels and bring it back to full size with sharp edges (AMD FSR 1: edge-following enlargement, then sharpening). For a weak phone or a heavy scene. WebGPU and WebGL 2. | SCALES, scaleOf, setPassScale(pass, s), makeUpscale(K, colour, { renderer, scale = 'balanced', sharp = 0.3 } = {}) | 72 | 2 | **nobody yet** |
| `core/gfx/water.js` | toy-style water for a beach, a pool or a sea: waves you can ask for their height, clear in the shallows and dark in the deep, bent view of the floor, dancing light on it, foam where it meets things. ... | LOOKS, waveNumbers, heightOf, makeWater(K, options = {}) | 62 | 2 | 1: bomber |
| `core/gfx/wet.js` | a wet street: puddles that mirror the scene, long smeared lights on the rough parts, rings where drops land. One flat floor (y = level). WebGPU and WebGL 2. | mirrorSize, makeWet() | 69 | 2 | **nobody yet** |
| `core/ik/ik.js` | two-bone IK (a leg, an arm) and foot planting on uneven ground and stairs. Pure mathematics: arrays of 3 numbers, no three.js, | solveTwoBone(root, target, l1, l2, pole, out = {}), SOLE, footPose(ground, x, z, fx, fz, out = {}, sole = SOLE), FootPlanter, Biped | 146 | 1 | 1: (core) |
| `core/ik/stride.js` | how fast the animation's own feet move over the ground. A walk clip carries a speed number, but it is an estimate; if the root moves at | measureFootSpeed(THREE, root, actor, clip, {seconds = 4, groundFrac = 0.3} = {}) | 24 | - | 1: (core) |
| `core/ik/three.js` | turns ik.js answers into bone rotations on a Mixamo-named rig (any three.js version). Call after the animation has posed the body. | aimTwoBone(THREE, upper, lower, end, target, pole, weight = 1), FigureIK, reachHand(THREE, root, arm, target, weight = 1, pole = null), leanToward() | 150 | 2 | 2: (core), jukebox |
| `core/ik/turn.js` | turning on the spot with real steps. Pure mathematics, no three.js. | angleDiff, TurnStepper | 50 | 1 | 1: (core) |
| `core/leave/leave.js` | leaving a game gives everything back: the loop stops, the sound stops, the graphics memory is freed at once. A page the browser only puts aside (Back and Forward) is paused and goes on where it was. ... | leaving(), freeTree(root, { keep = () | 47 | 1 | 8: (core), air-hockey, arcade, hockey, kitgames/tower3d, rimriot, ringroll, whomp |
| `core/loading/loading.js` | ONE call puts a loading screen in a game: | Loading, LoadingModel, fetchAll, filmAllowed, filmEnv, tipAt | 72 | - | 4: (core), hockey, party, volley |
| `core/loading/model.js` | the numbers behind every loading bar (no DOM, so node can test it). | LoadingModel, fetchAll(), filmAllowed(), filmEnv(w = (typeof window !== 'undefined' ? window : null), tipAt(lines, ms) | 64 | 1 | 1: (core) |
| `core/motion/blade.js` | a hand as a blade. Strokes out of hand places, one feed per camera picture (or finger move). Pure, any unit (speeds are units a second), t in ms. | Blade, crosses(a, b, at, r) | 34 | 1 | 1: coconuts |
| `core/motion/bodies.js` | Made-up people for tests and pages without a camera: 33 points like the body tracker gives, as FakeSource wants them. | rng, gauss, ease, body(o = {}), tremble(L, r, u, s = 0.014, asp = 4 / 3, jumps = 0.004), arms(w, arm = [0.8, 0.75]), rough(r, u, asp = 4 / 3), bent(lw, rw, arm = 1.55) | 28 | 6 | 4: (core), coconuts, sandwall, tow |
| `core/motion/boxpage.js` | The frame of our box test pages (sandwall, coconuts): canvas, camera or fingers, one field a person, big words, the camera's pace. The camera picture stays in the page. | boxpage({ kinds, start, frame, pics, fake, players = 2 }) | 18 | - | 3: coconuts, sandwall, tow |
| `core/motion/motion.js` | core/motion: movements out of body poses. Pure: no page, no three.js, no clock of its own. | HAND_KINDS, People, size(p), poseOf(p, u = size(p), apart, mirrored, poseMatch(p, want, mirror = false), tilt(p), Motion | 162 | 6 | 6: (core), beachkeeper, coconuts, grabnight, rimriot, sandwall |
| `core/motion/plane.js` | the two hands of a person on a play field. Pure. const f = new Plane({ w: 1.5, y0: 0.1, y1: 2, shoulder: 0.85 }), each screen frame: f.read(m, who, now) -> { hands: [{ x, y }, { x, y }], seen, lost: ... | REACH, Plane | 36 | 4 | 3: beachkeeper, coconuts, grabnight |
| `core/motion/tester.js` | The one-minute test on our test pages: a small line of numbers to copy. Nothing is sent anywhere. | tester(line, text) | 8 | - | 4: (core), coconuts, sandwall, tow |
| `core/noclip/noclip.js` | core/noclip: the CHECKER. Counts, frame by frame, the body parts that are inside a wall, the floor, the ceiling, the camera | createNoclip(opts = {}) | 56 | - | **nobody yet** |
| `core/pitch/pitch.js` | Pitch detection (YIN) and note maths: one copy for every game (Juke Box's singing check and Duet, the guitar tuner). Moved from jukebox/js/pitch.js; guitar/js/pitch.js and jukebox/js/pitch.js forward ... | hzToMidi(hz), midiToHz(midi), noteName(midi), foldSemitones(semitones), detectPitch(samples, sampleRate, options) | 92 | - | 3: (core), guitar, jukebox |
| `core/punch/punch.js` | a hit that FEELS like a hit, in one call: freeze, shake, squash, number, sparks, vibration. Plain ES module, no imports, no game words. | clamp01, weights(power), createPunch() | 81 | 3 | 8: (core), beachkeeper, bomber, coconuts, hockey, minebot, party, volley |
| `core/punch/shake.js` | screen shake for a three.js camera without moving the camera: the picture is shifted by a few pixels that die away. Nothing imported, `three` not needed. | Shake | 12 | 1 | 3: beachkeeper, coconuts, hockey |
| `core/quality/quality.js` | how much picture a device gets: starts from a guess, times the real frames, steps down or up a level at a time, and remembers the phone. No imports, no DOM: the game applies the level. | DEFAULTS, firstLevel(), createQuality(options = {}) | 73 | 1 | 6: (core), bomber, dday, hockey, severance, tidewall |
| `core/ragdoll/human.js` | the 15-point human skeleton as DATA for core/ragdoll/ragdoll.js, and posePoints() (joint angles -> the 15 points: a ragdoll starts from the pose it is in). | JN, J, NP, DIMS, RAD, HINGE_MAX, HUMAN, BODIES, posePoints(P, x, y, z, f, s = 1, out = new Float64Array(NP * 3) | 55 | 2 | 2: (core), brawler |
| `core/ragdoll/ragdoll.js` | a Verlet ragdoll as pure maths (no three.js, no DOM, no randomness: the same start gives the same fall). | STEP, frameOf(P, l, r, s0, s1, F = {f: v3(), clampArc(ph, lo, hi), Ragdoll | 142 | 1 | 2: (core), brawler |
| `core/rooms/live.js` | Inside our own downloads (the Android app, the Windows program) online play opens the live page of the same game: everyone online has the newest version, | inApp, liveUrl, LINE, goLive(more = '', {doc = w.document, go = (u) | 19 | 1 | 8: bomber, brawler, dragcars, ogtd, puzzle, swarmbreak, void-titan, volley |
| `core/rooms/version.js` | Everyone in an online room runs the same rules. Put sameVersion() round a Trystero-like room: nobody is let in before both sides have shown the same version; | WAIT, rulesVersion(base, files, {fresh = false, get = (u), mineIsOld(base, files, mine), checked(base, files, join, opt = {}), sameVersion(room, version, {onOld = (), WORDS, pleaseUpdate(mine, {doc = document_() | 74 | 1 | 7: bomber, brawler, ogtd, puzzle, swarmbreak, void-titan, volley |
| `core/save/save.js` | A save that cannot stop a game or lose a player's progress: get/set never throw, a version with step-by-step upgrades, one bad entry never takes the rest with it, old keys are read and never deleted. | createStore(o = {}) | 60 | 1 | 2: (core), puzzle |
| `core/skeleton/capsules.js` | capsules and a skull sphere made from a humanoid skeleton, once, for everyone who needs a body shape: | PARTS, SETS, skeletonCapsules(root, {set = 'full', parts = null, radiusScale = 1} = {}) | 95 | 1 | 1: (core) |

## gameui/

| module | what it does | what it exports | lines | tests | games |
|---|---|---|---|---|---|
| `gameui/again.js` | title screen vs after-round screen: the scores move up under the heading, one PLAY AGAIN repeats the last way of playing (touch or camera), the other way stays below as a small choice | again(on, last), pauseMenu(title, go) | 18 | - | 3: rimriot, ringroll, whomp |
| `gameui/camsetup.js` | camsetup: the shared phone-camera setup and pose API for the arcade's camera games (up to 4 players). | fromLandmarks(lm, asp = 4 / 3, mirror = true), handsVisible, assign(poses, slots, max = 4, reach = 0.22), framing(p), lockFrom(poses, n), lane(p, lock, slot), MOVES, MoveTest, explain(e) +8 more | 354 | 8 | 8: (core), air-hockey, beachkeeper, coconuts, grabnight, rimriot, ringroll, whomp |
| `gameui/challenge.js` | CHALLENGE A FRIEND: everything sits in the link, no server, no login, no name. | VERSION, MAX_TOKEN, MAX_SCORE, encode(o), decode(token), linkFor, fromHash(hash), fmt, squares +4 more | 71 | 2 | 5: (core), (gameui), (kit), games/2048, puzzle |
| `gameui/countin.js` | the 3-2-1-GO count-in shared by the camera games: a big number per play cell, a beep per step, and `on` so a game holds its clock and throws until it is over | CountIn | 13 | - | 5: (kit), beachkeeper, rimriot, ringroll, whomp |
| `gameui/cpu.js` | CPU rivals: an optional menu choice shared by the camera games (Ring Roll, Whomp Hollow, Rim Riot, Grab Night). Off by default, remembered per device. | rivals, lanesFor, nameOf, wobble, rivalButton(anchor), winner(sc, humans) | 17 | 1 | 3: rimriot, ringroll, whomp |
| `gameui/early.js` | The first frame of the camera games (Ring Roll, Rim Riot, Whomp Hollow), before the models are there: the title picture and both PLAY buttons at once. | plain script, load it with a script tag | 27 | - | 3: rimriot, ringroll, whomp |
| `gameui/endstage.js` | The end of a round as a scene, for the camera games: a podium with one blocky player per lane in the lane's colour, the winner highest and in front with the ball, | endStage() | 99 | - | 4: (gameui), rimriot, ringroll, whomp |
| `gameui/fewer.js` | The title screen of the camera games shows three big buttons: PLAY WITH CAMERA, PLAY ON TOUCH (one player) and MORE. Two to four players on touch and the CPU rivals stand behind MORE. | fewer() | 12 | - | 3: rimriot, ringroll, whomp |
| `gameui/friend.js` | CHALLENGE A FRIEND for the camera games, on top of gameui/challenge.js: the link carries the game, the seed, the score to beat and how it was played (TOUCH or CAMERA). | friend(game, title) | 22 | - | 3: rimriot, ringroll, whomp |
| `gameui/helpline.js` | one slim help line at the bottom: shows the first step not done yet, gone once every step is done. It never takes touches. | helpLine(steps, active, up = 0) | 15 | - | 4: (kit), rimriot, ringroll, whomp |
| `gameui/intro.js` | The first look at a hall machine (Hoops, Skee Ball, Mole Bonk): the title board, one short line and the moving finger of title.js over the running machine. There is no PLAY: | intro(scene, { name, line, best = 0, to, toName, board = {} }) | 30 | - | 1: arcade |
| `gameui/relay-url.js` | The ONE place the PhonePad relay (the phone-as-controller Cloudflare worker) is named. Every game imports this; | PHONEPAD_RELAY | 4 | 5 | 13: (core), air-hockey, brawler, dday, hockey, join, jukebox, ogtd, party, phonepad, puzzle, sega, tidewall |
| `gameui/roundend.js` | The end of a round at a hall machine (Hoops, Skee Ball, Mole Bonk): the same scene as in Ring Roll (endstage.js): you on the podium, paper from the roof, the sign with the stars, NEW BEST, PLAY ... | roundEnd() | 23 | - | 1: arcade |
| `gameui/safestore.js` | Storage that cannot stop a page (12-25). When a browser blocks site data, merely reading `localStorage` throws, and a script that does so while loading never | plain script, load it with a script tag | 13 | - | 14: beachkeeper, coconuts, games/doom, games/doommods, games/jazz, games/omf, games/openarena, games/quake, games/quakemods, games/tyrian, grabnight, rimriot, ringroll, whomp |
| `gameui/sfx.js` | Tiny shared sound: beeps made with WebAudio, started by the first touch or key (browsers need that). No files. | beep(f, dur = 0.12, type = 'square', vol = 0.05, when = 0, slide = 0), noise(dur = 0.15, vol = 0.06, when = 0, lp = 2000), jingle, thunk | 16 | - | **nobody yet** |
| `gameui/stands.js` | Real 3D stands, one block for every arena: rows of block people (kit/fans.js, no two alike) in team colours on benches on wooden | standsKit(loader, { base = '../', front: FRONT = -4.6 } = {}) | 71 | - | 1: rimriot |
| `gameui/title.js` | The title screen of the camera games (Ring Roll, Rim Riot, Whomp Hollow): the bright scene without a veil, the game's name on a real board hanging in it, | title() | 45 | - | 4: (gameui), rimriot, ringroll, whomp |
| `gameui/touch.js` | Shared phone placement for the games (rules: UI_PLACEMENT.md). One tag per game, selectors only: | plain script, load it with a script tag | 34 | - | 6: brawler, games/resume-arkanoid, jukebox, minebot, ogtd, swarmbreak |
| `gameui/toyworld.js` | a toy world behind a 3D board game. Own code, no pictures: chunky rounded toys in a few merged meshes with the light baked in. | createToyWorld() | 308 | 1 | 1: puzzle |

## kit/

| module | what it does | what it exports | lines | tests | games |
|---|---|---|---|---|---|
| `kit/backdrop.js` | Backdrop slot: painted sky that changes with altitude + parallax layers that move at their own depth as the camera climbs. | makeBackdrop(th) | 38 | - | 2: kitgames/sumo, kitgames/tower |
| `kit/blob.js` | Blob block: a shaded, squashing creature with a face that reacts. face: calm / scared / dizzy / cheer / angry. | drawBlob() | 27 | - | 2: (kit), kitgames/sumo |
| `kit/character.js` | A small shaded worker with arms and moods. mood: calm / nervous / cheer / shock / dizzy / cover (hands over the eyes). | createCharacter({ skin = '#f0b98a', suit = '#3a8fb8', hat = '#f2c230' } = {}) | 33 | - | 1: kitgames/tower |
| `kit/charmotion.js` | charmotion: cheap "alive" motion on top of anim/anim.js Actor, for any game that has humanoid fighters. | CharMotion | 129 | - | **nobody yet** |
| `kit/countin.js` | 3-2-1-GO: wraps the shared gameui/countin.js (not rewritten). Use: const c = makeCountIn(skip); c.start(); each frame c.tick(dt) / c.draw(g, [{x,y,w,h}]) | makeCountIn, makeCountInClass | 5 | - | 1: (kit) |
| `kit/fans.js` | The beach crowd of every toy-style game: little block people, no two alike, one draw call. Each one gets a body (grown-up or child, slim or wide), skin, hair, maybe a hat, | PALETTE, settle(T, stands, spots), settleAsync(T, stands, spots, slice), makeFans(), KINDS, kindAt, traitOf, noTwins(spots, ids, count, { r = 1.2, seed = 5 } = {}), feetDrop +1 more | 174 | 1 | 9: (core), (gameui), (kit), beachkeeper, coconuts, games/tidepals, kitgames/tower3d, party, volley |
| `kit/game.js` | createGame: boot, menu, seats, count-in, loop, pause, results, rematch, hidden tab, test hooks. The game supplies rules (init/step/score/over/ai) and a view (draw). | createGame(spec) | 101 | - | 1: (kit) |
| `kit/gull.js` | one flying gull for every scene that has the volley/models/seagull.glb (Wobble Tower, the kit stage, the volley beach). | BEAK, SHOULDER, FLAP, MAX_BANK, makeGullFlight(), wingTip(g, tipX = 0.93, tipY = 0.62, pivotY = -0.1), useGull(T, obj, opts = {}) | 48 | 1 | 3: (kit), kitgames/tower3d, volley |
| `kit/harbour.js` | A harbour street for the background of the toy-beach games: a stone promenade, a cobbled street, a row of low houses that are all different (gable or flat roof, awnings, | makeHarbour() | 42 | - | 2: kitgames/tower3d, party |
| `kit/help.js` | One slim help line: wraps the shared gameui/helpline.js. Steps show in order, each gone once done. | helpLine | 3 | - | 1: (kit) |
| `kit/index.js` | The kit's public surface. Browser: createGame. Node: import { play, playMany } from './sim.js' (never touches the DOM). | createGame, newMatch, stepMatch, scoresOf, winnersOf, FIXED_DT, mulberry32, readQuery, makeCountIn +1 more | 8 | 1 | 5: (core), kitgames/sumo, kitgames/sumo3d, kitgames/tower, kitgames/tower3d |
| `kit/input.js` | INPUT block, smallest form: tap, pull-back drag, virtual stick + buttons, keyboard per seat, all returning one plain object per seat. | makeControls(), sliderState({ tapMs = 280, tapPx = 14, dead = 0 } = {}), createSlider() | 79 | 2 | 2: kitgames/sumo, kitgames/tower |
| `kit/juice.js` | Juice: screen shake, dust/spark bursts, floating text, springs for squash. Screen-space pixels. Use: j.begin(g) ... draw the world ... j.end(g); j.update(dt) once per frame. | spring, createJuice() | 23 | 1 | 2: kitgames/sumo, kitgames/tower |
| `kit/ladder.js` | LADDER block (SHELL): a rival ladder with saved progress, taken from Pop Stack (puzzle/panel/main.js ladder code, origin/main b43952e7): structure only, the numbers are the game's. | makeLadder({ id, rungs, storage = globalThis.localStorage }) | 29 | 1 | 1: (kit) |
| `kit/loop.js` | Fixed-step loop. Hidden tab = paused (no catch-up burst on return). Spiral guard: at most 5 steps per frame. | MAX_BAD, startLoop({ step, draw, onHidden, onError, onGiveUp }) | 27 | 1 | 1: (kit) |
| `kit/match.js` | The match core: pure, no browser. The browser game loop and the node simulator both run THIS, so a thousand test matches are the real game. | FIXED_DT, newMatch(), stepMatch(m, humanInputs, dt = FIXED_DT), scoresOf, winnersOf(scores) | 25 | 4 | 1: (kit) |
| `kit/material.js` | Painted-looking crate/tile materials, drawn once to small canvases (cached). kinds: wood, metal, stone, ice. materialCanvas(kind, w, h) -> canvas to drawImage. | materialKinds, materialCanvas(kind, w, h) | 17 | - | 1: kitgames/tower |
| `kit/pad.js` | PAD block: the on-screen stick + six art buttons, extracted from Suds & Thunder (brawler/main.js touch section and style.css, live 4313be36): | SIZES, LAYOUT, padState(), createPad() | 44 | 3 | 2: (core), (kit) |
| `kit/rng.js` | Seeded random numbers (mulberry32). Same seed, same game, in node and in the browser. | mulberry32(seed) | 10 | 2 | 5: (kit), beachkeeper, coconuts, grabnight, hockey |
| `kit/short.js` | URL switches every kit game answers the same way: ?short=1 (skip the menu, a short match, for tests) &seed=7 &players=3 &cpu=1 &attract=1 &rung=3 (test: open that ladder rung) | readQuery(search = globalThis.location?.search // '') | 6 | 1 | 1: (kit) |
| `kit/sim.js` | Headless play for node: `import { playMany } from './kit/sim.js'`. No DOM, no timers. 1000 matches take seconds. | play(), playMany(rules, n = 100, opts = {}) | 24 | 7 | 3: (core), (kit), kitgames/tower |
| `kit/stage3d.js` | the shared part of our 3D toy-beach games (Saltwater Slam's world), taken out of the Wobble Tower stage so Sumo and the next games use the same sky, | SHORE, createWorld(canvas, W, H, opts = {}), rnd, pick | 111 | - | 1: kitgames/sumo3d |
| `kit/surface.js` | Surface block: a round plate (ice, wood, stone) over water with scratches, sheen, ripples and a cracking edge as it shrinks. | makeSurface({ kind = 'ice', seed = 3, R0 = 10, water = true } = {}) | 28 | - | 1: kitgames/sumo |
| `kit/ui.js` | Menu / pause / results UI. Buttons are IMAGES (UI_STANDARD.md): 9-slice art plates with normal, hover and pressed states, square corners, no gradients. | installStyle(art = {}), mountRoot(), btn(label, onclick), showPanel(), hidePanel | 50 | - | 1: (kit) |
| `kit/voxel.js` | VOXEL builder: small coloured cubes merged into ONE mesh with ambient shade per corner and slightly uneven colours (the look of volley's models). | Vox, voxelMaterial | 58 | 1 | 6: (core), (kit), coconuts, hockey, kitgames/tower3d, minebot |

## vfx/

| module | what it does | what it exports | lines | tests | games |
|---|---|---|---|---|---|
| `vfx/lib/fx.js` | fx.js - the shared effect library: particle effects baked from the owner's purchased VFX packs (see CREDITS.md). | FAMILIES, Fx, loadFx(THREE, parent, families = ['fire'], opts = {}) | 62 | 1 | 10: (core), arcade, bomber, brawler, dday, dragcars, minebot, school, swarmbreak, volley |
| `vfx/shuriken.js` | shuriken.js - a small Unity-Shuriken-style particle player for three.js. | curve(c, t, r01), color(c, t, r01, out), Shuriken | 548 | - | 2: (core), (vfx) |
