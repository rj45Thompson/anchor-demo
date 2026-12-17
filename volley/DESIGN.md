# Saltwater Slam

2-on-2 arcade beach volleyball for the arcade. An original game: our own name, teams, athletes, courts, art and sound.

## Look and feel
- Look: cozy, cute voxel art. Two rigged voxel kids generated in Meshy (`models/boy.glb`, `models/girl.glb`), recoloured per team, on a
  voxel beach. No muscular or realistic athletes. UI is driftwood planks, rope and buoys.
- Feel: 2-on-2 arcade volleyball. A close side camera that follows the ball, high floaty passes into very fast spikes, a hard spike can
  bowl the receiver over, a lively crowd, and a short call-out after every point. Teams, courts, characters, art and music are our own.

## Rules
- Rally scoring to 15 (cup rounds to 11), win by 2, capped 4 points past that. Three touches a side; nobody touches twice in a row. A block is not a touch.
- A ball that lands in your court is their point; a ball that lands outside is a point against whoever hit it last.

## Moves (two buttons and a direction)
| Situation | HIT (J / Space / X on a pad / red buoy) | JUMP (K / X / A on a pad / blue buoy) |
|---|---|---|
| your serve | toss, then hit it as it drops | |
| first touch | bump it up to the front | |
| second touch | set it at the net; met in the middle of the arms it is PERFECT and glows | |
| third touch, in the air | spike, aimed with the direction | jump |
| third touch, on the sand | send it over | |
| ball too far, coming down | dive and dig | |
| they are attacking | | jump at the net to block |

A perfect set spiked at full reach is a SUPER SLAM: faster, on fire, and it knocks down anyone who does not meet it cleanly.

## Teams
Power = spike speed, speed = running, jump = height. Dune Dogs (all 3s), Gull Gang (fast), Pier Pressure (jumps), Barnacle Bros (power),
Tide Witches (4s), and the final: The Leviathans.

## Modes
Saltwater Cup (pick one of five teams, beat the other four and then the Leviathans; progress is saved), quick match on three levels,
and two players on one screen, together or against each other: P1 WASD + J/K, P2 arrows + . and / or a gamepad.

## Files
- `core.js` rules, ball physics, computer players. No DOM. `node volley/volley.test.mjs`
- `world.js` the 3D beach and the kids (three.js 0.182, MIT, served from `vendor/`). Draws the match, changes nothing in it.
- `main.js` menus, HUD, input (keys, mouse, gamepad, touch). `audio.js` recorded sound and music (cut by `tools/sfx_recipe.py`).
- `ui/` logo, buttons, panels and touch controls (from the Tripo batch: an image generator and renders of Tripo models), plus the bitmap fonts.
- `tests/play.py` plays it in headless Chrome at PC, phone and upright sizes.

## Slices
1. Court, ball, bump over the net. 2. Bump, set, spike, shadow. 3. 2-on-2, scoring, serves. 4. Super spike, blocks, dives.
5. Teams and a tournament. 6. Couch 2 players. 7. Art, sound and music. Then polish. Online later.
