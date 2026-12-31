# Don't Move: bug list (first list, 12-23)

State: FIXED = in this branch and checked; OPEN = known, not built; TO FIND = the touch-play pass (3 floors x 2 formats, video) has NOT been done yet, so the long tail below is empty on purpose.

| # | What a player sees | Where | Picture | Cause | State |
|---|---|---|---|---|---|
| 1 | A knife flashes in front of the screen on every swipe | all floors | for-rj/dontmove-swipe-844x390.png | main.js stroke() showed weapon-blade.glb for 0.34 s | FIXED (66f7afdd) |
| 2 | Swipe mark thin, hard to see, a chain of pieces | all floors | same | fx.js drew each piece alone | FIXED (66f7afdd): one smoothed tapered ribbon, 3x wide |
| 3 | A creature appears in a flash, mid-room | floor 1 0:20 onward, every floor | for-rj/dontmove-entrances-round3.png | monsters.js switched root.visible on at 2-3 m | FIXED: stays hidden for its cue, then a solid black shape comes in from deeper and the light comes up on it; frame test floors 1+2 pass |
| 4 | Creature reaches you while it is still coming up | fights | n/a | no lead time | FIXED: each entrance has a lead (1.15-1.45 s) in which it cannot hit |
| 5 | Ghost (see-through) creature in the first frames | entrances | round3 sheet | opacity fade | FIXED: body solid, colour only |
| 6 | Health bar + name hang over an empty corridor | far creatures | round3 sheet | bar drawn when the model was in the fog | FIXED: bar only when lit and >= 1/5 of the picture tall |
| 7 | "THE WARD" / "GREEN = SAFE TO CUT" / "swipe across it to cut" over the entering creature | floor 1 | round3 sheet | banners ran on their own clock | FIXED: held while a creature enters; place name goes when the first thing comes |
| 8 | DON'T MOVE words and STAY STILL screen in the blackout | the "face" beat | round3 sheet row face | words started with the creature | FIXED: 1.0 s after it stands there |
| 9 | Ceiling creature stands on the floor for one frame before ABOVE YOU | the ceiling entrance | round3 sheet row 3 | position taken from the floor anchor until the drop | FIXED: held above the ceiling from frame 1 |
| 10 | Sleeper too easy: any cut wakes it and it is an ordinary fight | floor 3 creep | for-rj/dontmove-typez-*.png | core.js slash() woke it | FIXED: Type Z (armour, neck only) |
| 11 | No creature that punishes cutting | floor 2 | for-rj/dontmove-blind-*.png | none built | FIXED: The Blind One |
| 12 | HUD too small on a phone (hearts, weapon icons, pause) | all | n/a | sizes | FIXED: 1.4x, brighter |
| 13 | Warden pops in late on floor 3 (model loads when needed) | floor 3 | n/a | need() ran at floor 3 | FIXED: loaded with floor 1's batch |
| 14 | Side entrance has no hand round the corner | side-l, side-r | n/a | not built | OPEN |
| 15 | Behind entrance has no shadow thrown past you | behind | n/a | not built | OPEN |
| 16 | Ceiling entrance has no dust | ceiling | n/a | not built | OPEN |
| 17 | Sounds for the entrances and for Type Z / the Blind One | all | n/a | audio/dontmove (bank, c5878342) wired LOCALLY | HELD: nothing ships until RJ says which sounds are good |
| 18 | Death page: one-line reason for every death | death page | n/a | moved / heard / reached / spiders have a line; the Blind One uses "it heard you" | PARTLY: check the rest in the touch pass |
| 19 | Creatures floating, inside walls, sliding feet, turning on the spot, heads off-screen | ? | ? | unknown until played | TO FIND |
| 21 | The picture stands still for 0.3 to 2.3 s on the title and behind the first pages | title, warning | n/a | three.js compiled each new material when it was first drawn, and waited | FIXED 12-31: js/bake.js compiles for all three passes (screen, puddle mirror, lamp shadow) first and draws after. What is left there is the browser opening its 3D context and textures going up |
| 22 | The picture stands still for 0.2 to 0.5 s when DON'T MOVE, STRIKE! or the blood on the lens first comes up | floor 1, the first hold | n/a | Chrome builds a paint for each new kind of 2D drawing on the graphics thread (seen in a trace); the word was also blurred again on every frame | FIXED 12-31: every kind is painted once on the title, invisible (REHEARSE in main.js); the glow is drawn once (words.js). A new overlay with a new kind of paint goes into REHEARSE too |
| 23 | Black slit at the corner where a wall ends | every turn | n/a | walls stand 0.43 m in front of the edge and did not reach round the corner | FIXED 12-31: left/right on each wall, stretch() |
| 20 | Floor 3 scripted player died in the entrance test (not a game bug: the test bot is weak) | floor 3 | n/a | bot | OPEN (test) |
