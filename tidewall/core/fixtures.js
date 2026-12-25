// Fixed boards for tests and the localhost hook (?board=mend): a castle with a ring hugging it, ONE gap in that ring that no piece can cover
// (the square is walled in by the castle and the ring, and the leak goes out through a large rock beside it, which no wall can be built on).
import { Occupant, Terrain } from './grid.js';

/** Rebuild the ring of `slot`'s home castle on `g`: everything within 6 squares of the castle is cleared, the ring stands one square off the
 *  castle, and the gap squares are opened on `side` ('top' | 'bottom' | 'left' | 'right'). `rocks` is how many of the gap squares (from the
 *  first) get a large rock just outside them (those cannot be covered by any piece); the rest stay open ground (coverable). Returns the gap squares. */
export function ringWithGap(model, slot, side = 'top', gapSquares = 1, rocks = 1) {
  const g = model.grid, home = g.castles.find((k) => k.id === model.player(slot).claimedCastle);
  const xs = home.cells.map((c) => c.x), ys = home.cells.map((c) => c.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const isCastle = (x, y) => home.cells.some((c) => c.x === x && c.y === y);
  for (let y = y0 - 6; y <= y1 + 6; y++) for (let x = x0 - 6; x <= x1 + 6; x++) {
    if (!g.in(x, y) || isCastle(x, y) || g.occupantAt(x, y) === Occupant.Castle) continue;
    if (g.occupantAt(x, y) !== Occupant.Empty) g.clearCell(x, y);
  }
  const ring = [];
  for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) if (x === x0 - 1 || x === x1 + 1 || y === y0 - 1 || y === y1 + 1) if (g.in(x, y) && g.terrainAt(x, y) !== Terrain.Water) ring.push({ x, y });
  for (const c of ring) g.setWall(c.x, c.y, slot, model.rules.wallHealth);
  const mid = { top: { x: Math.floor((x0 + x1) / 2), y: y0 - 1, dx: 1, dy: 0, ox: 0, oy: -1 }, bottom: { x: Math.floor((x0 + x1) / 2), y: y1 + 1, dx: 1, dy: 0, ox: 0, oy: 1 },
    left: { x: x0 - 1, y: Math.floor((y0 + y1) / 2), dx: 0, dy: 1, ox: -1, oy: 0 }, right: { x: x1 + 1, y: Math.floor((y0 + y1) / 2), dx: 0, dy: 1, ox: 1, oy: 0 } }[side];
  const gaps = [];
  for (let i = 0; i < gapSquares; i++) {
    const c = { x: mid.x + mid.dx * i, y: mid.y + mid.dy * i }; g.clearCell(c.x, c.y); gaps.push(c);
    if (i < rocks) g.setThing(c.x + mid.ox, c.y + mid.oy, Occupant.RockLarge, 1);
  }
  return gaps;
}

/** A ring broken badly: `ringWithGap` (one open gap), then `count` more stones of the hugging ring knocked out at deterministic pseudo-random places. Returns how many were removed. */
export function breakRing(model, slot, count, seed = 1) {
  const g = model.grid, home = g.castles.find((k) => k.id === model.player(slot).claimedCastle);
  const xs = home.cells.map((c) => c.x), ys = home.cells.map((c) => c.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const ring = []; for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) if ((x === x0 - 1 || x === x1 + 1 || y === y0 - 1 || y === y1 + 1) && g.in(x, y) && g.occupantAt(x, y) === Occupant.Wall) ring.push({ x, y });
  let r = seed * 2654435761 % 2147483647, n = 0; while (n < count && ring.length) { r = (r * 1103515245 + 12345) & 0x7fffffff; const i = r % ring.length, c = ring.splice(i, 1)[0]; g.clearCell(c.x, c.y); n++; }
  return n;
}
