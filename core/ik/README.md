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

Foot rules (`FootPlanter`): the foot counts as down while the animation's ankle is within 4.5 cm of the animation's floor; at touchdown it is held where it landed (no sliding, however the root moves); when the animation lifts it, it is released as soon as the animated ankle walks away from the hold. A swinging foot is raised by the step height, looking ahead along its own path so it clears a riser. The ankle is never put below the ground it is over. The hips drop by 40% of what the lowest planted foot needs (`share`), never rise.

## Measured (walking 8 s past a bump and up 7 steps of 17 cm, mags.glb, `demo.html?manual`): ANKLES ONLY, see below
The numbers below count the ankle only. In the stairs picture a boot can still have its toe in a riser or its tip in a tread: the whole sole is being added (heel, ball, toe tip, toe cap against treads and risers).
| | feet IK off | feet IK on |
|---|---|---|
| frames with an ankle below the ground | 460 of 1040 (worst 20 cm) | 0 |
| planted foot sliding, mean per frame | 4.3 mm | 1.2 mm |
Cost on a 66-bone rig, node, best of 8: `FigureIK.update` 14 us here (about 60 us at 4x slow, includes the rig's matrix update you would do anyway), `reachHand` 24 us (96 us at 4x; most of it is refreshing 20 finger bones). Both under the 0.1 ms per figure budget except a hand with fingers, which is just over.

Not done: knees keep the animation's bend direction (the animated knee is the pole), no toe roll, no ankle locking on a fast turn, the hip never rises (so the root must follow the ground a little ahead of the body, as in the demo), no look-at or spine IK, arms hold no weight (no two-hand grips).
