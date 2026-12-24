# core/ik

Two-bone IK for legs and arms, and feet that stand on uneven ground and stairs. `ik.js` is pure mathematics (arrays of three numbers, no three.js); `three.js` turns it into bone rotations on a Mixamo-named rig (any three.js version).

- `ik.js` `solveTwoBone(root, target, l1, l2, pole)`, `FootPlanter` (one foot), `Biped` (two feet and the hip drop). `ik.test.mjs` (`node core/ik/ik.test.mjs`).
- `three.js` `FigureIK` (feet), `reachHand` (hand to a point), `aimTwoBone` (any two-bone chain). `three.test.mjs`.
- `demo.html` a character walking over a bump and up seven steps, with buttons for feet IK on/off and a hand reaching a yellow ball (`?off`, `?hand`, `?manual` for tests). Serve the repo root.

```js
import {FigureIK, reachHand} from '../core/ik/three.js';
const fig = new FigureIK(THREE, root, (x, z) => heightOfTheGroundAt(x, z));
// every frame: set root.position (x, floorY, z) as usual, run the animation, then
root.updateMatrixWorld(true);
fig.update(dt, floorY);              // plants both feet, lowers the hips if one foot is on a lower step, solves both legs, tilts the feet to the slope
reachHand(THREE, root, 'Right', [x, y, z], 0.8);   // after that: the right hand goes 80% of the way to a door handle, a stick, a glass
```
`leanToward(THREE, root, 'Right', [x, y, z], {max: 0.35})` (call it before `reachHand`): when the target is beyond the arm's straight reach, bends Spine, Spine1 and Spine2 so the shoulder moves toward it by the shortfall (at most `max` metres) and returns the shortfall left. A target the arm can reach does not move the body.

Foot rules (`FootPlanter`): a foot is a whole sole: heel, ball, toe tip and a toe cap 5 cm above the tip (what goes into a riser). `FigureIK` measures this rig's ankle height and foot length from its pose when you create it, so stand the character on its floor first. The foot counts as down while the animation's ankle is within 4.5 cm of the animation's floor. At touchdown the sole is placed: if heel, ball and toe would straddle a riser, the foot is slid back (stops short, 6 cm clear of the riser) or forward (steps up fully), whichever is less, and held there: no sliding, however the root moves. The sole is pitched to the line through heel and ball, the foot bone is set to that pitch (not just nudged) and the toe bone is bent up or down so its tip follows the edge. When the animation lifts the foot, it is released as soon as the animated ankle walks away from the hold, or when the held spot is out of the leg's reach. A swinging foot is raised so that sole and toe tip clear the tread ahead along its own path. The hips drop by 40% of what the lowest planted foot needs (`share`), never rise.

## Measured (walking 8 s past a bump and up 7 steps of 17 cm, mags.glb, `demo.html?manual`): the whole sole
Four points per sole, fixed to the bones (heel, ball, toe tip, toe cap), against treads and risers (the solid is everything under the ground): a frame counts if any point of a foot is more than 1 cm inside.
| | feet IK off | feet IK on |
|---|---|---|
| foot-frames with a sole point inside the ground (of 1040) | 939 (heel 608, ball 770, tip 898, cap 710; worst 30 cm) | 65 (heel 31, ball 14, tip 24, cap 1; worst 9 cm) |
| ankle below the ground (of 1040) | 460 (worst 21 cm) | 22 (worst 1.1 cm) |
| planted foot sliding, mean per frame | 4.1 mm | 0.15 mm |
The 65 left are the moments a foot is released or put down next to a riser (a few frames each, worst 9 cm for one or two frames) and 1.3 cm of toe tip on the bump. Not zero: do not call it finished.
Cost on a 66-bone rig, node, best of 8: `FigureIK.update` about 17 us here (about 68 us at 4x slow, includes the rig's matrix update you would do anyway), `reachHand` 18-24 us (73-96 us at 4x; most of it is refreshing 20 finger bones).

## Flat ground, turning on the spot, stopping (measured 24 Dec 2026, `slide.html`)
`slide.html?char=mags|husk&ik=on|off&match=1` walks a character 5 s, turns it on the spot 3 s (120 degrees a second, idle clip), walks 2 s, stops 3 s, then does a fight turn (180 degrees in 0.3 s). A sole point (heel, ball, toe tip) counts as in contact when its final height above the floor is 2 cm or less in two frames in a row (a foot sunk into the floor counts too); its slide is how far it moved along the floor, mm per frame (1 mm per frame is 6 cm per second). The same rule for IK off and on. mags.glb with her `walk` clip, the Don't Move husk with `zombie_walk`, root speed matched to the real foot speed (below). Mean / 95th percentile:
| | walk | turn on the spot | walk again | stop | fight turn |
|---|---|---|---|---|---|
| mags, IK off | 14.9 / 66 | 14.3 / 25 | 16.5 / 65 | 8.1 / 24 | 13.1 / 50 |
| mags, IK on | 14.3 / 80 | 7.9 / 29 | 17.1 / 106 | 5.3 / 9 | 7.4 / 18 |
| husk, IK off | 6.6 / 23 | 12.5 / 18 | 12.1 / 63 | 7.2 / 72 | 10.5 / 51 |
| husk, IK on | 9.9 / 23 | 5.0 / 9.4 | 10.6 / 60 | 3.6 / 11 | 1.1 / 5.5 |
What is built: `turn.js` (TurnStepper: lift, swing, put down, one foot after the other, step time 0.12 to 0.24 s from the turn angle; a turn under 25 degrees makes no step; the foot's own heading is held while it is planted) and `FigureIK` uses it by itself when the root has stood still for 0.15 s. `stride.js` (`measureFootSpeed`: the real speed of the animation's planted feet).
Result, honestly: **not at the bar** (turning mean under 3, p95 under 10; walking mean under 3). Turning on the spot is roughly halved (mags 14.3 to 7.9, husk 12.5 to 5.0) and the husk's fight turn meets the bar (1.1 mean, 5.5 p95); mags' turn still has a p95 of 29 (her idle clip moves its own feet). **Walking is not improved by the foot planter** (mags equal, husk worse: 6.6 to 9.9), so do not use `FigureIK` to fix walking slide on flat ground; `walkPlant: false` leaves walking to the animation but made the turn numbers worse in my run, so the default stays. **Stride matching is the cheap win**: the clips' own `speed` numbers are 17 to 20 percent too high (mags 1.109 claimed, 0.926 measured; husk 0.593 against 0.479). Playing at `speed = rootSpeed / measureFootSpeed(...)` cut walking slide a little (husk 10.4 to 6.6 mean, mags 16.3 to 14.9) but nowhere near under 3: the rest is the clips themselves (heel to toe roll, a foot that is "down" while it still travels). Raw numbers for other speeds: `slide.html?k=0.7|1.3`.

Not done: knees keep the animation's bend direction (the animated knee is the pole), no toe roll while walking off a step, no ankle locking on a fast turn, the hip never rises (so the root must follow the ground a little ahead of the body, as in the demo), no look-at or spine IK, arms hold no weight (no two-hand grips).
