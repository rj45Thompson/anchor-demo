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

Quick to cross: a rail to each place, paid in ore, makes the ride about three times faster. If the steps you want need an ore you have none of, and copper lies idle for 15 s, one yellow button says SEND IT TO SILVER RIDGE (or whichever place has the missing ore). The robot stays there until that step is paid, then comes home. It is not sent for ruby or star cores before wave 4, and it leaves them when the next wave asks for silver or nobody pays the step for 12 s (`sendFor`, `errandStep`, `STUCK` in base.js).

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
`needs()` in base.js: what the next wave brings, on which side, and what is still missing against it. In quiet time the advice line says it ("Next: 9 runners, EAST. Guns miss them. TRAP stops them."), the tile that answers it glows (before the first three waves only: later the line has to be read, or tapping whatever is lit would be a plan), and the yellow button fetches ore for it at once when the player has turned to that side. A tap does NOT go to that side by itself (round 7): the side is the player's answer.

The four sides stand round a small dome on the screen from the first wave that lands somewhere else (`#sides`, `faceTo()`): gold is where a tap builds, a red mark is where they come and something is missing, a green one is where it is ready. A tap on the ground near the base, or an arrow key, does the same. The advice line says it in words ("They come next from the SOUTH. Tap S: then you build there."), the end card names it when a run was lost that way.

A side is READY when a wall, two guns and what stops the wave's kinds stand there at the moment they land (`missingFor()`). Everything on a ready side hits more than three times as hard as on one that is not (`TUNE.ready` 1.4 against `TUNE.unready` 0.4). The advice line says when it is ready, the line at the landing says ready or what is missing, and the end card names it. This is what makes a plan worth more than quick taps.

The robot is part of the plan: taught to guard, it comes home for every wave, stands on the side they come from, shoots harder, and everything built on that side hits half again as hard (`TUNE.led`). The taught rule now stands above "shoot when a pirate is near": before, the robot ran after the first pirate and hardly ever guarded. Rule lists already saved keep their order.

## What the screen shows, and when
The first tap on the start card starts RUST ROCK, even while the page still loads. Wave 1 shows WALL and GUN and nothing else to build. REPAIR comes when something is broken, PULSE, the map and the camera button after wave 1, the other buildings as waves are beaten (`reveal()` in ui-base.js). An ore is counted at the top once you own some. No text under 14 px.

No place name and no advice stands on the base (held sideways, the picture moves over while a plate stands at the left edge): advice is a plate at the edge, what happened at the base is one or two short lines under the stores. The camera follows the Captain so that all of him is in the picture.

In a fight the camera goes to the side with the most pirates (`lookAtFight`). The last pirate of every wave falls in slow time, close up, with a big blast (`finale`).

## Building
One tap builds on the side the player turned to; the same button raises it when the places are full. Wall, 2 guns, mortar, coil trap, lamp on each of four sides, three steps each (lamp two), and three dome steps. REPAIR mends everything for copper. PULSE throws them back, once in 36 s.

## Mining against defending
Ore is the only money, so a robot at home earns nothing and a robot far away does not fight. The rule "when a wave is landing: guard the base" is the answer the game teaches at wave 2. Improvements of the robot cost the same ore as walls (drill 20 copper, cargo 20 copper and 8 silver).

## Run, win, lose
About 5 to 6 minutes. Win: the Captain of wave 6. The win card pays at once and gives two choices: HOME, or GO ON to waves 7 to 12, which pay better (a loss there never touches the win). Lose: the dome's hull is gone. Broken things stay as wrecks and come back with REPAIR; a wrecked robot costs only its load. A lost run keeps 75 % of its worth as credit, a won one 150 %. Credit buys lasting workshop steps. Rust Rock opens NIGHT SIDE (dark, more cloaked) when its Captain is beaten once (6 waves).

Saved: credit, workshop, best wave and wins per rock, and the run itself after every wave beaten (GO ON on the start card). Rules and the small rock's best stay in their old places, so old saves load. A run stored when a run was 12 waves long gets its win card if it is past wave 6, and can go on.

## Balance
`node minebot/checks/base-balance.mjs 60 0` (and `60 1` for NIGHT SIDE). The players are programs: weak uses the starter rules, builds guns and a wall and misses half of its looks; normal knows walls, guns, mortars, silver; strong plans ahead, guards, fetches ruby; quick has no plan, it taps whatever is lit within a second and a half, uses the yellow button and turns to the announced side now and then (one look in ten); advised is quick with one difference, it follows the advice line; random is quick hands that buy any tile they can pay, whichever, and the lit one while tiles are lit. "Lights first" is the critic's robot, one tap in two seconds: lit buttons, then any tile it can pay. All but weak are taught to guard in wave 2, weak in wave 4.

RUST ROCK, 60 first runs each, 6 waves:

