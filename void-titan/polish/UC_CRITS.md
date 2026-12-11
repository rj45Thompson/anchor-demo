# UC-SBF28: Critical hits and cooler angles

Owner, 12-11: "let's just get cooler camera angles" and "have criticals and stuff" (special moves land with drama).

**Actor:** a player in a fight (boss fight or team versus), on a desktop or a phone.
**Goal:** big moments read as big: a critical hit and a special land with a short, framed beat, and the camera has life,
without making anyone sick or losing the fight's readability.

## Main steps

1. **Critical hits (the sim).** A hero's hit on the boss (or, in team versus, on a foe) has a crit chance: `CRIT.base` 8 % for a
   light or medium hit, `CRIT.heavy` 12 % for a heavy and for specials. A crit does `CRIT.mul` 1.75x damage. The roll is made
   IN THE SIM with the state's seeded generator (`crand(S)`, coins.js, the same one the coins use), so a room's server decides it
   and every guest sees the same crit, and the same seed and the same hits give the same crits. The sim emits an fx event
   `['crit', heroId, x, y, damage]` the view reacts to. The crit roll, the multiplier and the event are one block in sim.js.
   *Outcome:* over many rolls the rate is the named constant; damage on a crit is 1.75x the plain hit.
2. **The crit beat (the view).** On a crit the view plays a short beat: about 0.25 s of slow motion at 30 % speed (the VIEW's
   clock only: the sim is untouched, online stays in step), a big **CRITICAL!** number with a pop, and a brief camera cut to a cool
   angle (a low angle, a three-quarter view, or a dolly-in on the hitter) that eases back into the dynamic frame (UC-SBF27).
   At most one crit beat every 3 s; other crits get only the number and a flash.
   *Outcome:* the beat starts on the crit event, lasts under a second, and the dynamic frame takes back over smoothly.
3. **Cooler angles in general.** Specials and supers get one of 2-3 framed angles (a dutch tilt, a low hero angle, an
   over-the-shoulder toward the boss), picked per move by a hash of the move's name, so the same move always looks the same. Plus
   subtle constant camera life: a slight drift (cinema.js step 5), and a gentle push-in while the boss winds up an attack.
   *Outcome:* the same special gets the same angle every time; every angle keeps the hitter and the target in frame.
4. **Options.** Camera: Dynamic / Fixed (UC-SBF27 1b) also turns the crit and special angles off: Fixed = no cuts, no slow
   motion, but the CRITICAL! number still shows.

## Alternates

- **1a. Team versus:** crits work the same way (the roll is in the shared hit path), and the beat frames the hitter and the foe.
- **2a. Phones:** the cut angles keep everyone readable and the HUD clear: an angle is eased back toward the dynamic frame
  until every live fighter projects inside the screen (cinema.js's existing in-frame check).
- **2b. Reduced motion:** no slow motion, no cut; the number still shows.

## Where it lives

- `void-titan/sim.js`: the crit block in `hurtBoss` (the roll, the multiplier, the event); `CRIT` constants.
- `void-titan/versus.js` reaches it through `hurtBoss -> vsHurt`.
- `void-titan/cinema.js`: the crit beat, the special angles, the wind-up push-in; `void-titan/view.js`: the CRITICAL! number.
- `void-titan/sim.crit.test.mjs`: the rate over 10k rolls, the same seed gives the same crits, the multiplier.
- `void-titan/polish/tools/shot_camera.py`: frames of a crit beat and of a special's angle.

Code comments map to steps as `// UC-SBF28 2`.
