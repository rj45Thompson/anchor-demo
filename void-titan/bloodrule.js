/* blood-flood: the rules that keep airborne blood from burying the fight. No imports, so the node test reads it as it is.
   - BOSS_DROPS: how many boss drops may fly at once (a full list gives its oldest slot to a new hit, so a hit still sprays)
   - LEAK_SHARE: the wounds stop adding drips above this share of the list, so a steady leak never crowds out the hits
   - veilAt: a drop that the camera sees in front of a hero is drawn this much smaller */
export const BOSS_DROPS = {desk: 240, phone: 120};
export const LEAK_SHARE = .4;
export const VEIL = .25;
export const leakRoom = (alive, cap) => alive < cap * LEAK_SHARE;
/* blood-rosette: a spray's drops do not all start on one point (that stamps a hard flower shape). Each starts up to `spread`
   off it and up to `head` seconds along its own flight, and is born short, reaching its full streak after `grow` seconds */
export const BIRTH = {spread: .45, head: .06, grow: .16};
export function birthAt(x, y, z, vx, vy, vz, rnd) { const h = rnd() * BIRTH.head, s = BIRTH.spread;
  return [x + (rnd() - .5) * 2 * s + vx * h, y + (rnd() - .5) * 2 * s + vy * h, z + rnd() * s * .5 + vz * h]; }
export const stretchAt = age => Math.max(0, Math.min(1, age / BIRTH.grow));
/* (px,py,pz) the drop, (cx,cy,cz) the camera, guard = x, y (feet) of each hero; heroes stand at z = 0. The line from the camera
   through the drop is followed to the heroes' plane: a hit inside a hero's box means the drop covers that hero on screen. */
export function veilAt(px, py, pz, cx, cy, cz, guard) {
  if (pz <= -.3 || cz - pz < .5) return 1;   // behind the heroes (their own depth hides it), or at the camera
  const t = cz / (cz - pz), x = cx + (px - cx) * t, y = cy + (py - cy) * t;
  for (let g = 0; g < guard.length; g += 2) { const dx = x - guard[g], dy = y - guard[g + 1]; if (dx > -1.1 && dx < 1.1 && dy > -.3 && dy < 3.4) return VEIL; }
  return 1;
}
