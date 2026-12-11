# UC-SBF29: The boss reads as alive and dangerous

Owner, 12-11: "even more animations for all the bosses. They don't move very much."

Actor: a player fighting a boss (local or online guest). Goal: the boss never looks parked; every attack is readable before it lands.

1. Idle: the boss is never still. It breathes, its weight shifts, its head tracks the nearest hero, and it repositions a little along its plane between attacks.
2. Every attack has three readable beats: anticipation (a wind-up pose with a lean back and a rise, matched to the sim's telegraph time), the strike (a fast snap toward the target), and recovery (a settle).
3. Getting hit: a flinch proportional to the damage, a bigger stagger on heavies, crits and specials, and a phase-change roar or pose.
4. Low health: a heavier, wounded idle.
5. Dying: the existing death sequence stays (another helper adds a death finale; the dying state's timing is unchanged).

Alternates:
- 1a. An unrigged or clip-less boss gets the same beats procedurally: transforms on the boss root and any named sub-parts, plus squash and stretch within taste.
- 1b. A rigged boss with few clips MAY get Meshy clips (credits pre-approved). Planned calls and cost listed below before spending.
- 2a. Online: everything is view-side and driven by the snapshot's boss state and timers, which guests already have. No sim change.

## Survey (2026-12-11, read from the files)

Clips: read from each GLB's JSON chunk (`animations[]`); joints from `skins[0].joints`. "View per state" is what view.js /
bossbody.js did at the branch point (h-bossanim cut from main at 9350771), before this change.

| boss | model file | size | rigged | joints | clips in file | spine bones | secondary chains (Bone_NNN) |
|---|---|---|---|---|---|---|---|
| champion | bosses/champion.glb | 0.89 MB | yes (Meshy, Mixamo names) | 74 | 2: Running, Walking | Spine, Spine2 | yes (cape) |
| knight | bosses/knight.glb | 0.67 MB | yes | 72 | 2: Running, Walking | Spine, Spine1, Spine2 | yes |
| seraph | bosses/seraph.glb | 0.85 MB | yes | 50 | 0 | Spine, Spine1, Spine2 | none |
| sovereign | bosses/sovereign.glb | 0.87 MB | yes | 63 | 2: Running, Walking | Spine, Spine2 | yes |
| vharaxis | bosses/vharaxis.glb | 0.85 MB | yes | 68 | 0 | Spine1 only | yes |
| colossus | bosses/colossus.glb | 0.82 MB | yes | 28 | 2: Running, Walking | Spine, Spine1, Spine2 | yes (few) |

No boss clip was ever played: view.js creates no AnimationMixer for a boss (the Running / Walking clips are Meshy's rig
by-products and are unused). Every boss moved only through the pivot and bossbody.js. Same for all six:

| boss state | before this change (view + sim) |
|---|---|
| intro | sim `b.rise` climbs out of the void (3.2 s); nothing on the body |
| idle | pivot bob 0.25 at 1.3 rad/s, roll 0.02; sim `b.yaw` turns toward the first target; sim `b.z` drifts ±2.5; bossbody: chest breath ±0.03 rad, head tracks the team's AVERAGE x, arms open 0.06 |
| any attack | sim `b.lean` toward `leanT` per attack, sim `b.z` per attack (BOSS_DEPTH); bossbody: a fixed 0.5 s "rear" (chest back, arms open) at the start of every attack, whatever its telegraph |
| shock / maceslam | + bossbody two-bone IK arm slam (rear, strike where `b.body` says, recover) |
| grab | + bossbody IK reach / hold / throw |
| stag | sim lean tremble; bossbody chest shake |
| hit on the boss | bossbody flinch on the sim's `['k',0,0,w]` (head back, chest recoil); no root motion, nothing on crits or specials |
| phase change | nothing on the body (banner + roar sound only) |
| low health | nothing |
| dying | sim sinks the boss and shakes its lean; head pitched -0.4 |

## What was built (view-side only, no sim change)

- `bossanim.js` (new): `BossAnim`. Pure JS (no three import) so the timing can be tested in node.
  - `TIMING`: every attack's strike moments in sim seconds, each line naming the sim.js line it was read from. `spdOf()` recomputes
    `b.spd` exactly as `updBoss` does (phase, def.spd, chill, root), because `b.spd` is not in the snapshot.
  - `update()`: pivot offsets. Step 1: breath, weight-shift roll, slow wander plus a new spot along the plane every 2.4-4.2 s, yaw
    toward the nearest hero. Step 2: wind-up (lean back, rise, stretch, a tremble as it peaks) over the attack's own telegraph,
    a snap spring kicked at every strike moment (pitch forward, dip, lunge toward the walkway, squash), and the spring's settle is
    the recovery; sustained strikes (beams, pulls, the wall) hold a strained pose; pulses (volley shots, hoops, meteors, rings) get a
    small wind-up and a half-size snap each. Step 3: a flinch spring sized by the health lost that frame, heavies (sim 'k' weight),
    crits ('CRIT ' text) and supers (finisher about 0.75 s after the cast); a 1.8 s roar on a phase change. Step 4: below 45 % health
    the boss slumps, breathes slower and deeper, limps in roll and twitches. Step 5: the layer fades to zero in `dying` and `intro`.
    A frozen or time-stopped boss holds still (its clock stops).
  - `bones()`: called inside `BossBody.pose()` BEFORE the arm IK, so a slam / grab hand still lands where the sim says. Hips weight
    shift with a counter-turn in the spine, chest twist away from the target in the wind-up and through it on the strike, shoulders,
    arm raise / throw (signed per side, about `up` and `fwd`, since an arm resting sideways only twists about `right`), head roar /
    droop, and a wave down every secondary Bone_NNN chain (1a), whipped by strikes and flinches. Champion's arms move at 30 %
    (its cape is skinned to both arms, see bossbody.js POSE).
- `bossbody.js`: resets the shoulders and the secondary chains to rest each frame, calls `anim.bones()` before its own turns, takes
  the layer's wind-up into its rear (the rear now lasts the whole telegraph), and the head tracks the NEAREST hero (step 1).
- `view.js` (boss animation lines only): creates the layer, applies its pivot offsets after the sim's rise / lean / yaw, passes it to
  `bodyRig.pose()`, and feeds it the fx events. The title screen resets the pivot's x / z / scale. It also measures how far the layer
  moved the head this frame (`bossShift`) and moves every sim burst ('b') and drain ('z') spawned in the boss's space (z < -6) by it,
  so an effect at the boss's head or body follows the new motion (the eye beams already ride the skinned eye anchors).
- `bossanim.test.mjs` (run by sim.test.mjs): for every attack the sim telegraphs, at phase 1 and 3, the table's first strike (and the
  second pulse, and the Gravity Well's implosion) must land on the same sim frame as the sim's own strike (b.fired, a new boss
  projectile, a beam, the tele line going out, the wall, the grab closing, a brood wave, the pull). A planted wrong Shock telegraph
  (0.8 instead of 0.9) failed it. Also: idle moves, frozen holds still, heavy flinches more than light, dying lets go, a phase roars.

Where the sim gives no telegraph (starfall, rally, clones, blackhole: their effect spawns at st 0) the table marks `sim:false` and
the wind-up is a 0.35 s summon gesture whose release is the strike. A mod that changes a boss's `spd` is not in the snapshot, so its
wind-up would use the normal `spd` (UNVERIFIED for mods).

## Meshy (alternate 1b): not used, 0 credits spent

Considered and NOT run: `meshy_animate` (3 credits per action) with library actions such as a roar and a hit reaction, for six
bosses = 12 actions = 36 credits. It would need each boss's rig task id from the 12-09 rigging, which was not looked up. Reason not to: bossbody.js resets every bone to its rest pose each
frame and drives the arms with IK from the sim's `b.body`; a library clip would fight that IK (the slam hand must land where the sim
says) and the champion's cape, and humanoid library motions do not fit the seraph or the colossus. The procedural layer covers every
step on all six bosses. No files added, nothing to credit.

## Evidence

`py void-titan/polish/tools/shot_bossanim.py <label>`: per boss a strip of 8 frames (idle x2, wind-up 45 % / 90 %, strike, recovery,
hit +0.06 / +0.3 s) and the motion number: mean screen-space movement of the boss's bone bounding box per second, through a FIXED
reference camera (the game's CAM rest pose at 1280 x 640, so camera shake and follow do not count). "before" was measured from a
clean worktree at the branch point with the same tool. The numbers vary run to run by about ±30 % (random drift targets, frame rate).

Motion in px/s at 1280 x 640 (before: measured in a clean worktree at the branch point, copied to polish/out/bossanim/before_branchpoint; after: polish/out/bossanim/after6).
Head drift = world units between the drawn head and the sim's head(S); "fx" = the same after view.js moves a sim effect spawned in
the boss's space (z < -6) by the layer's head shift, which is what a burst or a drain at the boss is actually off by.

| boss (attack) | idle | attack | hit | whole run | head drift max |
|---|---|---|---|---|---|
| champion (maceslam) | 5.0 -> 18.4 | 61.6 -> 78.3 | 24.7 -> 41.6 | 36.9 -> 54.9 | 0.41 -> 3.89 (fx 0.45) |
| knight (shock) | 7.4 -> 14.6 | 79.3 -> 119.9 | 35.0 -> 43.4 | 47.3 -> 66.2 | 0.43 -> 3.46 (fx 0.43) |
| seraph (feathers) | 6.2 -> 11.6 | 14.1 -> 38.8 | 15.8 -> 40.5 | 12.5 -> 32.6 | 0.52 -> 3.78 (fx 0.51) |
| sovereign (shock) | 6.2 -> 21.1 | 18.9 -> 66.1 | 15.3 -> 59.9 | 14.9 -> 48.9 | 0.51 -> 3.33 (fx 0.45) |
| vharaxis (shock) | 9.1 -> 28.2 | 70.9 -> 153.1 | 22.5 -> 41.5 | 34.1 -> 87.7 | 0.5 -> 4.1 (fx 0.46) |
| colossus (shock) | 12.1 -> 33.6 | 124.0 -> 95.4 | 31.4 -> 38.9 | 64.1 -> 68.0 | 0.48 -> 5.0 (fx 0.48) |

Sim projectiles that spawn at the sim's head (Rally stars, the first frames of anything launched from head(S)) are drawn where the sim
puts them, so they can start up to the raw drift (3.3-5 units on a 30-40 unit boss) away from the drawn head. Bursts, drains ('z')
and the eye beams follow the boss. The attack column moves most between runs (the strike lands while a screenshot is being taken);
the idle and hit columns are the steady ones.

# UC-SBF30: The boss breaks apart and bleeds storm-light

Owner, 12-11: "for the bosses, also add many different damage levels as well. And maybe they could have blood leaking, and their blood
is like stormlight. It's red, but it's shimmery. And make sure it's more bloody though. But not covering the screen this time."

Actor: a player fighting a boss. Goal: how hurt the boss is reads at a glance from its body, and its blood is its own.

1. DAMAGE LEVELS: at least 5 visible states as the boss's health falls (80 / 60 / 40 / 20 / 10 %). Each adds wounds, cracks, torn or
   chipped parts, darker bruising and more leaking. Readable at a glance, on the boss's own surface, reset on a new boss.
2. LEAKING: from the wounds, blood runs down the boss's body and drips onto the deck in streams. It grows per state.
3. BOSS BLOOD LOOK: red, but shimmery, with a light of its own like liquid storm-light: an iridescent sheen, a faint inner glow,
   sparkle in the drips and pools. In the blood material for the BOSS only; hero blood stays as it is.
4. MORE BLOODY in the world (sprays on hits, pools, drips), NOT on the screen: boss blood adds nothing to the lens (screenblood.js is
   untouched).

Alternates:
- 1a. Options gore level 0: none of this blood, but the cracks and the chipping still show.
- 1b. A boss that heals (Devour) can drop back a level; the level follows its health.

## What was built

- `bosslevel.js` (new, pure): `LEVELS` [.8, .6, .4, .2, .1] and `levelOf(fraction)`; tested in bossanim.test.mjs (each step, and that
  the level never falls as health falls).
- `bossblood.js` (new):
  - `prepareBossDamage(mesh)`: a material patch on the boss's own materials (chained after view.js's void clip and gore.js's wound
    mask, its own program key so the warm-up compiles it with the model). Per level: purple-black bruising over more of the body,
    chipped craters (level 2+), a 3D crack network over a share of the body that grows each level (step 1); at gore > 0 the cracks fill
    with storm-light and thin streams of blood flow DOWN the body from them, more streams per level (step 2); at gore 0 the cracks
    keep a pale broken edge and a dim cold light inside, no blood (1a).
  - `BossDamage`: eases the level up with a short flash on each new step; resets on a new boss and on the title flight.
  - `createBossBlood()`: the boss's own drops (instanced, stretched along their velocity) and deck pools (a wobbly blob drawn in the
    shader, growing as more lands near it, capped at 70), both in the storm-light shader (step 3); `leak()` sends spurts from every
    wound decal AND from the boss's measured mouth / hands (anchors.json; a decal needs a hit's ray to meet the body, and on the seraph
    those rays missed in a whole run) that arc forward onto the deck, and dribbles that run down the body, more per level (step 2); the storm-light decal material
    for gore.js's boss decals.
  - storm-light (one GLSL block): a deep red base, an iridescent sheen sliding crimson -> magenta -> ember at grazing angles, a faint
    breathing glow of its own, and glints re-rolled 9 times a second.
- `gore.js` (boss blood only): the boss decals use the storm-light material; hits on the boss, the saw in the boss, supers landing on
  it and the dying fountain spray boss blood (1.6x the old hit spray, thrown toward the deck too); the boss frame leaks from the wound
  decals by level; Off clears it. Hero blood, the shared drops and the lens are untouched.
- `view.js` (boss lines only): `prepareBossDamage` at model load beside `prepareWound`; `bossDmg.frame()` every fight frame at ANY gore
  level (gore.js's frame returns early at 0, so it cannot live there); `bossDmg.rest()` on the title flight.

## Evidence

`py void-titan/polish/tools/shot_bossdmg.py <label>`: per boss a strip of the six states (100 / 75 / 55 / 35 / 15 / 6 % health) plus
level 5 at gore 0, and 1:1 close-ups of the shimmer (body, deck) and of the gore-0 body. It prints the boss blood counts and whether
the lens has blood on it at every state (the lens must stay clean: step 4).
