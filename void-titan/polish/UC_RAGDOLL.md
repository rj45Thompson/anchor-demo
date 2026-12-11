# UC-SBF31: the player beats up minions and they react physically

The owner, 2026-12-11: *"try to increase the ragdoll physics ... the enemies with the shield, they're good, but you want to have
guys that you can beat up and with good models that move properly. I didn't really see the ragdoll. I don't know if we can make it
better."*

## Survey (branch h-ragdoll, cut from main at a503ab0)

**What the minions are today.**
- The sim (sim.js, "minions" block) has two kinds, `MOB.grunt` (hp 60, speed 3.2, claw after a 0.38 s wind-up) and `MOB.shield`
  (hp 110, speed 2.2, a 3-point guard). `spawnMobs` drops a wave from y 7-9 over the walkway; the boss's BROOD attack calls it.
  `updMobs` walks them, runs the wind-up and the strike, the guard stun, and a launch (vy 9) with gravity.
- The snapshot carries each minion as `mb:[id,k,x,y,face,hp%,guard,wind,hurt,stun]`. No knock-back velocity, no hit direction.
- The view (view.js `drawMobs`) draws each one as the **Doodle stickman** (the procedural stick rig: 10 cylinders, 8 joint balls and
  a ball head) in a dark ink: grunt `#2b1645`, shield-bearer `#1d2b4f`, both with bare fists. **No model file, no rig, no clips.**
  Its "animations" are the stick poses of a hero: run cycle, idle sway, the heavy-swing pose for the wind-up. There is no strike,
  guard, stagger or get-up pose of its own.
- The shield-bearer's shield is a separate disc (`mobShield`) placed beside the stickman each frame, raised while it guards,
  tipped while broken, with guard pips over the head. It is not held by a hand.

**What happens on screen.**
- A light or medium hit: the whole stickman snaps to the hero "hurt" pose (lean back, arms up) for 0.2 s and flashes. The same pose
  whichever side the hit came from: no direction.
- A heavy hit: the sim launches it (vy 9); the view draws the stickman's jump tuck while it rises and falls. No tumble.
- Knock-back: the sim slides it (vx 4, decays); the view just slides the pose.
- Death: the sim removes it. The view notices the id is missing and starts a **Verlet ragdoll** (the same `Ragdoll` class the heroes
  use when downed, 11 points, distance links and a minimum reach on knees and elbows) kicked one way at 5 m/s, then **sinks it
  through the floor** after 2.5 s and deletes it at 4 s. The kick direction is a guess from the slide (`o.vx`, else behind its
  facing), because the killing hit is not in the snapshot. The shield is not part of it: it drops to y 0.1 and sinks.
- The existing ragdoll has **no joint limits beyond a minimum reach**: a knee can bend forward, the head can swing anywhere round the
  chest, and points are thrown at the start, so a body can fold. With only 2 x 8 iterations at up to 1/30 s it is soft.

**Other ragdolls in the game.** Heroes have one when downed (view.js `modelRagdoll` / `stickRagdoll`, same class). gore.js has
severed limbs and chunks as simple rigid pieces with gravity (UC-SBF17/18); it is not a skeleton.

**So the owner is right that he "didn't really see the ragdoll":** it only plays on a death, from a stick figure that is 25 px
tall on a phone, with a weak kick, and it starts to sink into the floor 2.5 s later.

## Use case

**Actor:** a player fighting a boss whose BROOD attack has put minions on the walkway (desktop or phone, solo, couch or online).
**Goal:** hitting minions feels physical: they flinch the way they are hit, fly when launched, can be juggled, and die as real
bodies that tumble and lie on the deck.
**Pre-condition:** a fight is on (phase play) and at least one minion stands on the walkway.

1. Minions use good models that move properly: walk, run-in, attack wind-up and strike, guard (shield), stagger, and get-up.
   *Built (minions.js):* an original armoured figure per kind, built from 11 shaped body parts on the ragdoll's own skeleton (no
   skinning, so the drawn body and the ragdoll are the same thing). A **grunt** is a hunched void-skinned brawler with a bronze
   horned half-helm, a glowing visor slit, bronze bracers and a kilt. A **shield-bearer** is taller, in blue-black with a crested
   bronze helm, pauldrons, a chest plate with a glowing core, and a round bronze-and-hex shield strapped to its left forearm. Clips
   are procedural poses chased by springs: idle, walk (shield-bearer), run-in (grunt), fall (the spawn drop), wind-up, strike,
   guard, stagger (broken guard), get-up (after a ragdoll that lived).
2. A hit: the minion flinches and its body reacts in the hit's direction: an additive spring on the spine lean and a second, looser
   one on the head, kicked along the hit (a hit from behind folds it forward, from the front snaps it back). A guard chip shakes the
   shield arm instead.
