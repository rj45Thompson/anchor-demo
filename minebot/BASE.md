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

Quick to cross: a rail to each place, paid in ore, makes the ride about three times faster. If the steps you want need an ore you have none of, and copper lies idle for 15 s, one yellow button says SEND IT TO SILVER RIDGE (or whichever place has the missing ore). The robot stays there until that step is paid, then comes home (`sendFor`, `errandStep`, `STUCK` in base.js).

The small map, a blue HOME arrow and a red arrow to the base are always on screen.

## Waves
Pirates come for the ore in the dome. A run is 6 waves and is won at the Captain; who goes on plays 7 to 12, with cloaked ones, rams and a second Captain; the side is shown in the wave box as soon as the last wave is beaten, a banner and the base camera come 12 s before they land. The first wave lands within 30 s of the first tap. Quiet time runs 1.5 times as fast (`ui.pace`), and pirates run until they are near the base (`RUSH`). From wave 4 two sides, from wave 10 three or four.

| Pirate | What it does | What stops it |
|---|---|---|
| Raider | walks to the nearest thing | anything |
| Runner | fast, in swarms | coil trap, mortar |
| Armoured | shrugs off step 1 guns | mortar, step 3 guns |
| Cloaked | guns do not see it, climbs walls | lamp |
| Ram | breaks walls | mortar, repair |
| Captain (waves 6 and 12) | shells one spot, marked 1.9 s before | pulse breaks it off, repair |

## What the screen shows, and when
The first tap on the start card starts RUST ROCK, even while the page still loads. Wave 1 shows WALL and GUN and nothing else to build. REPAIR comes when something is broken, PULSE, the map and the camera button after wave 1, the other buildings as waves are beaten (`reveal()` in ui-base.js). An ore is counted at the top once you own some. No text under 14 px.

No place name and no advice stands on the base: advice is a plate at the edge, what happened at the base is one or two short lines under the stores. The camera follows the Captain so that all of him is in the picture.

In a fight the camera goes to the side with the most pirates (`lookAtFight`). The last pirate of every wave falls in slow time, close up, with a big blast (`finale`).

## Building
One tap builds on the side that comes next (or the side tapped in the base view); the same button raises it when the places are full. Wall, 2 guns, mortar, coil trap, lamp on each of four sides, three steps each (lamp two), and three dome steps. REPAIR mends everything for copper. PULSE throws them back, once in 36 s.

## Mining against defending
Ore is the only money, so a robot at home earns nothing and a robot far away does not fight. The rule "when a wave is landing: guard the base" is the answer the game teaches at wave 2. Improvements of the robot cost the same ore as walls.

## Run, win, lose
About 5 to 6 minutes. Win: the Captain of wave 6. The win card pays at once and gives two choices: HOME, or GO ON to waves 7 to 12, which pay better (a loss there never touches the win). Lose: the dome's hull is gone. Broken things stay as wrecks and come back with REPAIR; a wrecked robot costs only its load. A lost run keeps 60 % of its worth as credit, a won one 150 %. Credit buys lasting workshop steps. Rust Rock opens NIGHT SIDE (dark, more cloaked) when its Captain is beaten once (6 waves).

Saved: credit, workshop, best wave and wins per rock, and the run itself after every wave beaten (GO ON on the start card). Rules and the small rock's best stay in their old places, so old saves load. A run stored when a run was 12 waves long gets its win card if it is past wave 6, and can go on.

## Balance
`node minebot/checks/base-balance.mjs 60 0` (and `60 1` for NIGHT SIDE). The players are programs: weak uses the starter rules, builds guns and a wall and misses half of its looks; normal knows walls, guns, mortars, silver; strong plans ahead, guards, fetches ruby; quick has no plan at all, it taps whatever is lit within a second and a half and uses the yellow button.

RUST ROCK, 60 first runs each, 6 waves:

| Player | Won | Waves beaten (median, lowest to highest) | Minutes |
|---|---|---|---|
| weak | 0 % | 3 (3 to 5) | 3.6 |
| normal | 20 % | 4 (3 to 6) | 4.3 |
| quick | 87 % | 6 (5 to 6) | 5.4 |
| strong | 18 % | 5 (4 to 6) | 5.3 |
| guns only | 0 % | 3 (2 to 4) | 3.6 |
| walls only | 0 % | 3 (2 to 3) | 3.5 |
| mortars only | 0 % | 3 (2 to 4) | 3.3 |
| traps only | 0 % | 2 (2 to 3) | 2.6 |
| no walls | 0 % | 4 (3 to 4) | 4.2 |
| no guns | 8 % | 5 (3 to 6) | 5.3 |

NIGHT SIDE, 60 first runs each:

| Player | Won | Waves beaten (median, lowest to highest) | Minutes |
|---|---|---|---|
| weak | 0 % | 2 (2 to 4) | 2.8 |
| normal | 3 % | 4 (2 to 6) | 4.2 |
| quick | 0 % | 3 (2 to 4) | 3.7 |
| strong | 48 % | 5 (4 to 6) | 5.5 |
| guns only | 0 % | 4 (2 to 4) | 4.3 |
| walls only | 0 % | 2 (2 to 3) | 2.7 |
| mortars only | 0 % | 3 (2 to 4) | 3.5 |
| traps only | 0 % | 3 (2 to 3) | 3.5 |
| no walls | 0 % | 4 (4 to 5) | 4.5 |
| no guns | 8 % | 5 (3 to 6) | 5.3 |

