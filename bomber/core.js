// Bomber rules, no DOM and no clock: one fixed step (DT) moves everything. The host runs it; clients only draw snapshots.
// Level 1 only: 15 x 13 tiles, stone pillars on every odd/odd tile, crates elsewhere, four corners to start from.
export const W = 15, H = 13, DT = 1 / 30;
export let ROUND = 75; export const STONE_EVERY = 0.3, setRound = (n) => { ROUND = n; };   // ?short=1 in the page brings sudden death forward (live binding: everyone that imports ROUND sees it)   // sudden death: after ROUND seconds, stones fall in a spiral from the outside in
export const SPIRAL = (() => { const out = []; for (let k = 1; k <= 6; k++) { const x0 = k, y0 = k, x1 = W - 1 - k, y1 = H - 1 - k;
  for (let x = x0; x <= x1; x++) out.push([x, y0]); for (let y = y0 + 1; y <= y1; y++) out.push([x1, y]);
  for (let x = x1 - 1; x >= x0; x--) out.push([x, y1]); for (let y = y1 - 1; y > y0; y--) out.push([x0, y]); }
  return out.filter(([x, y], i) => out.findIndex(([a, b]) => a === x && b === y) === i); })();   // all the way to the centre: no round can stall
// the tiles sudden death will fill on this board, in order: everything that was not stone from the start
export const stoneOrder = (grid) => SPIRAL.filter(([x, y]) => grid[y][x] !== 1);
export const FUSE = 2.4, FLAME = 0.55, R = 0.36;
export const ITEMS = ['bomb', 'fire', 'speed', 'kick', 'shield', 'megafire'];
const SPAWNS = [[1, 1], [W - 2, H - 2], [W - 2, 1], [1, H - 2]];
export const NAMES = ['Tanuki', 'Kitsune', 'Neko', 'Usagi'];

export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Three stages. pillar(x, y) is the stone that never breaks; density is how much of the rest starts as crates.
export const MAPS = [
  { name: 'Sakura Garden', jp: '桜の庭', density: 0.78, pillar: (x, y) => x % 2 === 0 && y % 2 === 0, clear: () => false },
  { name: 'Bamboo Crossroads', jp: '竹の辻', density: 0.8, pillar: (x, y) => x % 2 === 0 && y % 2 === 0 && x !== 6 && x !== 8 && y !== 6, clear: (x, y) => Math.abs(x - 7) <= 1 && Math.abs(y - 6) <= 1 },
  { name: 'Snow Shrine', jp: '雪の社', density: 0.7, pillar: (x, y) => (y === 4 || y === 8) ? ![1, 5, 9, 13].includes(x) : x % 2 === 0 && y % 2 === 0, clear: () => false },
  { name: 'Lantern Maze', jp: '灯籠迷路', density: 0.68, pillar: (x, y) => (x % 2 === 0 && y % 2 === 0) || (y === 6 && (x === 3 || x === 11)) || (x === 7 && (y === 3 || y === 9)), clear: () => false },
  { name: 'Moon Courtyard', jp: '月の庭', density: 0.82, pillar: (x, y) => x % 2 === 0 && y % 2 === 0 && !(x >= 6 && x <= 8 && y >= 4 && y <= 8), clear: (x, y) => Math.abs(x - 7) <= 2 && Math.abs(y - 6) <= 2 },
  // two stages with a hazard of their own. A hazard always shows a warning tile first (WARN seconds), then burns it like a bomb would.
  { name: 'Ember Foundry', jp: '溶岩の炉', density: 0.72, hazard: 'vents', vents: [[7, 3], [7, 9], [3, 6], [11, 6]], pillar: (x, y) => x % 2 === 0 && y % 2 === 0, clear: () => false },
  { name: 'Storm Pier', jp: '嵐の桟橋', density: 0.76, hazard: 'storm', pillar: (x, y) => x % 2 === 0 && y % 2 === 0 && !(y === 6 && x > 2 && x < 12), clear: () => false },
];
export const WARN = 1.25, VENT_EVERY = 7;
// Who plays which fighter. People with a pick get it (first seat wins a clash), other people and then the CPUs take what is left,
// their own seat's fighter first.
export function castFor(picks = {}, humans = [0]) {
  const out = [-1, -1, -1, -1], free = (c) => !out.includes(c);
  for (const s of humans) { const c = picks[s]; if (c >= 0 && c < 4 && Number.isInteger(c) && free(c)) out[s] = c; }
  for (const s of [...humans, 0, 1, 2, 3]) if (out[s] < 0) out[s] = free(s) ? s : [0, 1, 2, 3].find(free);
  return out;
}

