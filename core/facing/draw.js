/* core/facing/draw.js: the ONE place that turns a fighter's root. drawFacing sets the whole rotation from a yaw (rotation.set(0, yaw, 0)), never adds to the
   last one, so no error survives a frame, and it holds the only smoothing: an exponential approach that is 95% done in `turnTime` seconds on the REAL clock
   (hit stop, a slow frame or a hidden tab cannot stretch it: dt is capped at 0.1 s and comes from the wall clock, not from the game's dt).
   s is any object that keeps the state ({yaw, clock}); root is anything with .rotation.set(x, y, z) (a three.js Object3D). No three.js import. */
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function drawFacing(root, s, target, now, turnTime = 0.12) {
  if (s.yaw === undefined || !Number.isFinite(s.yaw)) s.yaw = target;
  const dt = Math.min(0.1, Math.max(0, now - (s.clock ?? now))); s.clock = now;
  const d = wrap(target - s.yaw); s.turnD = Math.abs(d);
  s.yaw = Math.abs(d) < 0.01 ? target : wrap(s.yaw + d * (1 - Math.exp(-3 * dt / turnTime)));
  root.rotation.set(0, s.yaw, 0);
  return s.yaw;
}
// snap: the picture is set right at once (the guard found the body facing the wrong way)
export function snapFacing(root, s, target) { s.yaw = target; root.rotation.set(0, target, 0); return target; }
// a move that DECLARES its turn (the spinning back kick): the body turns from `from` to `to` the way `sign` (+1/-1) says, u (0..1) through the move, eased out. The whole rotation is still written absolute, so the move ends exactly at `to`.
export function turnThrough(root, s, from, to, u, sign) {
  let delta = ((to - from) * sign) % (2 * Math.PI); if (delta < 0) delta += 2 * Math.PI; if (delta < 0.5) delta += 2 * Math.PI;   // always a real turn, never a twitch
  const k = Math.min(1, Math.max(0, u)), e = 1 - (1 - k) * (1 - k);
  s.yaw = wrap(from + sign * delta * e); s.clock = undefined; root.rotation.set(0, s.yaw, 0); return s.yaw;
}
