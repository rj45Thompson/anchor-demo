# Minebot polish list

## DOING

## NEXT
- [ ] no-sound - mining, selling, a wave arriving and a kill are silent - it feels dead - done when each has a short sound and there is a mute
- [ ] fs-pill-over-cover - on a sideways phone TAP FOR FULL SCREEN lies over the top of the start card - it crowds the first thing you read - done when the pill and the start card do not touch at 915x412

## DONE
- [x] full-redesign - RJ 12-16 "It's extremely AA sloppy. So let's redesign it". The field fills the screen (standing on its end on an upright phone), rules are cards with the game's own models as icons and plate pickers, "just tell it" is a sheet, vfx/lib effects on mining, selling, shooting, kills and base hits, shake and floating money, and a first minute that offers each lesson when it matters. Took up-rules-below-fold, end-card-shows-field, desk-empty-space, hud-wraps-up, subtitle-long and rule-number-float with it
- [x] in-the-lab - RJ 12-16 "put that time I asteroid game to the lab": the cabinet is a station in school/, gone from the hall; old cabinet links land there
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
- 2026-12-16 in-the-lab and full-redesign. Checked: minebot.test.mjs, checks/first-minute.py (now also: field and rules on one screen, field over half of it, three sizes), checks/rules-readable.py (now measures the rule plates), arcade.test.mjs, tests/layout.mjs, tests/school.py, tests/hall.py, tests/games-list.py; frames at 1280x720, 915x412, 412x915. Not checked: a real phone, a full ten-wave win by hand, frame rate with effects on a real phone.
- 2026-12-17 the three play-test bugs: the shift pauses while the words box or a picker is open (6e6429db), "shoot pirates and mine rocks" gives both rules and keeps the sell rule (38c83fc1), full cargo with no sell rule says so and offers it (8484a66c). Checked: minebot.test.mjs, checks/first-minute.py (a case per bug, three sizes), checks/rules-readable.py, pause frames at 1280x720 and 412x915, sell-offer frames at 1280x720 and 412x915. Not checked: a real phone or its keyboard. Slop filter says the same as live before this: field 68% of a sideways phone, 54 words on screen.
- 2026-12-17 slop filter pass: the field is the whole screen with the HUD and the rule cards floating over it, the ground is the asteroid being mined (art/asteroid.webp, a render of a CC0 model), stats show the game's models instead of labels, rule cards say it short ("Cargo full / Sell ore"; the pickers keep the full sentences), and the rule list follows the rule that is firing. Filter: field 68% to 100%, flat 62% to 18%, words 45 to 13. Checked: minebot.test.mjs, checks/first-minute.py, checks/rules-readable.py; frames at 915x412 touch, 412x915 touch, 1280x720. Not checked: a real phone, a full ten-wave win by hand.