// Knocked out is not over: after RIM_WAIT seconds the seats named in `rim` (people, never CPUs) stand on the outer wall. They walk along it and lob a bomb in every RIM_EVERY seconds.
// It lands on a free tile with a full fuse, so everybody has the usual time to run. They cannot win the round any more: the rules of who wins are as before.
export const RIM_WAIT = 2.2, RIM_EVERY = 2.6, LOB = 0.7, RIM_LEFT = 25;
export function rimSpot(x, y) { const d = [[y, x, 0], [H - 1 - y, x, H - 1], [x, 0, y], [W - 1 - x, W - 1, y]].sort((a, b) => a[0] - b[0])[0]; return [d[1], d[2]]; }   // the nearest place on the wall
const inward = (p) => (p.y === 0 && p.x > 0.5 && p.x < W - 1.5 ? [0, 1] : p.y === H - 1 && p.x > 0.5 && p.x < W - 1.5 ? [0, -1] : p.x < W / 2 ? [1, 0] : [-1, 0]);
/** Where a bomb from here would land: by a rival in this lane if there is one, else three tiles in. null: no room. */
export function lobTarget(g, p) {
  const [dx, dy] = inward(p), lx = dx ? 0 : Math.max(1, Math.min(W - 2, Math.round(p.x))), ly = dy ? 0 : Math.max(1, Math.min(H - 2, Math.round(p.y)));
  let best = null, score = 99;
  for (let k = 1; k < (dx ? W : H) - 1; k++) {
    const x = dx ? (dx > 0 ? k : W - 1 - k) : lx, y = dy ? (dy > 0 ? k : H - 1 - k) : ly; if (g.grid[y][x] !== 0 || g.bombs.some((b) => Math.round(b.x) === x && Math.round(b.y) === y)) continue;
    const near = Math.min(9, ...g.players.filter((q) => q.alive && q.team !== p.team).map((q) => Math.abs(q.x - x) + Math.abs(q.y - y))), s = near < 1.6 ? near : 10 + Math.abs(k - 3); if (s < score) { score = s; best = [x, y]; }
  }
  return best;
}
function rimStep(g, p, inp) {
  if (!p.rim) { if (g.t - p.dead < RIM_WAIT) return; [p.x, p.y] = rimSpot(p.x, p.y); p.rim = true; p.rimCool = 0.4; p.bombHeld = !!inp.b; if (g.rim.every((i) => !g.players[i].alive)) g.t = Math.max(g.t, ROUND - RIM_LEFT);   /* no person left on the floor: the clock jumps to the last 25 s */ g.events.push({ e: 'rim', id: p.id, x: p.x, y: p.y }); }
  const dx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0), dy = (inp.d ? 1 : 0) - (inp.u ? 1 : 0), sp = 6 * DT, flat = p.y === 0 || p.y === H - 1, tall = p.x === 0 || p.x === W - 1, ox = p.x, oy = p.y;
  if (dx && flat) p.x = Math.max(0, Math.min(W - 1, p.x + dx * sp)); else if (dy && tall) p.y = Math.max(0, Math.min(H - 1, p.y + dy * sp));
  p.moving = p.x !== ox || p.y !== oy; const [ix, iy] = inward(p); p.dir = p.moving ? (p.x > ox ? 3 : p.x < ox ? 1 : p.y > oy ? 2 : 0) : ix > 0 ? 3 : ix < 0 ? 1 : iy > 0 ? 2 : 0;
  p.rimCool = Math.max(0, p.rimCool - DT); p.aim = lobTarget(g, p);
  if (inp.b && !p.bombHeld && p.rimCool <= 0 && p.aim) { g.lobs.push({ id: g.nextId++, x0: p.x, y0: p.y, x: p.aim[0], y: p.aim[1], t: LOB, owner: p.id }); p.rimCool = RIM_EVERY; g.events.push({ e: 'lob', id: p.id, x: p.x, y: p.y }); }
  p.bombHeld = !!inp.b;
}
function lobStep(g) {
  for (const l of g.lobs) l.t -= DT;
  for (const l of g.lobs) if (l.t <= 0 && g.grid[l.y][l.x] === 0 && !bombAt(g, l.x, l.y)) { const b = { id: l.id, x: l.x, y: l.y, owner: l.owner, t: FUSE, range: 2, moving: null }; g.bombs.push(b); freeUnder(g, b); g.events.push({ e: 'drop', x: l.x, y: l.y, lob: 1 }); }
  g.lobs = g.lobs.filter((l) => l.t > 0);
}

