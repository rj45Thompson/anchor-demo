# Minebot: the big rock and the base

What the player does: teaches the robot its rules as before, sends it to a place on the map, and builds a base from what it brings home. The old short game is still there as SMALL ROCK.

## Map
A world more than ten times the ground of the small rock (2220 x 1340 against 640 x 400), five places, home in the middle.

| Place | What is there | Why go |
|---|---|---|
| Home field | copper, close by | walls, guns, repairs |
| Silver Ridge (69 m) | silver under a stone arch | traps, lamps, mortars, every second step |
| Geode Hollow (60 m) | huge copper rocks with silver | fast copper once walls start to break |
| The Old Freighter (68 m) | the landmark; only a few star cores | dome steps |
| Ruby Rift (118 m) | ruby, dark and deep; slow without the bigger drill | every third step, second robot |

Quick to cross: a rail to each place, paid in ore, makes the ride about three times faster. The small map, a blue HOME arrow and a red arrow to the base are always on screen.

## Waves
Pirates come for the ore in the dome. 12 waves; the side is shown in the wave box as soon as the last wave is beaten, a banner and the base camera come 12 s before they land. From wave 5 two sides, later three.

| Pirate | What it does | What stops it |
|---|---|---|
| Raider | walks to the nearest thing | anything |
| Runner | fast, in swarms | coil trap, mortar |
| Armoured | shrugs off step 1 guns | mortar, step 3 guns |
| Cloaked | guns do not see it, climbs walls | lamp |
| Ram | breaks walls | mortar, repair |
| Captain (waves 6 and 12) | shells one spot, marked 1.9 s before | pulse breaks it off, repair |

## Building
One tap builds on the side that comes next (or the side tapped in the base view); the same button raises it when the places are full. Wall, 2 guns, mortar, coil trap, lamp on each of four sides, three steps each (lamp two), and three dome steps. REPAIR mends everything for copper. PULSE throws them back, once in 36 s.

## Mining against defending
Ore is the only money, so a robot at home earns nothing and a robot far away does not fight. The rule "when a wave is landing: guard the base" is the answer the game teaches at wave 2. Improvements of the robot cost the same ore as walls.

## Run, win, lose
9 to 12 minutes. Win: all 12 waves. Lose: the dome's hull is gone. Broken things stay as wrecks and come back with REPAIR; a wrecked robot costs only its load. A lost run keeps 60 % of its worth as credit, a won one 150 %. Credit buys lasting workshop steps. Rust Rock opens NIGHT SIDE (dark, more cloaked) at 8 waves beaten.

Saved: credit, workshop, best wave and wins per rock, and the run itself after every wave beaten (GO ON on the start card). Rules and the small rock's best stay in their old places, so old saves load.

## Balance
`node minebot/checks/base-balance.mjs 60 0` (and `60 1` for NIGHT SIDE). The players are programs: weak uses the starter rules, builds guns and a wall and misses half of its looks; normal knows walls, guns, mortars, silver; strong plans ahead, guards, fetches ruby.

RUST ROCK, 60 runs each:

| Player | Won | Waves beaten (median, lowest to highest) | Past wave 3 | Minutes |
|---|---|---|---|---|
| weak | 0 % | 6 (3 to 7) | 100 % | 6.2 |
| normal | 0 % | 9 (3 to 11) | 100 % | 9.0 |
| strong | 67 % | 12 (8 to 12) | 100 % | 11.0 |
| guns only | 0 % | 9 (7 to 9) | 100 % | 9.0 |
| walls only | 0 % | 6 (4 to 7) | 100 % | 6.4 |
| mortars only | 0 % | 9 (9 to 11) | 100 % | 9.1 |
| traps only | 0 % | 5 (5 to 7) | 100 % | 5.6 |
| no walls | 38 % | 10 (7 to 12) | 100 % | 9.9 |
| no guns | 42 % | 10 (6 to 12) | 100 % | 10.0 |

NIGHT SIDE, 60 runs each:

| Player | Won | Waves beaten (median, lowest to highest) | Past wave 3 | Minutes |
|---|---|---|---|---|
| weak | 0 % | 5 (2 to 7) | 98 % | 5.8 |
| normal | 0 % | 9 (3 to 10) | 100 % | 9.4 |
| strong | 70 % | 12 (8 to 12) | 100 % | 11.4 |
| guns only | 0 % | 7 (5 to 9) | 100 % | 7.5 |
| walls only | 0 % | 4 (3 to 6) | 100 % | 4.8 |
| mortars only | 0 % | 9 (4 to 9) | 100 % | 9.5 |
| traps only | 0 % | 5 (4 to 7) | 100 % | 5.8 |
| no walls | 52 % | 12 (7 to 12) | 100 % | 11.5 |
| no guns | 32 % | 10 (6 to 12) | 100 % | 10.3 |

