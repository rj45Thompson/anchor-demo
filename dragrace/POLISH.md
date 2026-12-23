# Drag Race polish list

## DOING

## NEXT
- [ ] sound-recordings - RJ 12-16: "we have a bunch of really terrible hand-generated sounds in this game, and I want them replaced with all AAA sounds". Here that is the engine, the tyre squeal and the wind (synthesised in houseofcars/audio.js; the UI and grind sounds are already recordings) - waiting for source recordings: find.py --usable has no tyre screech and no steady wind loop - done when all three play professional recordings
- [x] keys-line-mid-run - "Wait for the green" stays in the key hints after the launch, in second gear - stale text while driving - done when the hint drops that part once the light is green
- [x] slip-shift-recap - the result card pays for "1 perfect shift" but never says how each shift went - a player who wants to get better has nothing to go on - done when the card shows the run's grades in order
- [x] slip-land-short - on a sideways phone the result card shows the winner and nothing else without scrolling, so the cash you won is hidden - done when the winnings are visible on arrival at 915x412
- [x] slip-buttons-cut - at 1280x720 Try the clutch and Not yet are cut off by the bottom of the card - done when they are whole without scrolling
- [x] back-chip-strip - the arcade's rounded BACK chip is the last preset on the result screen's top row - done when the strip draws its own back plate

## DONE
- [x] slop-pass - every button and panel on the strip is the slip's plate set, MENU is a word (no gear emoji), and the times and BOG / SPIN read at 11 px or more on a phone; the slop filter says PASS
- [x] back-over-got-it - on a phone the arcade's BACK lay over the graphics note's Got it, so it could not be pressed; the note starts under BACK now (dragrace/load_check.py presses it)
- [x] roadside-trees - real trees (two Tripo models) stand along both walls of the strip; the far forest is unchanged
- [x] track-models - the light poles down the strip and the gantry over the finish line are the Tripo models (dragrace/models/)
- [x] start-lights-model - the start tree is the Tripo two-column model (dragrace/models/), with the run's own bulbs and glow on it; the plain post shows only if it fails to load
- [x] vfx-swap - nitrous fires a flame from the back of the car and tyre smoke is the baked effect from vfx/lib (the drawn puffs stay only if it fails to load); dragrace/vfx_check.py plays it
- [x] dr-loss-says-why - a lost race says what cost it: early shifts, late shifts, a slow start, or a quicker car
- [x] dr-idle-at-green - three seconds of green with no gas puts "Hold W to go" on screen ("Hold GAS to go" on a phone); first_race.py plays both
- [x] dr-first-race - until your first win the rival is slow off the line, so a clean first run beats Priya (by 0.61 s) and a mashed one still loses; dragrace/first_race.py plays both
- [x] auto-pill-overlap - mid-race AUTO was drawn on top of Sound on; it stands under the row now, and dragrace/auto_check.py measures it
- [x] ui-plates-slip - the result screen's buttons are slanted race plates (orange for Race again, steel for the rest) and the card is cut-cornered, with hover, pressed, disabled and focus states
- [x] shifting-fun - quick shift by default, a fair PERFECT window, a GOOD grade, a torque kick on good shifts (RJ 12-16)

## WAITING ON RJ

## FOR OTHER LANES

## TICK LOG
- 2026-12-23 round two (dragrace/LOAD_ROUND2.md): the night look (?night, opt-in), the loading screen is the finished picture, the garage says what each upgrade does and the slip what the setup is worth, the Hot Rod chosen in the garage now survives a reload. Checked: dragrace.test, story.test, strip_times (0.0000 s), strip_sims, garage_gain.test, car_visible 844x390 and 1280x720, launch_dark, no_circuit_data, tri_budget (315k), no_old_models, day and night; bot run 2.075 / 8.200 / 12.667 s both looks, fps 60; a new player by touch (garage item by item, slip after each). Not checked: a real phone, paint masks (not done).
- 2026-12-16 shifting fix (0cd2584) put on today's main, with 4c6b002 kept. Checked: dragrace.test and story.test, and a quarter mile at 1280x720 reacting to the shift light after 0.18 s (4 PERFECT, 12.29 s), 0.28 s (GOOD, GOOD, PERFECT, PERFECT, 12.46 s) and 0.40 s (LATE, GOOD, GOOD, PERFECT, 12.58 s). Not checked this tick: phone, the clutch and H gate.
- 2026-12-16 ui-plates-slip. Checked: dragrace.test and story.test; a full quarter mile driven to the result at 1280x720 and 915x412, frames read. Not checked: upright phone, a real phone, the garage screen.
- 2026-12-16 auto-pill-overlap. Checked: dragrace.test, story.test, auto_check.py (failed before the fix with #mute under AUTO, passes after); a mid-race frame read. Not checked: a phone, a real device.
- 2026-12-16 design review (14/24) and its first row, dr-first-race. Checked: dragrace.test, story.test, first_race.py (clean wins, masher loses). Not checked: a phone run, a person's reaction times.
- 2026-12-16 dr-loss-says-why and dr-idle-at-green. Checked: dragrace.test, story.test, first_race.py (win, loss with its reason, the green-light prompt). Not checked: the phone wording on a device.
- 2026-12-16 vfx-swap. Checked: vfx_check.py (effects load, nitrous flame, no page errors; frame read), dragrace.test, story.test, first_race.py. Not checked: tyre smoke by eye during a real wheelspin, a phone, sparks and dust (this strip has no contact or off-track).
- 2026-12-16 Tripo start lights fitted. Checked: a desktop frame at the green, dragrace.test, story.test, first_race.py. Not checked: a phone.
- 2026-12-16 Tripo poles and finish gantry. Checked: models load, a mid-run frame (poles), dragrace.test, story.test, first_race.py. Not checked: the gantry by eye, frame rate with the poles, a phone. Not fitted: the barrier (the walls carry the DRAG STRIP lettering), the coupe (a player car needs its own physics file).
- 2026-12-16 Tripo roadside trees. Checked: a mid-run frame, dragrace.test, story.test, first_race.py. Not checked: frame rate on a phone.
- 2026-12-16 back-over-got-it. Checked: load_check.py (failed on main before the fix), dragrace.test, story.test. Not checked: a real phone.
- 2026-12-17 play-test fixes: slip opens at its verdict, red light called at once, trackside cameras clear of the roadside trees, upright shift lights clear of the buttons. Checked: dragrace.test (new tree checks), story.test, first_race.py, load_check.py, new playtest_check.py (red, card, upright; failed on the live build before), a full run a frame a second at 915x412 touch and 1280x720. Not checked: a real phone, clutch mode's red light, an online race's red light. Slop filter still flags what was already live: the gear emoji on MENU, preset START / GAS / SHIFT buttons, 9px times on a phone.
