// WallGap.js - where a ring is open (TUTORIAL_UC.md UC-PL15 step 4: the first round's REPAIR arrow points at the gap). Pure: reads the
// grid and asks EnclosureRules what a wall on one more square would shut in; it changes nothing.
import { Terrain, Occupant } from '../grid.js';
import { EnclosureRules } from './EnclosureRules.js';

const NEAR = 10;                         // AUTHORED: squares from the castle a gap is looked for

/** The square to build on to close `castle`'s ring: { x, y, closes } where closes is true when a wall there alone shuts the castle
 *  in, or false for the nearest open square beside a wall that the outside reaches (a bigger gap: the piece goes there first);
 *  null when the castle is already enclosed or there is no wall beside open ground near it. */
function oldGap(g, castle) {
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

/** ALL the holes in `castle`'s ring, for the display: where the wall is missing, found as the SMALLEST set of open squares that, filled,
 *  shut the castle in, taken as far OUT as it goes (the cut nearest the outside: the line the wall stood on, never a row inside it), plus the
 *  open squares of the same broken stretch (a gap of two or three stones shows all of them). 4-way like the enclosure rule.
 *  { cells: [{x,y}], count } where count is the number of separate holes (squares that touch, eight ways, are one hole); count 0 and no cells
 *  when the castle is closed in. It shows WHERE the ring leaks, never which piece closes it. */
const memo = new WeakMap();   // per grid: the last answer per castle, valid while the walls, rubble and cannons around it are unchanged
export function wallHoles(g, castle) {
  const w0 = g.width, h0 = g.height, cx0 = castle.cells[0].x, cy0 = castle.cells[0].y; let key = castle.id + ':' + g.castles.length + ':';
  let hsh = 0; for (let y = Math.max(0, cy0 - NEAR - 4); y <= Math.min(h0 - 1, cy0 + NEAR + 4); y++) for (let x = Math.max(0, cx0 - NEAR - 4); x <= Math.min(w0 - 1, cx0 + NEAR + 4); x++) hsh = (Math.imul(hsh, 31) + g.occupantAt(x, y) + 1) | 0;
  key += hsh; let m = memo.get(g); if (!m) memo.set(g, m = new Map());
  const hit = m.get(castle.id); if (hit && hit.key === key) return hit.res;
  const res = computeHoles(g, castle); m.set(castle.id, { key, res }); return res;
}
function computeHoles(g, castle, allowPit = false) {
  const w = g.width, h = g.height, outside = EnclosureRules.outside(g);
  if (!castle.cells.some((c) => outside[c.y * w + c.x])) return { cells: [], cut: [], cutAll: [], count: 0 };
  const cx = castle.cells.reduce((a, c) => a + c.x, 0) / castle.cells.length, cy = castle.cells.reduce((a, c) => a + c.y, 0) / castle.cells.length;
  const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && g.occupantAt(x, y) !== Occupant.Wall;   /* the enclosure rule: only a wall blocks; water is the outside itself */
  const buildable = (x, y) => g.terrainAt(x, y) !== Terrain.Water && (g.occupantAt(x, y) === Occupant.Empty || g.occupantAt(x, y) === Occupant.Rubble || (allowPit && (g.occupantAt(x, y) === Occupant.Pit || g.occupantAt(x, y) === Occupant.RockSmall)));   /* second pass only: a burning pit is not a wall and cannot be built on, but it is where the ring leaks */
  let dw = 0; for (let y = Math.max(0, Math.floor(cy - NEAR)); y <= Math.min(h - 1, Math.ceil(cy + NEAR)); y++) for (let x = Math.max(0, Math.floor(cx - NEAR)); x <= Math.min(w - 1, Math.ceil(cx + NEAR)); x++) if (g.occupantAt(x, y) === Occupant.Wall && Math.hypot(x - cx, y - cy) <= NEAR) dw = Math.max(dw, Math.hypot(x - cx, y - cy));
  const R = Math.ceil(dw) + 3, x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(w - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(h - 1, Math.ceil(cy + R));
  const isCastle = (x, y) => castle.cells.some((k) => k.x === x && k.y === y);
  // vertex-split graph: node 2k = in, 2k+1 = out of cell k (capacity 1, the castle's squares and the far squares are unlimited); S = 2n, T = 2n+1
  const id = (x, y) => (y - y0) * (x1 - x0 + 1) + (x - x0), n = (x1 - x0 + 1) * (y1 - y0 + 1), S = 2 * n, T = 2 * n + 1;
  const head = new Int32Array(2 * n + 2).fill(-1), E = 2 * n * 8 + 16, nxt = new Int32Array(E), to = new Int32Array(E), cap = new Int32Array(E); let ne = 0;
  const edge = (a, b, c) => { to[ne] = b; cap[ne] = c; nxt[ne] = head[a]; head[a] = ne++; to[ne] = a; cap[ne] = 0; nxt[ne] = head[b]; head[b] = ne++; };
  // the outside of the ring: open squares the outside reaches that lie as far from the castle as the farthest wall stone near it (islands are
  // small, so "far" is the wall's own reach, not a fixed number of squares)
  const far = (x, y) => Math.hypot(x - cx, y - cy) >= dw + 0.5;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!open(x, y)) continue;
    const k = id(x, y), unlimited = isCastle(x, y) || far(x, y) || !buildable(x, y);
    edge(2 * k, 2 * k + 1, unlimited ? 99 : g.occupantAt(x, y) === Occupant.Rubble ? 1 : (g.occupantAt(x, y) === Occupant.Pit || g.occupantAt(x, y) === Occupant.RockSmall) ? 6 : 2);   /* a broken wall's rubble is the cheap place to cut: that is where the wall stood */
    if (isCastle(x, y)) edge(2 * k + 1, T, 99);
    else if (g.terrainAt(x, y) === Terrain.Water || (far(x, y) && outside[y * w + x])) edge(S, 2 * k, 99);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qx = x + dx, qy = y + dy; if (qx >= x0 && qy >= y0 && qx <= x1 && qy <= y1 && open(qx, qy)) edge(2 * k + 1, 2 * id(qx, qy), 99); }
  }
  let flow = 0; const prev = new Int32Array(2 * n + 2), qa = new Int32Array(2 * n + 2);
  for (const LIM = allowPit ? 400 : 90; flow < LIM; flow++) {
    prev.fill(-1); prev[S] = -2; let qt = 0; qa[qt++] = S;
    for (let h0 = 0; h0 < qt && prev[T] === -1; h0++) for (let e = head[qa[h0]]; e !== -1; e = nxt[e]) if (cap[e] > 0 && prev[to[e]] === -1) { prev[to[e]] = e; qa[qt++] = to[e]; }
    if (prev[T] === -1) break;
    for (let v = T; v !== S; v = to[prev[v] ^ 1]) { cap[prev[v]]--; cap[prev[v] ^ 1]++; }
  }
  // the cut nearest the outside: squares whose "in" is reachable from S in the residual graph and whose "out" is not
  const seen = new Uint8Array(2 * n + 2); seen[S] = 1; let st = 0; qa[st++] = S;
  for (let h0 = 0; h0 < st; h0++) for (let e = head[qa[h0]]; e !== -1; e = nxt[e]) if (cap[e] > 0 && !seen[to[e]]) { seen[to[e]] = 1; qa[st++] = to[e]; }
  const cells = [], at = new Set();
  if (flow < (allowPit ? 400 : 90)) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = id(x, y); if (open(x, y) && buildable(x, y) && !isCastle(x, y) && seen[2 * k] && !seen[2 * k + 1]) { cells.push({ x, y }); at.add(y * w + x); } }
  if (cells.length === 0 && !allowPit) { const r = computeHoles(g, castle, true); if (r.cut.length && r.cells.length) { if (r.hit) r.pits = true; else r.noCut = true; return r; } }
  const noCut = cells.length === 0;   /* no wall can close it (a burning pit or a cannon is in the ring's line): the old finder's square, flagged */
  if (cells.length === 0) { const gap = oldGap(g, castle); if (gap) { cells.push({ x: gap.x, y: gap.y }); at.add(gap.y * w + gap.x); } }
  const cut = cells.map((c) => ({ x: c.x, y: c.y }));   /* the pure minimum cut: every one of these is needed */
  // broken stones of the same stretch: rubble beside a hole square that also touches a wall stone (a corner's two stones)
  for (let pass = 0; pass < 3; pass++) for (const c of [...cells]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = c.x + dx, y = c.y + dy, k = y * w + x;
    if (!(dx || dy) || !(x >= 0 && y >= 0 && x < w && y < h) || at.has(k) || g.occupantAt(x, y) !== Occupant.Rubble || g.terrainAt(x, y) === Terrain.Water) continue;
    let wallNear = false; for (let ey = -1; ey <= 1; ey++) for (let ex = -1; ex <= 1; ex++) if ((ex || ey) && x + ex >= 0 && y + ey >= 0 && x + ex < w && y + ey < h && g.occupantAt(x + ex, y + ey) === Occupant.Wall) wallNear = true;
    if (wallNear) { cells.push({ x, y }); at.add(k); }
  }
  const parent = new Map(cells.map((c) => [c, c])), find = (c) => { while (parent.get(c) !== c) c = parent.get(c); return c; };
  for (const a of cells) for (const b of cells) if (a !== b && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1) parent.set(find(a), find(b));
  // more than 8 squares needed: no carpet of markers, one marker at the best spot (the cut square nearest the castle)
  const obstacle = (c) => g.occupantAt(c.x, c.y) === Occupant.Pit || g.occupantAt(c.x, c.y) === Occupant.RockSmall, hit = allowPit && cut.some(obstacle);
  if (cut.length > 8) {   // more than 8 stones needed: no carpet of markers: one marker per stretch of the broken ring (the square nearest the castle in each), and the counter counts the stretches
    const par = cut.map((_, i) => i), fd = (i) => { while (par[i] !== i) i = par[i]; return i; };
    for (let i = 0; i < cut.length; i++) for (let j = i + 1; j < cut.length; j++) if (Math.abs(cut[i].x - cut[j].x) <= 1 && Math.abs(cut[i].y - cut[j].y) <= 1) par[fd(i)] = fd(j);
    const groups = new Map(); cut.forEach((c, i) => { const r = fd(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(c); });
    const bests = [...groups.values()].map((gr) => gr.slice().sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy))[0]).sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy)).slice(0, 4);
    return { cells: bests, cut: bests, cutAll: cut, count: Math.max(1, groups.size), many: true, hit };
  }
  return { cells, cut, cutAll: cut, count: new Set(cells.map(find)).size, noCut, hit };
}

