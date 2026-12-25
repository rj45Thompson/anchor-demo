# OG Tower Defense: running list

Live: https://rj45thompson.github.io/anchor-demo/ogtd/

## How to check it
- Rules: `node --test ogtd/tests/*.test.mjs` (no browser needed; `rules/` has no rendering in it).
- Play: serve the repo root over http and open `/ogtd/`. `window.__ogtd` exposes the game for scripted play.
- `app/build.js` says what the release contains.
- Two players: `ogtd/together.html` (code in `mp/`, match rules in `rules/match.js`). End to end with two phones on the real relay: `PW=<folder with node_modules/playwright-core> node ogtd/tests/couch.browser.mjs` (add `REAL=1` for the live site).

## Done
- [x] Step 2, first playable: one road, Watchtower + its six element upgrades, waves 1-10, gold, 2% interest (locked by leaks), 50 lives, element picks and guardians, touch and PC.

## Next
- [x] Step 3: all 144 tower states with their specials (one test per family), damage/armour table, all 55 waves, endless boss waves, difficulties, 30-wave game, shuffled / rush / random rules.
- [x] Step 4: maze field. Towers are 2x2 walls, the road can never be closed, seven checkpoints, road length shown before you build, flyers on waves 8, 16, 24, 32, 40, 48 (our choice of waves).
- [ ] Optional gem-round maze mode (place five, keep one) is not built.
- [x] Step 5a: couch. Big screen shows a QR, two phones join over the PhonePad relay, each with their own lane (race: same waves, first to clear starts the next countdown). A phone that locks, reloads or is closed and scanned again gets its player back.
- [x] Step 5b: versus with sending (MP-04..MP-09): maze lanes, 65 gold, 25 lives, income 20 every 10 s, the source's first 12 enemies with their costs, incomes, unlock times and stock; a leak steals a life. Ours, not the source's: towers cost a fifth, enemy health is the source's x70, an element pick every 90 s. Higher tiers and the finishers are not in.
- [x] Step 5c: online by 4-letter room code (`online.html`), two devices, race or versus. The host's device runs the match; a friend who drops gets their lane back and the match waits for them. Test: `tests/online.browser.mjs`, same arguments as the couch test.

## Co-op, 1 to 4 players (2026-12-22)
- [x] `coop.html` (code `mp/coop.js`, rules `rules/coop.js`): up to four players on ONE shared map. Linked from the solo title, the 2-player lobby and the arcade card text.
- Decision: **one shared coin pool**, shared lives, elements, picks and wave clock (one castle, so one purse); per player are the colour, the numbered square, who built which tower (coloured ring under it) and the end-screen counts. Anyone may build, upgrade or sell any tower. Ours: each extra player adds 75 starting gold and 1 element pick.
- Solo is one seat and nothing else: no bots, no CPU players (rules test CO-01/CO-02, browser test).
- Seats: keys + mouse + touch share one seat at the screen (arrows/WASD, Enter, R, E, X, T, N, Esc; tap to move, tap again to build; edge buttons); each gamepad is a seat (press A in the lobby); phones join as pads over the PhonePad relay (`mp/phones.js` now takes a player count, 2 for the couch match, 4 here). A gamepad or phone alone replaces the waiting default seat.
- Tests: `node --test ogtd/tests/coop.test.mjs` (pure multi-seat rules); `py -3 ogtd/tests/coop_play.py` (headless Chrome, 1 seat and 4 seats through real key, mouse and fake-gamepad input); `py -3 ogtd/tests/coop_phone.py` (390x844 and 844x390, 1 and 4 seats, lobby and play: buttons >= 44 px, nothing off screen, no overlaps, text fits, board clear of the HUD).
- Existing tests: no test encoded one-or-two players in a way the change broke. The couch/online match tests keep their two-lane assumption on purpose (race and versus are still two players); the only single-player wording was the arcade card text "1 or 2 players", now "1 to 4 players, co-op", and the solo title's "2 players" button, now "Race or versus for 2" next to "Co-op, 1 to 4 players".
- [ ] Not checked on real hardware: a real phone through the live relay as a co-op controller (4 at once), a physical gamepad, real touch. The relay may hold a closed tab's seat for a while, which could block a fifth phone from replacing it.
- [ ] Co-op has no save/continue, no online (4-letter room code) variant, and the "hold a spot" / "choose who to help" tower specials pick for themselves, as in the 2-player game.

