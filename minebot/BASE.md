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
| Raider | walks to the nearest thing, half safe from mortar blasts | guns behind a wall |
| Runner | fast, in swarms; guns miss it (15, 25, 50 % by step) | coil trap (burns four times as fast), mortar |
| Armoured | guns bounce off (10, 25, 70 % by step) | mortar |
| Cloaked | guns do not see it, climbs walls | lamp |
| Ram | breaks walls | mortar, repair |
| Captain (waves 6 and 12) | shells one spot, marked 1.9 s before | pulse breaks it off, repair |

## The plan
`needs()` in base.js: what the next wave brings, on which side, and what is still missing against it. In quiet time the advice line says it ("Next: 9 runners, EAST. Guns miss them. TRAP stops them."), the tile that answers it glows (before the first three waves only: later the line has to be read, or tapping whatever is lit would be a plan), a tap builds on the side that lacks it, and the yellow button fetches ore for it first.

The robot is part of the plan: taught to guard, it comes home for every wave, stands on the side they come from, shoots harder, and everything built on that side hits half again as hard (`TUNE.led`). The taught rule now stands above "shoot when a pirate is near": before, the robot ran after the first pirate and hardly ever guarded. Rule lists already saved keep their order.

## What the screen shows, and when
The first tap on the start card starts RUST ROCK, even while the page still loads. Wave 1 shows WALL and GUN and nothing else to build. REPAIR comes when something is broken, PULSE, the map and the camera button after wave 1, the other buildings as waves are beaten (`reveal()` in ui-base.js). An ore is counted at the top once you own some. No text under 14 px.

No place name and no advice stands on the base (held sideways, the picture moves over while a plate stands at the left edge): advice is a plate at the edge, what happened at the base is one or two short lines under the stores. The camera follows the Captain so that all of him is in the picture.

In a fight the camera goes to the side with the most pirates (`lookAtFight`). The last pirate of every wave falls in slow time, close up, with a big blast (`finale`).

## Building
One tap builds on the side that comes next (or the side tapped in the base view); the same button raises it when the places are full. Wall, 2 guns, mortar, coil trap, lamp on each of four sides, three steps each (lamp two), and three dome steps. REPAIR mends everything for copper. PULSE throws them back, once in 36 s.

## Mining against defending
Ore is the only money, so a robot at home earns nothing and a robot far away does not fight. The rule "when a wave is landing: guard the base" is the answer the game teaches at wave 2. Improvements of the robot cost the same ore as walls (drill 20 copper, cargo 20 copper and 8 silver).

## Run, win, lose
About 5 to 6 minutes. Win: the Captain of wave 6. The win card pays at once and gives two choices: HOME, or GO ON to waves 7 to 12, which pay better (a loss there never touches the win). Lose: the dome's hull is gone. Broken things stay as wrecks and come back with REPAIR; a wrecked robot costs only its load. A lost run keeps 75 % of its worth as credit, a won one 150 %. Credit buys lasting workshop steps. Rust Rock opens NIGHT SIDE (dark, more cloaked) when its Captain is beaten once (6 waves).

Saved: credit, workshop, best wave and wins per rock, and the run itself after every wave beaten (GO ON on the start card). Rules and the small rock's best stay in their old places, so old saves load. A run stored when a run was 12 waves long gets its win card if it is past wave 6, and can go on.

## Balance
`node minebot/checks/base-balance.mjs 60 0` (and `60 1` for NIGHT SIDE). The players are programs: weak uses the starter rules, builds guns and a wall and misses half of its looks; normal knows walls, guns, mortars, silver; strong plans ahead, guards, fetches ruby; quick has no plan at all, it taps whatever is lit within a second and a half and uses the yellow button; advised is quick with one difference, it follows the advice line; random is quick hands that buy any tile they can pay, whichever, and the lit one while tiles are lit. All but weak are taught to guard in wave 2, weak in wave 4.

RUST ROCK, 60 first runs each, 6 waves:

| Player | Won | Waves beaten (median, lowest to highest) | Minutes |
|---|---|---|---|
| weak | 0 % | 2 (2 to 4) | 2.7 |
| normal | 22 % | 5 (2 to 6) | 5.2 |
| quick | 55 % | 6 (4 to 6) | 5.2 |
| random | 12 % | 4 (4 to 6) | 4.3 |
| strong | 75 % | 6 (4 to 6) | 5.2 |
| advised | 78 % | 6 (4 to 6) | 5.2 |
| guns only | 0 % | 3 (2 to 3) | 3.3 |
| walls only | 0 % | 3 (3 to 3) | 3.7 |
| mortars only | 0 % | 3 (2 to 4) | 3.4 |
| traps only | 0 % | 3 (3 to 4) | 3.4 |
| no walls | 0 % | 4 (3 to 4) | 4.2 |
| no guns | 38 % | 5 (4 to 6) | 5.3 |

NIGHT SIDE, 60 first runs each:

| Player | Won | Waves beaten (median, lowest to highest) | Minutes |
|---|---|---|---|
| weak | 0 % | 2 (2 to 3) | 2.7 |
| normal | 28 % | 5 (3 to 6) | 5.4 |
| quick | 12 % | 5 (3 to 6) | 5.4 |
| random | 5 % | 4 (3 to 6) | 4.5 |
| strong | 70 % | 6 (3 to 6) | 5.4 |
| advised | 52 % | 6 (3 to 6) | 5.4 |
| guns only | 0 % | 3 (2 to 3) | 3.5 |
| walls only | 0 % | 3 (2 to 3) | 3.9 |
| mortars only | 0 % | 4 (2 to 4) | 4.3 |
| traps only | 0 % | 3 (3 to 4) | 3.8 |
| no walls | 0 % | 4 (3 to 5) | 4.5 |
| no guns | 68 % | 6 (4 to 6) | 5.5 |

