# Beach Keeper (working title) - motion loop game 1, steps a-d (12-29)

## Card (a), v2 after the real footage (FACTS.md card 5)
**One sentence:** you stand in the goal on our beach court and CATCH the balls the spikers fire at you with your hands; big blocky see-through hands low in the picture follow yours.
**View:** first person from the goal. No body on screen. Two translucent blocky hands (ours, not gloves) at the bottom of the picture, in your colour. Spikers with a run-up beyond the net, crowd and sea behind them.
**Movement:** only the hands: one hand for a normal ball, BOTH hands together for a heavy ball (dark, bigger, marked with two hand prints). Leaning and jumping are never needed. Sitting works, a small child works (hands are measured against your own shoulders), a small room works. A rare golden ball high up gives extra points for people who stand; skipping it costs nothing.
**Touch:** one finger = one hand, two fingers = two hands, or hold one finger still for 0.35 s and the second hand joins it (heavy ball).
**Round:** 60 s, level 1 to 5 inside the round (12 s each), a level tag under the clock. One or two balls at once from level 3 (never in the first 15 s), a save about every 1.1-2 s late. Flight time starts at 1.7 s and ends at 0.95 s (never under 0.8). Feints (a slow dink) from 20 s, wind from 35 s.
**Announce:** the spiker's run-up (0.8-1.3 s) and a ring on the picture where the ball will arrive; the ring shrinks onto its mark. Every ball can be caught by somebody careful (generator rule, tested).
**Score:** points per save grow with the level (8 + 4 x level), heavy x2, golden 60, PERFECT (hand centred on the ball at arrival) + (4 + 2 x level), combo x1.5 per 3 saves up to x4. A miss breaks the combo and costs nothing else (tested below; it is a ball in the sand with a crowd groan, no punishment for a six year old).
**Two people:** left half and right half of the picture, each with own hand colour (yellow, teal), balls only in their own half; bots take empty halves.
**First 15 seconds:** level 1, one ball every 2.1 s, 1.7 s flight, centre of the picture, normal balls only, no feints, wind or pairs.
**Fun:** the ball grows toward you and you grab it; big hands that you see at once; PERFECT pops; crowd jumps; instant PLAY AGAIN.
**Avoid (reviews):** a small child or a bystander confusing tracking (we lock the player's half and measure by body width); a wrong move that feels like the camera's fault (your hands are on screen in the same frame, every frame).
**Ours, not theirs:** beach court, run-up spikers, blocky hands, our marks and sounds; no markers, menu, ball names or selfie screen from the reference.
**Names (web-searched, no game of that name found):** BEACH KEEPER, SAND STOPPERS, SPIKE STOPPERS.

## Look up (b)
Reused: kit/stage3d.js (sky, sea, sand, crowd, particles, unchanged), kit/rng.js, the volley kids for the spikers through volley/world.js exports `KIDS, teamMaterial, arm` (6 `export` keywords, nothing else changed in Saltwater; its browser test has the same 2 landscape failures on clean main), volley/ui plank, board and font, gameui/camsetup.js (pose shape), countin.js, endstage.js, again.js (later).
New: core.js 130, keeper.js 60 (pose -> hands, fingers -> hands), view.js 90, core.test.mjs 90, bots.mjs 20, still page 40: about 430 lines; under 600. core/motion is not on main yet, so keeper.js is written to move there.

## Rules (c), v2 hands only
- Catching plane per player: 3.0 m wide, 0.1-2.0 m high. Hand 0.42 m catch radius; a heavy ball needs both hands within 0.62 m of it and within 1.35 m of each other. Hands at rest hang low and can never touch any ball (tested).
- A catch counts from 0.12 s before to 0.05 s after the ball arrives (camera delay). PERFECT = hand within 0.2 m of the ball centre.
- Generator guarantee: from where the last ball was caught, a hand is never asked to move faster than 4.2 m/s, and two balls at once are at least 1.0 m apart (one hand each). Heavy balls get at least 1.2 s of rest before them.
- Levels: 1 = first 15 s (one normal ball every 2.1 s, flight 1.7 s, |x| <= 0.6, height 0.78-1.3, nothing else). 2-5 = 11.25 s each: flight 1.55 / 1.35 / 1.15 / 0.95 (never under 0.8), gap 1.9 / 1.6 / 1.35 / 1.1; heavy from 18 s, feints (slow dink) from 20 s, pairs from level 3, wind from 35 s, a golden ball (60 points, high, optional) from level 3 at most once per 14 s.
- Score: (8 + 4 x level) per catch, heavy x2, golden 60, x1.5 per 3 in a row up to x4, PERFECT + (4 + 2 x level). A miss breaks the combo and costs nothing else.
- Body scale: hands are measured against the player's own shoulders in shoulder widths: a child, an adult and a seated player give the same hands. Leaning only shifts the hands 0.3 m per shoulder width (never needed).
- Touch: one finger = the nearer hand, two fingers = both, one finger held still 0.35 s = the second hand joins (heavy).

## Tests (c)
`node beachkeeper/core.test.mjs` R1-R13 (all pass): announce, easy first 15 s, 5 levels with heavy/pairs/feints/wind/golden and never under 0.8 s, careful hands catch 100 % of 3570 balls at 60 and at 15 poses/s, hands at rest catch 0 of 2146, a single hand catches 0 of 289 heavy balls while two catch 289, ring = arrival point and the net is cleared, child = adult = seated, hand follows in one frame / lost hand held then rest, jitter 0.03 m, a finger saves 100 % of 2146 incl. 210 heavy, score rules, determinism.
`node beachkeeper/bots.mjs`, 200 rounds each, gold = 85 % caught: weak (0.45) 0 %, medium (0.58) 0 %, strong (0.70) 31 %; catch rates 52 / 68 / 82 %. Nobody over 60 %, a careful bot can win. Equal bots split 53/48 and 43/57. Strong beats medium 91 %, weak 100 %.

## Picture (d) v3: first person
`beachkeeper/still.html`: the camera is your head behind your own goal line, you see net, spikers, crowd and sea and only your two solid blocky hands (kid's arms, wristband, own colour) low in the picture; the fingers open for a ball and close round it; ONE ring per ball at the place of arrival, closing onto it; the ball is large, turns and throws a shadow. Hands fade only while they cover a ring. Upright: the full picture, the plane in the lower half, the court above. Old third-person view thrown away.
Still: games-polish/shots/core-cloth/beachkeeper/beachkeeper-gate2b.png (both formats beside the target).

## Next (from the lobby master's grade of the card, 4.3)
A. THROW BACK: after every 3 catches in a row the next caught ball burns in the hands; both arms up (touch: flick) throws it back and knocks a spiker into the sea for 5 s; an unthrown ball is dropped with its normal points after 2 s; test: a player who never throws still reaches gold. B. The last 10-12 s: all spikers, easy balls, never more than two in the air, scores double, crowd stands; level goes up only if at least half of the last balls were caught. Not built yet.

## Picture (d) v2 (replaced)
`beachkeeper/still.html` (the same scene code as the game, a frozen moment from a real bot match, first person). Stills in games-polish/shots/core-cloth/beachkeeper/ (beachkeeper-gate2.png beside style-target-saltwater.png).

## Not done yet (gate 3: 20 finished seconds, then the rest)
PLAY page, camera setup and tracking, touch pad in the page, recorded sounds, hit moment (ball stops a blink, sand, crowd), count-in, end stage.

## State the picture can draw (rules v3: throw back, storm, adaptive level; 12-29)
Per lane `L = S.lanes[i]`:
- `L.burning` = `null` or `{ id, kind, x, y, since, until }`: a caught ball that burns in the hands (x, y = where it was caught on the catching plane); `until - since` = 2 s. Events: `burn` (`since`, `until`, `ball`) when it starts, `drop` when 2 s pass unthrown (normal points were paid at the catch), `throw` (`spiker`, `until`, `bonus`) when thrown.
- `L.armed` = true after 3 catches in a row: the NEXT caught ball burns. `L.combo % 3` shows progress.
- `L.spikers[0..2]` = `{ x, out }`: the three spikers (x = -1.1, 0, 1.1 on the plane). In the sea while `out > S.t` (`out - S.t` = seconds left, 5 s from the throw); back and angry when `out <= S.t`. Every ball has `ball.spiker` = which spiker fires it. All three out = nothing is fired until the first is back (a breath).
- `L.throws`, `L.knocked`: counts; a throw pays 15 points. `L.lvl` = this player's level 1-5 (rises at 15, 23.75, 32.5, 41.25 s only if at least half of the last 6 balls were caught).
- `S.storm` = true from 50 s to the end: every spiker is back, only easy normal balls (flight 1.3 s, run-up 0.8 s, |x| <= 1.0, height 0.85-1.4), never more than two in the air (the cap starts 3 s earlier), catches pay DOUBLE; draw the crowd standing.
Input: `inputs[i] = { hands: [{x,y},{x,y}], throw: true }`; `throw` is an edge (both arms up, or a tap on the spiker); keeper.js does not detect the arms-up gesture yet (a rising pair of wrists above the shoulders at more than 3 shoulder widths a second is the plan, tested with FakeSource).
Tests R14-R18 (all pass): burning balls last 2 s; never throwing still gives gold in 40 of 40 rounds (100 % caught, 394 dropped balls); a knocked spiker is out exactly 5 s and fires nothing meanwhile; the storm has 252 easy balls in 30 rounds, at most two in the air, doubled points; hands at rest never leave level 1.
Bots (200 rounds each, gold = 85 % caught): weak 0 %, medium 1 %, strong 37 %; nobody over 60 %; equal bots split 41/60 and 51/50 in two lanes; strong beats medium 89 %, weak 100 %. Bots throw back with a probability of 0.7 x skill after 0.4-1.2 s.
View commit (a fresh agent takes the picture from here): 5479bdf7 on branch beachkeeper.

## First minute and feel (12-31, play.js only, no rule changed)
Until the first catch the match runs at 0.6 speed while a ball flies and a finger shows the ring; the first heavy ball runs at 0.55 and shows two fingers (`core/first`, 9 s a round at the most, remembered on the phone). Catches, misses and throws go through `core/punch`: still picture, shake, number, buzz.

## Four ways to play, six throwers (12-31, towards 4.5)
- `modes.js` (rules, no page): `newMatch({ seed, rules })` with `ladder(stage, { easy, help })`, `storm({ easy })`, `today(day, { easy })`, `shootout({ cpu })`. Without `rules` core.js still plays the old minute (`?mode=classic&len=`, for tests and the camera test); its generator and tests are unchanged.
- LADDER: ten stages with a fixed number of balls (8 to 20), three stars each: enough catches (opens the next stage), nearly all, something special. EASY: 22 % slower, a hand 30 % larger, fewer catches asked. After two lost tries a stage gets 7 % slower and asks one catch less, twice.
- STORM: 3 hearts (5 on EASY), a lost ball costs one, a burning ball thrown back brings one back, every 12 s another thrower, always faster. Stars at 20, 40, 70 s.
- TODAY: one wish a day, the same three throwers and balls for everybody (seed = date); days in a row are counted. On EASY the wish is asked more kindly and each lost try of the day makes the balls 7 % slower and the hand 6 % larger (twice at the most): made-up clumsy hands get it in 72 of 100 days within three tries, resting hands never (M9, M12).
- SHOOT-OUT: one throws (finger on a thrower, drag to a corner, let go), one keeps; five balls each, change over, one more each while level (three times at most). Two people on one phone or against the beach. The ring shows only when the ball is hit.
- Throwers (`CAST` rules, `cast.js` looks): Lola lob, calm. Ray smash, each catch makes him redder and 7 % faster, a point cools him. Bo heavy ball, caught he throws again at once, after a point he celebrates. Sue curve, the ring slides, sides in turn. Pip false first ring, twice, then an honest ball. Captain one ball, then two.
- Kept in `beachkeeper.save`: stars, best storm, days, EASY/NORMAL, gloves (3, 8, 14, 20, 27 stars).
- Hands: from 0.1 s before a ball comes until it is let go the palm slides to where the ball really is (`h.snap` in view.js); upright the sleeve comes from the lower edge instead of the side. Rules and camera input do not know about it.
- Sounds: `tools/make_sound.py` renders gloves, saves, misses (4 takes each), throws, storm and stars; music, sea and crowd are still Saltwater's.
- Tests: `modes.test.mjs` (robots play every mode; fair balls; nobody touching never wins), `tests/modes.browser.mjs` (a finger plays every mode to its end in both shapes, palm on the ball, pictures per second), `tests/shot.mjs` (stills).