## New models in (Tripo)
- [x] All 144 tower states use Tripo models (pair and trio tiers 2-3 stand on a plinth), plus the six guardians, spawn portal, arrow, building scaffold and scenery. Only the board and early enemies load up front; the rest load when first needed (`LAZY` in `render/scene.js`). Models were shrunk with gltf-transform (512 px textures).
- [x] Regen, Healer, Mechanical, Time-lapse and the Boss have their own rigged models, walking on `anim/` mocap.
- [x] Enemies ragdoll when killed (6 at once, 4 on a phone, bosses and guardians always); flyers tumble.

## Waiting for Meshy credits (borrowing an owned model until then)
| Needs | Borrowing now |
|---|---|
| Element Watchtowers x6 (retexture) | `tower.glb` tinted |
| Element Drum Cannons x6 (retexture) | `cannon.glb` tinted |
| Single-element towers, 24 stages | cannon, tower, oak or a Kenney obelisk, tinted, with element props |
| 15 pair and 20 trio tower families, PRISM tower | owned body per family, tinted, one prop per element in the recipe |
| Six element guardians | knight or bloated, big, tinted |
| Spawn portal | Kenney stone ring |
| Arrow projectile | Kenney log, thinned |
| UI icons: six elements, coin, heart, essence | element shapes as text glyphs |
| Hit, splash and death effects (professional pack) | expanding range rings drawn as UI |

## Noticed while playing
- [ ] Two players: no person has played a whole match yet; versus prices and enemy health are a first guess.
- [ ] Two players on phones as controllers: the phone shows the relay's plain gamepad with our labels. Its own picture of the towers and prices would need a page on the relay (a relay deploy).
- [ ] Two players: "hold a spot" and "choose who to help" for the few towers that have them are solo only; in two-player games those towers pick for themselves.
- [ ] Online: if the host's device locks or its tab is in the background the match stops until it is back; a host reload ends the match. Some mobile networks may need a TURN server.
- [ ] The four undead-style enemies are horror models next to a cute castle. Owner to look before building the roster on them.
- [ ] 300 skinned enemies at once drops to about 20 fps on PC; needs instanced animation.
- [ ] Healers heal their neighbours when they fall (that is what the source does; the requirement text says "periodically"). Owner can say which.
- [ ] Balance has not been played by a person yet. A simple scripted player reaches wave 39 on Normal; the full 55 has only been run with extra gold.
- [ ] Sound is Ogg only; check it on an iPhone and add AAC if it is silent there.
- [ ] "Challenge" rule (creep abilities from a separate table) is not built.

## 12-22 Difficulty pass (RJ: much harder and faster, a real curve)
- [x] 12-22 `rules/threat.js` (all numbers in `TUNE`): every wave is now a mixed squad of eight kinds of monster, each with its own counter: Zippit runners (fast swarm), Bumble brutes (flat plate that turns small hits away), Puff flyers (straight line over the road, cannon splash does 40%, arrows 135%), Menders (heal everything near them), Blobbo splitters (3 minis), Diggers (dive, cannot be hit), Shellback wardens (a ward that mends when left alone). An elite pack every 5th wave from 15 (leaks cost 2 lives), a boss every 10th (Gorgon Bruiser, Brood Queen, Storm Wyrm, Warlord Grix, Elder Colossus; leaks cost 3). The source's table (armour, ability, hp, gold) still sets what a wave stands for; the squad is cut from it, so a wave pays about what it always paid.
- [x] 12-22 The curve: hp x (1 + 0.0025 (n-4)^1.75) on top of the source's own 1.168^n (30: x1.75, 55: x3.4), speed +1.2%/wave from wave 6 (cap +55%), breaks 20 s first / 14 s every fifth / 6-5-4-4 s (source 30 / 30 / 7-10), a wave that is still out after 40 - 0.4n s (floor 24 s, from wave 10) no longer holds up the next one: waiting is not free. Co-op: each extra seat is +4% hp, +20% count, +20% gold per kill (one seat is exactly x1); a wave never brings more than 72 monsters.
- [x] 12-22 `ogtd/tools/balance_sim.mjs`: deterministic headless bot (greedy dps per gold, best-covered tiles, 30 element-pair openings; "competent" = the best opening, median and worst shown). Waves cleared, before (`--source`, the old flat waves) -> after: 1 seat 44 -> 29 (median 36 -> 18, worst 24 -> 14); 2 seats 46 -> 29; 4 seats 46 -> 30 (median 36 -> 15). The bot is a proxy: a person who reads the counters should beat it, and nobody has played it yet.
- [x] 12-22 Tests: the source's flat-wave tests (WAV-02, 06, 07, 08, 10, END-01/02) now run with `{ source: true }` (the switch is kept so the source's numbers stay tested; nothing was loosened); `tests/threat.test.mjs` is new (TH-01..12 the squads, curve, cap, seats, clock, breaks; MON-01..08 each behaviour).