export function makeGame(seed = 1, slots = 4, { map = 0, teams = [0, 1, 2, 3], practice = false, rim = [] } = {}) {
  const rnd = rng(seed), grid = [], M = MAPS[map] || MAPS[0];
  for (let y = 0; y < H; y++) { grid.push([]); for (let x = 0; x < W; x++) {
    const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
    const nearSpawn = SPAWNS.some(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y) <= 2);
    grid[y].push(edge || M.pillar(x, y) ? 1 : nearSpawn || M.clear(x, y) ? 0 : rnd() < M.density ? 2 : 0);
  } }
  // every corner gets one open side step past the end of its lane, or a first bomb dropped at spawn can have no escape
  for (const [sx, sy] of SPAWNS) grid[sy + (sy < H / 2 ? 1 : -1)][sx + (sx < W / 2 ? 2 : -2)] = 0;
  for (const [vx, vy] of M.vents || []) grid[vy][vx] = 0;   // a vent is always bare floor
  const g = { seed, grid, players: [], bombs: [], flames: [], items: [], warns: [], hazard: M.hazard || null, haz: { next: 5 }, t: 0, nextId: 1, winner: null, over: 0, events: [], map, teams: [...teams], practice, rim: [...rim], lobs: [] };
  for (let i = 0; i < 4; i++) g.players.push({ id: i, team: teams[i], name: NAMES[i], x: SPAWNS[i][0], y: SPAWNS[i][1], alive: i < slots, dir: 2, moving: false,
    maxBombs: 1, range: 2, speed: 3.6, kick: false, shield: 0, mega: false, free: new Set(), kills: 0, wins: 0, dead: 0, bot: false });
  return g;
}

// A bomb that appears or comes to rest on top of somebody is walk-through for them until they are clear of it; nobody gets sealed in.
const overlaps = (p, b) => Math.abs(b.x - p.x) < 0.5 + R && Math.abs(b.y - p.y) < 0.5 + R;
const freeUnder = (g, b) => { for (const q of g.players) if (q.alive && overlaps(q, b)) q.free.add(b.id); };
const bombAt = (g, x, y) => g.bombs.find((b) => Math.round(b.x) === x && Math.round(b.y) === y && !b.moving);
const solidTile = (g, x, y) => x < 0 || y < 0 || x >= W || y >= H || g.grid[y][x] !== 0;

// can a body of radius R stand at (px,py) for this player?
function blocked(g, p, px, py) {
  for (let ty = Math.floor(py - R); ty <= Math.floor(py + R); ty++) for (let tx = Math.floor(px - R); tx <= Math.floor(px + R); tx++) {
    // tile (tx,ty) spans [tx-.5, tx+.5] in our centred coordinates
  }
  const x0 = Math.round(px - R + 0.0001 - 0.0), x1 = Math.round(px + R - 0.0001), y0 = Math.round(py - R + 0.0001), y1 = Math.round(py + R - 0.0001);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (solidTile(g, tx, ty)) return { wall: true };
    const b = g.bombs.find((q) => !q.moving && q.x === tx && q.y === ty);
    if (b && !p.free.has(b.id)) return { bomb: b };
  }
  return null;
}

// A newcomer's own bomb is patient (p.patient seconds): just before it goes off it waits while they still stand in its fire. Everybody else's never does.
const inLane = (g, b) => { const p = g.players[b.owner]; return !!p && p.alive && blastCells(g.grid, b).some(([x, y]) => Math.abs(x - p.x) + Math.abs(y - p.y) < 1.1); };
export function dropBomb(g, p) {
  if (!p.alive) return false;
  const tx = Math.round(p.x), ty = Math.round(p.y);
  if (bombAt(g, tx, ty) || g.bombs.filter((b) => b.owner === p.id).length >= p.maxBombs) return false;
  const b = { id: g.nextId++, x: tx, y: ty, owner: p.id, t: FUSE, range: p.mega ? 9 : p.range, moving: null }; if (p.patient) b.wait = p.patient;
  g.bombs.push(b); p.free.add(b.id); freeUnder(g, b); g.events.push({ e: 'drop', x: tx, y: ty });
  return true;
}

