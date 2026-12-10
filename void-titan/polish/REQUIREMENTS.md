# BossRipperPro - Community Game Builder: requirements

RJ 2026-12-10: *"show me the full requirements bullet list"*. One line per requirement: id, what must be true, the use case it serves,
its status, and the check that proves it. Status words:
**TESTED** = a node test fails when the rule breaks (proven by a planted fault where noted); **CHECKED** = verified by the polish
checks (check.py, menu_flow, blackout, sfx_check) and by reading screenshots; **BUILT** = in the game, verified by eye only;
**IN PROGRESS** = a helper branch is building it; **TODO** = on AAA_BACKLOG.md; **RJ** = needs something only RJ can give.

## 1. Game and identity
- R1.1 The game is called BossRipperPro, subtitle Community Game Builder, on the title card, page title, share text, end and pause cards and the site card (UC-SBF22, RJ 12-10) - CHECKED (title screenshot, no old name left)
- R1.2 A bloody satirical tone in every caption, banner and story line (UC-SBF17) - TESTED (story.test.mjs: every hero, boss and caption present and under length)
- R1.3 A story title intro: the Void, five named bosses, the hero crew lands, the Colossus rises, then the logo; skippable; WATCH INTRO replays it (UC-SBF16 step 1) - TESTED (story.test titleIntro) + CHECKED (frame strip)
- R1.4 Credits name every model's author, Sonniss, the effects publishers and the fonts; unknown authors are left blank, never guessed (UC-SBF20) - BUILT

## 2. Heroes and controls
- R2.1 22 heroes, each with a role, element, weapon, three specials (the third a super) and a backstory (UC-SBF6, UC-SBF12) - TESTED (sim.test: every ability of every hero fires and goes on cooldown)
- R2.2 Some heroes are locked until earned (UC-SBF6) - TESTED (sim.moba.test)
- R2.3 Light, medium and heavy attacks on F/R/E, pad X/LB/LT, touch LIGHT/MED/HVY; light is the quickest with the best damage per second, heavy hits hardest (lmh-attacks) - TESTED (sim.lmh.test: frame-data order for every melee hero)
- R2.4 A connected hit cancels into a heavier one (light > medium > heavy); a whiff cannot cancel; no downward cancel (lmh-attacks) - TESTED (sim.lmh.test, two planted faults caught)
- R2.5 A press made while busy fires the first moment it can, within 0.15 s (controls-feel) - TESTED (sim.lmh.test, planted fault caught)
- R2.6 Your own hero is drawn exactly where the sim has it on your own machine (no smoothing lag); online guests keep smoothing (controls-feel) - BUILT
- R2.7 Double jump; Down drops through a platform (UC-SBF22 platforms) - TESTED (sim.plats.test)
- R2.8 Your own hero has a ring on the floor under it (own-hero-read) - CHECKED (before/after frames)
- R2.9 Every hero has a gendered voice matching its story pronouns, at its own pitch: heavy shout, super, hurt, down, victory (voices-mf) - TESTED (voices.test cross-checks story.json)
- R2.10 Gamepads and touch work as well as keyboard; couch co-op for two on one device (UC-SBF19) - CHECKED (menu_flow couch and phone)

## 3. Bosses
- R3.1 Six bosses, each on its own stage, with its own intro card, story lines and signature attacks (UC-SBF8, UC-SBF15) - TESTED (sim.test UC-SBF8)
- R3.2 Bosses fight with their bodies: eye lasers, hand slams, a Grab that teammates must break (UC-SBF13) - TESTED (sim.body.test)
- R3.3 Every attack is telegraphed and has a counter written in its banner (UC-SBF8) - TESTED (sim.test tells/counters)
- R3.4 Phases: the boss gets faster and chains attacks as its HP falls (UC-SBF8) - TESTED
- R3.5 The Brood attack spits minions (minions) - TESTED (sim.mobs.test)
- R3.6 A heavy at the start of a laser staggers the boss (lmh-attacks) - BUILT

## 4. Minions and teamwork
- R4.1 Grunts chase and claw after a visible wind-up that can be jumped (minions) - TESTED (sim.mobs.test)
- R4.2 Shield-bearers block heavies on the boss for any hero within 4; light/medium hits break the guard; broken guard = 3 s stun (minions) - TESTED (sim.mobs.test, two planted faults caught)
- R4.3 Shields face the camera, guard pips show what is left, a shard burst on break (mob-shields) - CHECKED (frames)
- R4.4 Ranged basics clear nearby minions first (minions) - TESTED
- R4.5 DUO STRIKE: two heroes' heavies within 0.8 s pay 1.5x and stagger (team-roles) - TESTED (sim.team.test, planted fault caught)
- R4.6 JUGGLE: a heavy launches a minion; a teammate's hit while it is up pays double (team-roles) - TESTED (planted fault caught)
- R4.7 TEAM REVIVE: two helpers revive twice as fast (team-roles) - TESTED
- R4.8 Elemental reactions between different heroes (SHATTER, OVERLOAD) (UC-SBF7) - TESTED (sim.test)
- R4.9 CPU allies split roles (one hunts shield-bearers), jump wind-ups, revive, and CPU teams of 1-5 can beat bosses (UC-SBF16, minions) - TESTED (sim.test CPU teams)