Going on, all 12 waves won (median waves beaten, runs lost before wave 6 counted too):

| Workshop steps | normal, RUST | strong, RUST | normal, NIGHT | strong, NIGHT |
|---|---|---|---|---|
| 5 | 15 % (10) | 97 % (12) | 18 % (10) | 95 % (12) |
| 10 | 62 % (12) | 97 % (12) | 50 % (12) | 97 % (12) |

The "only" and "no" rows are the strong player with one kind of building, or without one.

No building wins alone. On NIGHT SIDE walls matter less because the cloaked climb them; there it is the lamp. A plan is worth more than quick hands: the same hands win 78 % with the advice and 55 % without it.

## Several runs, workshop credit kept
`node minebot/checks/base-campaign.mjs [people] [level] [runs] [players]`: the same player again and again, who never plays better, only buys the cheapest thing in the workshop. A cell is mean waves beaten of 6, runs won, steps bought before the run.

| run | weak, RUST | normal, RUST | strong, RUST | quick, RUST | weak, NIGHT | normal, NIGHT | quick, NIGHT |
|---|---|---|---|---|---|---|---|
| 1 | 3.1, 0 %, 0 | 4.8, 22 %, 0 | 5.8, 78 %, 0 | 5.3, 43 %, 0 | 2.0, 0 %, 0 | 4.9, 43 %, 0 | 4.8, 10 %, 0 |
| 2 | 3.6, 0 %, 2 | 5.4, 57 %, 3 | 5.9, 95 %, 6 | 5.9, 93 %, 3 | 2.1, 0 %, 1 | 5.4, 70 %, 4 | 4.9, 35 %, 3 |
| 3 | 5.5, 63 %, 4 | 5.9, 95 %, 8 | 6.0, 100 %, 10 | 5.9, 92 %, 8 | 3.5, 3 %, 2 | 5.8, 93 %, 8 | 5.9, 98 %, 6 |
| 4 | 5.8, 82 %, 8 | 6.0, 100 %, 11 | 6.0, 100 %, 13 | 6.0, 100 %, 11 | 4.0, 28 %, 5 | 5.9, 98 %, 11 | 6.0, 100 %, 9 |
| 5 | 5.8, 75 %, 11 | 6.0, 98 %, 14 | 6.0, 100 %, 15 | 6.0, 100 %, 13 | 5.0, 63 %, 6 | 5.9, 98 %, 14 | 5.9, 98 %, 12 |
| 6 | 5.8, 78 %, 13 | 6.0, 98 %, 15 | 6.0, 100 %, 15 | 6.0, 100 %, 15 | 5.4, 75 %, 10 | 6.0, 100 %, 15 | 6.0, 100 %, 14 |
| 7 | 5.8, 83 %, 14 | 6.0, 100 %, 15 | 6.0, 100 %, 15 | 6.0, 100 %, 15 | 5.6, 85 %, 12 | 5.9, 98 %, 15 | 6.0, 100 %, 15 |

First win, median of 60: weak run 3, normal run 2, strong run 1, quick run 2. NIGHT SIDE played from nothing (40, before its waves 7 to 12 were made a little easier, which this table does not touch): weak run 5, normal run 2, quick run 3. The weak player takes the weaker pirates when they are offered.

### Weaker pirates
After two lost runs on a rock that was never held, the end card offers TRY IT WITH WEAKER PIRATES (`EASE`: plates 42 %, bite 70 %), after four a second step (30 %, 55 %). The pay is the same; one tap on the start card turns it off. Before the offer a weak player wins no run, with it 63 % and more.

Still open for this round: whole runs by touch in both shapes and on PC, the random buyer in the real game, the guard card against the base after it moved to quiet time, frame cost. One touch run upright followed the advice for the first three waves only and lost at wave 6.

## The dome in danger
It cannot fall faster than 2.5 s from whole to half and about 5 s from half to nothing (`HOLD`). At half and at a quarter: a banner, an alarm, and one big button. `rescue()` guesses for every answer (repair, pulse, dome layer, gun, mortar, robot home) how many seconds it buys and the button shows the best; what buys less than 1.5 s is never shown, and when nothing helps the line above says when the pulse is ready. `node minebot/checks/base-rescue.mjs` plays every answer out from real fights. 90 fights a player, five kinds of player, one of them never taught to guard: the button buys 3.4 s on average, at least 1 s in 92 %, and is within 1 s of the best answer in 94 %. In 47 % of the moments nothing left would buy 1.5 s, and no button is shown.

## How they move and fall
`gait()` and `fallen()` in view-base.js. Raider: rolls like a boat, tips over. Runner: hops and zigzags, somersaults. Armoured: stomps from side to side, falls on its nose. Cloaked: slides low, winds, goes up like smoke. Ram: backs off and hits, buries its horn. Captain: 2.7 s of his own when he lands (a tap skips it), sinks in five blasts.

## Sound
Guns, wall hits, rams, mortars, blasts and the Captain come from the side of the picture they stand on. Music: calm while digging, a pulse 12 s before a wave, drums in the fight, the low drums for the Captain and for a dome in danger (`tools/make_music.py`, made by us).

## Play log
`playlog.js`: every wave, build, repair, choice, long frame, kept on the device. SEND MY GAME LOG (pause card, end card) opens the phone's share sheet or copies it.