// the tiles a bomb's flame would cover on this grid (walls stop it, the first crate takes it); used to draw the warning
export function blastCells(grid, b) {
  const cells = [[Math.round(b.x), Math.round(b.y)]];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1; i <= b.range; i++) {
    const x = cells[0][0] + dx * i, y = cells[0][1] + dy * i;
    if (x < 0 || y < 0 || x >= W || y >= H || grid[y][x] === 1 || grid[y][x] === 3) break;
    cells.push([x, y]); if (grid[y][x] === 2) break;
  }
  return cells;
}

function explode(g, b, queue, broken) {   // broken: the crates this chain has hit. They stand until the whole chain has burned, so no fire goes past a crate the red tiles stopped at
  g.bombs.splice(g.bombs.indexOf(b), 1);
  const cells = [[b.x, b.y]];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let i = 1; i <= b.range; i++) {
      const x = Math.round(b.x) + dx * i, y = Math.round(b.y) + dy * i;
      if (x < 0 || y < 0 || x >= W || y >= H || g.grid[y][x] === 1 || g.grid[y][x] === 3) break;
      cells.push([x, y]);
      if (g.grid[y][x] === 2) { if (broken.has(y * W + x)) break; broken.add(y * W + x); g.events.push({ e: 'crate', x, y }); if (g.nextRnd() < 0.34) g.items.push({ x, y, type: g.nextRnd() < 0.06 ? 'megafire' : ITEMS[Math.floor(g.nextRnd() * 5)], born: g.t }); break; }
      const hit = g.bombs.find((q) => Math.round(q.x) === x && Math.round(q.y) === y); if (hit) { queue.push(hit); }
      const it = g.items.findIndex((q) => q.x === x && q.y === y && g.t - q.born > 0.1); if (it >= 0) { g.items.splice(it, 1); break; }
    }
  }
  for (const [x, y] of cells) g.flames.push({ x, y, t: FLAME, owner: b.owner });
  g.events.push({ e: 'boom', x: b.x, y: b.y, n: cells.length, by: b.owner });
}

// what stops a sliding bomb at tile (x, y): anything solid, a resting bomb, or a fighter in the way
const slideStop = (g, b, x, y) => solidTile(g, x, y) || g.bombs.some((q) => q !== b && !q.moving && q.x === x && q.y === y)
  || g.players.some((p) => p.alive && !p.free.has(b.id) && Math.round(p.x) === x && Math.round(p.y) === y);

// can this player get anywhere going (dx, dy): back to the middle of the tile, or on to a next tile that is open (or holds a bomb they can kick)?
function canGo(g, p, dx, dy) {
  const x = Math.round(p.x), y = Math.round(p.y);
  if ((x - p.x) * dx + (y - p.y) * dy > 0.001) return true;
  if (solidTile(g, x + dx, y + dy)) return false;
  const b = g.bombs.find((q) => !q.moving && q.x === x + dx && q.y === y + dy);
  return !b || p.free.has(b.id) || (p.kick && !slideStop(g, b, b.x + dx, b.y + dy));
}

