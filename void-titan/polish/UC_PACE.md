# UC-SBF26 - The player fights at the slower pace

Owner's words (12-11): "slow down the action a bit more by twenty percent except light punch".
History (12-10, sim.js header): "slow the action down quite considerably, but make the punches fast" -
that made WORLD_SPEED = 0.6 (the world on `wdt`), with the hero's own actions on full `dt`.

**Actor:** a player in a fight (boss fight, team versus, solo or online).
**Goal:** the fight reads slower and weightier, while the light punch stays as snappy as it is today.
**Precondition:** a fight is in `S.phase === 'play'`; `step(S, dt, inputs)` runs at 60 steps a second.

## Main flow

1. **The world runs 20 % slower than today:** `WORLD_SPEED` 0.6 -> 0.48 (0.6 x 0.8). It covers what it
   covered before: the boss (its attacks, wind-ups, its `dying` sink), minions, boss shots and floor
   marks, hero walking, jumping, falling, knockback and fling, and a dash's travel.
   Outcome: the boss's sweep wind-up takes 1.25x as long in real seconds as before.
2. **The hero's actions other than the light punch run 20 % slower** (`ACTION_SPEED = 0.8`, on an
   action clock `adt = dt * ACTION_SPEED`):
   - the medium and heavy attack (melee swing `act.t` and its forward lunge; a ranged hero's medium and
     heavy shot act),
   - specials (every `h.act` an ability sets: dash, cast, wave, shoot, ability swings),
   - supers (`h.sup.t`, so every super's ticks, its finale and its duration),
   - delayed hits a hero's ability schedules with `later()` (Sky Bolt's bolts, Frost Nova's freeze,
     the supers' delayed finales, Hawk's arrow volley),
   - hero projectiles' flight, except the light shot's (see 3).
   The animations slow by the same amount with no view change: view.js draws a swing from
   `act.t / act.dur` and a super from `sup.t`, so the pose and the hitbox (the sim's `a0..a1` window on
   `act.t`) stay in step.
   - **Item buttons** (blink, pop, cleave, burp) are instant: they have no act, so there is nothing to
     slow. Their cooldown stays real (below).
   - **Cooldowns stay in real seconds** (decision): `h.cd`, `h.icd`, mana regen, buffs, the 0.15 s
     press buffer and the light combo window all keep running on `dt`. So pressing is never laggier and
     the fight's damage output only drops by the longer actions, not by longer waits.
   - Kept on real time as before (not actions): hero-owned zones (walls, slow field, sanctuary),
     summons (turret, treant, clones), hero buffs.
   Outcome: a heavy, a special and a super each take 1.25x as long in real seconds as before.
3. **The light punch keeps exactly today's speed:** the light attack (the 'a' input, `attack(S,h,0)`,
   act `{k:'atk', w:0}` for melee heroes - both LIGHT and LIGHT 2 of the chain - and `{k:'shoot', w:0}`
   for ranged heroes) runs on full `dt`: its act duration, its hit frames (`a0..a1`), its lunge, the
   combo window (`comboGap < .45`), and a ranged light shot's flight.
   Outcome: the light act's real duration is unchanged to the frame.

4. **Jumps are much longer** (owner, 12-11: "make jumps much longer"): a jump stays in the air about
   **1.6x today's airtime** at the new world pace (takeoff to landing; today 1.65 s real at world .48),
   with a slightly higher apex (today 2.35, now 2.51) and a floatier top. Done with the jump's own gravity
   while a hero is in a jump (`h.jumps > 0`, not flung): the take-off speed (12, double 10.5) and the rise
   gravity (30) are today's, so every dodge that needs the first instants of a jump (the Grab closing,
   the floor rings) keeps its timing; while the vertical speed is within 1.5 of zero a light gravity
   (5.5) gives the float at the top; the fall is a little lighter (26). Knockback, falls off a ledge,
   downed heroes and lifts keep today's gravity. Horizontal air control is unchanged, so the distance
   grows with the airtime. The apex stays under 2.6: one jump reaches only the platforms it reached
   before (2.2-2.4), and the Seraph's 2.6 tops stay a double jump (a first try with apex 2.73 landed
   heroes there and put them over the Halo Rings; a second with a slower take-off made the Grab and
   the floor rings undodgeable by a jump that worked before). The double jump reaches every high
   platform (3.6-3.8). The high lance (hits anyone above 0.35) and the hoop rim (above 3) still punish
   being in the air or going over.
   Outcome: measured airtime about 1.6x, apex 2.51, platform landings pass.

## Alternates

- **3a. Team versus (`S.vs`)** uses the same pacing: the same `updHero`, the same action clock, and
  `vsProj` moves a hero's shot on the action clock unless it is a light shot.
- **3b. Tests pin the pace:** `S.pace` (from `newState({pace})`) still overrides the world;
  `S.actPace` (from `newState({actPace})`) overrides the action factor the same way.
- **3c. Online:** the room server (`server/worker.js`) runs this sim, so online rooms keep the old pace
  until the room server is deployed. This change does NOT deploy it.
- **3d. The move list and training room** (learn.js) show REAL frames: medium and heavy rows are
  `seconds / ACTION_SPEED * 60`, the light rows are unchanged, and the live frame counter divides the
  act clock back to real frames the same way.

## Steps -> code

| step | where |
|---|---|
| 1 | `sim.js` `WORLD_SPEED`, `step()` `wdt` |
| 2 | `sim.js` `ACTION_SPEED`, `step()` `adt`, `actClock()`, `updHero` act clock + lunge, `updSuper`, `later()` owner, `updProjs` hero shots, `versus.js` via `updProjs` |
| 3 | `sim.js` `isLight()` |
| 3b | `sim.js` `newState({pace, actPace})` |
| 3d | `learn.js` `frameRows`, training room live frame |
| 4 | `sim.js` `JUMP_V`, `JUMP_V2`, `JUMP_RISE_G`, `JUMP_HANG_V`, `JUMP_HANG_G`, `JUMP_FALL_G`, `updHero` jump gravity |
