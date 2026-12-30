// side and height choice, and "never a stun lock", for the hit reaction.   node brawler/hitreact.test.mjs
import {hitPlan, hitPose, flinchPlan, guardBreak, PEAK, REACT_MAX, GROUP} from './hitreact.js';
let n = 0, bad = 0; const check = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const has = (pose, name) => pose.bones.find((b) => b[0] === name);
// height: head, gut, low
const head = hitPose(hitPlan({zone: 'head', move: 'hook', amount: 11}), 0.06), gut = hitPose(hitPlan({zone: 'hips', move: 'body', amount: 8}), 0.06), low = hitPose(hitPlan({zone: 'thighR', move: 'hook', amount: 14}), 0.06);
check(has(head, 'Head') && has(head, 'Head')[1] < 0 && !has(head, 'LeftLeg'), 'a head blow snaps the head back and leaves the legs');
check(has(gut, 'Spine')[1] > 0.3 && has(gut, 'LeftLeg') && gut.drop > 0, 'a gut blow folds the body forward and the knees give');
check(hitPlan({zone: 'thighR', move: 'kick'}).group === 'gut', 'the front kick folds the body, whatever zone is stained');
check(low.bones.filter((x) => /UpLeg$/.test(x[0])).every((x) => Math.abs(x[1]) < 0.6), 'a struck leg gives under the body, no knee strike');
check(has(low, 'LeftUpLeg') && !has(low, 'Head') && low.drop > 0, 'a low kick gives the leg, not the head');
check(hitPose(hitPlan({zone: 'torso', move: 'jab'}), 0.06).bones.some((b) => b[0] === 'Neck'), 'a straight punch goes to the face whatever the zone');
// side: the two sides turn the head opposite ways; from behind the fold goes the other way
const a = hitPlan({zone: 'head', move: 'hook', alt: 1}), b = hitPlan({zone: 'head', move: 'hook', alt: -1});
check(Math.sign(has(hitPose(a, 0.06), 'Head')[2]) === -Math.sign(has(hitPose(b, 0.06), 'Head')[2]), 'alternate hits turn the head to alternate sides');
check(has(hitPose(hitPlan({zone: 'hips', move: 'body', fromFront: false}), 0.06), 'Spine')[1] < 0, 'hit from behind arches back, not forward');
const l = hitPose(hitPlan({zone: 'thighL', move: 'hook', alt: 1}), 0.06), r = hitPose(hitPlan({zone: 'thighL', move: 'hook', alt: -1}), 0.06);
check(has(l, 'LeftLeg') && has(r, 'RightLeg'), 'the struck leg follows the side');
// heavier blow bends more; big bodies and bosses only a little
const light = has(hitPose(hitPlan({zone: 'hips', move: 'body', amount: 5}), 0.06), 'Spine')[1], heavy = has(hitPose(hitPlan({zone: 'hips', move: 'body', amount: 16}), 0.06), 'Spine')[1], boss = has(hitPose(hitPlan({zone: 'hips', move: 'body', amount: 16, big: true}), 0.06), 'Spine')[1];
check(heavy > light && boss < heavy * 0.5, 'heavier bends more; a boss only a little');
// no stun lock: every reaction ends by itself within REACT_MAX, and a new hit restarts it, never extends it past that
for (const g of Object.values(GROUP)) for (const big of [false, true]) { const p = hitPlan({zone: Object.keys(GROUP).find((k) => GROUP[k] === g), move: 'hook', amount: 30, big}); check(p.dur <= REACT_MAX && hitPose(p, REACT_MAX + 0.01) === null, 'reaction ' + g + ' ends within ' + REACT_MAX + ' s'); }
check(hitPlan({zone: 'head', move: 'jab', reduced: true}) === null && flinchPlan({reduced: true}) === null, 'reduced motion: no reaction drawn');
check(flinchPlan({big: true}) === null && flinchPlan({}) && hitPose(flinchPlan({}), 0.1).bones.some((x) => x[0] === 'Head'), 'the ones behind flinch; bosses do not');
// the guard: open at the peak (within 60 ms), back at the end, never held past the reaction
for (const [zone, move] of [['head', 'hook'], ['hips', 'body'], ['thighL', 'hook'], ['upperL', 'hook']]) {
  const p = hitPlan({zone, move, amount: 11}), arm = (t) => (hitPose(p, t)?.guard || 0);
  check(arm(PEAK) > 0.5, zone + ': the arms are out of the guard by ' + PEAK * 1000 + ' ms');
  check(arm(p.dur * 0.55) >= arm(PEAK) - 1e-9, zone + ': held through the first 60 % of the reaction');
  check(guardBreak(p.dur * 0.95, p.dur) < 0.2 && guardBreak(p.dur, p.dur) === 0, zone + ': back in the guard over the last 40 %');
}
check(hitPose(hitPlan({zone: 'thighL', move: 'hook', alt: 1}), PEAK).bones.some((x) => /Arm$/.test(x[0])) && !hitPose(hitPlan({zone: 'thighL', move: 'hook', alt: 1}), PEAK).bones.some((x) => x[0] === 'LeftArm'), 'low kick: ONE arm reaches for balance');
{ const t = hitPlan({zone: 'hips', move: 'body', amount: 16, solid: true}), n = hitPlan({zone: 'hips', move: 'body', amount: 16}); check(Math.abs(t.pow / n.pow - 0.6) < 1e-9, 'solid foes (butcher, enforcer) react at 60 %'); }
console.log(`hitreact: ${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
