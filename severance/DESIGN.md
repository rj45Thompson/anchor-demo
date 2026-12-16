# SEVERANCE PACKAGE

A dark horror, camera-only, on-rails shooter. 3 am in an office tower, by flashlight. Your bosses have come back from the dead.

## Rules
- The walk is automatic. It stops when something comes out. Shoot it before it reaches you.
- A head shot kills most things. Arms and legs come off; a leg drops them to a crawl.
- Five heartbeats. A monster that finishes its lunge takes one and cracks the lens.
- Four floors (13, 27, 41, 66), each ending in a boss: HR Karl, Synergy Steve, Gordon Clawback, the CEO. Bosses announce a swing: duck or lean the way it says.
- Dying restarts the floor.

## Ways to play
- Camera. That is the game. Calibrate by pointing at three marks (or Skip). Your raised hand is the gun: point to aim, flick the hand up to fire, drop it to your side to reload, move your head down or sideways to duck or lean. If you leave the picture the game waits.
- `?dev` in the address: tap or click to shoot, for development. Reload and dodge are buttons (keys R, A, S, D). `?dev&floor=3` starts on the third floor.

## Files
- `js/floors.js` the tower as data: walks, scares, who jumps out when
- `js/core.js` rules and aiming, no DOM (tested in Node)
- `js/world.js` corridors, doors, light, fog
- `js/monsters.js` rigged bodies: animation, hit zones, dismemberment
- `js/fx.js` blood, gibs, lens cracks and splatter
- `js/audio.js` all sound, synthesized
- `js/gun.js` pose landmarks to aim, fire, reload, duck, lean, flinch; no DOM (tested in Node)
- `js/camera.js` camera screens, calibration, reticle; `js/pose.js` MediaPipe Pose Landmarker (Google, Apache 2.0, from jsDelivr)
- `js/main.js` loop, HUD, screens, dev input
- `ui/` plates and logo, drawn by `tools/make-ui.mjs`

## Tests
- `node severance/tests/rules.test.mjs`
- `node severance/tests/play.browser.mjs <screenshot folder>` (headless system Chrome, plays through `?dev`)
- `node severance/tools/make-person.mjs <person.mjpeg>` (with `SECONDS=26`), then `node severance/tests/camera.browser.mjs <person.mjpeg> <screenshot folder>` (the real tracker, a fake camera filming a rigged character who aims, flicks and reloads)
