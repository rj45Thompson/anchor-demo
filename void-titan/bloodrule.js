/* blood-flood: the rules that keep airborne blood from burying the fight. No imports, so the node test reads it as it is.
   - BOSS_DROPS: how many boss drops may fly at once (a full list gives its oldest slot to a new hit, so a hit still sprays)
   - LEAK_SHARE: the wounds stop adding drips above this share of the list, so a steady leak never crowds out the hits
   - BEHIND: airborne drops are drawn behind the heroes */
export const BOSS_DROPS = {desk: 120, phone: 60};   // clear-view: the boss's face and tells show through; the wounds, splats and pools stay
export const LEAK_SHARE = .4;
export const BEHIND = -.6;   // clear-view: heroes stand at z 0; blood in the air is drawn no nearer than this, so a hero is always drawn over it
export const leakRoom = (alive, cap) => alive < cap * LEAK_SHARE;
/* blood-rosette: a spray's drops do not all start on one point (that stamps a hard flower shape). Each starts up to `spread`
   off it and up to `head` seconds along its own flight, and is born short, reaching its full streak after `grow` seconds */
export const BIRTH = {spread: .45, head: .06, grow: .16};
export function birthAt(x, y, z, vx, vy, vz, rnd) { const h = rnd() * BIRTH.head, s = BIRTH.spread;
  return [x + (rnd() - .5) * 2 * s + vx * h, y + (rnd() - .5) * 2 * s + vy * h, z + rnd() * s * .5 + vz * h]; }
export const stretchAt = age => Math.max(0, Math.min(1, age / BIRTH.grow));
