# UC-PACE: hero speed, jump and who comes to the fight (RJ 12-11, the big game)

Actor: a player in BossRipperPro. Goal: move and jump at the old, smooth speed, see what is going on, fight with a friend on one device.

1. Player walks: the hero moves at its full nominal speed (7.2) in real time; the boss and minions keep the slowed world clock. Outcome: ground speed = vx, run animation matches.
2. Player jumps: height and fall run on the steady action clock (0.8), not on whatever the hero is doing. Outcome: attacking in the air does not slow the fall.
3. Player attacks in the air: the first swing of a jump lifts the hero a little (vy 2); further swings in the same jump do not. Outcome: no hovering, no climbing to the top of the screen by jabbing.
4. Player starts a fight at the Boss Gate: no CPU heroes join. Solo = 1 hero; "FIGHT WITH 2 PLAYERS" (also on the Party Board) = 2 heroes, each with their own keys/pad. Outcome: only the players are on screen.
Alternates: 2a knockback and fling run on the world clock. 4a mods may still ask for CPU allies in their solo game.
Lives in: sim.js updHero (`md`, `vd`, `airAtk`), main.js `bSolo` / `bCouch2`, view.js run timeScale.