| Player | Won | Waves beaten (median, lowest to highest) | Minutes |
|---|---|---|---|
| weak | 0 % | 4 (2 to 4) | 4.1 |
| normal | 38 % | 5 (3 to 6) | 5.2 |
| quick | 72 % | 6 (4 to 6) | 5.2 |
| quick, never turns | 0 % | 4 (3 to 4) | 4.2 |
| random | 0 % | 4 (3 to 4) | 4.2 |
| lights first, then any tile | 0 % | 4 (3 to 4) | 4.2 |
| the same, turns to the side | 28 % | 5 (3 to 6) | 5.1 |
| the same, reads and builds there | 98 % | 6 (4 to 6) | 5.1 |
| advised | 98 % | 6 (5 to 6) | 5.1 |
| strong | 92 % | 6 (4 to 6) | 5.1 |
| guns only | 0 % | 2 (2 to 3) | 2.6 |
| walls only | 0 % | 3 (3 to 3) | 3.7 |
| mortars only | 0 % | 3 (3 to 4) | 3.3 |
| traps only | 0 % | 3 (3 to 4) | 3.4 |
| no walls | 0 % | 4 (3 to 4) | 4.1 |
| no guns | 0 % | 4 (3 to 5) | 4.6 |

NIGHT SIDE, 60 first runs each:

| Player | Won | Waves beaten (median, lowest to highest) | Minutes |
|---|---|---|---|
| weak | 0 % | 2 (2 to 3) | 2.7 |
| normal | 42 % | 5 (2 to 6) | 5.4 |
| quick | 23 % | 5 (3 to 6) | 5.5 |
| quick, never turns | 0 % | 4 (3 to 4) | 4.4 |
| random | 0 % | 4 (3 to 5) | 4.4 |
| lights first, then any tile | 0 % | 4 (3 to 4) | 4.4 |
| the same, turns to the side | 22 % | 5 (3 to 6) | 5.4 |
| the same, reads and builds there | 82 % | 6 (4 to 6) | 5.3 |
| advised | 87 % | 6 (4 to 6) | 5.4 |
| strong | 67 % | 6 (4 to 6) | 5.4 |
| guns only | 0 % | 2 (2 to 2) | 2.8 |
| walls only | 0 % | 2 (2 to 3) | 3.7 |
| mortars only | 0 % | 2 (2 to 4) | 3.5 |
| traps only | 0 % | 3 (3 to 4) | 3.7 |
| no walls | 0 % | 4 (3 to 4) | 4.3 |
| no guns | 0 % | 4 (4 to 5) | 4.5 |

Going on, all 12 waves won (median waves beaten, runs lost before wave 6 counted too):

| Workshop steps | normal, RUST | strong, RUST | normal, NIGHT | strong, NIGHT |
|---|---|---|---|---|
| 5 | 18 % (10) | 97 % (12) | 15 % (10) | 100 % (12) |
| 10 | 58 % (12) | 100 % (12) | 43 % (10) | 100 % (12) |

The "only" and "no" rows are the strong player with one kind of building, or without one.

No building wins alone. Where you build decides: the robot that taps lights and buys any tile wins 0 %, the same hands that turn to the announced side 28 %, and when they also build there what is asked for 98 % (NIGHT SIDE 0, 22 and 82 %). The waves are not stronger than before; the bonus of a ready side went from 1.5 to 1.4.

## Several runs, workshop credit kept
`node minebot/checks/base-campaign.mjs [people] [level] [runs] [players]`: the same player again and again, who never plays better, only buys the cheapest thing in the workshop. A cell is mean waves beaten of 6, runs won, steps bought before the run.

| run | weak, RUST | normal, RUST | strong, RUST | weak, NIGHT | normal, NIGHT | strong, NIGHT |
|---|---|---|---|---|---|---|
| 1 | 3.0, 0 %, 0 | 5.3, 50 %, 0 | 5.9, 93 %, 0 | 2.0, 0 %, 0 | 5.1, 48 %, 0 | 5.4, 65 %, 0 |
| 2 | 3.4, 0 %, 2 | 5.7, 80 %, 6 | 6.0, 100 %, 6 | 2.1, 0 %, 1 | 5.8, 88 %, 4 | 6.0, 100 %, 6 |
| 3 | 5.9, 93 %, 4 | 6.0, 100 %, 8 | 6.0, 100 %, 10 | 5.7, 80 %, 2 | 5.9, 98 %, 8 | 6.0, 100 %, 10 |
| 4 | 6.0, 100 %, 8 | 6.0, 98 %, 11 | 6.0, 100 %, 13 | 5.9, 95 %, 7 | 6.0, 98 %, 12 | 6.0, 100 %, 13 |
| 5 | 5.9, 95 %, 11 | 6.0, 98 %, 14 | 6.0, 100 %, 15 | 6.0, 100 %, 11 | 5.7, 88 %, 14 | 6.0, 100 %, 15 |
| 6 | 6.0, 100 %, 13 | 6.0, 100 %, 15 | 6.0, 100 %, 15 | 6.0, 100 %, 13 | 6.0, 100 %, 15 | 6.0, 100 %, 15 |
| 7 | 6.0, 98 %, 15 | 6.0, 100 %, 15 | 6.0, 100 %, 15 | 5.9, 95 %, 15 | 5.9, 98 %, 15 | 6.0, 100 %, 15 |

