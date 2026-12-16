# Games plan: burn down at max rate

RJ, 2026-12-16: "Set loop to nonstop and plan everything and check plan in and buen down at max rate".

This is the order of work for every game. Each game's own list (linked) holds the detail and is where rows are ticked off.
Board and owners: [GAMES_ROADMAP.md](GAMES_ROADMAP.md).

## How every loop runs

1. Take the top open row. Build it, play it on PC and phone, read the frames, run the game's tests, ship it live, tick the row.
2. **Start the next row straight away.** Do not wait for the timer. The timer (every 10 minutes) is only there to restart a loop that stopped.
3. List running low? Play the live game as a first-time player and add what you see. A loop is never "done".
4. Blocked on RJ, a credit spend or another agent? Write it in the list, skip it, take the next row.
5. Stop only at 95% of the weekly usage limit, or when RJ says stop.
6. Every row follows the UI standard (image buttons and panels, no preset look).

## Order: RJ's own asks first, then broken, then look, then new content

| Game | List | Next rows, in order | Finished when |
|---|---|---|---|
| Severance Package (NEW) | `severance/POLISH.md` | DARK HORROR, camera-only on-rails shooter (RJ): 1. dark office, dead bosses jump out 2. `?dev` tap-to-shoot for testing 3. your hand is the gun 4. scares and a fear meter 5. shake, cracks, vibration 6. phone as camera, game on the TV 7. sound | it makes you jump with a phone propped in front of you |
| Tidewall | `D:/_tidewall/POLISH.md` | 1. aim jumps to the middle of the island (RJ) 2. walk-and-bomb becomes a real phase that changes the next round (RJ) 3. Meshy serpent, kite, treasure | a full match where ground bombs change who wins, aimed without fighting the cursor, PC and phone |
| Boss Ripper | `void-titan/polish/AAA_BACKLOG.md` | 1. finish the menu redo (RJ) 2. chain combos: light x3, heavy strings, direction enders (RJ) 3. move list per hero, shown in game (RJ) 4. image buttons | every hero has its own light/medium/heavy strings, visible in a move list |
| School -> Mad Scientist Lab | `school/LAB.md` (to be written first) | 1. plan + lab look (RJ) 2. original scientist host in Meshy (RJ) 3. one lesson per row: why it's cool, tiny challenge, how it works, examples, go deeper (RJ) | a 13-year-old finishes every lesson's first challenge without help |
| D-Day | `dday/POLISH.md` | 1. flak, damage, bomb drop, results screen 2. sound and music 3. guns and turret detail 4. insignia (no swastikas) 5. remaining four plane types | one complete run, start to results, with sound |
| Résumé Squadron | the Résumé session's list | 3D ON A SMALL PLANET (RJ): 1. the world is a small globe, still easy to read 2. Meshy planes, tank, radar 3. ground tanks firing missiles 4. flak to dodge, with a FLAK button 5. radar you fly low to get under | a phone player sneaks under the radar, dodges flak and kills a tank |
| Juke Box Legend | `jukebox/POLISH.md` | 1. image buttons, Pause/Stop first 2. phone setup overlap 3. two-player winner screen 4. bigger score and streak 5. stage still while loading | two phones + desktop, a full song, a clear winner |
| Bakudan Bash | `bomber/POLISH.md` | 1. board fills a portrait phone 2. flames show which tiles burn 3. real petals 4. sudden death 5. round timer | a best-of-3 on a phone with no stalemate |
| Suds & Thunder | `brawler/POLISH.md` | COZY VOXEL REMAKE (RJ): 1. voxel fighters 2. punches knock voxels off 3. broken limbs stop working, they fight on 4. ragdolls, pick up an arm and swing it 5. voxel town 6. hard, funny, finishable in two-player co-op, then online | two players punch each other's voxels off and finish the town to the credits |
| Saltwater Slam | `volley/POLISH.md` | 1. hint off the scoreboard 2. ball readable 3. buoys clear of players 4. cabinet picture 5. a court per round 6. serve aim | the Saltwater Cup won on a phone |
| Drag Race | `dragrace/POLISH.md` | 1. result buttons as plates 2. top row as plates 3. AUTO badge overlap 4. stale hint mid-run 5. shift recap on the result | a race that looks finished on every screen, shifting checked on a phone |
| Minebot | `minebot/` (start its POLISH.md) | 1. play it cold and write the first 10 rows 2. image buttons 3. first-minute tutorial | a new player programs a bot that mines, unaided |
| Star Fighter / Broke Astro Miner | starfighter repo | 1. play both cold and write rows 2. fix what stops a first flight 3. image buttons | both playable start to first reward on PC and phone |
| Classics (not 2048) | `games/` wrappers | 1. every classic starts on a phone or says PC only 2. touch controls 3. BACK always works | no classic strands a player |
| Arcade hall | `arcade/` (producer) | 1. plan a bigger hall (it is full: 9 a side) 2. image buttons in the hall UI 3. "TAP FOR FULL SCREEN" pill, seen over several games | room for the next three games, and no preset UI in the hall |

## Shared resources

- **Meshy credits** are one pool. Ask the producer before spending. Reserve about 120 for the lab.
- **The arcade hall** is full. No new cabinet until the producer has made room.
- **One headless browser at a time per agent.** Nine agents share one PC.
