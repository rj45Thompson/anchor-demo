# Air Hockey 4 (working title) - REQUIREMENTS (design loop, row 38 method)
Status: DESIGN + headless core built (`air-hockey/core.mjs`, tests `air-hockey/core.test.mjs`). Balanced by `sim.mjs`, which imports the core (see ITERATIONS.md, results.json). Producer decisions of 12-21 applied: ghost-bump, magnetic paddle, own goal costs a life, freeze target pick, rotation.
Run: `node design-sims/airhockey/sim.mjs --matches 1000 --seed 1` (20 s) ; test: `node design-sims/airhockey/sim.test.mjs`.

## Product
4-player free-for-all air hockey on a SQUARE table. One goal per side; each player defends one side. Power-ups. 1-4 humans, bots fill empty seats. Input: camera (hand/body) or phone pad (touch drag). Kids-friendly. No hand-made art in-game: Tripo 3D / professional assets only; image-based UI per UI_STANDARD.md (design review gate, not simulated).

## Rules (numbers are the sim's final values, `RULES` in sim.mjs)
- Table 100x100 units. Goal opening 52 wide, centred on each side (grows +50% of base per eliminated player, max 80). Rounded corner bumpers r=13 (no dead pockets).
- Puck r=2.5, paddle r=6 (own-half band 28 deep, full width minus bumpers). Wall restitution 0.93, paddle restitution 0.95 (paddle velocity transfers), friction 0.9985/tick @60 Hz, max speed 120, min speed 34 (floor prevents dead pucks). A puck pinned between paddle and wall is squeezed sideways.
- Lives: 5 each. A goal costs the defender 1 life. Own goal (last toucher = defender) costs the defender a life and scores no point (RH-018). Points (goals scored on others, stars) are the tie-break only. 0 lives = eliminated: that side becomes a solid wall and the player becomes a GHOST BUMPER (RH-016); last player standing wins. Cap 240 s: most lives, then points, then coin flip.
- Mercy: the first 10 goals of a match cannot eliminate anyone (a player on 1 life gets a 3 s goal shield and a re-serve instead).
- Serve: 0.9 s after each goal, centre, speed 45, toward a random alive side; 75% of the time toward the current LEADER (most lives) - pressure goes to the leader. Serve order, think stagger and paddle processing order ROTATE per match (match index) and per serve (RH-020). Stalemate breaker: if no paddle touches the puck for 5 s it is re-served.
- Catch-up (kids-friendly rubber band): a player's goal is narrower by 25% of base per life behind the leader (min 45% of base). Last stand: paddle x1.15 while on the last life.
- Duel: when 2 players remain a second puck joins. After 100 s the puck speed floor ramps up 0.4 u/s per second (overtime).
- Power-ups: auto-activate on pickup (no button, phone-friendly). Item spawns every 7 s in the centre disc (r<=24), lives 12 s, picked by the puck's last toucher. Types (uniform): multi-puck (+2 pucks 9 s), shield wall on own goal 5 s, freeze (ONE rival's paddle x0.35 speed 3 s; the collector PICKS the target, bots pick the leader (skill 2-3) or the nearest rival (skill 0-1); no pick = auto, RH-019), big paddle x1.5 8 s, magnet (pulls pucks within 22, 6 s), heart (+1 life up to 5), star (+1 point, harmless baseline).
- Controls: touch drag = paddle target, clamped to own band, max paddle speed 120 u/s. Camera = tracked hand position mapped to the own band (15 Hz, ~110 ms latency, 3% dropouts in 1 s blocks -> paddle holds); camera seats get the MAGNETIC PADDLE (RH-017): a hand target within 28 units of a puck is pulled toward it, 95% of the gap at distance 0 fading linearly to 0 at 28 - the paddle visibly drifts to the puck (replaces the hidden x1.7 paddle). Kids assist mode = x1.25 paddle.
- Ghost bumper: the eliminated player keeps a paddle (r 4.5, max speed 30 u/s, restitution 0.6) in the own band, bot-driven or human-driven. It bounces the puck but never sets 'last toucher', scores nothing, collects no items, cannot change lives.
- Bot skills 0-3 (novice..top): think interval 0.118/0.10/0.08/0.053 s, lateral error sigma 4.45/5/4.5/3.3, max speed 73/74/80/99 u/s, lapse (ignores an update) 10.8/12/10/9%.
- Input adapters: every device (touch pad, camera, keyboard, gamepad) supplies one TARGET POINT per seat per step; the core clamps it to the own band and applies the speed limit. Skill 0-1 aim at a random opponent, skill 2 at the leader, skill 3 at the leader's goal edge away from the defender. A bot never strikes a puck hugging its own wall toward its own goal.