export function step(g, input) {
  g.events = []; g.t += DT;
  if (!g.nextRnd) g.nextRnd = rng(g.seed * 7919 + 13);
  if (g.winner !== null || g.over) { g.over += DT; return g; }
  // players
  for (const p of g.players) {
    if (!p.alive) { if (p.dead && g.rim.includes(p.id)) rimStep(g, p, input[p.id] || {}); continue; }
    const inp = input[p.id] || {};
    let dx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0), dy = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
    if (dx && dy) {   // no diagonals: the direction pressed last wins, and while it is blocked the other one carries on (so a turn can be pressed early)
      if (!p.heldX || !p.heldY) p.axis = p.heldX ? 'y' : p.heldY ? 'x' : p.dir % 2 ? 'x' : 'y';
      p.heldX = p.heldY = true;
      const useX = p.axis === 'x' ? canGo(g, p, dx, 0) || !canGo(g, p, 0, dy) : !canGo(g, p, 0, dy) && canGo(g, p, dx, 0);
      if (useX) dy = 0; else dx = 0;
    } else { p.heldX = !!dx; p.heldY = !!dy; }
    p.moving = !!(dx || dy);
    if (dx) p.dir = dx > 0 ? 3 : 1; if (dy) p.dir = dy > 0 ? 2 : 0;
    if (p.moving) {
      const sp = p.speed * DT;
      // slide toward the lane centre so corners are forgiving
      let mx = dx * sp, my = dy * sp;
      if (dx) { const off = Math.round(p.y) - p.y; if (Math.abs(off) > 0.001) { const s = Math.min(Math.abs(off), sp) * Math.sign(off); if (!blocked(g, p, p.x, p.y + s)) p.y += s; } }
      if (dy) { const off = Math.round(p.x) - p.x; if (Math.abs(off) > 0.001) { const s = Math.min(Math.abs(off), sp) * Math.sign(off); if (!blocked(g, p, p.x + s, p.y)) p.x += s; } }
      const hit = blocked(g, p, p.x + mx, p.y + my);
      if (!hit) { p.x += mx; p.y += my; }
      else {
        if (hit.bomb && p.kick && !hit.bomb.moving && !slideStop(g, hit.bomb, hit.bomb.x + dx, hit.bomb.y + dy)) { hit.bomb.moving = { dx, dy }; g.events.push({ e: 'kick', x: hit.bomb.x, y: hit.bomb.y }); }
        // snap flush against the obstacle
        if (dx) p.x = dx > 0 ? Math.floor(p.x + 0.5) + 0.5 - R - 0.0005 - 0 : Math.ceil(p.x - 0.5) - 0.5 + R + 0.0005; 
        if (dy) p.y = dy > 0 ? Math.floor(p.y + 0.5) + 0.5 - R - 0.0005 : Math.ceil(p.y - 0.5) - 0.5 + R + 0.0005;
        if (blocked(g, p, p.x, p.y)) { p.x = Math.round(p.x); p.y = Math.round(p.y); }
      }
    }
    // bombs you stood on stay walk-through until you have left them
    for (const id of [...p.free]) { const b = g.bombs.find((q) => q.id === id); if (!b || !overlaps(p, b)) p.free.delete(id); }
    if (inp.b && !p.bombHeld) dropBomb(g, p); p.bombHeld = !!inp.b;
    // items
    for (let i = g.items.length - 1; i >= 0; i--) { const it = g.items[i];
      if (Math.abs(it.x - p.x) < 0.55 && Math.abs(it.y - p.y) < 0.55) { g.items.splice(i, 1); take(g, p, it.type); } }
  }
  if (g.lobs.length) lobStep(g);
  // sliding bombs (kicked)
  for (const b of g.bombs) if (b.moving) {
    const nx = b.x + b.moving.dx * 7 * DT, ny = b.y + b.moving.dy * 7 * DT;
    const cx = Math.round(nx + b.moving.dx * 0.5), cy = Math.round(ny + b.moving.dy * 0.5);
    const stop = slideStop(g, b, cx, cy);
    if (stop && Math.abs(nx - Math.round(b.x)) + Math.abs(ny - Math.round(b.y)) >= 0 && (b.moving.dx ? (b.moving.dx > 0 ? nx > Math.round(b.x) : nx < Math.round(b.x)) : (b.moving.dy > 0 ? ny > Math.round(b.y) : ny < Math.round(b.y)))) { b.x = Math.round(b.x); b.y = Math.round(b.y); b.moving = null; freeUnder(g, b); }
    else { b.x = nx; b.y = ny; }
  }
  // fuses and chains
  const queue = [], broken = new Set();
  for (const b of g.bombs) { if (b.wait > 0 && b.t < 0.7 && inLane(g, b)) { b.wait -= DT; continue; } b.t -= DT; if (b.t <= 0) queue.push(b); }
  while (queue.length) { const b = queue.shift(); if (g.bombs.includes(b)) { b.x = Math.round(b.x); b.y = Math.round(b.y); b.moving = null; explode(g, b, queue, broken); } }
  for (const c of broken) g.grid[Math.floor(c / W)][c % W] = 0;
  if (g.hazard && g.t > 5) hazardTick(g);
  // flames hurt
  for (const f of g.flames) f.t -= DT;
  g.flames = g.flames.filter((f) => f.t > 0);
  for (const p of g.players) if (p.alive) {
    const f = g.flames.find((q) => Math.abs(q.x - p.x) < 0.5 && Math.abs(q.y - p.y) < 0.5);
    if (f && !(p.hurtCool > 0)) {   // a shield just taken: the same fire does not hit again for a second
      if (p.shield > 0) { p.shield--; p.hurtCool = 1; g.events.push({ e: 'shield', id: p.id, x: p.x, y: p.y }); }
      else { p.alive = false; p.dead = g.t; if (f.owner !== p.id && g.players[f.owner]) g.players[f.owner].kills++; g.events.push({ e: 'die', id: p.id, by: f.owner, x: p.x, y: p.y }); }
    }
    if (p.hurtCool > 0) p.hurtCool -= DT;
  }
  // sudden death
  if (g.t > ROUND) g.order ??= stoneOrder(g.grid);
  const contest = new Set(g.players.filter((p) => p.alive).map((p) => p.team)).size > 1;
  while (g.t > ROUND && (g.stones || 0) < g.order.length && (g.stones || 0) <= (g.t - ROUND) / STONE_EVERY) {
    const [x, y] = g.order[g.stones || 0]; g.stones = (g.stones || 0) + 1; g.grid[y][x] = 3;
    g.bombs = g.bombs.filter((b) => Math.round(b.x) !== x || Math.round(b.y) !== y); g.items = g.items.filter((i) => i.x !== x || i.y !== y);
    // everyone left runs to the same last tile: one stone must not end them all, or no round is ever won. Most knockouts survives it.
    const up = g.players.filter((p) => p.alive), under = up.filter((p) => Math.round(p.x) === x && Math.round(p.y) === y);
    const spared = contest && under.length && under.length === up.length ? under.sort((a, b) => b.kills - a.kills || ((a.id + g.seed) & 3) - ((b.id + g.seed) & 3))[0] : null;
    for (const p of g.players) if (p.alive && p !== spared) {   // crushed only if most of you is on the tile; an overlapping shoulder is pushed clear
      if (Math.round(p.x) === x && Math.round(p.y) === y) { p.alive = false; p.dead = g.t; g.events.push({ e: 'die', id: p.id, by: -1, x: p.x, y: p.y }); }
      else if (Math.abs(p.x - x) < 0.5 + R && Math.abs(p.y - y) < 0.5 + R) { p.x = Math.round(p.x); p.y = Math.round(p.y); }
    }
    g.events.push({ e: 'stone', x, y });
  }
  // fire does not burn an item for a moment after it appears, then it does (handled in explode)
  // practice (a solo round with no rivals): clear every crate to win
  if (g.practice && g.winner === null && g.players[0].alive && !g.grid.some((r) => r.includes(2)) && g.t > 1) { g.winner = 0; g.events.push({ e: 'win', id: 0 }); return g; }
  const alive = g.players.filter((p) => p.alive);
  const started = g.players.filter((p) => p.dead || p.alive).length;
  if (g.practice && g.players[0].alive) return g;   // alone on purpose: the round goes on until the crates are gone or you are
  if (new Set(alive.map((p) => p.team)).size <= 1 && g.t > 1) { g.winner = alive.length ? alive[0].id : -1; g.events.push({ e: 'win', id: g.winner }); }
  return g;
}

