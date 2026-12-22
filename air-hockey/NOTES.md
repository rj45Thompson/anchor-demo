# Four Corners Air Hockey: notes

## 2026-12-21 (page built on the finished headless core)
- Page: `air-hockey/index.html` + `main.js` (three.js from `../volley/vendor`, camkit shake, `gameui/camsetup.js` for the camera seat). Rules stay in `core.mjs`; the page only feeds each seat ONE target point per step.
- Inputs: keyboard (WASD/arrows, Space cycles the freeze target), mouse on the table (PC), gamepad (axes 0/1, buttons 0-2 pick), phone pad through the existing PhonePad relay (`layout:'pad'`, seats 1-4, axes a[0], a[1], buttons pick; the page never deploys or edits the relay; `?relay=` only accepts a 127.0.0.1/localhost test relay), camera (hand position -> `cameraTarget`, magnetic paddle with a faint ring), one-phone touch pad (own side only, no smoothing: target = finger).
- Magnet: producer clarification 12-21: the hand stays primary. `magPull` stays 0.95 because RH-009 (camera seat >= 15% over 10 seeds) fails at <= 0.7 in the sim; the added test shows a STILL hand with the magnet wins 1.7% vs 0% with no input (a novice bot seat wins ~25%): magnet cannot win alone.
- Art: nothing in view is built from code except the flat surface, flat rail strips, paddle/puck cylinders and bumper cylinders, all with materials taken from the stand-in models. Everything else is an existing Tripo model or a local SDXL backdrop (`art/`, `tools/backdrop.py`). The manifest is `assets.js`; swap real art by editing it only.
- Sounds: `sfx/` cut by `tools/sfx_recipe.py` (`py -3 audio/tools/make_sfx.py air-hockey/tools/sfx_recipe.py air-hockey/sfx`), sources in `sfx/CREDITS.md`.
- Font: Pixel Operator (CC0), Bold; self-hosted in fonts/. UI plates: `ui/*.svg` made by `tools/make_ui.py` (carved wood + brass, 9-slice).
- Not done on purpose: no lobby cabinet and no card on `index.html` (the grader must pass first).

## 2026-12-21 (AAA look pass: real models, arena, reflection, glow)
- Look lives in `look.js` (rules in core.mjs and the input code in main.js are untouched). Real Tripo table/paddle/puck/pickups/room replace the stand-ins (manifest slots `final`, old files in models/stand/ as the 404 fallback). The delivered table is not square (0.88 x 1.0) and has no goal slots: look.js stretches it to a 100 x 100 playfield inside the rim (measured by raycast: surface at 0.458 of its height, rim 0.511, rim width 0.055 x / 0.045 z) and covers its baked top with the flat playing surface (SDXL pinhole tile, clear coat, planar reflection of paddles/puck/overhead light bar). Goal slots = dark tray + seat-coloured LED strip that widens/narrows with the goal; chrome rail strips stop at the slot. The gate model reads as a sawhorse and is not drawn.
- Environment: SDXL arena picture (wall plane + PMREM environment for the chrome and clear coat), couch and shelf from the room models, seat-coloured rim lights, scoreboards = plate picture + digits drawn with the Pixel font as a texture. Juice: puck trail in the last toucher's colour, sparks + flash ring on hits, goal burst + LED flare + room pulse + CSS tint, camkit shake, couch/shelf hop on goals. Glow = a layer-2 pass blurred at 1/5-1/3 res and added on top (a cheap per-seat-colour bloom).
- Tiers (`?tier=0|1|2` forces one, `?start=2` starts there): 2 = reflection + glow + shadows, 1 = reflection + glow, 0 = neither, DPR 1; the median of 90 frame times over 19 ms drops one tier (never up), and reaching 0 remembers `ah-low` so the next load uses the low glbs. Measured by tests/frametime.py (CDP 4x CPU throttle): see design-sims/airhockey/frametime.json.
- Landscape/phone: cover scrolls and is sized by vh, camera distance is solved to fit the table in any aspect (lower 3/4 view), the pad has a seat-coloured ring + finger knob, three FREEZE target buttons (64 px) under it.
- Skilled-bot fairness (design-sims/airhockey/fairness.mjs, report fairness.md): a phone finger loses badly to three skill-3 bots, the camera hand with magnet does not; core.mjs not changed.

## Art status (manifest `status`)
final: table, paddle, puck, all 7 pickups, room-couch, room-shelf. art pending: gate (delivered, not used). What the game needs, with specs and Tripo prompts: `games-polish/tripo-out/CREDITS_LEFT.md`, "STILL NEEDED: air hockey".

## Tests
`node air-hockey/core.test.mjs` (rules + still-hand magnet), `py -3 air-hockey/tests/play.py` (page, all inputs), `py -3 air-hockey/tests/feel.py` (contact sheets into games-polish/for-rj/).

## 2026-12-21 (fix pass 4: grader 4.0 -> brighter, closer, cheaper)
- Look: ACES tone map exposure 1.35, hemisphere 1.6 / key 3.2 / seat lights up, puck + mallets get a small emissive (seat colour / pale blue), puck trail twice as bright. Landscape camera (aspect > 1.25): steeper 0.98 rad view, scoreboard-wall points dropped from the fit, margins 0.99: the table now fills the whole stage cell (the cell itself is bounded by the HUD column and the pad, so ~45% of the screen at 915x412 is the ceiling for an uncropped square table).
- Cover: howto.txt is 3 short lines; cover CSS tightened for short landscape; tests/_cover.py checks no clipping at 915x412, 844x390, 667x375, 412x915, 1280x720.
- Perf (4x throttle, 412x915 dpr2): reflection refreshed every 2nd frame, tier-1 glow every 2nd frame at 0.15x (tier 2 glow every frame): tier 1 median 34.8 -> 18.4 ms. Tier 2 unchanged (~35 ms), auto tier-down kept.
- Life pips: not reproducible on the live page at 1280x720 (HUD and 3D plates both showed them, also on a slow network). Hardened anyway: pip svgs preloaded, 3D plate pips now 14 px tall with outline and highlight; tests/play.py checks HUD pips (size, picture decodes) and a canvas readback of the 3D plate pips.
