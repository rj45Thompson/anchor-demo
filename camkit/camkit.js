// camkit: the camera rules every 3D game here shares. No three.js in it, so any game can import it and node can test it.
// From John Nesky, "50 Game Camera Mistakes" (GDC 2014) and Squirrel Eiserloh, "Juicing Your Cameras With Math" (GDC 2016):
//   - ease with 1 - exp(-rate dt), so it moves the same at 30, 60 and 120 fps
//   - shake is smooth noise with a ceiling, never a fresh random number each frame, and it calms down for people who ask for less motion
//   - an upright phone keeps a usable width of the world: open the lens (or step back), do not just crop the sides off
const RAD = Math.PI / 180;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
export const damp = (from, to, rate, dt) => from + (to - from) * ease(rate, dt);

/** Offsets for this moment, [x, y, z]. `amount` is how far the game wants to shake (its own units: metres or radians);
 *  `cap` is the most any axis may ever move. */
export function shake(amount, cap = Infinity, t = performance.now() / 1000, reduced = !!calm?.matches) {
  if (!(amount > 0)) return [0, 0, 0];
  let a = Number.isFinite(cap) ? cap * Math.tanh(amount / cap) : amount;
  if (reduced) a *= 0.25;
  const n = (p) => a * (0.65 * Math.sin(t * 43 + p) + 0.35 * Math.sin(t * 71 + p * 2.3));
  return [n(0.4), n(2.5), n(4.6)];
}

/** Vertical fov in degrees for a three.js camera: `vfov` as designed for a wide screen, opened on an upright one
 *  until `minH` degrees of the world fit across, and never past `maxV`. */
export function fitFov(vfov, aspect, minH, maxV = 90) {
  if (aspect >= 1) return vfov;
  return Math.max(vfov, Math.min(maxV, 2 * Math.atan(Math.tan(minH * RAD / 2) / aspect) / RAD));
}

/** How far back a camera must stand for `halfWidth` either side of its target to fit across the screen. */
export const distToFit = (halfWidth, vfov, aspect) => halfWidth / (Math.tan(vfov * RAD / 2) * aspect);