export const warnCells = (g, w) => blastCells(g.grid, { x: w.x, y: w.y, range: w.r });
function hazardTick(g) {
  g.haz.next -= DT;
  if (g.haz.next <= 0) {
    if (g.hazard === 'vents') { for (const [x, y] of MAPS[g.map].vents) g.warns.push({ x, y, t: WARN, r: 2 }); g.haz.next = VENT_EVERY; }
    else {   // storm: two strikes, one of them close to a fighter, the other anywhere; faster as the round goes on
      const up = g.players.filter((p) => p.alive), pick = [], floor = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g.grid[y][x] === 0) floor.push([x, y]);
      if (up.length) { const p = up[Math.floor(g.nextRnd() * up.length)], x = Math.max(1, Math.min(W - 2, Math.round(p.x) + Math.floor(g.nextRnd() * 3) - 1)), y = Math.max(1, Math.min(H - 2, Math.round(p.y) + Math.floor(g.nextRnd() * 3) - 1)); if (g.grid[y][x] === 0) pick.push([x, y]); }
      if (floor.length) pick.push(floor[Math.floor(g.nextRnd() * floor.length)]);
      for (const [x, y] of pick) g.warns.push({ x, y, t: WARN, r: 1 });
      g.haz.next = Math.max(1.3, 2.8 - (g.t - 5) / 45);
    }
    g.events.push({ e: 'warn', k: g.hazard });
  }
  for (const w of g.warns) w.t -= DT;
  for (const w of g.warns.filter((q) => q.t <= 0)) {
    for (const [x, y] of warnCells(g, w)) g.flames.push({ x, y, t: FLAME, owner: -1 });
    g.events.push({ e: 'zap', x: w.x, y: w.y, k: g.hazard, r: w.r });
  }
  g.warns = g.warns.filter((w) => w.t > 0);
}

