# core: what is missing (and what a player would notice)

Ranked by: how many games it helps x how much a player notices / how much work it is. Sources: our own inventory (docs/INVENTORY.md),
the GitHub search (docs/GITHUB.md), the clipping trial and tool-type table, our doubles list, and RJ's own list.
"Free tool" names only tools with a permissive licence (MIT, BSD, Apache-2, ISC, CC0); nothing is downloaded or installed until RJ approves it.

## The top of the list (a player would see or hear these)

| # | Missing | What the player notices | Games it helps | Work | Free tool / our plan |
|---|---|---|---|---|---|
| 1 | **One sound mixer** | No game stays loud after you mute; nothing keeps playing in a hidden tab; the music dips under big sounds; no clipping. | all | medium | build on `audio/sound.js` (13 users). Spec: docs/SOUND_SPEC.md. First tool, Wobble Tower is the pilot |
| 2 | **No-clip (collision checker and camera)** | Claws, arms and the camera stop going through walls; monsters stop poking out of corridors. | Don't Move, Suds, Quake, School, drag race, Bomber | medium | `three-mesh-bvh` (MIT). Trial: 16 clipped frames per 6000 down to 0 with a capsule; chase camera from 367 bad frames to 0. The checker comes first |
| 3 | **Lost-finger-safe touch input** | A thumb that slides off or an app switch no longer leaves the character running. 385 of 400 phone button taps arrived; one lost "down" is gone for good. | all phone games | small | repeat every button change with a number, hold a press one frame, reset on blur; test with 5 % and 15 % lost packets |
| 4 | **Joins and seats (one join panel)** | Same room code, same panel and same reconnect in every online game. Today 8 private versions. | online games | medium | the drag race online core is the base; Trystero line is copied into 4 games |
| 5 | **Feel in one call ("punch")** | Hits feel the same weight everywhere: freeze frames, shake, squash, number pops, combo counter, vibration. | all action games | small | start from `vfx/lib/fx.js` and `kit/juice.js` |
| 6 | **Warnings before hits and a fairness checker** | No hit comes without warning; a scripted careful bot must be able to survive. (Slingshot Sumo has the first version.) | all fighters | small | extract from Sumo: tell + dodge-bot test |
| 7 | **Cloth and strands** | Capes, flags, nets and dreadlocks that swing and never go through the body. | Suds, tiki bartender, Saltwater Slam net | medium | built: `core/cloth` and `core/skeleton`; no game uses them yet |
| 8 | **Enemies that find you (navmesh + steering)** | Monsters walk round things instead of into walls. | OG tower defense, swarm break, Don't Move, Quake | big | `recast-navigation` or `three-pathfinding` (MIT). `yuka` tested: not needed for surrounding (`core/crowd` does it) (our hand-made slots are better: 0.05 vs 0.8 unevenness, 4 us a frame); only for smooth steering and obstacle avoidance |
| 9 | **Physics ragdoll and rigid bodies** | A knocked-out body flops and piles on crates. | Don't Move, shatterbelt, drag race, ring roll | big | `cannon-es` tested: works and is deterministic, but 5-10x dearer than ours (1.0-2.4 ms vs 0.13-0.33 ms a frame), so not needed for fighters; only where a body must pile on props. Numbers in docs/TRIALS.md. Otherwise merge brawler's and Void Titan's Verlet ragdolls |
| 10 | **Foot and hand placement (IK)** | Feet stand on the ground, hands hold things. | Don't Move, Suds, volley | medium | small two-bone solver of our own, or `closed-chain-ik-js` |

## The second part (valuable but less seen)

| Missing | What it gives | Note |
|---|---|---|
| Camera that checks walls and has fight framing | cameras never inside a wall; fighters framed together | merge camkit's maths + Void Titan's framing + the no-clip spring arm |
| One effects library | one burst/trail/decal/flash set instead of five (about 100 KB of private files) | compare side by side first |
| Loading screen everywhere | a percent bar and never a black screen | `core/loading` exists; no game uses it yet |
| Language file, colour-blind and calm mode, kid setting | everybody can play | none yet |
| Tutorial by showing one gesture, hints that fade | no text walls | none yet |
| Settings + mute + pause menu as one panel | the same menu in every game | `kit/ui.js`, `kit/game.js` have most of it |
| Saves with versions | progress that survives updates | Void Titan's `save.js` is the model |
| Replays and share clip | send a clip of your best moment | none yet |
| Weather, day and night, water | rain, wet floors, waves | the beach world has day/night and sea; nothing shared |
| Post effects (bloom, outline, grading) | a richer look on phones | `postprocessing` is Zlib (RJ must approve); `N8AO` is CC0 |
| Breakable blocks, destruction | boxes and rocks that break | Astro's new block rocks first; `three-pinata` has no licence file, so only learn from it |
| Level and arrangement editor | build levels without code | none yet |
| Procedural level generation | new floors each time | per game today |

## Tools for us (nobody sees them, but they find bugs)
Random-play bug finder (`kit/sim.js` is the start), fairness simulator, film and still recorder (`kit/shot.mjs`, `kit/video.mjs`), frame-time meter (`kit/fps.mjs`),
load budget per game, dead-code finder (our DOUBLES list is the first one), a debug-draw panel.

## What the inventory changes in this list
- Sound is not "missing": the best engine is already shared by 13 files. What is missing is the mixer around it (limiter, one mute, hidden tab, ducking, meter) and moving the 8 private copies onto it.
- Input, camera and effects each have a small shared base with many users (camkit 11, vfx/lib/fx.js 10, kit/input.js + pad.js 5) next to large private versions: the work is to move users over, not to write new code.
- Online is the clearest case of copy-paste: Trystero line and room-code alphabet copied into 4 games.