/** The one square the arrows point at: a square of a real hole (wallHoles), the nearest to the castle; closes = a wall there alone shuts the
 *  castle in. null when the ring is closed. The arrow and the hole markers use the same finder, so they never disagree. */
export function holeSpot(g, castle) {
  const h = wallHoles(g, castle); if (h.cut.length === 0) return null;
  const w = g.width, cx = castle.cells.reduce((a, c) => a + c.x, 0) / castle.cells.length, cy = castle.cells.reduce((a, c) => a + c.y, 0) / castle.cells.length;
  const best = [...h.cut].sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy))[0];
  const o = EnclosureRules.outside(g, new Set([best.y * w + best.x]));
  return { x: best.x, y: best.y, closes: !castle.cells.some((k) => o[k.y * w + k.x]) };
}

/** The arrow's square: the same function as the markers (wallHoles), so arrow and markers can never disagree; the old finder only when the
 *  cut found nothing. { x, y, closes } as before. */
export function findWallGap(g, castle) {
  const h = wallHoles(g, castle);
  if (h.cut.length === 0) return oldGap(g, castle);
  const cx = castle.cells.reduce((a, c) => a + c.x, 0) / castle.cells.length, cy = castle.cells.reduce((a, c) => a + c.y, 0) / castle.cells.length;
  const best = [...h.cut].sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy))[0];
  return { x: best.x, y: best.y, closes: h.cut.length === 1 };
}
export const _compute = computeHoles;   /* for the timing test */
