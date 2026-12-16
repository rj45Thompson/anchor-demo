# D-DAY: build and polish list

Live: https://rj45thompson.github.io/anchor-demo/dday/

## NEXT

1. Slice 6: sound and music (engines, the .50s, flak, the radio).
2. The barrel cooling rings read as a screw thread; give the jackets their real perforated look.
3. The receivers are two flat dark blocks in the bottom corners; add the spade grips, ammo chutes and some lit edges.
4. The top turret looking into the sun whites out half the view; hold the glare down.
5. Prop discs on the near aircraft read as grey plates from the front quarter; make them a blur that fades with angle.
6. Tracers can pass through our own wing and tail; add the gun cut-out for our own airframe.
7. A fighter more than 700 m out is a few pixels; give distant bandits a glint or a silhouette boost so they can be found.
8. Nothing tells you which side the hits on our ship come from; add a damage flash on that edge of the screen.
9. The bandit arrow's label can sit on top of an aircraft; give it a dark plate.
10. Overheated guns turn the whole receiver flat orange; only the barrels should glow.
11. In the tail position the station name sits on the top window bar; move it onto a small plate clear of the frame.
12. The modelled aircraft are plain: add the US star, the invasion stripes on the P-47 and the straight cross on the 109 and 190.
13. The spinning prop discs sit a little off the modelled propellers, and the modelled blades do not turn; place the discs on the hubs.
14. P-51, P-38, Spitfire and B-24 are still code-built and look plainer beside the modelled four; model them or upgrade their skins.
15. The bomb drop shot shows one or two bombs on empty cloud; frame our ship with the whole stick falling and flashes under the cloud at the end.
16. A run is six minutes with a quiet stretch between waves; let the player skip to the next contact when the sky is clear.
17. Hits from flak and fighters leave no mark on our ship; add holes of light and an engine trailing smoke as the airframe drops.

## WAITING ON RJ

## FOR OTHER LANES

- arcade/fit.js draws a rounded pill "TAP FOR FULL SCREEN" over every game on a phone, including this one's PC ONLY card (UI standard: no pill buttons).

## DONE

- Slice 1: the three turrets with swivelling twin guns, ring sight, tracers, overheating; dawn sky, overcast and sea; the combat box with six Allied types; PC ONLY card on phones; arcade cabinet.
- Slice 2: seven fighter waves (Bf 109G, Fw 190A) with attack runs and break-offs, hits, smoke, kills that fall and explode, an arrow to the nearest bandit, kills and airframe in the readout.
- Slice 3: instrument panel (altimeter, airspeed, azimuth and elevation dials, rounds, time to target, kills, airframe, barrel heat) and crew calls on the interphone (waves, kills by type, damage, navigator, bombardier).
- Slice 5: modelled B-17 (ours and the box), P-47, Bf 109 and Fw 190, lit by a sky environment map; the ball turret moved down to hang under the new belly.
- Slice 4: flak over the coast that thickens to the target, airframe damage and defeat, the bomb drop seen from outside, victory, and an after action report.

## TICK LOG

- 2026-12-16: slice 1 built and shipped. Checked: rules test, play.py (all three mounts, overheat, pause, both phone sizes), frames read. Not checked: a real mouse under pointer lock, a gamepad.
- 2026-12-16: slice 2 built and shipped. Checked: rules test for waves, hits and kills; play.py shoots down a fighter; frames read. Not checked: difficulty with a human hand on the mouse.
- 2026-12-16: slice 3 built and shipped. Checked: rules test for instruments and calls, play.py, frames read (panel narrowed once it covered a gun). Not checked: the panel on screens wider or narrower than 1280.
- 2026-12-16: slice 5 shipped ahead of 4, the models having arrived. Checked: each model's nose direction in a close frame, all three turret views, rules test, play.py at 59 fps. Not checked: load time on a slow connection (3 MB of models).
- 2026-12-16: slice 4 built and shipped. Checked: rules test (flak, both endings, a gunner who never fires loses, a good one wins), play.py to both results screens, frames read. Not checked: a full six minutes by hand.

## MESHY CREDITS

None from this game's 300. The four aircraft were made by the producer's session: 120 credits from the shared pool.