The "only" and "no" rows are the strong player with one kind of building, or without one.

No building wins alone. On NIGHT SIDE walls matter less because the cloaked climb them; there it is the lamp.

## Several runs, workshop credit kept
`node minebot/checks/base-campaign.mjs [people] [level] [runs] [players]`: the same player again and again, who never plays better, only buys the cheapest thing in the workshop. A cell is mean waves beaten of 12, runs won, steps bought.

| run | normal, RUST ROCK | normal, NIGHT SIDE | weak, RUST ROCK | strong, RUST ROCK |
|---|---|---|---|---|
| 1 | 9.2, 2 %, 0 | 8.4, 0 %, 0 | 6.0, 0 %, 0 | 10.9, 53 %, 0 |
| 2 | 10.2, 22 %, 5 | 10.2, 33 %, 5 | 6.4, 0 %, 3 | 11.8, 93 %, 11 |
| 3 | 10.9, 52 %, 9 | 10.7, 30 %, 8 | 6.6, 0 %, 5 | 12.0, 100 %, 15 |
| 4 | 11.6, 77 %, 15 | 11.6, 73 %, 11 | 8.2, 0 %, 7 | 12.0, 100 %, 15 |
| 5 | 11.8, 87 %, 15 | 11.7, 83 %, 15 | 8.6, 0 %, 9 | 12.0, 100 %, 15 |
| 6 | 11.7, 85 %, 15 | 11.5, 75 %, 15 | 8.6, 0 %, 11 | 12.0, 100 %, 15 |
| 7 | 11.6, 78 %, 15 | 11.1, 55 %, 15 | 10.8, 30 %, 12 | 12.0, 100 %, 15 |

The middle normal player holds RUST ROCK for the first time in run 3 (97 of 100 by run 5) and NIGHT SIDE in run 4. A weak player never moves the robot out of the home field; the numbers here are for one who takes the weaker pirates when they are offered.

### Weaker pirates
After three lost runs on a rock that was never held, the end card offers TRY IT WITH WEAKER PIRATES (`EASE`: plates 65 %, bite 80 %), after six a second step (36 %, 60 %). The pay is the same; one tap on the start card turns it off. A weak player then holds RUST ROCK for the first time in run 8 (median of 40; 53 % of the runs 8, 78 % of the runs 10). On NIGHT SIDE from nothing it is 23 % in run 10. Without the offer nobody weak wins in ten.

Played in the browser by touch at 844x390, three runs in a row with one save, workshop bought by touch in between: lost at wave 9 (259 credit, four steps bought), held (1047 credit, nine steps), held. After the first win the workshop is almost full, and the third run was easy.

## The dome in danger
It cannot fall faster than 2.5 s from whole to half and about 5 s from half to nothing (`HOLD`). At half and at a quarter: a banner, an alarm, and one big button. `rescue()` guesses for every answer (repair, pulse, dome layer, gun, mortar, robot home) how many seconds it buys and the button shows the best; what buys less than 1.5 s is never shown, and when nothing helps the line above says when the pulse is ready. `node minebot/checks/base-rescue.mjs` plays every answer out from real fights: 136 moments, the button bought 9.2 s on average, at least 1 s in 99 %, within 1 s of the best answer in 89 %.

## How they move and fall
`gait()` and `fallen()` in view-base.js. Raider: rolls like a boat, tips over. Runner: hops and zigzags, somersaults. Armoured: stomps from side to side, falls on its nose. Cloaked: slides low, winds, goes up like smoke. Ram: backs off and hits, buries its horn. Captain: 2.7 s of his own when he lands (a tap skips it), sinks in five blasts.

## Sound
Guns, wall hits, rams, mortars, blasts and the Captain come from the side of the picture they stand on. Music: calm while digging, a pulse 12 s before a wave, drums in the fight, the low drums for the Captain and for a dome in danger (`tools/make_music.py`, made by us).

## Play log
`playlog.js`: every wave, build, repair, choice, long frame, kept on the device. SEND MY GAME LOG (pause card, end card) opens the phone's share sheet or copies it.
