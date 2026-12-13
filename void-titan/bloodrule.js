/* blood-flood: the rules that keep airborne blood from burying the fight. No imports, so the node test reads it as it is.
   - BOSS_DROPS: how many boss drops may fly at once (a full list gives its oldest slot to a new hit, so a hit still sprays)
   - LEAK_SHARE: the wounds stop adding drips above this share of the list, so a steady leak never crowds out the hits
   - veilAt: a drop that the camera sees in front of a hero is drawn this much smaller */
export const BOSS_DROPS = {desk: 240, phone: 120};
export const LEAK_SHARE = .4;
export const VEIL = .25;
export const leakRoom = (alive, cap) => alive < cap * LEAK_SHARE;
/* (px,py,pz) the drop, (cx,cy,cz) the camera, guard = x, y (feet) of each hero; heroes stand at z = 0. The line from the camera
   through the drop is followed to the heroes' plane: a hit inside a hero's box means the drop covers that hero on screen. */
export function veilAt(px, py, pz, cx, cy, cz, guard) {
  if (pz <= -.3 || cz - pz < .5) return 1;   // behind the heroes (their own depth hides it), or at the camera
  const t = cz / (cz - pz), x = cx + (px - cx) * t, y = cy + (py - cy) * t;
  for (let g = 0; g < guard.length; g += 2) { const dx = x - guard[g], dy = y - guard[g + 1]; if (dx > -1.1 && dx < 1.1 && dy > -.3 && dy < 3.4) return VEIL; }
  return 1;
}
