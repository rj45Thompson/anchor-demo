# Suds & Thunder: polish list

Live: https://rj45thompson.github.io/anchor-demo/brawler/ and the SUDS & THUNDER cabinet in the arcade.
Checks: `node brawler/brawler.test.mjs`, `py -3 brawler/tests/play.py <screenshot folder>`, `py -3 brawler/tests/tour.py <screenshot folder>` (everything past the first street), `node arcade/arcade.test.mjs`.

## NEXT
1. Slice 7: art, sound and music pass: listen to each tune, give each area one landmark, impact stars on hits.
2. Balance: play each area as a first-time player with no shopping, then with shopping; time each leader and tune health and damage so the game can be finished in about 20 minutes.
3. A knocked-out partner in 2 players should come back when the other walks to the next area.
4. The washing lines read as floating squares when the line is off the top of the frame; hang them where the line shows.
5. Upright phone: the street takes the middle third and the road fills the bottom; move the camera so the fighters are bigger.
6. The area banner and a leader's name fade out behind the buildings' signs and are hard to read; give the banner a ticket plate.
7. Say which way to go: an arrow plate after a street is quiet for a few seconds, and "beat N more" while a gang still holds the area.

## DONE
- Slice 1: design, first street with pigeons, title, touch pad, cabinet. 7182b08
- Slices 2 to 6 played in the browser on PC and phone (tests/tour.py): grab and throw, can, pipe, jump kick, shop and food, a learned special, the four leaders, rest and save, Continue, player 2, game over, the ending.
- Slice 7: a landmark in each area (washing machine, crane, dumpling, abacus, steam iron), ink impact stars on hits, area names on a ticket plate, a tune per area and a leader tune.

## WAITING ON RJ

## FOR OTHER LANES

## MESHY CREDITS
None spent (budget about 300).

## TICK LOG
- 2026-12-16 slices 1 to 6 built. Checked: 66 rule checks, play.py and tour.py on 1280x720, 915x412 and 412x915, frames read. Not checked: sound by ear, a real gamepad, a full run without scene set-up, a real phone.
- 2026-12-16 slice 7: landmarks, impact stars, banner plate. Checked: 66 rule checks, play.py on all three shapes, tour.py on PC, landmark frames read. Not checked: music and sound by ear.
