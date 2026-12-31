# DON'T MOVE

A horror game played with your body. You walk down through three levels by flashlight. What comes at you, you slash apart with your arms. When it says DON'T MOVE, you don't.

## Rules
- Fights: something comes out. A fast swing (camera) or swipe (`?dev`) cuts along its path. Limbs and the head come off where the blade crosses them. Without a leg it crawls. A kill drops it as a ragdoll.
- DON'T MOVE: it appears at arm's length. Move or make a sound and it takes you. Hold, and it either sniffs and leaves or turns away and gives you an opening.
- CREEP: one is asleep. Move slowly and silently to get past. FREEZE when its head turns.
- SCREAM FOR HELP: a sign and a timer. Yell. Sometimes help comes; sometimes it is the wrong thing that heard you. Without a microphone this is a fight.
- THE LIGHTS ARE OUT: a stretch on every level. Wave the torch (finger, phone tilt, mouse, or your hand on camera). The small ones only move while the beam is off them, and you can only cut what it is on.
- IT CAN HEAR YOU: screaming, or keeping up noise, on the walk brings one out.
- IT REPEATS YOU: a yell caught in a silent moment (memory only) is played back later from the dark.
- Weapons: a swipe slices. Draw a circle to throw the ring (kills everything small, throws the big ones back; 7 s). Tap to drive the spike in (6 damage, through ribs; 3.5 s; swipe play only, a camera cannot see a tap).
- Five hits and it has you. Dying restarts the level.

- Teaching (12-31): the content warning is one page, shown once (again under Settings). Then two quick slides, once, before the very first game in swipe play and on camera: this is the owner's wish in his own words (12-17: "A very quick two slide tutorial for don't move"), so they stay. A tap each, one short line each. After them a hand teaches in play: the cut in the first fight, the hold in the first creep. Time runs slower until the first cut lands, and in a player's very first game the first move in a DON'T MOVE is only answered with IT SAW THAT.
- The dark (12-31): the torch holds a creature only while the player holds the torch: a finger on it, a mouse or a phone that moves. Left alone for 2.5 s it flickers low and they come through it. Nobody clears a floor by doing nothing (rules.test.mjs plays all three that way).
- Places (12-31): every level has rooms that open out beside the walk, each with a story told by what stands in it and a lamp of its own (`rooms` in floors.js, `STORIES` in zones.js). The walk itself stays clear.
- Creatures (12-31): each kind has its own two colours (`look` in floors.js), known at 60 px. A cut stays open on the skin where the blade went through.
- The lamp is held low and to the side, so shadows climb the wall beside what throws them. On every quality setting.

## Ways to play
- Camera and microphone. That is the game. The microphone can be refused.
- Play with swipe (on the menu, for everyone): swipe to slash, a finger on the glass is movement, finger off is don't-move, hold the glass to creep, the "Make noise" button is your voice (tap: a sound, hold: a scream). `?dev&floor=3` starts on the third level.

- Quality is MAX by default, phones included (shadows, clearcoat, breathing walls, up to 2.5x resolution). `Quality: light` on the title screen is the opt-out. A slow phone gets fewer pixels a step at a time (core/quality), never fewer creatures or shadows.

## Files
- `js/floors.js` the levels as data: walks, encounters, scares
- `js/core.js` rules and slash geometry, no DOM (tested in Node)
- `js/body.js` pose landmarks to slashes and a movement level, no DOM (tested in Node)
- `js/monsters.js` the Tripo creatures: motion capture and active ragdoll from the shared `../anim/`, dismemberment by skin weights, loose limbs, the stump cap
- `js/zones.js` the places a level is made of (ward, cellar brick, boiler rust, hive, ossuary, ribs): surfaces from `tex/` (SDXL, baked by `tools/make-textures.py`), light, fog and Tripo props from `models/props/`
- `js/small.js` the small fast ones that are not people-shaped; swarms of them are dealt between the set pieces, differently every game (`withSwarms` in `core.js`)
- `js/spiders.js` spider swarms: three Tripo spiders, one swipe takes every one it crosses, four reaching you cost a heart
- `js/wet.js` the wet look: sheen on the flesh, reflecting puddles, drips
- `js/world.js` the walk, light, fog; `js/interior.js` the Meshy wall section and rib archway, instanced along it, wet and breathing; `js/fx.js` blood and the lens
- `js/camtutor.js` the camera setup walk-through (first time, and from the menu)
- `js/bake.js` nothing is drawn before the graphics card is ready for it: use it for anything new that arrives while the page is running
- `js/words.js` DON'T MOVE, FREEZE, YOU MOVED and the rest in real lettering (`ui/words/`, rendered in Blender by `tools/make-letters.py`), letterboxed and slammed in
- `js/camera.js` camera play; `js/pose.js` MediaPipe Pose Landmarker (Google, Apache 2.0); `js/mic.js` microphone
- `fx/blood.webp` the blood: one atlas baked by `tools/make-blood.py` from fluid flipbooks in a purchased VFX pack (raw pack files are never committed)
- `js/audio.js` all sound, synthesized; `js/main.js` loop, HUD, screens, dev input
- `models/` six Tripo creatures (rigged in Tripo, Mixamo bone names; the Cantor hunts sound, the Warden is the last fight), a Tripo bone door and stump cap, and two Meshy interior pieces, meshopt + webp
- `ui/` plates and logo, drawn by `tools/make-ui.mjs`

## Tests
- `node severance/tests/rules.test.mjs`
- `node severance/tests/play.browser.mjs <screenshot folder>` (headless system Chrome, plays through `?dev`)
- `node severance/tools/make-person.mjs <person.mjpeg>` (with `SECONDS=26`), then `node severance/tests/camera.browser.mjs <person.mjpeg> <screenshot folder>` (the real tracker on a fake camera)
