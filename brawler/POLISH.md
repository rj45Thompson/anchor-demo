# Suds & Thunder: polish list

Live: https://rj45thompson.github.io/anchor-demo/brawler/ and the SUDS & THUNDER cabinet in the arcade.
Checks: `node brawler/brawler.test.mjs`, `py -3 brawler/tests/play.py <screenshot folder>`, `py -3 brawler/tests/tour.py <screenshot folder>` (everything past the first street), `node arcade/arcade.test.mjs`. One scene on all three screens in one picture: `py -3 brawler/tests/look.py`.

## NEXT
1. Two players arrive on a new street on the same spot, one drawn on top of the other so Mags is almost hidden. Set them down side by side.
2. Landscape phone with two players: the area banner covers Dez's health bar. Keep the banner clear of the bars.
3. The exit signpost stands on the walking strip, so its pole runs through a fighter's head as they arrive. Move the post back against the wall.
4. Upright phone: the street takes the middle third and the road fills the bottom; move the camera so the fighters are bigger.
5. Say which way to go: an arrow plate after a street is quiet for a few seconds, and "beat N more" while a gang still holds the area.
6. Music and sound: record a minute of each tune and the hit sounds, check levels and fix what clashes; nothing has been checked by ear yet.
7. The washing lines read as floating squares when the line is off the top of the frame; hang them where the line shows.
8. The building signs run behind lamp posts, awnings and the landmarks (FRESH SOCKS behind the washing machine, WIGS under the market awning); keep them clear of the sign text, shop names first.
9. The area name top right has no backing and washing squares pass behind it; put it on a small plate.
10. Time each leader with and without shopping and tune health and damage, so the game can be finished in about 20 minutes.
11. The BACK button from the arcade sits on top of a washing square and reads as part of the street; check it is easy to find on all three screens.

## DONE
- Slice 1: design, first street with pigeons, title, touch pad, cabinet. 7182b08
- Slices 2 to 6 played in the browser on PC and phone (tests/tour.py): grab and throw, can, pipe, jump kick, shop and food, a learned special, the four leaders, rest and save, Continue, player 2, game over, the ending.
- Slice 7: a landmark in each area (washing machine, crane, dumpling, abacus, steam iron), ink impact stars on hits, area names on a ticket plate, a tune per area and a leader tune.
- Balance at the way in: nobody comes for 3 s after walking into a gang's street, the first three come one at a time, the next three in pairs. 6914e84
- Two players: a knocked-out partner is up again, on half health, when the other one walks to the next street. 13e7867d
- Fighters keep a body's width between them when they trade punches; a jab and a grab still reach from there. 2b286c6b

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
