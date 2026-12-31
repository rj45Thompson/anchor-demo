// Which recorded reaction a blow asks for. The standing clips (anim/clips/react.json) were made in the motion workshop: the captured guard, struck by real physics on a body with a person's joints.
// Pure data, no three.js, so the tests can read it. r_: takes it standing. _n everybody, _h the heavy ones. The rules (core.js) are not touched.
export const RATE = 1.3;   // the takes play a little faster than life: the head is at its furthest about 0.12 s after the blow
const STAND = {jab: ['head', 0.62], cross: ['head', 0.8], headbutt: ['head', 1], burst: ['push', 1], hook: ['jaw', 0.95], body: ['ribs', 1], kick: ['kick', 0.9], front: ['push', 1.05]};
const TWO = {head: 1, jaw: 1, ribs: 1};
/** The clip for a blow that leaves them standing: {name, k} or null (reduced motion). alt: 1 or -1, the side it comes from. */
export function standClip({move, zone, fromFront = true, solid = false, big = false, reduced = false, alt = 1}) {
  if (reduced) return null;
  let [n, k] = STAND[move] || [zone === 'head' ? 'head' : zone === 'hips' ? 'gut' : 'ribs', 0.9];
  if (/thigh|shin/.test(zone || '') && !STAND[move]) n = 'leg';
  if (!fromFront) { n = 'back'; k = 1.2; }
  return {name: `r_${n}${TWO[n] ? (alt > 0 ? '_a' : '_b') : ''}_${solid || big ? 'h' : 'n'}`, k: big ? k * 0.55 : k};
}
// ---- knocked off the feet (anim/clips/falls.json): a hook spins them, an uppercut lifts them flat, a kick folds them, a straight one tips them back
const OFF = {upper: 'upper', breaker: 'upper', slam: 'upper', hurl: 'upper', hook: 'spin', swing: 'spin', spin: 'spin', turnkick: 'spin', jab: 'hook', cross: 'hook', headbutt: 'hook', cling: 'hook', body: 'kick', kick: 'kick', heavykick: 'kick', front: 'kick', jumpkick: 'kick', charge: 'kick', burst: 'kick'};
const RISE = {upper: 'rise_back', hook: 'rise_back', kick: 'rise_back', spin: 'rise_spin', front: 'rise_front'};
/** {fall, rise}: the clip for a body that leaves the ground and the one it gets up with. */
export function fallClip({move, fromFront = true}) { const k = fromFront ? OFF[move] || 'kick' : 'front'; return {fall: 'fall_' + k, rise: RISE[k]}; }
export const RISE_LEAD = 0.35, RISE_FROM = 0.08, RISE_SPEED = 1.4;   // the get-up begins this long before the rules' own (the body is still safe then), so it is not rushed
/** The second of the fall clip to show, so that the body meets the ground when the rules say so, whatever the throw, a wall or a second blow in the air.
 * q: {t, from, land, landed, T}, kept by the caller. f: the fighter (y, vy, t, state). A guest has no vy: the usual flight time stands in. */
export function fallTime(q, f, dt, grav) {
  if (q.landed) return (q.t += dt);
  let u;
  if (Number.isFinite(f.vy)) {
    const left = (f.vy + Math.sqrt(Math.max(0, f.vy * f.vy + 2 * grav * Math.max(0, f.y)))) / grav;
    if (q.T === undefined) q.T = Math.max(0.12, left + Math.min(f.t, 0.1));
    u = 1 - left / q.T; if ((f.y <= 0 && f.vy <= 0 && f.t > 0.05) || (f.koHop && f.state === 'ko')) q.landed = true;
  } else { q.T ||= f.state === 'ko' ? 0.46 : 0.4; u = f.t / q.T; if (u >= 1) q.landed = true; }
  if (q.landed) return (q.t = Math.max(q.t, q.land));
  return (q.t = Math.max(q.t, q.from + (q.land - q.from) * Math.max(0, Math.min(1, u))));
}
