# Drag Race polish list

## DOING

## NEXT
- [ ] ui-plates-top - the top row (Phone pad, Sound on, Radio off, Motion on, Camera, Clutch off, Rain on, BACK) is dark pill buttons - same UI standard - done when they are image plates on PC and phone
- [ ] auto-pill-overlap - during a run the AUTO badge sits on top of another pill, whose last letter sticks out to its right - it looks broken - done when nothing shows behind or beside AUTO in a mid-run frame at 1280x720
- [ ] keys-line-mid-run - "Wait for the green" stays in the key hints after the launch, in second gear - stale text while driving - done when the hint drops that part once the light is green
- [ ] slip-shift-recap - the result card pays for "1 perfect shift" but never says how each shift went - a player who wants to get better has nothing to go on - done when the card shows the run's grades in order
- [ ] slip-land-short - on a sideways phone the result card shows the winner and nothing else without scrolling, so the cash you won is hidden - done when the winnings are visible on arrival at 915x412
- [ ] slip-buttons-cut - at 1280x720 Try the clutch and Not yet are cut off by the bottom of the card - done when they are whole without scrolling
- [ ] back-chip-strip - the arcade's rounded BACK chip is the last preset on the result screen's top row - done when the strip draws its own back plate

## DONE
- [x] ui-plates-slip - the result screen's buttons are slanted race plates (orange for Race again, steel for the rest) and the card is cut-cornered, with hover, pressed, disabled and focus states
- [x] shifting-fun - quick shift by default, a fair PERFECT window, a GOOD grade, a torque kick on good shifts (RJ 12-16)

## WAITING ON RJ

## FOR OTHER LANES

## TICK LOG
- 2026-12-16 shifting fix (0cd2584) put on today's main, with 4c6b002 kept. Checked: dragrace.test and story.test, and a quarter mile at 1280x720 reacting to the shift light after 0.18 s (4 PERFECT, 12.29 s), 0.28 s (GOOD, GOOD, PERFECT, PERFECT, 12.46 s) and 0.40 s (LATE, GOOD, GOOD, PERFECT, 12.58 s). Not checked this tick: phone, the clutch and H gate.
- 2026-12-16 ui-plates-slip. Checked: dragrace.test and story.test; a full quarter mile driven to the result at 1280x720 and 915x412, frames read. Not checked: upright phone, a real phone, the garage screen.
