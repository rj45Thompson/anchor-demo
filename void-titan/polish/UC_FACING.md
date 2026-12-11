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

## Check
`py void-titan/polish/tools/fx_facing.py` runs cases FACING, AWAY and TURN (and versus) for every hero and move; exit 1 on any FAIL.
The check is proven able to fail by planting a facing fault in one effect and seeing it go red.
