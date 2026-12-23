# Suds & Thunder: fight requirements, measured (RJ 12-22; producer's order from lobby master)

Prior art read: Street Fighter II / 6, Streets of Rage 4, Final Fight, Tekken 8, Guilty Gear-style gatling chains; design notes on input buffering, cancels and frame data
(Game Developer, "What Makes Fighting Games Feel Smooth", frame-data pattern articles, Sega Retro SoR4 systems page, Prima guides). Ideas only, nothing copied.
Frames are 1/60 s. Status: DONE (in the game and tested) | PART | TODO. Rounds: 1 = this list + turning models, 2 = buttons, 3 on = fighting from the top of this table.

## A. The numbers per blow (measured from MOVES in core.js by `node brawler/tests/frames.mjs`)
| blow (button) | startup | active | recovery | total | damage | reach m | knock-back | target startup | status |
|---|---|---|---|---|---|---|---|---|---|
| jab (LP) | 4 | 5 | 7 | 16 | 6 | 1.25 | 1.6 | 4-5 | DONE |
| hook (MP) | 9 | 7 | 14 | 30 | 11 | 1.3 | 3 | 8-10 | DONE |
| upper (HP, launches) | 12 | 7 | 16 | 35 | 12 | 1.3 | 5.5 down | 12-16 | DONE |
| front kick (LK) | 5 | 5 | 12 | 22 | 11 | 1.6 | 6 | 5-7 | DONE |
| roundhouse (MK) | 10 | 6 | 17 | 33 | 14 | 1.55 | 3.2 | 9-11 | DONE |
| heavy kick (HK) | 18 | 8 | 20 | 46 | 19 | 1.65 | 7 down | 14-18 | DONE |
| cross (chain) | 5 | 5 | 7 | 17 | 7 | 1.3 | 1.8 | - | DONE |
| spin (special) | 6 | 37 | 8 | 51 | 17 | 1.7 | 6 down | - | DONE |
| slam / charge (boss) | 25 / 33 | 7 / 39 | 25 / 21 | 57 / 93 | 32 / 18 | 2.7 / 1.6 | 7-8 down | readable tell | PART |

## B. Requirements
| # | Requirement | Source | How we measure it | Today | Target | Status |
|---|---|---|---|---|---|---|
| 1 | Startup / active / recovery per button, light fastest, heavy slowest and strongest | frame-data design articles; SF | table A, `frames.mjs` | light 4-5, medium 9-10, heavy 12-18 | light 4-7, medium 8-13, heavy 12-18 | DONE (tests/strength.mjs) |
| 2 | Hit-stop scales with strength | all | `feelseq.py`: frames frozen | 30 / 45 / 60 / 90 ms | same | DONE |
| 3 | Hit-stun scales with strength (so a light can combo into a medium) | SF "hit confirm", frame advantage | frames in `hurt` after each blow | light 0.20 s (12 f), medium 0.30 s (18 f), heavy 0.40 s | same | DONE (tests/strength.mjs) |
| 4 | Cancel: light > medium > heavy > special, only after the blow lands | SF Alpha / Guilty Gear gatling | `cancel.mjs` | light > medium > heavy | add > special (cost health) | PART |
| 5 | Input buffer, one size for every move | fighting-game buffer notes, Tekken 8 | seconds | 0.18 s (move buffer 0.25 s) | one value, 0.18 s | PART |
| 6 | Block with block-stun and push-back; chip damage; perfect-block parry | SF, SoR4 (no block, defensive special) | `meet()` in unit tests | chip 12%; block-stun 0.12 / 0.18 / 0.26 s and push-back 1.5 / 2.4 / 3.4 m/s by strength; parry in 0.3 s | same | DONE (tests/turns.mjs) |
| 7 | Counter hit: hitting a foe in his startup does more damage and stuns longer | SF6, Tekken | damage on a foe in startup vs after | x1.3 damage and +50% stun on a foe caught in his own startup; 'counter' flag on the hit event | same; felt not read: 0.085 s freeze, a 1.7x spark, a stronger shake, its own two-tone ping | DONE (tests/strength.mjs) |
| 8 | Enemies take turns and announce attacks (no three at once without a tell) | SoR4, Final Fight | max enemies attacking at once; tell length | one Butcher attacks at a time, starts at least 0.7 s apart (bosses may overlap one); '!' mark over a winding-up foe, red for the ones to dodge; boss growl | same | DONE (tests/turns.mjs) |
| 9 | Combo counter and damage scaling | SF6, juggle points | counter on screen; damage per blow in a string | counter DONE; scaling 10% per blow to 50% | same | DONE |
| 10 | Whiff punish: a missed heavy leaves the attacker open | all | recovery frames of a miss vs a hit | a miss leaves +30% recovery (hook 0.55 s hit, 0.65 s miss) | +30% | DONE (tests/strength.mjs) |
| 11 | Camera and sound punch, finisher slow-motion | all | `feelseq.py` | shake, flash, slow-mo, sound variation | same | DONE |
| 12 | Models are 3D: they turn through the angles (0.12-0.18 s), face the foe's real direction in depth, lean into blows; the LOGIC direction is instant | RJ; Tekken 3D | drawn vs logic angle: never > 30 degrees for > 0.2 s | side-on, snapped | 0.14 s longest stretch over 30 degrees (tests/turn.py), 90% of a turn in 0.14 s | < 0.2 s | DONE |
| 13 | Facing rule: one function, the blow goes where the body faces | RJ | `faceall.mjs`, `brisket.mjs`, `brisket_touch.py` | 0.14% of 13,135 blows | < 0.2% | DONE |
| 14 | Arcade pad: 3x2 grid light/medium/heavy, jump + block at the edges, grab = LP+LK, special = HP+HK, each also one tap on a small plate that lights when usable; every target >= 44 px; old layout kept as an option | SF arcade, RJ | 44 px check at 844x390, no overlap | first version (10 buttons) | round 2 | round 2 |
| 15 | Juggle limit, wake-up invincibility, wall bounce | SF, SoR4 | `brawler.test.mjs` | 3 juggles, 0.35 s, bounce | same | DONE |
| 16 | Defensive special (invincible, throws foes back) | SoR4 | tests/defend.mjs | special while blocking: 14 health, 0.42 s untouchable, throws everybody around you back | same | DONE |
| 17 | Throws beat block; grab break | SF | tech window | no tech | 10 f tech window | TODO |
| 18 | Jump: low, committed, recovery | Final Fight | `jumpnum.mjs`, `jumpedge.mjs` | 0.77 m, 0.47 s, 6 f recovery | same | DONE |
