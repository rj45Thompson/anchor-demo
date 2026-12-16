/* feel.js (h-feel2) - the view's rules for how a hit feels and how an attack is warned. Pure: feel.test.mjs runs it against sim.js. */
export const SLAM_HALF = {shock: 2, maceslam: 2.2};   // sim.js: |h.x - b.tx| under this is hit as it lands (shock: its rings start at 1.5, half a unit wide)
export const BEAM_HALF = .75;
// the floor marks of a boss snapshot: a slam's circle filling until it lands (u = the arm's own wind-up 0..1), a sweep's wind-up and its beam
export function floorTells(b) {
  if (!b) return [];
  const half = SLAM_HALF[b.state], a = b.body;
  if (half && a && a[0] === 'slam' && a[2] === 0) return [{kind: 'slam', x: a[4], half, u: a[3]}];
  if (b.state === 'sweep') {
    if (b.tele != null) return [{kind: 'sweep', dir: -Math.sign(b.tele), u: b.eye}];
    if (b.beam && b.beam[0] === 'sweep') return [{kind: 'beam', x: b.beam[1], half: BEAM_HALF}];
  }
  return [];
}
// what your own hero has to do right now, or '' (S = snapshot, h = its hero, dir = the sweep's direction seen in its wind-up)
export function dodgeCue(S, h, dir) {
  if (!h || h.down || S.ph !== 'play') return '';
  for (const t of floorTells(S.b)) {
    if (t.kind === 'slam' && Math.abs(h.x - t.x) < t.half && h.y < 1.5) return 'MOVE';
    if (t.kind === 'beam' && dir && h.y < 1.3) {const d = (h.x - t.x) * dir; if (d > -BEAM_HALF && d < 4.5) return 'JUMP'}
  }
  if (h.y < 1.05) for (const p of S.p) if (p[0] === 'wave' && p[10] === 'boss') {const d = (h.x - p[1]) * Math.sign(p[5]); if (d > -.4 && d < 2.8) return 'JUMP'}
  return '';
}
// the warning line of an attack the sim does not announce, and the short order a phone shows for every first-boss tell
export const VIEW_TELLS = {sweep: ['EYE BEAM', 'jump over the beam'], shock: ['GROUND SLAM', 'leave the mark, then jump the wave'], volley: ['BOLT VOLLEY', 'keep moving']};
export const ORDERS = {'EYE BEAM': 'JUMP IT', 'GROUND SLAM': 'MOVE, THEN JUMP', 'BOLT VOLLEY': 'KEEP MOVING', 'STAR SLAM': 'MOVE, THEN JUMP', "CHAMPION'S RALLY": 'HIT THE STARS', 'BROOD': 'USE LIGHT HITS'};
// hit-stop on your own swing: seconds the struck pose is held (the hero still moves and takes presses), by the sim's KICK pair [shake, hold]
export const contactWeight = (amount, hold) => amount === .25 && hold === .03 ? 0 : amount === .45 && hold === .06 ? 1 : amount === .9 && hold === .1 ? 2 : -1;
export const HOLD = [.035, .065, .11];
/* the flail on a hit: every hit, sized by its share of max health; stick heroes are the floppiest. A share under 2 % is a damage tick and
   never limps, and a new flail waits .25 s after the last one unless it is clearly harder, so small damage cannot keep a hero limp. */
export function flailFor(prev, share, now, stick) {
  if (!(share >= .02)) return null;
  const s = Math.min(1, share / .3);
  if (prev && now < prev.at + prev.dur + .25 && s < prev.s + .2) return null;
  return {at: now, s, dur: (.22 + .34 * s) * (stick ? 1.3 : 1), w: stick ? 1 : .75 + .25 * s, kick: (3.5 + 5 * s) * (stick ? 1.4 : 1), pin: stick ? .5 : .75};
}
// how much of the ragdoll shows at this age: all of it first, then back to the animated pose by the end
export function flailWeight(f, age) {
  const u = age / f.dur;
  if (u >= 1) return 0;
  const k = Math.max(0, (u - .4) / .6);
  return f.w * (1 - k * k * (3 - 2 * k));
}
