# anim: motion capture + active ragdoll for the arcade's games

Real mocap clips on any humanoid Meshy rig (or a voxel body), with physics for the part that gets hit and a full
ragdoll for a knockout. One file, no build step, no dependencies: you pass in the three.js your game already uses
(tested on r128 and r175+). About 0.1 ms per character per frame on a desktop while the physics is running.

See it: https://rj45thompson.github.io/anchor-demo/anim/demo/

## Use it on a Meshy character
```js
import * as THREE from 'three';
import { loadClips, clipUrl, Actor, createImpact } from '../anim/anim.js';

const clips = await loadClips(clipUrl('fight'), clipUrl('move'));   // and/or clipUrl('horror')

const root = new THREE.Group();          // the thing your game moves and turns
root.add(gltf.scene);                    // the model, IN ITS BIND POSE: make the Actor before any AnimationMixer touches it
scene.add(root);
const fighter = new Actor(THREE, root, clips);
root.scale.setScalar(0.84 / fighter.size);   // optional: give everyone 84 cm legs (a 1.75 m adult)

fighter.play('guard');
const feel = createImpact();

function frame(realDt) {
  const dt = feel.step(realDt);          // 0 during hit-stop, slowed during a KO: use it for your game logic too
  fighter.update(dt); victim.update(dt);
  feel.apply(camera); renderer.render(scene, camera); feel.release(camera);
}
```

## A punch, a hit, a knockout
```js
fighter.play('cross', {
  hitIn: 0.3,                                  // the fist arrives 0.3 s from now, whatever the take's own timing
  fade: 0.12,
  onHit: () => {
    const dir = { x: 0, y: 0, z: 1 };          // the way the blow travels, world space
    feel.hit(0.8, dir);                        // 60-100 ms freeze + camera kick
    if (victim.hp > 0) victim.hit({ part: 'head', dir, power: 0.8 });
    else { victim.knockout({ part: 'jaw', dir, power: 1 }); feel.slow(0.32, 1.7); }
  },
  onEnd: (a) => a.play('guard', { fade: 0.35 }),
});
```
To make the fist land on the face, step the attacker in over `hitIn` seconds by
`victim.point('face') - fighter.contactPoint('cross')` (x and z only). `demo/index.html` does this in `strike()`.

## What you can call
| | |
|---|---|
| `play(clip, {fade, speed, from, mirror, hitIn, onHit, onEnd})` | crossfades from whatever is playing. `mirror` swaps left and right |
| `update(dt)` | once a frame, always, also while ragdolled |
| `hit({part, dir, power})` | parts: `head jaw body gut shoulder_l shoulder_r leg_l leg_r`. power 0..1. They keep animating |
| `knockout({part, dir, power, tone})` | whole body to physics with its momentum. `onSettle` fires when it lies still |
| `getUp({onEnd})` | face up or face down is picked for you, `root` moves to where they fell. Needs the `move` pack |
| `limp(limb, amount)` | that limb hangs and swings while the rest plays the clip. `arm_l arm_r forearm_l forearm_r leg_l leg_r shin_l shin_r head` |
| `sever(limb)` | the limb is gone; returns `{position, direction}` for blood and the loose piece. `reset()` puts it back |
| `contactPoint(clip)` `reach(clip)` | where / how far the strike lands |
| `where('RightHand')` `point('face')` | world positions, for effects, voxels, hit tests |
| `createImpact()` | `hit(power, dir)`, `slow(scale, seconds)`, `step(dt)`, `apply(camera)`, `release(camera)` |

## Clips
- **fight** (orthodox, facing +Z): `guard guard_still advance retreat` · `jab cross hook_left hook_right uppercut_left uppercut_right` ·
  `body_jab body_cross body_hook_left body_hook_right` · `kick_roundhouse kick_head kick_left kick_front kick_push` ·
  `block_left block_right block_high block_low` · `slip_left slip_right duck_left duck_right step_left step_right` · `taunt victory`