function take(g, p, type) {
  g.events.push({ e: 'item', id: p.id, type });
  if (type === 'bomb') p.maxBombs = Math.min(6, p.maxBombs + 1);
  else if (type === 'fire') p.range = Math.min(8, p.range + 1);
  else if (type === 'speed') p.speed = Math.min(6.2, p.speed + 0.6);
  else if (type === 'kick') p.kick = true;
  else if (type === 'shield') p.shield = 1;
  else if (type === 'megafire') p.mega = true;
}

// ---- bots: avoid danger first, then fetch items, crates and rivals. input is the same {u,d,l,r,b} a person makes.
export function dangerMap(g, horizon = 1.2) {
  const d = Array.from({ length: H }, () => Array(W).fill(0));
  for (const f of g.flames) d[f.y][f.x] = 99;
  for (const w of g.warns || []) for (const [x, y] of warnCells(g, w)) d[y][x] = Math.max(d[y][x], 90);   // a hazard tile that is about to burn
  if (g.t > ROUND - 2) { const order = g.order || stoneOrder(g.grid); for (let i = g.stones || 0, n = Math.min(order.length, i + 12); i < n; i++) { const [x, y] = order[i]; d[y][x] = 90; } }   // stones due in the next few seconds
  const sim = g.bombs.map((b) => ({ ...b }));
  for (const b of sim) {
    const x0 = Math.round(b.x), y0 = Math.round(b.y); d[y0][x0] = Math.max(d[y0][x0], b.t < horizon + 1 ? 90 : 1);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1; i <= b.range; i++) {
      const x = x0 + dx * i, y = y0 + dy * i; if (x < 0 || y < 0 || x >= W || y >= H || g.grid[y][x] === 1 || g.grid[y][x] === 3) break;
      d[y][x] = Math.max(d[y][x], b.t < horizon + 1 ? 90 : 1); if (g.grid[y][x] === 2) break;
    }
  }
  return d;
}
function bfs(g, sx, sy, passable) {
  const dist = Array.from({ length: H }, () => Array(W).fill(-1)), prev = {}; dist[sy][sx] = 0; const q = [[sx, sy]];
  while (q.length) { const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist[ny][nx] >= 0 || !passable(nx, ny)) continue;
      dist[ny][nx] = dist[y][x] + 1; prev[ny * W + nx] = [x, y]; q.push([nx, ny]); } }
  return { dist, prev };
}
const firstStep = (prev, sx, sy, tx, ty) => { let c = [tx, ty]; while (true) { const p = prev[c[1] * W + c[0]]; if (!p) return null; if (p[0] === sx && p[1] === sy) return [c[0] - sx, c[1] - sy]; c = p; } };

