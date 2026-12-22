# Four Corners Air Hockey: notes

## 2026-12-21 (page built on the finished headless core)
- Page: `air-hockey/index.html` + `main.js` (three.js from `../volley/vendor`, camkit shake, `gameui/camsetup.js` for the camera seat). Rules stay in `core.mjs`; the page only feeds each seat ONE target point per step.
- Inputs: keyboard (WASD/arrows, Space cycles the freeze target), mouse on the table (PC), gamepad (axes 0/1, buttons 0-2 pick), phone pad through the existing PhonePad relay (`layout:'pad'`, seats 1-4, axes a[0], a[1], buttons pick; the page never deploys or edits the relay; `?relay=` only accepts a 127.0.0.1/localhost test relay), camera (hand position -> `cameraTarget`, magnetic paddle with a faint ring), one-phone touch pad (own side only, no smoothing: target = finger).
- Magnet: producer clarification 12-21: the hand stays primary. `magPull` stays 0.95 because RH-009 (camera seat >= 15% over 10 seeds) fails at <= 0.7 in the sim; the added test shows a STILL hand with the magnet wins 1.7% vs 0% with no input (a novice bot seat wins ~25%): magnet cannot win alone.
- Art: nothing in view is built from code except the flat surface, flat rail strips, paddle/puck cylinders and bumper cylinders, all with materials taken from the stand-in models. Everything else is an existing Tripo model or a local SDXL backdrop (`art/`, `tools/backdrop.py`). The manifest is `assets.js`; swap real art by editing it only.
- Sounds: `sfx/` cut by `tools/sfx_recipe.py` (`py -3 audio/tools/make_sfx.py air-hockey/tools/sfx_recipe.py air-hockey/sfx`), sources in `sfx/CREDITS.md`.
- Font: Pixel Operator Bold (CC0, Jayvee Enaguas), from the Tami project's Assets/Fonts; own to this game. UI plates: `ui/*.svg` made by `tools/make_ui.py` (carved wood + brass, 9-slice).
- Not done on purpose: no lobby cabinet and no card on `index.html` (the grader must pass first).

## Art status (manifest `status`)
final: none. art pending: table, gate, paddle, puck, pu-multi, pu-big, pu-magnet, pu-freeze, pu-shield, pu-star, pu-heart, room-couch, room-shelf. What the game needs, with specs and Tripo prompts: `games-polish/tripo-out/CREDITS_LEFT.md`, "STILL NEEDED: air hockey".

## Tests
`node air-hockey/core.test.mjs` (rules + still-hand magnet), `py -3 air-hockey/tests/play.py` (page, all inputs), `py -3 air-hockey/tests/feel.py` (contact sheets into games-polish/for-rj/).
