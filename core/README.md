# core: the shared game tool library

**Looking for a module? [INDEX.md](INDEX.md) (made from the code, always current). Starting a game? [NEW_GAME.md](NEW_GAME.md).** The notes below are from 24 Dec 2026: where they count users ("no game uses it yet"), INDEX.md is right.

One folder of small, plain tools that many of our games can share, so a fix is made once and every game gets it.
Each tool below starts with two lines (what it is, what a player notices), then the facts.
State words: **solid** = several games use it and it is tested. **young** = built and tested, few or no games use it yet.
**scattered** = the job is done today, but separately in many games. **missing** = nobody has built it (see MISSING.md).
Numbers come from `docs/INVENTORY.md`, a real count of who loads what on main (24 Dec 2026): "used by" = files that load the tool.
Rules for every tool: plain module, no build step, works alone, no game words inside, fast on a phone at 4x slow, cleans up after itself, same seed = same result, tests in node.

---
## Sound   *scattered* (the best engine is shared; 8 games have their own)
- Play named sounds with several takes, in 3D, loops, ducking, mute.
- A player notices: mute really mutes, a hidden tab is silent, music dips under big sounds, no clipping. **Today faults keep coming back** (each game has its own mute key).
- Lives at `audio/sound.js` (13 KB, used by 13 files: Wobble Tower, Tide Pals, party, puzzle words, volley, rimriot...). 20 sound files exist in all; none but Void Titan and Jukebox have node tests.
- Next: `core/sound` = this engine plus one last volume knob with a level meter, one mute key for the whole arcade, silent hidden tab. Spec in `docs/SOUND_SPEC.md`.

## Touch and gamepad input   *young*
- One thumb-stick with buttons and chords for phones and pads, plus tap and drag modes.
- A player notices: the thumb that slides off or an app switch no longer leaves the character running. **Today** a lost "button down" over the relay is gone for good (385 of 400 taps arrived).
- Lives at `kit/input.js`, `kit/pad.js` (11 KB, used by 5 files; tested in node and in a browser). 8 other private versions exist (Tidewall's alone is 30 KB).
- Next: lost-press safety (repeat each change with a number, hold a press one frame) and a reset on blur.

## Camera   *solid for follow and shake*
- Smooth follow, shake, and fitting the picture to portrait or landscape.
- A player notices: steady, comfortable pictures. **Not yet:** a camera that never goes inside a wall.
- Lives at `camkit/camkit.js` (2 KB, used by 11 files) and `gameui/camsetup.js` (23 KB, used by 7). Four big private cameras (7 to 30 KB) stay for now.

## Effects (juice)   *scattered*
- Bursts, trails, hit stop, number pops.
- A player notices: hits feel the same weight in every game.
- Lives at `vfx/lib/fx.js` (3 KB, used by 10 files, works with three r128, 0.175 and 0.182) and `kit/juice.js` (3 KB, 1 user). Four large private effects files (about 100 KB) do the same job.

## Cloth and strands   *young*
- Capes, flags, nets, dreadlocks and ropes that swing and never poke through the body.
- A player notices: living cloth and hair instead of stiff shapes.
- Lives at `core/cloth/` (on main; plain module, tests, demo page). No game uses it yet. See `core/cloth/README.md`.

## Loading screen   *young*
- A loading bar with a percent that never blocks PLAY.
- A player notices: no black screen while a game loads.
- Lives at `core/loading/` (7 KB). No game uses it yet; two private loading screens exist (drag race 24 KB, D-Day 4 KB).

## Ragdoll   *scattered*
- A body that flops when a fighter is knocked out.
- A player notices: knock-outs that look different every time, not a canned fall.
- Three solvers today: `brawler/ragdoll.js` (5 KB, 2 users), `void-titan/ragdoll.js` (20 KB, 4 users), `blueprint/city/rag.js` (7 KB). Tested: the physics library cannon-es works and is deterministic but is 5 to 10 times dearer than ours, so ours stay for fighters and cannon-es is only for bodies that must pile on crates (numbers in `docs/TRIALS.md`).

## Blocks and the 3D beach world   *young*
- Smooth voxel-block meshes, the beach/sea/crowd world, a ladder of rivals, a results panel.
- A player notices: the Saltwater look in Wobble Tower and Slingshot Sumo.
- Lives at `kit/voxel.js`, `kit/stage3d.js`, `kit/ladder.js`, `kit/game.js` (42 KB in 4 files; two games).

## Hit feel (punch)   *young*
- One call that freezes, shakes, squashes, pops a number, throws sparks and buzzes the phone, all scaled by how hard the hit was.
- A player notices: hits feel the same weight in every game; a finisher is heavier than a jab; a phone buzzes on a big hit.
- Lives at `core/punch/` (plain module, node test, 2D and 3D demo pages). It calls `kit/juice.js` (2D), `anim` createImpact and `vfx/lib/fx.js` (3D) and returns the hit-stop in seconds for the game to apply to its own clock. Coconuts, Beach Keeper, the party games and Minebot use it; `core/punch/list.test.mjs` keeps the list. See `core/punch/README.md`.

## The first minute (first)   *young*

One hand shows the gesture, a new player gets more time until the first success, help comes back after failures. `core/first/`, see its README.

## Cuttable rocks   *young*
- Rocks made of cubes that get holes where the beam hits, break into loose pieces and show hidden gems.
- A player notices: mining that digs into the rock and breaks it apart, instead of a rock that just shrinks. The same rock and the same holes on every phone in an online game.
- Lives at `core/carve/` (on main; plain module, node tests, demo page `core/carve/demo.html`). One hit costs 0.34 ms here, 1.4 ms at 4x slow; one remesh pass per frame; a hit is five small integers. No game uses it yet (Astro Miner next). See `core/carve/README.md`.

## Online seats   *scattered*
- Connect players and phones: room codes, seats, reconnect.
- A player notices: the same join panel and reconnect in every online game. **Today 8 private versions;** only the relay address is shared (17 users, 0.3 KB).
- The most expensive double, so moved last (riskiest).

## Saves   *scattered*
- Keep progress and settings.
- Lives at `void-titan/save.js` (18 KB, 13 users, one game family); everything else uses its own localStorage keys.

## Test helpers   *young*
- Play a game with bots to check balance, fairness and find bugs; film and still recorders; a frame-time meter.
- Lives at `kit/sim.js`, `kit/short.js`, `kit/shot.mjs`, `kit/video.mjs`, `kit/fps.mjs`.

---
## Order of work
1. Sound (Wobble Tower is the pilot). 2. Touch input with lost-press safety. 3. Join panel and online seats. 4. Loading screen. 5. Camera. 6. Effects. 7. Breakable blocks. 8. Ragdoll. 9. Cloth.
A game only moves onto core when it gets better (fewer bugs, a better look or feel, a smaller load), one tool, one game, one commit, with a before/after film and numbers.
Pop Stack is frozen. No big move in a week when a game goes to families or a portal.

No pictures or live demo pages for the tools yet (cloth has its own demo). `core/index.html`, the phone page, comes after the first tools are in.

## Where to look next
`MISSING.md` (what we do not have, ranked by what a player notices), `docs/INVENTORY.md` (every version of every job), `docs/GITHUB.md` (free tools on GitHub we looked at), `docs/TRIALS.md` (three libraries we tested), `docs/SOUND_SPEC.md`.