- **horror**: `zombie_walk limp wounded_walk drag_leg creep crawl stumble`
- **move**: `walk run jump reach_up overhand getup_back getup_front`

Looping clips are in place. Move the root yourself at `clips[name].speed * actor.size` units per second and the feet
will roughly match the ground.

## A body that is not skinned (voxels, rigid parts)
```js
import { makeSkeleton, Actor, loadClips, clipUrl } from '../anim/anim.js';
const { root: bones, bones: B } = makeSkeleton(THREE, { height: 1.6 });   // T-pose, faces +Z, left hand is +X, feet at y=0
const root = new THREE.Group(); root.add(bones); scene.add(root);
// place each part where it belongs on the T-pose, then:
B.Spine1.attach(torso); B.Head.attach(head);
B.LeftArm.attach(upperL);  B.LeftForeArm.attach(foreL);  B.RightArm.attach(upperR);  B.RightForeArm.attach(foreR);
B.LeftUpLeg.attach(thighL); B.LeftLeg.attach(shinL);     B.RightUpLeg.attach(thighR); B.RightLeg.attach(shinR);
B.Hips.attach(pelvis);
const fighter = new Actor(THREE, root, clips);   // after the parts are on
```
`makeSkeleton` takes `proportions` (bone offsets in leg lengths) for chunky or big-headed bodies.

## Rules
- Make the `Actor` while the model is in its bind pose. Cloning a model? `SkeletonUtils.clone` first, one Actor per clone.
- Stop any `AnimationMixer` on that model. Two things writing the same bones will fight.
- Bone names must be Mixamo's (`Hips`, `LeftArm`, `LeftUpLeg`...), with or without the `mixamorig:` prefix. Meshy's rigger does this.
- Ragdolls collide with a flat floor at `groundY` (option, default 0). No walls, and bodies do not collide with each other.
- A game that ships these clips shows the credit line from `CREDITS.md` in its credits.

## Add more clips
Any take from the CMU database (2,500 of them, free) or ACCAD works as it is: both use the same 41 markers.
```sh
pip install ezc3d numpy scipy
# 1. put the .c3d files in a folder (CMU: https://mocap.cs.cmu.edu/subjects/13/13_17.c3d and so on)
# 2. add a line to tools/recipes.json: file, from/to in seconds, loop, effector
python tools/c3d2clip.py <folder> tools/recipes.json clips
node anim.test.mjs
```
No Blender and no retargeting step: clips are stored as rotations from a T-pose and fitted to each rig when it loads.

## Since 12-22: what an Actor does by itself now (AAA_STANDARD M01 to M09)
- `play()` no longer crossfades: the new clip starts at once and the old pose, with its speed, dies out on a critically damped spring over `fade` seconds (inertialisation, Bollo GDC 2018). `play(name, {cross: true})` is the old crossfade (blend weights inside a state machine use it). `new Actor(T, root, clips, {inertial: false})` turns it off.
- The body follows `root.rotation.y` in stages: head first (about 0.12 s), then chest, then hips (about 0.35 s), speed limited, done in the pose, so a game keeps setting the facing in one go. `{turn: false}` turns it off.
- `actor.life` (anim/life.js): lean into speed and acceleration, breathing, weight shift, a glance or shrug every 6 to 12 s, and `actor.life.lookAt(pointOrObject3D | null)`. `{life: false}` turns it all off; `{life: {lean: 0, breath: 0, fidgets: 0}}` tunes it.
- `new Actor(..., {seed})`: every actor has its own cadence (plus or minus 4 %), start point in the walk cycle and idle timing. Pass a seed to make two actors identical (tests do).
- `Machine` sets `actor.footLock` itself while it is in the walk/run state.
- Tests: `node anim/anim.test.mjs` (also on the r182 module build), `node anim/state.test.mjs`.