## Requirements (id, statement, measurable acceptance, sim config/metric)
| id | requirement | acceptance |
|---|---|---|
| RH-001 | Match length | median 90-180 s, p90 <= 240 s (all 1000 matches) |
| RH-002 | Nobody out early | first elimination happens at >= 40% of the match duration in >= 90% of matches |
| RH-003 | Comeback possible | the unique trailing player at 50% of the match still wins >= 10% |
| RH-004a | Skill matters | in 1 top + 3 novice seatings, top is placed ahead of a given novice >= 75% |
| RH-004b | Luck matters | a novice seat wins >= 10% (pooled over TOPNOV + MIXED seatings) |
| RH-004c | Luck matters (2) | with 1 top + 3 novices a novice wins >= 10% of matches |
| RH-004d | Hard table still winnable | a novice wins >= 5% of MIXED (0,1,2,3) matches |
| RH-005 | No seat bias | across all seatings (rotated through every seat) each seat's win share within 5 points of 25% |
| RH-006 | Power-up impact bounded | win rate of the first collector of each type, normalised by seat baseline and by the harmless star item, <= 1.5x fair share (1.0) |
| RH-007 | No stalemate | longest time the puck is in play without any paddle touch <= 8 s |
| RH-008 | Phone latency budget | budget: <= 50 ms added input latency (touch + wifi pad); a seat with 50 ms (bot leads its own lag) wins >= 15% vs 3 zero-lag equals. Above 100 ms is unplayable in the sim: raise a latency warning in the lobby |
| RH-009 | Camera fallback | camera seat (15 Hz, 110 ms, jitter 1.5 u, 3% dropouts, magnetic paddle) wins >= 15% vs 3 equals; on tracking loss the paddle holds and a lobby prompt offers phone pad |
| RH-010 | Accessibility / kids | assist mode (x1.25 paddle) novice wins >= 15% vs 3 skill-1 (checklist, not simulated: colour-blind safe seat colours + shapes, no flash > 3 Hz, reduced-motion option, pause on blur, one-handed phone play, no text-only cues) |
| RH-011 | Short benches | median spectate time of an eliminated player <= 45 s |
| RH-012 | Decisive | matches ending at the cap or tied <= 5% |
| RH-013 | Pace | 8-30 goals per minute |
| RH-014 | Determinism | same seed -> same result; sim 1000 matches < 60 s (tests) |
| RH-016 | Ghost bump | an eliminated player keeps a bumper paddle that can nudge the puck; across 12 matches its lives and points never change; it never becomes the puck's last toucher (core.test) |
| RH-017 | Magnetic paddle | camera seats: target within magR (28) of a puck is pulled toward it; visible; RH-009 holds with it (replaces x1.7) |
| RH-018 | Own goal costs a life | last toucher = defender: defender -1 life, no point to anybody (core.test) |
| RH-019 | Freeze target pick | freeze hits exactly the picked seat (human `pick`), bots default to leader/nearest rival (core.test) |
| RH-020 | Rotation fairness | serve/spawn/processing order rotate per match and per serve; equal-skill win spread over 1000 matches < 5 points (measured 1.7; core.test) |
| RH-015 | Shippable art (not simulated) | all in-game art Tripo 3D / professional assets; image-based UI; grade >= QUALITY_BAR.md before it ships |

## Producer decisions (12-21) - were open questions
1. Ghost bumper: YES (RH-016). 2. Camera: visible MAGNETIC paddle, not a hidden bigger one (RH-017). 3. Own goals cost a life: YES (RH-018). 4. Rubber band + serve-at-leader stay; how-to text in `air-hockey/howto.txt`. 5. Freeze: collector picks the target (RH-019). 7. Seat-3 bias fixed by rotation (RH-020).
Still open: 6. Humans vs bots - tune the skill gap with real playtests; the sim does not model a human who ignores power-ups or panics. Seed-sweep gate: seeds 1-10 all pass at 1000 matches (see ITERATIONS.md).
