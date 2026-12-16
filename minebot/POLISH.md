# Minebot polish list

## DOING

## NEXT
- [ ] back-over-title - on both phone sizes the BACK button sits on the first words of the title - the name of the game is unreadable - done when the title starts clear of BACK at 915x412 and 412x915
- [ ] land-rules-unreadable - on a sideways phone each rule reads "m... sel..." - you cannot program what you cannot read - done when both halves of both starter rules are readable at 915x412
- [ ] first-minute - nothing shows you the one thing to do (add "shoot pirates that are near") and the starter rules lose on wave 2 in half a minute - a new player loses without learning why - done when the first shift points at the fix and a player who follows it kills a pirate
- [ ] loss-says-why - "The pirates took the base on wave 2" does not say the drone never had a shooting rule - the loss teaches nothing - done when the end card names one rule to try
- [ ] up-rules-below-fold - on an upright phone "Program it" and the words box are at or under the bottom edge while the shift runs - you scroll away from the game to play it - done when a rule can be changed with the field still in view
- [ ] no-sound - mining, selling, a wave arriving and a kill are silent - it feels dead - done when each has a short sound and there is a mute
- [ ] ore-is-dots - asteroids are tan circles, the drone a yellow dot, pirates red triangles - placeholder art - done when each has a drawn sprite readable at phone size
- [ ] coach-line - "the Claude coach plugs in here" is a note about unbuilt work shown to players - done when that sentence is gone
- [ ] end-card-shows-field - the loss card drops over the field instantly - you never see the base fall - done when the last second plays before the card
- [ ] desk-empty-space - at 1280x720 the bottom fifth of the screen is empty while the field is 640 px wide - done when the field uses the height

## DONE
- [x] ui-plates - every button, dropdown, box and panel was a rounded CSS card - now riveted plates and cut-corner frames (minebot/ui/), with hover, pressed, disabled and focus states, and 40 px touch targets

## WAITING ON RJ

## FOR OTHER LANES
- arcade/fit.js: its BACK button and TAP FOR FULL SCREEN pill are rounded presets drawn over this game (and others).

## TICK LOG
- 2026-12-16 first tick: ui-plates. Checked: minebot.test.mjs; frames before and after at 1280x720, 915x412, 412x915, hover on desktop. Not checked: a real phone, a full ten-wave win.
