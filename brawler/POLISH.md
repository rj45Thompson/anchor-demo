# Suds & Thunder: polish list

Live: https://rj45thompson.github.io/anchor-demo/brawler/ and the SUDS & THUNDER cabinet in the arcade.
Checks: `node brawler/brawler.test.mjs`, `py -3 brawler/tests/play.py <screenshot folder>`, `py -3 brawler/tests/tour.py <screenshot folder>` (everything past the first street), `node arcade/arcade.test.mjs`. A whole game on the rules with scripted players, with times and knock-outs: `node brawler/tests/fullrun.mjs 2`. Frame rate with a full street: `py -3 brawler/tests/fps.py`. One scene on all three screens in one picture: `py -3 brawler/tests/look.py`.

## NEXT
The cozy voxel remake is live through step 7. Loop: MASTER_CHILD_LOOP.md.

1. Online co-op through the arcade lobby (couch co-op is finishable now; this is the second half of step 6).
2. Replace with Meshy: every fighter voxelised from a Meshy model (ten: Mags, Dez, four gang types, four leaders), then the street props and landmarks; the code-built voxel bodies are scaffolding. Done when a player sees Meshy-made fighters that still lose voxels and limbs. Pilot with Mags first (about 30 credits). Blocked until the games producer releases credits; take the next row meanwhile.
3. Landscape phone with two players: the area banner covers Dez's health bar.
4. Upright phone: the street takes the middle third and the road fills the bottom; move the camera so the fighters are bigger.
5. Say which way to go: an arrow plate after a street is quiet for a few seconds, and "beat N more" while a gang still holds the area.
6. Music and sound: record a minute of each tune and the hit sounds, check levels and fix what clashes.
7. The area name top right has no backing; put it on a small plate.
8. Two players on a phone: there is one touch pad, so player 2 stands still unless a gamepad is paired. Say so before they pick it.

## DONE
- Slice 1: design, first street with pigeons, title, touch pad, cabinet. 7182b08
- Slices 2 to 6 played in the browser on PC and phone (tests/tour.py): grab and throw, can, pipe, jump kick, shop and food, a learned special, the four leaders, rest and save, Continue, player 2, game over, the ending.
- Slice 7: a landmark in each area (washing machine, crane, dumpling, abacus, steam iron), ink impact stars on hits, area names on a ticket plate, a tune per area and a leader tune.
- Balance at the way in: nobody comes for 3 s after walking into a gang's street, the first three come one at a time, the next three in pairs. 6914e84
- Two players: a knocked-out partner is up again, on half health, when the other one walks to the next street. 13e7867d
- Fighters keep a body's width between them when they trade punches; a jab and a grab still reach from there. 2b286c6b
- Two players are set down side by side on a new street, both faces showing. 4d08e31d
- Voxel step 1: every fighter is built from voxels on the same skeleton (voxel.js), warm light, soft shadows on PC. 8ee3bcd4
- Voxel step 2: a blow takes voxels off where it lands, stuffing shows underneath, loose voxels fly, bounce and pile up; health coming back puts them back. 1d37de15
- Voxel step 3: arms and legs have their own health and come apart. One arm cannot lift a crate, no arms means headbutts and kicks, one leg hops, no legs drags; food and Nana's put them back. abf961a4
- Voxel step 4: knocked-out fighters ragdoll; an arm or leg that comes off flops into the street, can be picked up, swung and thrown (a dozen at most per street). 532f83e2
- Voxel step 5: every street is built of bricks (shopfronts, awnings, flower boxes, lamp posts between buildings), props are voxels, barrels and planters break; exit signposts moved off the walking strip. 357b64e8
- Voxel step 6 (couch): beaten gang members stay beaten after a knock-out, every third one drops a dumpling, leaders shake dumplings loose and keep their wounds for the rematch, each leader beaten toughens you up, credits at the end. Scripted players finish it: two in 16 to 34 min with 4 to 12 knock-outs, one in 45 to 57 min. 692f1607
- Voxel step 7: a full street (two players, three bakers, voxels flying) draws at 60 fps on the PC and 52 fps in phone emulation with the CPU slowed 4 times, up from 27. 163927c2

## WAITING ON RJ

## FOR OTHER LANES

## MESHY CREDITS
None spent (budget about 300).

## TICK LOG
- 2026-12-16 slices 1 to 6 built. Checked: 66 rule checks, play.py and tour.py on 1280x720, 915x412 and 412x915, frames read. Not checked: sound by ear, a real gamepad, a full run without scene set-up, a real phone.
- 2026-12-16 slice 7: landmarks, impact stars, banner plate. Checked: 66 rule checks, play.py on all three shapes, tour.py on PC, landmark frames read. Not checked: music and sound by ear.
- 2026-12-16 eased the start of each gang street. Checked: 78 rule checks (12 new, red before the fix), enemy counts and frames before and after walking into the market on all three shapes, play.py on all three, tour.py on PC. Not checked: leader difficulty, a real phone.
- 2026-12-16 knocked-out partner comes back on the next street. Checked: 86 rule checks (8 new, 2 red before the fix), Dez down and Mags walking into the market before and after on all three shapes, frames read, play.py on all three, tour.py on PC. Not checked: two gamepads.
- 2026-12-16 upgrade tick. The last four ticks each changed something a player sees, but each rewrote a throwaway browser script for its before and after frames: added tests/look.py (one scene, three screens, one picture) and put it in the procedure, with the nonstop rule and a guard against silent list edits. NEXT order stands (it is the order in GAMES_PLAN.md).
- 2026-12-16 fighters stop overlapping (grab range widened to match; tour.py caught that). Checked: 108 rule checks (22 new), before and after frames on all three screens, play.py and tour.py on all three. Not checked: a crowd of three on one side.
- 2026-12-16 two players arrive apart. Checked: 120 rule checks (12 new, 3 red before the fix), before and after frames on all three screens, play.py and tour.py on all three. Not checked: a real gamepad.
- 2026-12-16 voxel step 1. Checked: 152 rule checks (32 new), frames on all three screens, play.py and tour.py on all three. Not checked: frame rate with a full crowd, a real phone.
- 2026-12-16 voxel step 2. Checked: 165 rule checks (13 new), real punches and kicks on a baker with frames read on all three screens, play.py and tour.py on all three. Not checked: frame rate with a full crowd, a real phone.
- 2026-12-16 voxel step 3. Checked: 188 rule checks (23 new, red before), frames of an arm and a leg coming off on all three screens, play.py and tour.py on all three. Not checked: how it changes the difficulty over a full run.
- 2026-12-16 voxel step 4. Checked: 200 rule checks (12 new), frames of a knocked-out baker and a held arm on all three screens, play.py and tour.py on all three. Not checked: frame rate with many ragdolls at once, a real phone.
- 2026-12-16 voxel step 5. Checked: 210 rule checks (10 new), market frames on all three screens, play.py and tour.py on all three. Not checked: frame rate on a real phone.
- 2026-12-16 voxel step 6, couch. Checked: 222 rule checks incl. three full two-player games to the credits, fullrun.mjs six seeds each for one and two players, play.py and tour.py on all three screens. Not checked: difficulty with a human at the controls.
- 2026-12-16 voxel step 7. Checked: tests/fps.py before and after, 222 rule checks, play.py and tour.py on all three screens. Not checked: a real phone GPU.
