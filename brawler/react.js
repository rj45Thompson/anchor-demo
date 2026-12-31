// Which recorded reaction a blow asks for. The clips (anim/clips/react.json) were made in the motion workshop: the captured guard, struck by real physics on a body with a person's joints.
// Pure data, no three.js, so the tests can read it. r_: takes it standing, f_: knocked down, k_: the last blow. _n everybody, _h the heavy ones. The rules (core.js) are not touched.
export const RATE = 1.3;   // the takes play a little faster than life: the head is at its furthest about 0.12 s after the blow
const STAND = {jab: ['head', 0.62], cross: ['head', 0.8], headbutt: ['head', 1], burst: ['push', 1], hook: ['jaw', 0.95], body: ['ribs', 1], kick: ['kick', 0.9], front: ['push', 1.05]};
const THROW = {upper: 'up', slam: 'up', kick: 'kick', heavykick: 'kick', turnkick: 'kick', front: 'kick', jumpkick: 'kick', charge: 'kick', burst: 'kick', hook: 'spin', swing: 'spin', spin: 'spin', cling: 'spin', breaker: 'up'};
const TWO = {head: 1, jaw: 1, ribs: 1};
/** The clip for a blow that leaves them standing: {name, k} or null (reduced motion). alt: 1 or -1, the side it comes from. */
export function standClip({move, zone, fromFront = true, solid = false, big = false, reduced = false, alt = 1}) {
  if (reduced) return null;
  let [n, k] = STAND[move] || [zone === 'head' ? 'head' : zone === 'hips' ? 'gut' : 'ribs', 0.9];
  if (/thigh|shin/.test(zone || '') && !STAND[move]) n = 'leg';
  if (!fromFront) { n = 'back'; k = 1.2; }
  return {name: `r_${n}${TWO[n] ? (alt > 0 ? '_a' : '_b') : ''}_${solid || big ? 'h' : 'n'}`, k: big ? k * 0.55 : k};
}
/** The clip for a body that leaves the ground. ko: the last blow. */
export function fallClip({move, fromFront = true, solid = false, ko = false}) {
  return `${ko ? 'k' : 'f'}_${fromFront ? THROW[move] || 'kick' : 'fwd'}_${solid ? 'h' : 'n'}`;
}
