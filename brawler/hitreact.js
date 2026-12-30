// Hit reaction chosen from WHERE and HOW HARD a blow lands; pure data, no three.js, so the tests can read it.
// view.js lays the result over the running clip (poseMod), so a walking foe keeps walking and is never held still.
// The rules (core.js) are not touched: this only decides how the body is drawn.
export const GROUP = {head: 'head', torso: 'body', hips: 'gut', upperR: 'shoulder', foreR: 'shoulder', upperL: 'shoulder', foreL: 'shoulder', thighR: 'leg', shinR: 'leg', thighL: 'leg', shinL: 'leg'};
export const REACT_MAX = 0.55;   // seconds: the longest a reaction is drawn, so nothing can chain into a stun lock (the rules' own stun is unchanged)
// zone: the core's zoneFor name; move: the blow; fromFront: the victim faces the attacker; big: boss or a body of size 1.3+; reduced: prefers-reduced-motion
export function hitPlan({zone, move, amount = 8, fromFront = true, big = false, solid = false, reduced = false, alt = 1}) {
  if (reduced) return null;
  const group = move === 'jab' || move === 'cross' ? 'head' : move === 'kick' ? 'gut' : GROUP[zone] || 'body';   // straight punches go to the face; the front kick lands on the chest and belly, whatever zone the rules mark for the stain
  const pow = Math.max(0.5, Math.min(1.3, amount / 11)) * (big ? 0.35 : solid ? 0.6 : 1);
  const fwd = fromFront ? 1 : -1;
  const tau = (big ? 0.1 : 0.13) + 0.06 * Math.min(1, pow);
  const side = (move === 'hook' || move === 'kick' || move === 'heavykick' ? 1 : -1) * (alt < 0 ? -1 : 1);
  return {group, pow, fwd, side, tau, dur: Math.min(REACT_MAX, tau * 4 + PEAK + 0.2), arms: Math.min(1, pow * 1.3)};
}
// envelope 0..1 at t seconds: a quick rise, then it eases back
export const PEAK = 0.06;   // seconds to the peak: in step with the hit-stop
export const envelope = (t, tau) => t < PEAK ? t / PEAK : Math.exp(-(t - PEAK) / (tau * 1.5));   // fast in, slower out
// 0..1: how far the arms have left the guard. Gone within 60 ms, held, back over the last 40 % of the reaction
export const guardBreak = (t, dur) => t < PEAK ? t / PEAK : t < dur * 0.6 ? 1 : Math.max(0, 1 - (t - dur * 0.6) / (dur * 0.4));
// the bones to bend (name, x, y, z in radians, local to the bone, +x = forward lean) and the drop of the hips (metres), for one plan at one moment
export function hitPose(plan, t) {
  if (!plan || t > plan.dur) return null;
  const e = 1.8 * envelope(t, plan.tau) * plan.pow, f = plan.fwd, s = plan.side, b = [];
  let drop = 0;
  switch (plan.group) {
    case 'head': b.push(['Head', -0.6 * f * e, 0.55 * s * e, 0], ['Neck', -0.3 * f * e, 0.25 * s * e, 0], ['Spine', -0.14 * f * e, 0, 0]); break;   // the head snaps away and round
    case 'gut': b.push(['Spine', 0.5 * f * e, 0, 0], ['Spine1', 0.22 * f * e, 0, 0], ['Hips', 0.06 * f * e, 0, 0], ['Head', 0.2 * f * e, 0, 0], ['LeftUpLeg', -0.3 * e, 0, 0], ['RightUpLeg', -0.3 * e, 0, 0], ['LeftLeg', 0.5 * e, 0, 0], ['RightLeg', 0.5 * e, 0, 0]); drop = 0.1 * e; break;   // folds over the blow, knees give a little
    case 'shoulder': b.push(['Spine', 0, 0.3 * s * e, 0.25 * s * e], ['Spine1', 0, 0.2 * s * e, 0], ['Head', 0, -0.2 * s * e, 0]); break;
    case 'leg': { const L = s > 0 ? 'Left' : 'Right'; b.push([L + 'UpLeg', -0.22 * e, 0, 0], [L + 'Leg', 0.6 * e, 0, 0], ['Hips', 0, 0, 0.12 * s * e], ['Spine', 0.15 * f * e, 0, 0]); drop = 0.12 * e; break; }   // the struck leg gives: the knee bends under the body, it does not swing up like a knee strike
    case 'flinch': b.push(['Spine', -0.15 * e, 0, 0], ['Head', -0.1 * e, 0.4 * s * e, 0], ['LeftArm', -0.5 * e, 0, 0], ['RightArm', -0.5 * e, 0, 0]); break;   // the ones behind turn their face from a body that flies at them
    default: b.push(['Spine', 0.5 * f * e, 0, 0], ['Spine1', 0.25 * f * e, 0, 0], ['Head', 0.25 * f * e, 0, 0]); drop = 0.04 * e;   // body blow: folds forward
  }
  const gb = plan.arms ? guardBreak(t, plan.dur) * plan.arms : 0;   // the hands leave the guard
  if (gb) {
    if (plan.group === 'head') b.push(['LeftArm', 0.5 * gb, 0, 0.8 * gb], ['RightArm', 0.5 * gb, 0, -0.8 * gb], ['LeftForeArm', 0, 1.0 * gb, 0], ['RightForeArm', 0, -1.0 * gb, 0]);   // open and swing with the shoulders
    else if (plan.group === 'gut' || plan.group === 'body') b.push(['LeftArm', 0.9 * gb, 0, 0.2 * gb], ['RightArm', 0.9 * gb, 0, -0.2 * gb], ['LeftForeArm', 0, -0.5 * gb, 0], ['RightForeArm', 0, 0.5 * gb, 0]);   // drop to the belly
    else if (plan.group === 'leg') b.push([plan.side > 0 ? 'RightArm' : 'LeftArm', 0.3 * gb, 0, (plan.side > 0 ? -1 : 1) * 1.1 * gb], [plan.side > 0 ? 'RightForeArm' : 'LeftForeArm', 0, (plan.side > 0 ? -1 : 1) * 0.9 * gb, 0]);   // one arm reaches for balance
    else if (plan.group === 'shoulder') b.push(['LeftArm', 0.4 * gb, 0, 0.6 * gb], ['RightArm', 0.4 * gb, 0, -0.6 * gb], ['LeftForeArm', 0, 0.7 * gb, 0], ['RightForeArm', 0, -0.7 * gb, 0]);
  }
  return {bones: b, drop, guard: gb};
}
export function flinchPlan({side = 1, big = false, reduced = false}) { return reduced || big ? null : {group: 'flinch', pow: 0.8, fwd: 1, side, tau: 0.16, dur: 0.5}; }
