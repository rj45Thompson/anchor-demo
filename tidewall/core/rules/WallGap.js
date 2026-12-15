// WallGap.js - where a ring is open (TUTORIAL_UC.md UC-PL15 step 4: the first round's REPAIR arrow points at the gap). Pure: reads the
// grid and asks EnclosureRules what a wall on one more square would shut in; it changes nothing.
import { Terrain, Occupant } from '../grid.js';
import { EnclosureRules } from './EnclosureRules.js';

const NEAR = 10;                         // AUTHORED: squares from the castle a gap is looked for

/** The square to build on to close `castle`'s ring: { x, y, closes } where closes is true when a wall there alone shuts the castle
 *  in, or false for the nearest open square beside a wall that the outside reaches (a bigger gap: the piece goes there first);
 *  null when the castle is already enclosed or there is no wall beside open ground near it. */
export function findWallGap(g, castle) {
  const w = g.width, h = g.height, outside = EnclosureRules.outside(g);
  if (!castle.cells.some((c) => outside[c.y * w + c.x])) return null;
  const cx = castle.cells.reduce((a, c) => a + c.x, 0) / castle.cells.length, cy = castle.cells.reduce((a, c) => a + c.y, 0) / castle.cells.length;
  const open = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const occ = g.occupantAt(x, y);                                   // a broken wall's rubble is built over
    if (g.terrainAt(x, y) === Terrain.Water || (occ !== Occupant.Empty && occ !== Occupant.Rubble)) continue;
    if (Math.hypot(x - cx, y - cy) > NEAR) continue;
    let wall = false;
    for (let dy = -1; dy <= 1 && !wall; dy++) for (let dx = -1; dx <= 1; dx++) {
      const qx = x + dx, qy = y + dy;
      if ((dx || dy) && qx >= 0 && qy >= 0 && qx < w && qy < h && g.occupantAt(qx, qy) === Occupant.Wall) { wall = true; break; }
    }
    if (wall) open.push({ x, y, d: Math.hypot(x - cx, y - cy) });
  }
  open.sort((a, b) => a.d - b.d);
  // single walls that close it: the gap itself is the one the most walls touch (a gate between two wall ends), then the nearest
  const closers = [];
  for (const c of open) {
    const o = EnclosureRules.outside(g, new Set([c.y * w + c.x]));
    if (castle.cells.some((k) => o[k.y * w + k.x])) continue;
    let touch = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qx = c.x + dx, qy = c.y + dy; if (qx >= 0 && qy >= 0 && qx < w && qy < h && g.occupantAt(qx, qy) === Occupant.Wall) touch++; }
    closers.push({ x: c.x, y: c.y, touch, d: c.d });
  }
  if (closers.length) { closers.sort((p, q) => q.touch - p.touch || p.d - q.d); return { x: closers[0].x, y: closers[0].y, closes: true }; }
  // a bigger gap: the open square beside the most walls (a hole between two wall blocks), then the nearest
  const walls4 = (c) => { let t = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qx = c.x + dx, qy = c.y + dy; if (qx >= 0 && qy >= 0 && qx < w && qy < h && g.occupantAt(qx, qy) === Occupant.Wall) t++; } return t; };
  const leaks = open.filter((c) => outside[c.y * w + c.x]).map((c) => ({ ...c, touch: walls4(c) }));
  leaks.sort((p, q) => q.touch - p.touch || p.d - q.d);
  return leaks.length ? { x: leaks[0].x, y: leaks[0].y, closes: false } : null;
}