Going on to wave 12 with five workshop steps: normal 10 % and strong 38 % on RUST ROCK, 5 % and 77 % on NIGHT SIDE.

The "only" and "no" rows are the strong player with one kind of building, or without one.

No building wins alone. On NIGHT SIDE walls matter less because the cloaked climb them; there it is the lamp. Quick tapping beats planning on RUST ROCK (87 % against 18 %): early copper spent at once is worth more than ore saved for later.

## Several runs, workshop credit kept
`node minebot/checks/base-campaign.mjs [people] [level] [runs] [players]`: the same player again and again, who never plays better, only buys the cheapest thing in the workshop. A cell is mean waves beaten of 6, runs won, steps bought before the run.

| run | weak, RUST | normal, RUST | strong, RUST | quick, RUST | normal, NIGHT | quick, NIGHT |
|---|---|---|---|---|---|---|
| 1 | 3.4, 2 %, 0 | 4.3, 23 %, 0 | 5.3, 35 %, 0 | 5.9, 93 %, 0 | 3.6, 5 %, 0 | 3.0, 0 %, 0 |
| 2 | 3.8, 2 %, 1 | 4.7, 35 %, 3 | 5.7, 65 %, 3 | 6.0, 100 %, 6 | 4.3, 8 %, 2 | 3.5, 0 %, 1 |
| 3 | 4.1, 8 %, 3 | 5.3, 72 %, 5 | 6.0, 100 %, 8 | 6.0, 100 %, 10 | 4.7, 35 %, 4 | 3.6, 0 %, 3 |
| 4 | 4.9, 53 %, 5 | 5.6, 87 %, 9 | 6.0, 100 %, 11 | 6.0, 100 %, 12 | 5.8, 88 %, 6 | 4.3, 0 %, 5 |
| 5 | 5.3, 68 %, 9 | 5.8, 90 %, 12 | 6.0, 100 %, 13 | 6.0, 100 %, 15 | 5.8, 88 %, 10 | 5.7, 78 %, 6 |
| 6 | 5.3, 62 %, 11 | 6.0, 98 %, 14 | 6.0, 100 %, 15 | 6.0, 100 %, 15 | 6.0, 100 %, 13 | 5.8, 78 %, 10 |
| 7 | 5.3, 65 %, 12 | 5.9, 97 %, 15 | 6.0, 100 %, 15 | 6.0, 100 %, 15 | 6.0, 100 %, 15 | 5.8, 85 %, 12 |

First win, median of 60: weak run 4 (90 % by run 5), normal run 3, strong run 2, quick run 1. NIGHT SIDE (40): normal run 4, quick run 5. The weak player takes the weaker pirates when they are offered.

### Weaker pirates
After three lost runs on a rock that was never held, the end card offers TRY IT WITH WEAKER PIRATES (`EASE`: plates 65 %, bite 80 %), after six a second step (36 %, 60 %). The pay is the same; one tap on the start card turns it off. Before the offer a weak player wins 2 to 8 % of the runs, with it 53 % and more.

Played by touch by a program that taps what is lit and uses the yellow button, three runs in a row with one save, workshop bought by touch: at 390x844 and at 844x390 the first run was lost to the Captain (139 and 146 credit), runs 2 and 3 were won after about 5.2 game minutes (2.7 real minutes, played at double speed after wave 1) with 4 to 5 silver steps by then. Every GO ON ended at wave 8 or 9: past the win it takes ruby and a fuller workshop.

## The dome in danger
It cannot fall faster than 2.5 s from whole to half and about 5 s from half to nothing (`HOLD`). At half and at a quarter: a banner, an alarm, and one big button. `rescue()` guesses for every answer (repair, pulse, dome layer, gun, mortar, robot home) how many seconds it buys and the button shows the best; what buys less than 1.5 s is never shown, and when nothing helps the line above says when the pulse is ready. `node minebot/checks/base-rescue.mjs` plays every answer out from real fights. With runs of six waves (90 fights a player) the button buys 5.2 s on average, at least 1 s in 96 %, and is within 1 s of the best answer in 82 % (it was 9.2 s and 89 % with the slower waves of the old length).

## How they move and fall
`gait()` and `fallen()` in view-base.js. Raider: rolls like a boat, tips over. Runner: hops and zigzags, somersaults. Armoured: stomps from side to side, falls on its nose. Cloaked: slides low, winds, goes up like smoke. Ram: backs off and hits, buries its horn. Captain: 2.7 s of his own when he lands (a tap skips it), sinks in five blasts.

## Sound
Guns, wall hits, rams, mortars, blasts and the Captain come from the side of the picture they stand on. Music: calm while digging, a pulse 12 s before a wave, drums in the fight, the low drums for the Captain and for a dome in danger (`tools/make_music.py`, made by us).

## Play log
`playlog.js`: every wave, build, repair, choice, long frame, kept on the device. SEND MY GAME LOG (pause card, end card) opens the phone's share sheet or copies it.