export function botInput(g, p, memo = {}) {
  const out = { u: 0, d: 0, l: 0, r: 0, b: 0 }; if (!p.alive) return out;
  const sx = Math.round(p.x), sy = Math.round(p.y), danger = dangerMap(g);
  const safe = (x, y) => danger[y][x] === 0;
  const fleeing = danger[sy][sx] > 0;   // running out of a blast lane may cross it, never a live flame
  const walk = (x, y) => g.grid[y][x] === 0 && !g.bombs.some((b) => Math.round(b.x) === x && Math.round(b.y) === y && !(x === sx && y === sy)) && (fleeing ? danger[y][x] < 99 : danger[y][x] === 0);
  const go = (m) => { if (!m) return; const cx = p.x - sx, cy = p.y - sy;
    if (m[0]) { out[m[0] > 0 ? 'r' : 'l'] = 1; } else if (m[1]) { out[m[1] > 0 ? 'd' : 'u'] = 1; }
    if (!m[0] && Math.abs(cx) > 0.12) out[cx > 0 ? 'l' : 'r'] = 1; if (!m[1] && Math.abs(cy) > 0.12) out[cy > 0 ? 'u' : 'd'] = 1;
    if ((out.l || out.r) && (out.u || out.d)) { if (p.dir < 2) out.u = out.d = 0; else out.l = out.r = 0; } };   // a CPU settles two directions the way it always has: with the players' rule it won 58 of 100 decided rounds against its old self
  const { dist, prev } = bfs(g, sx, sy, walk);
  const nearest = (pred) => { let best = null; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (dist[y][x] > 0 && pred(x, y) && (!best || dist[y][x] < dist[best[1]][best[0]])) best = [x, y]; return best; };
  if (!safe(sx, sy)) { const t = nearest((x, y) => safe(x, y)); if (t) go(firstStep(prev, sx, sy, t[0], t[1])); return out; }
  // would a bomb here leave me a safe cell to run to?
  const escape = () => { const fake = { ...g, bombs: [...g.bombs, { x: sx, y: sy, t: FUSE, range: p.mega ? 9 : p.range, id: -1 }] }; const d2 = dangerMap(fake);
    const r = bfs(g, sx, sy, (x, y) => g.grid[y][x] === 0 && !g.bombs.some((b) => Math.round(b.x) === x && Math.round(b.y) === y)); 
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (r.dist[y][x] > 0 && r.dist[y][x] <= 4 && d2[y][x] === 0) return true; return false; };
  const foes = g.players.filter((q) => q.alive && q.team !== p.team);
  const nearFoe = !memo.easy && foes.some((q) => Math.abs(Math.round(q.x) - sx) + Math.abs(Math.round(q.y) - sy) <= p.range && (Math.round(q.x) === sx || Math.round(q.y) === sy));
  const nearCrate = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.grid[sy + dy]?.[sx + dx] === 2);
  const mine = blastCells(g.grid, { x: sx, y: sy, range: p.mega ? 9 : p.range });
  for (let left = [...g.bombs], more = true; more;) { more = false;   // and whatever it would set off, and whatever those would
    left = left.filter((b) => { if (!mine.some(([x, y]) => x === Math.round(b.x) && y === Math.round(b.y))) return true; mine.push(...blastCells(g.grid, b)); more = true; return false; }); }
  const hitsPartner = g.players.some((q) => q.alive && q.id !== p.id && q.team === p.team && mine.some(([x, y]) => x === Math.round(q.x) && y === Math.round(q.y)));
  const canBomb = !hitsPartner && g.bombs.filter((b) => b.owner === p.id).length < p.maxBombs && !bombAt(g, sx, sy);
  const handy = nearest((x, y) => dist[y][x] <= 2 && g.items.some((i) => i.x === x && i.y === y));   // a charm within two steps comes first
  if (handy) { go(firstStep(prev, sx, sy, handy[0], handy[1])); return out; }
  if (canBomb && (nearFoe || nearCrate) && memo.cool <= 0 && escape()) { out.b = 1; memo.cool = 0.6; return out; }
  const item = nearest((x, y) => g.items.some((i) => i.x === x && i.y === y));
  let tgt = item && dist[item[1]][item[0]] < 9 ? item : null;
  if (!tgt) tgt = foes.length && memo.hunt && !memo.easy ? nearest((x, y) => foes.some((q) => Math.round(q.x) === x && Math.round(q.y) === y)) : null;
  if (!tgt) tgt = nearest((x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.grid[y + dy]?.[x + dx] === 2) && safe(x, y));
  if (!tgt && !memo.easy) tgt = nearest((x, y) => foes.some((q) => Math.round(q.x) === x && Math.round(q.y) === y));
  if (tgt) go(firstStep(prev, sx, sy, tgt[0], tgt[1]));
  return out;
}