3. A heavy hit (in this sim the heavy is the launcher) or the killing blow: the minion goes into a real ragdoll (ragdoll.js):
   15 points making 11 bodies (pelvis, spine, head, upper and lower arms and legs), driven by the hit's impulse at the chest,
   seeded with the velocity the animation already had. Joint limits: knees and elbows are hinges on the body's own side axis
   (bend one way, at most ~143 degrees), hips, shoulders, spine and neck stay inside cones, and braces between shoulders and hips
   stop the torso twisting or folding sideways. It collides with the deck and the platform tops, tumbles, slides with friction and
   comes to rest (sleeps). A dead body lies ~2.5 s once at rest, then fades out (it never sinks). A shield-bearer drops its
   shield as a separate rigid body (6 points, fully braced) that bounces, rolls and lies flat.
   - A launched minion that is still alive is a ragdoll while it flies, its pelvis pulled softly toward where the sim has it, then
     it lies briefly and plays the get-up back into its clips.
4. Juggling: a ragdoll that is hit again in the air takes that hit's impulse (view side only; the sim decides the hit and its x2).

**Alternates**
- 3a. Online: the sim decides hits, deaths and knock-back. The ragdoll is purely view-side, seeded from the snapshot's minion state
  and the sim's new `mh` fx event (id, direction, weight, what happened). Guests see a plausible, not identical, ragdoll. When a
  minion leaves the snapshot without its `mh` reaching the view (fx are trimmed to the last 120 per packet), it still ragdolls,
  thrown away from the nearest hero. Sim timing is unchanged: the only sim.js edit is the `mh` event, an output nothing in the sim
  reads.
- 3b. Phones (coarse pointer): at most 4 live ragdolls (8 on desktop); over the cap the oldest dead body fades at once. Ragdolls
  step at a fixed 60 Hz with at most 2 substeps per frame on a phone (3 on desktop); a long frame drops time rather than spiral.
- 3c. Gore level: the ragdolls always play. Blood stays gore.js's, from the sim's existing hit bursts, at whatever level the player
  set; the ragdoll adds none.

**Where the steps live:** `// UC-SBF31 n` comments in ragdoll.js, minions.js, view.js (the hook) and sim.js (`mh`).

## Meshy plan (step 1) and what happened

Planned before spending, per the brief (credit prices from the Meshy MCP's table, 2026-10-12):

| call | per model | x2 (grunt, shield-bearer) |
|---|---|---|
| meshy_text_to_3d preview, meshy-6, t-pose | 20 | 40 |
| meshy_text_to_3d_refine (texture, 2k) | 10 | 20 |
| meshy_rig (includes walk + run) | 5 | 10 |
| meshy_animate, one bundle of 5 actions (wind-up/strike, block, hit, stagger, get-up) | 15 | 30 |
| **total** | **50** | **100** |

**Spent: 0 credits.** The Meshy MCP server in this session has no `MESHY_API_KEY` (both `meshy_check_balance` and
`meshy_list_animations`, the free calls, fail with "MESHY_API_KEY environment variable is required"). Setting an API key is not
something this session may do, so step 1 was built procedurally (above) and the Meshy route stays open: once the key is set, the
plan above can replace the bodies in minions.js `BUILD` with a skinned GLB per kind, posed from the same 15 ragdoll points the way
view.js `poseFromRagdoll` poses the Meshy heroes. Credits data: the minions are our own procedural geometry, recorded in
credits.json `minions`.

## Verification (2026-12-11, branch h-ragdoll)

- `node ragdoll.test.mjs` PASS (also run inside `node sim.test.mjs`): every clip pose starts inside the limits; a heavy throw holds the
  limits in flight and landing, keeps bones within 4 cm, never sinks into the deck, loses energy, sleeps lying on the deck, and was
  thrown the way it was hit; a second hit moves it (the juggle); a body dropped on a platform rests on the platform; 10k steps of
  random hits: no NaN, limits held once 0.75 s has passed after each hit (right after a 15 m/s hit a joint can be up to 40 degrees
  past for a few dozen frames); the shield lies flat on the deck; the 60 Hz stepper caps its substeps; the sim reports
  [mh, id, dir, weight, what] for a hit, a launch and a kill. Mutation-checked: with the joint limits switched off, 3 checks fail; with
  the floor 0.2 too low, 5 fail.
- Things the first version got wrong, found by the tests and the strips, and fixed: the pelvis triangle could flip inside out on a
  hard landing (frames now take "up" from the spine); a knee clamped at full fold fought the floor and threw the body (the fold limit
  is now a minimum reach, and every limit correction is capped); the hit flash whited out the body; the shield lay flat on the
  forearm like a tray (it now faces the foe).
- Strips (`py polish/tools/shot_ragdoll.py strips`): `polish/shots/ragdoll/ragdoll_{grunt,shield}_{desktop,phone}.png`, with the
  real hero swings: rest, light hit, heavy (launched), air hit, got up, killed, at rest. The hero is hidden in the picture. On the
  390x844 touch view the game's own TURN SIDEWAYS card dims the whole fight; that is the game's portrait rule, not this change.
- Frame times (`py polish/tools/shot_ragdoll.py perf`, median of 150 frames with a Brood wave up, then 90 frames right after killing
  6 minions at once): 16.7 ms median on all six bosses at 1280x640 and at 390x844 touch, with the wave up and with the ragdolls live.
  Live ragdolls in that test: 8 on desktop (its cap: the 6 plus the wave cleared off), 4 on the phone (its cap). The 95th percentile
  shows 33-50 ms single frames on some bosses already with only the wave up, before any ragdoll.
