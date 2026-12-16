// Mazing mode (MAZ-01..07): a grid of small cells, towers are 2x2 walls, creeps walk a flow field
// through a fixed series of checkpoints. Pure rules; the distance fields are a cache, never saved.
const CELL = 80, GW = 20, GH = 34;
// Seven legs: the start, six checkpoints, the castle gate.
const STOPS = [[2, 1], [2, 11], [17, 11], [17, 3], [10, 3], [10, 25], [2, 25], [16, 31]];

export function mazeBoard() {
  const occ = Array(GW * GH).fill(0);
  for (let y = 32; y < 34; y++) for (let x = 14; x < 20; x++) occ[y * GW + x] = 2; // the castle
  return {
    kind: 'maze', cols: GW / 2, rows: GH / 2, tile: CELL * 2, cell: CELL, gw: GW, gh: GH, occ, ver: 0,
    stops: STOPS, points: STOPS.map(([x, y]) => [(x + 0.5) * CELL, (y + 0.5) * CELL]), portal: [1, 0], castle: [8, 16],
  };
}
export function mazeInit() {}
export const mazeFlies = (n) => n % 8 === 0;

// Distance (10 per straight step, 14 per diagonal) from every cell to one goal cell. Diagonals never cut a corner.
export function field(occ, gx, gy) {
  const dist = new Int32Array(GW * GH).fill(-1), buckets = [[gy * GW + gx]];
  if (occ[gy * GW + gx]) return dist;
  const best = new Int32Array(GW * GH).fill(1 << 30);
  best[gy * GW + gx] = 0;
  for (let d = 0; d < buckets.length; d++) {
    const b = buckets[d];
    if (!b) continue;
    for (const i of b) {
      if (dist[i] >= 0 || best[i] !== d) continue;
      dist[i] = d;
      const x = i % GW, y = (i - x) / GW;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const j = ny * GW + nx;
        if (occ[j] || (dx && dy && (occ[y * GW + nx] || occ[ny * GW + x]))) continue;
        const nd = d + (dx && dy ? 14 : 10);
        if (nd < best[j]) { best[j] = nd; (buckets[nd] ||= []).push(j); }
      }
    }
  }
  return dist;
}
const cache = new WeakMap();
function fields(b) {
  let c = cache.get(b);
  if (!c || c.ver !== b.ver) { c = { ver: b.ver, f: b.stops.map(([x, y]) => field(b.occ, x, y)) }; cache.set(b, c); }
  return c.f;
}

const cellsOf = (cx, cy) => [cy * GW + cx, cy * GW + cx + 1, (cy + 1) * GW + cx, (cy + 1) * GW + cx + 1];
const cellOf = (x, y) => Math.min(GH - 1, Math.max(0, Math.floor(y / CELL))) * GW + Math.min(GW - 1, Math.max(0, Math.floor(x / CELL)));

// Why a 2x2 wall cannot go here, or null if it can (MAZ-02, MAZ-03).
export function mazeCheck(g, cx, cy) {
  const b = g.board;
  if (!Number.isInteger(cx) || !Number.isInteger(cy) || cx < 0 || cy < 0 || cx > GW - 2 || cy > GH - 2) return 'outside';
  const cells = cellsOf(cx, cy);
  if (cells.some((i) => b.occ[i])) return 'taken';
  if (b.stops.some(([x, y]) => cells.includes(y * GW + x))) return 'reserved';
  const walkers = g.creeps.filter((c) => !c.fly && !c.dead && !c.gone);
  if (walkers.some((c) => cells.includes(cellOf(c.x, c.y)))) return 'creep';
  const occ = b.occ.slice();
  for (const i of cells) occ[i] = 1;
  const f = b.stops.map(([x, y]) => field(occ, x, y));
  for (let k = 0; k + 1 < b.stops.length; k++) { const [x, y] = b.stops[k]; if (f[k + 1][y * GW + x] < 0) return 'blocks'; }
  if (walkers.some((c) => f[c.leg + 1][cellOf(c.x, c.y)] < 0)) return 'sealed';
  return null;
}
export function mazePlace(g, cx, cy) { for (const i of cellsOf(cx, cy)) g.board.occ[i] = 1; g.board.ver++; }
export function mazeRemove(g, cx, cy) { for (const i of cellsOf(cx, cy)) g.board.occ[i] = 0; g.board.ver++; }

function step1(b, f, i) {
  const x = i % GW, y = (i - x) / GW;
  let best = -1, bd = f[i];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
    const j = ny * GW + nx;
    if (f[j] < 0 || (dx && dy && (b.occ[y * GW + nx] || b.occ[ny * GW + x]))) continue;
    if (f[j] < bd) { bd = f[j]; best = j; }
  }
  return best;
}

// The route a ground creep takes through every checkpoint, as world points, and its length (MAZ-04).
export function mazeRoute(b, extra = null) {
  let occ = b.occ, f = fields(b);
  if (extra) { occ = b.occ.slice(); for (const i of cellsOf(extra[0], extra[1])) occ[i] = 1; f = b.stops.map(([x, y]) => field(occ, x, y)); }
  const pts = [b.points[0]];
  let length = 0;
  for (let k = 1; k < b.stops.length; k++) {
    let i = b.stops[k - 1][1] * GW + b.stops[k - 1][0];
    if (f[k][i] < 0) return { pts, length: Infinity };
    length += f[k][i] * CELL / 10;
    while (f[k][i] > 0) {
      i = step1({ occ }, f[k], i);
      if (i < 0) return { pts, length: Infinity };
      pts.push([(i % GW + 0.5) * CELL, (Math.floor(i / GW) + 0.5) * CELL]);
    }
  }
  return { pts, length: Math.round(length) };
}

// Move one creep `move` units along the maze. Returns true when it has passed the last checkpoint (MAZ-07).
export function mazeMoveCreep(g, c, move) {
  const b = g.board, last = b.points.length - 1;
  let guard = 12;
  while (move > 1e-9 && guard-- > 0) {
    const goal = b.points[c.leg + 1];
    let tx, ty;
    if (c.fly) [tx, ty] = goal;                                     // MAZ-06
    else {
      if (c.wx === undefined || c.wver !== b.ver || c.wleg !== c.leg) {
        const f = fields(b)[c.leg + 1], i = cellOf(c.x, c.y);
        if (f[i] < 0) {                                             // MAZ-05: stuck anyway
          [c.x, c.y] = goal; c.leg++; delete c.wx;
          g.events.push({ e: 'stuck', id: c.id });
          if (c.leg >= last) { c.leg = 0; return true; }
          continue;
        }
        const j = f[i] === 0 ? i : step1(b, f, i);
        const k = j < 0 ? i : j;
        c.wx = (k % GW + 0.5) * CELL; c.wy = (Math.floor(k / GW) + 0.5) * CELL; c.wver = b.ver; c.wleg = c.leg;
      }
      tx = c.wx; ty = c.wy;
    }
    const d = Math.hypot(tx - c.x, ty - c.y);
    if (d > move) { c.x += (tx - c.x) / d * move; c.y += (ty - c.y) / d * move; c.d += move; break; }
    c.x = tx; c.y = ty; c.d += d; move -= d;
    delete c.wx;
    if (Math.abs(tx - goal[0]) < 0.01 && Math.abs(ty - goal[1]) < 0.01) {
      c.leg++;
      if (c.leg >= last) { c.leg = 0; return true; }
    }
  }
  return false;
}