## 12-22 Monsters, look and juice
- [x] 12-22 13 painted monsters (8 kinds + 5 bosses) plus a coin and a dust puff: SDXL base + Lightning LoRA sprites at 1024, cut with u2net, packed as a 4x4 sheet (`assets/monsters/`, phone sheet 192 px), drawn as billboards (`render/monsters.js`) with hop, squash and stretch, a hit flash, a contact shadow, a diver that sinks into a dirt mound, elite and boss rings, a ward bar and a mender ring. No code-drawn creatures. Grunts keep their existing glb models. Real Tripo models are listed in games-polish/tripo-out/CREDITS_LEFT.md (STILL NEEDED: ogtd); nothing was bought.
- [x] 12-22 Juice: death puff and coin pops, screen shake (boss arrives, boss or elite falls, leaks), wave banner on the banner plate with the boss portrait and what is coming, next-wave kinds in the co-op HUD, 12 new sound events cut from pro recordings (`sfx/`, `tools/sfx_recipe.py`): pops, squishes, coins, roar, banner, mend, ward break, dive. Not auditioned by ear.
- [x] 12-22 Phones: touch loads the 192 px sheet, a wave never brings more than 72 monsters; `tests/coop_wave.py` stages wave 20 (solo) and wave 30 (4 seats) at 1280x720, 390x844 and 844x390 and records frame time: headless Chrome on the RTX 2080 holds 16.8 ms p95 (vsync) with 26 sprites, ~600k triangles, 160-230 draw calls. That is a desktop GPU, not a phone.

## 12-22 ?short=1 (a whole game in under a minute, for demos and other sessions' tests)
- [x] `ogtd/?short=1` (solo) and `ogtd/coop.html?short=1` (co-op, the current seats): no title, no lobby. The opening element is picked, the game starts at once and runs at 3x. It is a normal game with `short: true`: 5 waves (about half the usual monsters, a wave poured out in 5 s), wave 4 brings an elite pack, breaks 5 s then 8 s, 900 starting gold, 20 lives, a fixed seed. Nothing is faked: it ends through the same code as any game, so the real end screen comes up (solo: "The castle stands!" / "The castle has fallen" with its stats; co-op: the over screen with one row per player), and Play again restarts the short game with the same seats.
- Ending: a player who builds wins; a player who does nothing loses in about 35 s of wall-clock (the leaks). `__ogtd.advance(secs)` and `__coop.advance(secs)` step the rules faster than real time and go through the normal end path.
- Test: `ogtd/tests/short_mode.py` (solo idle loses on the real screen in under 60 s and Play again restarts; solo that builds wins and wave 4 is an elite wave; co-op over screen in under 60 s, Play again, `advance`).
- [x] 12-22 `coop.html?short=1&seats=N` (1 to 4): this screen plus N-1 gamepad seats, no lobby, for tests and demos with several players; the over screen has a row per player and Play again keeps the seats.

