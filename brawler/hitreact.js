// Hit reaction chosen from WHERE and HOW HARD a blow lands; pure data, no three.js, so the tests can read it.
// view.js lays the result over the running clip (poseMod), so a walking foe keeps walking and is never held still.
// The rules (core.js) are not touched: this only decides how the body is drawn.
export const GROUP = {head: 'head', torso: 'body', hips: 'gut', upperR: 'shoulder', foreR: 'shoulder', upperL: 'shoulder', foreL: 'shoulder', thighR: 'leg', shinR: 'leg', thighL: 'leg', shinL: 'leg'};
export const REACT_MAX = 0.55;   // seconds: the longest a reaction is drawn, so nothing can chain into a stun lock (the rules' own stun is unchanged)
// zone: the core's zoneFor name; move: the blow; fromFront: the victim faces the attacker; big: boss or a body of size 1.3+; reduced: prefers-reduced-motion
export function hitPlan({zone, move, amount = 8, fromFront = true, big = false, reduced = false, alt = 1}) {
  if (reduced) return null;
  const group = move === 'jab' || move === 'cross' ? 'head' : GROUP[zone] || 'body';   // straight punches go to the face
  const pow = Math.max(0.35, Math.min(1.3, amount / 11)) * (big ? 0.35 : 1);
  const fwd = fromFront ? 1 : -1;
  const tau = (big ? 0.1 : 0.13) + 0.06 * Math.min(1, pow);
  const side = (move === 'hook' || move === 'kick' || move === 'heavykick' ? 1 : -1) * (alt < 0 ? -1 : 1);
  return {group, pow, fwd, side, tau, dur: Math.min(REACT_MAX, tau * 4 + 0.09)};
}
// envelope 0..1 at t seconds: a quick rise, then it eases back
export const envelope = (t, tau) => t < 0.09 ? t / 0.09 : Math.exp(-(t - 0.09) / tau);
// the bones to bend (name, x, y, z in radians, local to the bone, +x = forward lean) and the drop of the hips (metres), for one plan at one moment
export function hitPose(plan, t) {
  if (!plan || t > plan.dur) return null;
  const e = 1.0 * envelope(t, plan.tau) * plan.pow, f = plan.fwd, s = plan.side, b = [];
  let drop = 0;
  switch (plan.group) {
    case 'head': b.push(['Head', -0.6 * f * e, 0.55 * s * e, 0], ['Neck', -0.3 * f * e, 0.25 * s * e, 0], ['Spine', -0.14 * f * e, 0, 0]); break;   // the head snaps away and round
    case 'gut': b.push(['Spine', 0.8 * f * e, 0, 0], ['Spine1', 0.3 * f * e, 0, 0], ['Hips', 0.25 * f * e, 0, 0], ['Head', 0.35 * f * e, 0, 0], ['LeftUpLeg', -0.3 * e, 0, 0], ['RightUpLeg', -0.3 * e, 0, 0], ['LeftLeg', 0.5 * e, 0, 0], ['RightLeg', 0.5 * e, 0, 0]); drop = 0.1 * e; break;   // folds over the blow, knees give a little
    case 'shoulder': b.push(['Spine', 0, 0.3 * s * e, 0.25 * s * e], ['Spine1', 0, 0.2 * s * e, 0], ['Head', 0, -0.2 * s * e, 0]); break;
    case 'leg': { const L = s > 0 ? 'Left' : 'Right'; b.push([L + 'UpLeg', -0.5 * e, 0, 0], [L + 'Leg', 0.95 * e, 0, 0], ['Hips', 0, 0, 0.12 * s * e], ['Spine', 0.15 * f * e, 0, 0]); drop = 0.1 * e; break; }   // the struck leg gives
    case 'flinch': b.push(['Spine', -0.15 * e, 0, 0], ['Head', -0.1 * e, 0.4 * s * e, 0], ['LeftArm', -0.5 * e, 0, 0], ['RightArm', -0.5 * e, 0, 0]); break;   // the ones behind turn their face from a body that flies at them
    default: b.push(['Spine', 0.5 * f * e, 0, 0], ['Spine1', 0.25 * f * e, 0, 0], ['Head', 0.25 * f * e, 0, 0]); drop = 0.04 * e;   // body blow: folds forward
  }
  return {bones: b, drop};
}
export function flinchPlan({side = 1, big = false, reduced = false}) { return reduced || big ? null : {group: 'flinch', pow: 0.8, fwd: 1, side, tau: 0.16, dur: 0.5}; }
