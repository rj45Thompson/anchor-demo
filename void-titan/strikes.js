/* strikes.js - where the hits are inside an attack clip, and how a move's own clock is laid over them (RJ 12-13 "some animations are pretty
   crappy"). The attack clips are long (a whole multi-punch combo, 2.5 s) and a light hit lasts .26 s: the whole clip squeezed into it moved
   the arm a few pixels. Now each move plays only the .5 s around one strike, timed so the strike lands when the sim's hit does. No imports:
   the node test reads it as it is. */
export const WIND = .24, FOLLOW = .06, BACK = .22;   // seconds of the CLIP: into the strike, through it, out of it

// speed[i] = how fast the faster hand moves at sample i of a clip `dur` seconds long -> the strike times (s), in order: the local maxima
// of hand speed, at least .3 s apart and at least 45 % of the fastest, each shifted to the end of the swing (the arm extended)
export function findStrikes(speed, dur) {
  const step = dur / (speed.length - 1), gap = Math.max(1, Math.round(.3 / step)), max = Math.max(...speed), peaks = [];
  if (!(max > 0)) return [];
  for (const i of [...speed.keys()].sort((a, b) => speed[b] - speed[a]))
    if (speed[i] >= max * .45 && peaks.every(p => Math.abs(p - i) >= gap)) peaks.push(i);
  return peaks.sort((a, b) => a - b).map(i => Math.min(dur - FOLLOW - .01, i * step + FOLLOW));
}

// a strike with the body down reads as falling over (RJ 12-13, seen on Brew's heavy): keep the ones struck on the feet, where the
// hips are at least 80 % of their highest; a clip with none keeps what it has. hips[i] = hip height at the same samples as the speed
export function upright(strikes, hips, dur) {
  const top = Math.max(...hips), at = t => hips[Math.round(Math.min(1, t / dur) * (hips.length - 1))];
  const up = strikes.filter(t => at(t) >= top * .8 && at(Math.max(0, t - WIND)) >= top * .7);
  return up.length ? up : strikes;
}

// the clip time for a move `t` seconds old that lasts `dur` and hits from a0 to a1 (move seconds), around the strike at T (clip seconds)
export function strikeTime(T, t, dur, a0, a1) {
  const u = (x, lo, hi) => Math.max(0, Math.min(1, (x - lo) / Math.max(1e-6, hi - lo)));
  if (t < a0) {const k = u(t, 0, a0); return Math.max(0, T - WIND + WIND * (1 - (1 - k) * (1 - k)))}   // moves on the press, settles into the strike
  if (t < a1) return T + FOLLOW * u(t, a0, a1);
  return T + FOLLOW + (BACK * u(t, a1, dur));
}

// the jump clip has a crouch and a push-off before the feet leave the ground; in the air the hero is POSED from its airborne part only,
// by vertical speed: leaving the ground (vy = up) -> legs just off, apex (0) -> knees tucked, falling (-down) -> legs reaching. u = 0..1 of the clip
export const AIR = {Regular_Jump: [.34, .44, .57]};
export function airU(clip, vy, up, down) {
  const A = AIR[clip];
  if (!A) return Math.max(0, Math.min(1, (up - vy) / (up + down)));
  return vy >= 0 ? A[1] - (A[1] - A[0]) * Math.min(1, vy / up) : A[1] + (A[2] - A[1]) * Math.min(1, -vy / down);
}