## 5. Stages and platforms
- R5.1 Each boss has its own platform layout; jump up through, land on top, walk off the end (platforms) - TESTED (sim.plats.test, planted faults caught)
- R5.2 Downed heroes fall to the walkway; CPUs never park on platforms (platforms) - TESTED
- R5.3 Stage sets, fog, god rays and per-stage light (UC-SBF14) - CHECKED (check.py image)
- R5.4 Projector disc opening at fight start (UC-SBF21) - BUILT

## 6. Feel: impact, gore, sound
- R6.1 Hit-stop from the sim's own hold values, heavy impacts only, at most one per 0.6 s; the sim never pauses (hit-stop) - CHECKED (particle clock frozen during a hold)
- R6.2 Sparks, boss flash and a body-thump sound scale with light/medium/heavy (impact-sf) - CHECKED (strip)
- R6.3 Taking a hit holds the view, shows a damage number and is voiced (impact-sf, voices-mf) - TESTED (sim.lmh.test guard against the 12-10 slip)
- R6.4 Blood: sprays, decals, blood on the boss, dismemberment; Off / Normal / Extra (default Extra) (UC-SBF17, UC-SBF18) - CHECKED (blackout check: no black frames in 8 fights)
- R6.5 A physical ragdoll: the killing hit's direction throws the body, knees and elbows cannot fold through, it lands on platforms; minions ragdoll too (real-ragdoll) - CHECKED (death strips from both sides)
- R6.6 Every game event that should be heard has a sound; every sound has a recorded licensed source (UC-SBF11, sfx-more) - CHECKED (sfx_check)
- R6.7 Chainsaw gatling upgrade with a loud spin-up and a blood stream; screen blood that runs down the viewport (RJ 12-10) - IN PROGRESS (helper, branch chainsaw)
- R6.8 Blood look grounded in published prior art (RJ 12-10) - IN PROGRESS (helper writes BLOOD_PRIOR_ART.md)

## 7. Progression, economy, menus
- R7.1 Run levels, mana, talents, gold, a between-boss armory shop with a shopkeeper, buyback (UC-SBF16) - TESTED (sim.moba.test)
- R7.2 Title, hero carousel, boss carousel, pause menu, end screens, credits; no dead ends (UC-SBF15, UC-SBF19) - CHECKED (menu_flow 70/84 steps)
- R7.3 Damage numbers and tags never float over a card (12-10 fix) - CHECKED (menu_flow x3)
- R7.4 Persistent player level across runs with rewards (player-levels) - TODO
- R7.5 Optional Google sign-in that saves progress server-side; play without signing in still works (accounts) - TODO; RJ: a Google OAuth client id

## 8. Online, lobby, community
- R8.1 Up to five players online: Quick Play, room codes, ?room= links, drop-in mid-fight (UC-SBF2) - CHECKED (menu_flow --online)
- R8.2 A hero who drops in mid-fight can act at once (12-10 fix) - TESTED (sim.team.test)
- R8.3 The room server runs the same sim (Cloudflare Worker + Durable Object) and is redeployed when the sim changes - CHECKED (deploy each sim tick)
- R8.4 A walkable lobby where every player moves their hero; matchmaking queue; party invites (RJ 12-10, genre only) - IN PROGRESS (helper, branch lobby)
- R8.5 Mods are first class: a mod chat where Claude turns a request into a validated mod, a mods screen, shared mods playable by anyone like custom games (RJ 12-10) - IN PROGRESS (helper, branch mods); RJ: the ANTHROPIC_API_KEY secret on the relay
- R8.6 A mod can never run code: a JSON schema and a validator refuse anything else (mods) - IN PROGRESS

## 9. Performance and platforms
- R9.1 No freeze at screen changes: shaders link ahead and in parallel (89b79d1) - CHECKED (stall.py)
- R9.2 Fight frames stay cheap: no per-frame recompiles, god rays at half rate, cheap particle batching, glows in one pass (perf-pass) - CHECKED (phone_fps, shot_cinema fps); optimisation tree and path: polish/OPTIMIZATION_TREE.md (stage-set/arena/platform merges, bloom skip, 12-10)
- R9.3 Automatic resolution steps down on slow machines by the median frame (perf-pass) - CHECKED (throttled run)
- R9.4 Phone layout works at 800x400 with touch (UC-SBF19) - CHECKED (menu_flow --phone); a real phone is unmeasured
- R9.5 C++/WASM and WebGPU paths measured and adopted only where they win (RJ 12-10) - IN PROGRESS (helper, branch webgpu-perf)

## 10. Process (the loop itself)
- R10.1 The AAA loop runs every 30 minutes, ships one verified item live, then adds 3+ ideas from what it saw (UC-SBF22) - BUILT (session timer; the app's scheduled task needs RJ to set Bypass)
- R10.2 No code hidden behind an inline comment (12-10 slip) - TESTED (lint.test, proven on the faulty f9f1efd sim)
- R10.3 Requirements are proven against the code by the light loop with planted faults (requirements-list) - TODO (next item)