## 12-22 First three minutes, and cuter
- [x] A "newbie" bot (balance_sim.mjs `--newbie --table`): reads 8 s, builds a tower, then one more about every 25 s, no upgrades, never taps Send. Before: first life lost in wave 9 at 265 s (solo and four seats), dead in wave 17, longest stretch with no creeps in minutes 0-3 = 19 s (first break 20 s). Now: first life lost in wave 5 at 130 s (solo) / 137 s (4 seats), longest no-creep stretch 9 s, never more than 9 s in any of the first five waves. Builders stay safe (lose 2-3 by wave 5), an idle player is dead by wave 6, the competent bot dies at wave 25 solo / 30 with four seats.
- [x] Cuter, with what is already there: a tower finishing its build pops (squash, bounce, a ring of gold sparkles), standing towers breathe a little each on their own beat, kills drop gold sparkles beside the coin, a cleared wave sends a shower of stars over the castle. `tests/first3min.py` records a scripted newbie's first three minutes as a strip.
- [x] 12-22 The first seconds are not empty: the best first tower spot glows (pulsing ring) until a tower stands, and a friendly Mender strolls the road before wave 1 (view only: not in `g.creeps`, so towers ignore it, no lives, never part of a wave; gone when wave 1 starts). `tests/first_seconds.py`.
- [x] 12-22 Sparkles are capped (70 on screen, 24 and half as many per burst on a phone); the build pop and star shower were looked at frame by frame (`tests/effects_strips.py`, `ogtd_effects_strip.png`) and made bigger.
- [x] 12-22 Group fairness: a seat that has done nothing for a minute stops making waves bigger (rules/coop.js `activeSeats`).
- [x] 12-22 No cheating with idle helpers: the extra seat's +75 gold and +1 pick now join the pool with that seat's FIRST build, upgrade or sell (the first seat to act brings nothing; calling the wave or a refused build brings nothing). One builder with three idle seats has the solo purse, solo picks and, after a minute, solo-sized waves. A seat that returns counts from the NEXT wave, never the one already spawning (the plan is fixed when a wave starts). Old numbers updated: CO-03 (opening 250 not 475, builds add the gold), CO-07 and OPEN-03 (picks arrive with the builds), `coop_play` shared-pool check.
- [x] 12-22 Sparkle frame-time A/B at 915x412 touch, 4 seats, wave 20, ON/OFF x4 (`tests/sparkle_ab.py`): p95 18.4/18.5/18.4/18.4/18.4/18.2/18.3/18.4 ms; ON minus OFF per pair -0.1, 0.0, +0.2, -0.1 (median -0.05 ms): noise, nothing changed.
- [x] 12-22 `ogtd/?demo=newbie` (solo): a scripted new player. No title; the how-to reading time, then a Watchtower at about 8 s, a Drum Cannon at 35 s and a Watchtower at 70 s of game time, each by tapping the tile and the card on the real screen (the same pointer events a finger sends) and pressing Build. Normal speed (game time ran at 0.97 of wall-clock in the test), nothing else touched, a tiny "demo" marker at the bottom; after the third tower the game just runs. Without the param nothing changes. `tests/demo_newbie.py`.

2026-12-23 tap fixes (grader live run): "Cannot read properties of null (reading 'type')" came from a build-sheet card tapped after the sheet had closed (sel is null; the card handler read sel.type). Guarded the card, setPreview and confirmBuild. A tap on the road or border now picks the nearest free square within 44 px. Sheet buttons and cards, and the close button, are at least 44x44 at phone size. Tests: random_taps.py (200 taps per phase, 2 formats), tap_targets.py.

2026-12-25 guide pass (producer rows): (1) towers drawn 30% bigger (TOWER_SCALE 1.35 to 1.75), upgraded Watchtowers and Drum Cannons stand on a stone plinth, one pip per level on the tower's plate; (2) every wave is announced in the break (what is coming with counts, the tower and the element that beat it: HUD lines and a strip), a choice between two real upgrades after waves 1, 3, 5 ... (7 upgrades, rules/guide.js), the last 1-2 enemies run at 3x (fast-forward button 96x48, works by touch), solo has a First map of 24 waves (default; 55 and 30-wave still under Length); (3) a leak: red frame, name over the castle, lives bump, louder wall break plus a squeal or roar (bank sounds only). Node bots: tools/careful_sim.mjs (careful newcomer wins the 24-wave first map 68% of 40 seeds), tests/guide.test.mjs. Solo only: opts.guide is off in co-op, versus, ?short and ?demo.

2026-12-25 producer small rows (unseen, node only): (1) upgrade cards carry a big picture drawn from existing repo models (assets/models/icons/: heart, coins, magnet from party, boots, fist from brawler; arrow and barrel are ogtd's own), words second, cards 188 px tall; the range upgrade is now "Long Reach". (2) gentler start in the guided game: first break 26 s, waves 1-2 at 55% size; careful and fumbling bots (100 seeds each) lose no life before wave 3; mixed newcomer wins the 24-wave map 70/100. (3) upright camera keeps 0.5 square of room each side (render/fit.js) so towers in the outer columns are not cut off; landscape unchanged (tests/fit.test.mjs).

2026-12-25 gameplay pass (seen, upright and landscape): (1) waves 3-8 of the guided game scaled so no wave of 2-9 is more than 1.6x the strength of the one before (number x health x speed); table in tests/guide.test.mjs GD-12; later waves +0.9% health per wave after 8 to hold the win rate. (2) cause of "7 enemies took all 50 lives": a leaker was sent round the road again, so one enemy cost a life every lap. Guided game: a leaker is spent (one leak, one price): small 1, sturdy 2, elite 5, boss 12, guardian 3; an undefended wave 1 costs 7 lives. (3) after the first leak, once per game: a strip, a pulsing ring and an arrow on a free square covering the road's last stretch (takes no taps). Bots (100 seeds): careful 97/100 and mixed newcomer 70/100 win the 24-wave map, fumbling 8/100; no bot loses a life before wave 8. Stills: for-rj/ogtd_hint_*.png, ogtd_wave*_*.png.
