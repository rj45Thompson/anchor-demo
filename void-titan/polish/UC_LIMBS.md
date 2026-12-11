# UC-SBF25: A hero falls apart as their health drops

Owner's words (12-11): "When hero gets low he loses limbs again. Can we do that optimized?"

Actor: a player watching their hero (or a team mate, a CPU hero, an opponent in team versus) take damage in a fight.
Goal: the damage reads on the body. A hero that is low on health is visibly missing limbs, and the cut never stutters the game.

Before this: a limb came off only on a BIG hit (13 % of max HP or more) and then only on a dice roll whose chance at the
default gore level (60 %) was small, so players almost never saw it while low. The flying limb was built at the moment
of the cut (a copy of the whole skinned model, a scan of every vertex's skin weights, new materials), a frame hitch.

## Main pathway

1. The hero's HP crosses below 50 % -> the first limb comes off on that hit (an arm), with spray, a stump and the flying
   limb. It is deterministic by threshold, not a dice roll.
2. Below 25 % -> a second limb comes off (the other arm or a leg).
3. Going down -> what is left comes apart as today.
4. Healing back above a threshold does not regrow it; a revive or a new fight regrows everything (existing regrow).
5. The cut costs no visible hitch: the frame time at the moment of a sever stays within 2 ms of the frames around it on
   desktop. On a phone, no frame over 33 ms caused by a sever.

## Alternates

- 1a. Options gore 0 (off): no limbs come off. Below the default level, keep the thresholds and skip the screen blood.
- 1b. Stick heroes (o.stick) lose stick pieces the same way, by threshold.
- 1c. Team versus (S.vs): the same thresholds apply.
- 1d. Online guests see the same limbs: decide from the snapshot's hp, which every client has, so it needs no new message.

## Rules that fall out of the steps

- Which limb comes off at each step is a pure function of the hero's id and the parts its rig can lose (`limbs.js`), so
  every client picks the same limb from the same snapshot (1d). No Math.random in the choice.
- A threshold already passed is remembered until a regrow (4): healing to 60 % and dropping to 40 % again cuts nothing new.
- A hero revived below a threshold does not lose a limb for a threshold it was already under when it came back; only a
  new crossing cuts (4 then 1, 2).
- A big hit that crosses both thresholds at once cuts both limbs on that hit (1, 2).

## Optimization (step 5)

- Everything a cut needs is built ahead of time, per hero, in idle frames after the hero appears: the limb copy meshes
  (the skinned subset geometry, its materials with the wound patch, its stump cap), one per part that can come off.
- A cut then copies the current pose onto the prebuilt copy, places it, shows it and starts the physics.
- The flying limbs and the stump caps are pooled per hero and reused on regrow; memory is bounded by the parts that can
  come off (at most 5 per model hero).
- The 'no degenerate skin matrices' rule stays: the flying copy keeps only the chain's triangles; no bone is scaled to ~0
  on the copy (that made NaN pixels and blacked out the bloom). blackout_check.py stays at 0.

## Evidence

- `node void-titan/limbs.test.mjs` (via sim.test.mjs): which limbs at which HP, gore 0 gives none, deterministic.
- `py void-titan/polish/tools/shot_limbs.py`: a model hero and a stick hero at 60 %, 40 %, 20 % and down, at 1280x640
  and 390x844 touch, plus the frame time around each sever.
