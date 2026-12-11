# UC-FACING: every effect reads as coming from the hero's front

RJ 12-11: *"I think I saw the effects on the wrong side of the character once? Check."*
Earlier fix (12-10): `tools/fx_facing.py` fires every move with the hero FACING THE BOSS (x=-6 facing +1, x=+6 facing -1). That test cannot see an effect
that aims at the boss or at the boss's side, because there "the boss side" and "the hero's front" are the same side. This use case closes that gap.

**Actor:** the player (and, in team versus, the player and the foe).
**Goal:** every effect a move spawns appears on the side of the hero the hero faces, whatever side the boss is on.

## Main flow, with the observable outcome of each step
1. FACING THE BOSS (existing check). The hero fires each move facing the boss. Outcome: the effects mirror between x=-6 and x=+6 (fx_facing R vs L, 0 FAIL).
2. AWAY. The hero walks away from the boss (x=-6 facing -1, then x=+6 facing +1) and fires each move (a, m, hv, s0, s1, s2). Outcome, measured in the hero's own frame
   (positive = in front): muzzle and swing trail sit in front (mean offset > 0), pack effects authored "toward the front" (fan, sweep) go in front, the weapon ribbon
   mirrors the toward-the-boss case, and the away numbers match the toward numbers within the same tolerance. Fail = something lands behind the hero.
3. TURN. The hero presses the other direction in the middle of an act. Outcome: effects spawned after the turn follow the facing the sim uses for that hit
   (a move's direction is committed at its cast; later hits of the same move follow the facing they are fired with). No stale facing cached at the start of the move.
4. SUPERS AND ITEMS. Specials s0, s1 and the super s2, and the item buttons, are fired in cases 2 and 3 as well. Outcome: same as 2.
5. VERSUS. In team versus (S.vs), effects the recipe aims "at the boss" are re-aimed at the nearest foe. Outcome: when the foe is behind the hero, what the player sees is
   decided and written down (a move that aims at a foe may land on it; the muzzle, trail and front-anchored effects stay in front of the hero).
6. CAMERA. The view is a fixed side-on camera (phone included): nothing is mirrored by screen side. Outcome: confirmed by reading view.js, no mirror transform anywhere.

## Alternates
- A. A move whose design is to home on or target the boss (a homing shot, a bolt from the sky onto the boss, a boss-plane burst): its target stays the boss when the hero faces away;
  its muzzle flash and its swing trail still belong in front of the hero. These are listed by name in the check, with the reason beside them.
- B. A move that is meant to go behind the hero (a dash backwards, a "behind" anchor): none exist today; the check would list it by name.

## Decisions taken (12-11), with the cause each one fixes
- **A shot at the boss turns the hero to face it** (sim.js `shoot`). A boss-fight shot always flies at the boss (it is aimed there, by design). Facing away, it spawned
  in FRONT of the hero and flew back out through the hero's body, while the hand flash pointed the other way: measured 100 % of shots for every ranged basic and every
  shooting special (fx_facing `uturn`). The same rule already existed for minions (`attack`: a ranged basic turns to the minion it shoots). The model turns at once
  when a move starts (view.js yaw), so the swing ribbon and the hand do not start on the old side.
- **A special's event carries the facing the move ended with** (sim.js `special`): the shot inside it may have turned the hero, and the recipe's fan, sweep and
  `front` anchors read that facing. Pressed facing away, Kage's fan of sparks otherwise went away from the stars it throws.
- **Rivet's turret shoots the way it was set down facing** (it was hard-coded +1: in versus, set down facing left, it shot behind itself).
- **Versus: an effect aimed at the boss goes where the move lands** (view.js `special`). While the hero has a shot in flight (snapshot projectile [13] = owner),
  it lands on the nearest foe AHEAD (a versus shot flies straight along the facing); otherwise on the nearest foe either side (a homing hit reaches either side,
  versus.js vsHurt). Brew's flask was drawn on a foe behind the hero while the real flask flew the other way.
- **Melee facing away from the boss still hits the boss** (sim.js, `Math.abs(h.x) < BOSS_REACH`, no facing test). Its hit spark is drawn in front of the hero
  (`x: h.x + face*.8`), so the effect follows the hero's facing as this use case asks; whether a swing facing away should hit at all is a game-rule question for RJ.
- **Boss-anchored recipe steps stay on the boss** when the hero faces away (alternate A): Star, Kage, Storm, Hawk, Shade, Doodle, Zen, Brew supers and the like
  aim at the boss by design (recipe anchors `boss`, `bossTop`, `bossGround`), so they are not compared against the hero's front.
- **Versus statuses on the absent boss** (Frost freeze, Thorn root, Shade curse, Tempo time stop, Volt chain lightning out of reach) are drawn on the nearest foe
  but do nothing to it on either side. Not a facing fault; listed by the check as a designer note.
- **Camera**: one side-on camera for desk and phone (view.js resize, cinema.js); the kill cam orbits at most ~41 degrees; no negative scale or mirrored camera anywhere.

## Check
`py void-titan/polish/tools/fx_facing.py --cases all` runs cases to (facing the boss), away, turn, turnaway, foefront and foebehind (team versus)
for every hero, every move (a m hv s0 s1 s2) and the four item buttons; exit 1 on any FAIL.
The check is proven able to fail by planting a facing fault in one effect and seeing it go red.

## Measured (12-11, fx_facing --cases all, 22 heroes x 10 moves x 6 cases = 1320)
- Before the fixes: 91 FAIL. 82 are "100 % of the shots spawn on one side of the hero and fly out through the other" in away/turnaway: every ranged basic of
  Frost, Lumen, Hawk, Echo, Rivet, Thorn, Tempo, Star, Brew, Sketch, and the shooting specials Blade s0, Frost s0, Ember s0, Hawk s0 s1 s2, Echo s0, Star s0,
  Kage s0, Brew s0, Rivet s1. 7 are versus foe-behind (Blade s0, Frost s0, Hawk s0 s1 s2, Star s0, Brew s0: drawn on the foe behind, the move only hits ahead).
  2 are Rivet s0 versus (turret shoots +x whatever its facing: proj L -6.32 / -3.79).
- After: 0 FAIL. Each rule was proven able to fail by a planted fault (Kage s0 event facing, Brew s0 versus aim, Frost a shot turn), red, then reverted.
