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
| weak | 0 % | 6 (3 to 7) | 100 % | 6.1 |
| normal | 0 % | 9 (3 to 11) | 100 % | 8.9 |
| strong | 63 % | 12 (8 to 12) | 100 % | 11.0 |
| guns only | 0 % | 9 (7 to 9) | 100 % | 8.9 |
| walls only | 0 % | 6 (4 to 7) | 100 % | 6.3 |
| mortars only | 0 % | 9 (5 to 10) | 100 % | 9.0 |
| traps only | 0 % | 5 (4 to 7) | 100 % | 5.6 |
| no walls | 27 % | 10 (7 to 12) | 100 % | 10.1 |
| no guns | 52 % | 12 (6 to 12) | 100 % | 11.1 |

NIGHT SIDE, 60 runs each:

| Player | Won | Waves beaten (median, lowest to highest) | Past wave 3 | Minutes |
|---|---|---|---|---|
| weak | 0 % | 5 (2 to 7) | 98 % | 5.9 |
| normal | 0 % | 8 (3 to 10) | 100 % | 8.5 |
| strong | 65 % | 12 (8 to 12) | 100 % | 11.4 |
| guns only | 0 % | 7 (5 to 9) | 100 % | 7.4 |
| walls only | 0 % | 4 (3 to 6) | 100 % | 5.7 |
| mortars only | 0 % | 9 (5 to 9) | 100 % | 9.3 |
| traps only | 0 % | 5 (4 to 7) | 100 % | 5.8 |
| no walls | 47 % | 11 (7 to 12) | 100 % | 11.5 |
| no guns | 50 % | 12 (6 to 12) | 100 % | 11.6 |

The last four rows of "only" and "no" are the strong player with one kind of building, or without one.

No building wins alone. On NIGHT SIDE walls matter less because the cloaked climb them; there it is the lamp.

## Play log
`playlog.js`: every wave, build, repair, choice, long frame, kept on the device. SEND MY GAME LOG (pause card, end card) opens the phone's share sheet or copies it.
