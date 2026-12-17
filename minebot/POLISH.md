# Minebot polish list

## DOING

## NEXT
- [ ] up-rules-below-fold - on an upright phone "Program it" and the words box are at or under the bottom edge while the shift runs - you scroll away from the game to play it - done when a rule can be changed with the field still in view
- [ ] no-sound - mining, selling, a wave arriving and a kill are silent - it feels dead - done when each has a short sound and there is a mute
- [ ] end-card-shows-field - the loss card drops over the field instantly - you never see the base fall - done when the last second plays before the card
- [ ] desk-empty-space - at 1280x720 the bottom fifth of the screen is empty while the field is 640 px wide - done when the field uses the height
- [ ] fs-pill-over-cover - on a sideways phone TAP FOR FULL SCREEN lies over the top of the start card - it crowds the first thing you read - done when the pill and the start card do not touch at 915x412
- [ ] hud-wraps-up - on an upright phone the numbers wrap and Cargo and Kills drop to a second line - done when the six numbers sit in two even rows or one
- [ ] subtitle-long - on a sideways phone the tagline wraps to leave "else." alone on a line - done when it fits without an orphan
- [ ] rule-number-float - with a rule stacked, its number floats between the two halves and the if/then reading is implied - done when the halves are labelled when and do

## DONE
- [x] pirates-model - the pirates and the base are the Tripo models too; armoured pirates wear a white ring
- [x] ore-is-dots - the asteroids, the drone and the turrets are the Tripo models (minebot/models/), photographed once at load and drawn as sprites; the plain shapes show only if they fail to load
- [x] dr-nothing-after-wave-4 - waves 6 and 7 bring armoured pirates and there is a new rule to answer them, "upgrade a turret", offered when they appear. The usual five rules win 14 of 24 seeded games now (22 of 24 before), and 24 of 24 with the upgrade rule; minebot.test.mjs holds that
- [x] dr-loss-says-why - a loss names what was missing (no shooting, no turrets, or no running home) and one press adds that rule and starts again; first-minute.py plays it on both phone sizes
- [x] dr-watch-while-programming - on a desktop the battle stays on screen while you scroll the rules and type; first-minute.py checks it with five rules
- [x] coach-line - players no longer read a note about an unbuilt coach; first-minute.py fails if one comes back
- [x] first-minute - when pirates arrive and no rule shoots, the game says so and offers one press that teaches it; minebot/checks/first-minute.py plays it to the first kill at three sizes
- [x] land-rules-unreadable - on a narrow panel the two halves of a rule stack, so both read in full at all three sizes; minebot/checks/rules-readable.py measures it
- [x] back-over-title - the title now starts to the right of the BACK button on both phone sizes
- [x] ui-plates - every button, dropdown, box and panel was a rounded CSS card - now riveted plates and cut-corner frames (minebot/ui/), with hover, pressed, disabled and focus states, and 40 px touch targets

## WAITING ON RJ

## FOR OTHER LANES
- arcade/fit.js: its BACK button and TAP FOR FULL SCREEN pill are rounded presets drawn over this game (and others).

## TICK LOG
- 2026-12-16 first tick: ui-plates. Checked: minebot.test.mjs; frames before and after at 1280x720, 915x412, 412x915, hover on desktop. Not checked: a real phone, a full ten-wave win.
- 2026-12-16 back-over-title. Checked: minebot.test.mjs; frames at 915x412 and 412x915, desktop unchanged above 1270 px. Not checked: a real phone.
- 2026-12-16 land-rules-unreadable. Checked: minebot.test.mjs; rules-readable.py (failed before the fix, passes at 1280x720, 915x412, 412x915); a sideways frame read. Not checked: a real phone.
- 2026-12-16 first-minute. Checked: minebot.test.mjs, checks/first-minute.py (three sizes, to a kill), checks/rules-readable.py; an upright frame read. Not checked: a real phone, a ten-wave win from this start.
- 2026-12-16 UPGRADE TICK (5th). Read the four ticks: each fixed something a player hits, and each check was run by hand from memory. Loop file now names both checks in its verify step; first-minute.py also fails on notes about unbuilt work, and the one that was live is gone. Checked: minebot.test.mjs, checks/first-minute.py, checks/rules-readable.py. Not checked: a real phone.
- 2026-12-16 design review (13/24) and its first row, dr-watch-while-programming. Checked: minebot.test.mjs, checks/first-minute.py, checks/rules-readable.py; a desktop frame read. Not checked: a real device.
- 2026-12-16 dr-loss-says-why. Checked: minebot.test.mjs, checks/first-minute.py (loses with the starter rules on two phone sizes, presses the fix), checks/rules-readable.py; an upright loss frame read. Not checked: a real device.
- 2026-12-16 dr-nothing-after-wave-4. Checked: minebot.test.mjs (includes 48 simulated games), checks/first-minute.py, checks/rules-readable.py. Not checked: the armour offer by eye on a phone, a real player's difficulty.
- 2026-12-16 Tripo art fitted. Checked: a desktop frame mid-game, minebot.test.mjs, checks/first-minute.py, checks/rules-readable.py. Not checked: frame rate on a real phone.
- 2026-12-16 Tripo pirates and base fitted. Checked: a desktop frame mid-wave, minebot.test.mjs, checks/first-minute.py, checks/rules-readable.py. Not checked: a real phone.
- 2026-12-16 the armoured pirates are their own Tripo model. Checked: models load, minebot.test.mjs, checks/first-minute.py. Not checked: wave 6 by eye.