First win, median (40 people): weak run 3 on both rocks (93 % by then on RUST ROCK, 80 % on NIGHT SIDE), normal run 2, strong run 1. The weak player takes the weaker pirates when they are offered.

### Weaker pirates
After two lost runs on a rock that was never held, the end card offers TRY IT WITH WEAKER PIRATES (`EASE`: plates 42 %, bite 70 %), after four a second step (30 %, 55 %); a side that is not ready is then not punished. The pay is the same; one tap on the start card turns it off. Before the offer a weak player wins no run, with it 80 % and more. NIGHT SIDE has its own (`LEVELS[1].ease`: plates 37 %, bite 60 %): what stopped a weak player there was not the plates but the cloaked ones, so with the weaker pirates the dome's own lights find them (`glow`). First runs are the same as before for everybody. The random buyer wins no first run there; with the workshop and the offer it wins by run 3, before this change and after it.

### In the real game
First runs in the browser, round 7 (844 x 390 and 390 x 844 by touch, 1280 x 720 with the mouse): a robot that reads the box and builds on the announced side won 30 of 40, on the final code 17 of 24, always with more than half the dome; a robot that taps what is lit and buys any tile at random won none of 18 (it fell in wave 4 or 5). In the simulation the reader wins 98 %; the browser number is the one to believe. Cause, from the purchase logs of 12 runs: the 9 won runs all had a mortar, the 3 lost ones never built one, because silver fetched for one piece can be spent on another (most often step 3 of the WALL). Open: keep fetched silver for the piece it was fetched for. Whole runs: RUST ROCK with ten workshop steps to wave 11, NIGHT SIDE with five to wave 10, NIGHT SIDE without any lost in wave 5. Before this round the page itself turned the base to the next side after every wave; that line hid every difference between the two. No real phone was used.

## Digby
The robot is somebody (`robot.js`: acts, poses and voice, no three.js in it; `ui-base.js` says when, `view3d.js` puts the pose on the model, one more group `rig` between the root and the body). The first run ever opens with it asleep: one eye, a look to both sides, it sees you, it hops (4.6 s, the rock's clock waits, a tap skips it). Later runs: a short wave. It leans into the drill, hops when a rock is dug out, stares at a new ore, nods at what you build, jumps when they come, dances when a wave is beaten, and the picture comes nearer for the moments that need its face. In the first run, when the gun stands and the first load is home, it waits to be praised; a tap on it is a pat (a somersault, hearts, and once a run 3 copper it had kept back). The rule cards open with the button, on the big rocks no longer with a tap on the robot. Its voice is a recorded marimba tone, bent (`tools/make_robot_voice.py`).

## The dome in danger
It cannot fall faster than 2.5 s from whole to half and about 5 s from half to nothing (`HOLD`). At half and at a quarter: a banner, an alarm, and one big button. `rescue()` guesses for every answer (repair, pulse, dome layer, gun, mortar, robot home) how many seconds it buys and the button shows the best; what buys less than 1.5 s is never shown, and when nothing helps the line above says when the pulse is ready. `node minebot/checks/base-rescue.mjs` plays every answer out from real fights. 90 fights a player, five kinds of player, one of them never taught to guard: the button buys 3.4 s on average, at least 1 s in 92 %, and is within 1 s of the best answer in 94 %. In 47 % of the moments nothing left would buy 1.5 s, and no button is shown.

## How they move and fall
`gait()` and `fallen()` in view-base.js. Raider: rolls like a boat, tips over. Runner: hops and zigzags, somersaults. Armoured: stomps from side to side, falls on its nose. Cloaked: slides low, winds, goes up like smoke. Ram: backs off and hits, buries its horn. Captain: 2.7 s of his own when he lands (a tap skips it), sinks in five blasts.

## Sound
Guns, wall hits, rams, mortars, blasts and the Captain come from the side of the picture they stand on. Music: calm while digging, a pulse 12 s before a wave, drums in the fight, the low drums for the Captain and for a dome in danger (`tools/make_music.py`, made by us).

## Play log
`playlog.js`: every wave, build, repair, choice, long frame, kept on the device. SEND MY GAME LOG (pause card, end card) opens the phone's share sheet or copies it.
