// Gem Brawl core: engine-free falling-gem-pair puzzle rules. Original mechanics-only design.
(function (root) {
  const COLS = 6, ROWS = 12, NCOL = 4, SPAWNX = 3, SPAWNY = 11;
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const gem = (t, k) => ({ t, k: k || 'n', cd: 0, pw: 0 });
  function newPlayer(seed, id) { const p = { id, rnd: rng(seed), grid: [], piece: null, next: null, alive: true, pend: 0, incoming: 0, carry: 0, chain: 0, score: 0, pieces: 0, tick: 0, phase: 'fall', delay: 0, events: [], dmgDealt: 0, drop: false };
    for (let r = 0; r < ROWS; r++) p.grid.push(new Array(COLS).fill(null)); p.next = rollPair(p); spawn(p); return p; }
  function rollPair(p) { const crash = p.rnd() < .18; const a = Math.floor(p.rnd() * NCOL), b = Math.floor(p.rnd() * NCOL); return [gem(a, crash ? 'crash' : 'n'), gem(b, !crash && p.rnd() < .12 ? 'crash' : 'n')]; }
  const off = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const cells = (pc) => pc.b ? [[pc.x, pc.y, pc.a], [pc.x + off[pc.rot][0], pc.y + off[pc.rot][1], pc.b]] : [[pc.x, pc.y, pc.a]];
  const free = (p, x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS + 1 && (y >= ROWS || !p.grid[y][x]);
  const fits = (p, pc) => cells(pc).every(([x, y]) => x >= 0 && x < COLS && y >= 0 && (y >= ROWS || !p.grid[y][x]));
  function spawn(p) { const [a, b] = p.next; p.next = (p.pieces + 2) % 25 === 0 ? [{ t: 0, k: 'diamond', cd: 0, pw: 0 }, null] : rollPair(p); p.piece = { x: SPAWNX, y: SPAWNY, rot: 0, a, b }; p.pieces++; p.acc = 0;
    if (!fits(p, p.piece)) { p.alive = false; p.events.push({ type: 'dead' }); } }
  function tryMove(p, dx) { const q = { ...p.piece, x: p.piece.x + dx }; if (fits(p, q)) { p.piece = q; return true; } return false; }
  function rotate(p, d) { const pc = p.piece; let q = { ...pc, rot: (pc.rot + d + 4) % 4 }; if (fits(p, q)) { p.piece = q; return true; }
    for (const k of [1, -1]) { const r = { ...q, x: q.x + k }; if (fits(p, r)) { p.piece = r; return true; } } return false; }
  function input(p, k) { if (!p.alive || p.phase !== 'fall' || !p.piece) return false; if (k === 'left') return tryMove(p, -1); if (k === 'right') return tryMove(p, 1);
    if (k === 'rot' || k === 'swap') return rotate(p, 1); if (k === 'rotccw') return rotate(p, -1); if (k === 'down') { p.drop = true; return true; } if (k === 'hard') { while (fall1(p)); lock(p); return true; } return false; }
  function fall1(p) { const q = { ...p.piece, y: p.piece.y - 1 }; if (fits(p, q)) { p.piece = q; return true; } return false; }
  function lock(p) { for (const [x, y, g] of cells(p.piece)) if (y < ROWS) { if (g.k === 'diamond') { diamond(p, x, y); continue; } p.grid[y][x] = g; } p.piece = null; p.phase = 'settle'; p.delay = 4; p.chain = 0; p.events.push({ type: 'lock' }); }
  // diamond (every 25th piece): clears every gem of the colour it lands on; sends half the damage of a normal clear
  function diamond(p, x, y) { const below = y > 0 ? p.grid[y - 1][x] : null; if (!below || below.t < 0) return; const tc = below.t, cl = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const g = p.grid[r][c]; if (g && g.t === tc) cl.push(r * 10 + c); }
    for (const k of cl) p.grid[Math.floor(k / 10)][k % 10] = null; const dmg = Math.floor(cl.length / 2); p.score += dmg * 10; if (p.out) p.out.dmg += dmg; p.events.push({ type: 'clear', n: cl.length, chain: 1, dmg, cells: cl, diamond: true, power: false }); }
  function settle(p) { let moved = false; for (let x = 0; x < COLS; x++) { let w = 0; for (let y = 0; y < ROWS; y++) { const g = p.grid[y][x]; if (g) { if (y !== w) { p.grid[w][x] = g; p.grid[y][x] = null; moved = true; } w++; } } } return moved; }
  function powerize(p) { // clear flags then mark maximal same-colour rectangles >= 2x2 of normal gems
    for (const row of p.grid) for (const g of row) if (g) g.pw = 0;
    let id = 1; const isn = (x, y, t) => x >= 0 && x < COLS && y >= 0 && y < ROWS && p.grid[y][x] && p.grid[y][x].k === 'n' && p.grid[y][x].t === t && !p.grid[y][x].pw;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const g = p.grid[y][x]; if (!g || g.k !== 'n' || g.pw) continue; let best = null;
      for (let w = 2; x + w <= COLS; w++) for (let h = 2; y + h <= ROWS; h++) { let ok = true; for (let i = 0; i < w && ok; i++) for (let j = 0; j < h; j++) if (!isn(x + i, y + j, g.t)) { ok = false; break; } if (ok && (!best || w * h > best.w * best.h)) best = { w, h }; }
      if (best) { for (let i = 0; i < best.w; i++) for (let j = 0; j < best.h; j++) p.grid[y + j][x + i].pw = id; id++; } }
  }
  function crashes(p) { // returns set of coords to clear
    const clear = new Set(), seen = new Set(), key = (x, y) => y * 10 + x;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const g = p.grid[y][x]; if (!g || g.k !== 'crash') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue; const h = p.grid[ny][nx]; if (!h || h.k === 'counter' || h.t !== g.t) continue;
        // flood the colour group from the crash gem
        const st = [[x, y]]; while (st.length) { const [cx, cy] = st.pop(), kk = key(cx, cy); if (clear.has(kk)) continue; clear.add(kk);
          for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const mx = cx + ex, my = cy + ey; if (mx < 0 || mx >= COLS || my < 0 || my >= ROWS) continue; const m = p.grid[my][mx]; if (m && m.k !== 'counter' && m.t === g.t && !clear.has(key(mx, my))) st.push([mx, my]); } } break; } }
    return clear;
  }
  function damageOf(p, clear) { let n = 0; const pws = new Map(); for (const k of clear) { const x = k % 10, y = Math.floor(k / 10), g = p.grid[y][x]; n++; if (g.pw) pws.set(g.pw, (pws.get(g.pw) || 0) + 1); } let bonus = 0; for (const [, a] of pws) bonus += a * (a - 3 > 0 ? a - 3 : 1) ; return n + bonus; }
  function resolveStep(p, out) { powerize(p); const clear = crashes(p); if (!clear.size) return false;
    p.chain++; const base = damageOf(p, clear), dmg = base * p.chain; p.score += dmg * 10;
    const adj = new Set(); for (const k of clear) { const x = k % 10, y = Math.floor(k / 10); if (p.grid[y][x].k !== 'crash') continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && p.grid[ny][nx] && p.grid[ny][nx].k === 'counter') adj.add(ny * 10 + nx); } }
    for (const k of clear) p.grid[Math.floor(k / 10)][k % 10] = null; for (const k of adj) p.grid[Math.floor(k / 10)][k % 10] = null;
    p.events.push({ type: 'clear', n: clear.size, chain: p.chain, dmg, cells: [...clear], power: dmg > clear.size * p.chain }); out.dmg += dmg; return true; }
  function receive(p) { // drop pending rows as counter gems from the top
    let rows = Math.min(4, Math.floor(p.incoming / 6)); if (!rows) return; p.incoming -= rows * 6;
    for (let r = 0; r < rows; r++) for (let x = 0; x < COLS; x++) { const g = gem(Math.floor(p.rnd() * NCOL), 'counter'); g.cd = 5; for (let y = ROWS - 1; y >= 0; y--) if (!p.grid[y][x] || y === 0) { /* find top-of-stack slot */ } let y = ROWS - 1; while (y >= 0 && !p.grid[y][x]) y--; if (y + 1 < ROWS) p.grid[y + 1][x] = g; }
    p.events.push({ type: 'rocks', rows }); }
  function tickCounters(p) { for (const row of p.grid) for (let x = 0; x < COLS; x++) { const g = row[x]; if (g && g.k === 'counter' && --g.cd <= 0) { g.k = 'n'; g.cd = 0; } } }
  function speed(p) { return Math.max(4, 30 - Math.floor(p.pieces / 6)); }
  function stepPlayer(p, out) { if (!p.alive) return; p.tick++; p.events.length = 0;
    if (p.phase === 'fall') { if (!p.piece) { spawn(p); return; } p.acc++; const per = p.drop ? 2 : speed(p); if (p.acc >= per) { p.acc = 0; if (!fall1(p)) { lock(p); } } p.drop = false; return; }
    if (p.delay > 0) { p.delay--; return; }
    if (settle(p)) { p.delay = 3; return; }
    if (resolveStep(p, out)) { p.delay = 14; p.phase = 'settle'; return; }
    // done: cancel with pending, send leftovers, then next piece
    tickCounters(p); powerize(p);
    let d = out.dmg + p.carry; out.dmg = 0; p.dmgDealt += d; const cancel = Math.min(d, p.incoming + 0); p.incoming -= cancel; d -= cancel; const rows = Math.floor(d / 6); p.carry = d - rows * 6; out.rows += rows; p.chain = 0;
    receive(p); settle(p); p.phase = 'fall'; spawn(p); }
  function newGame(n, seed) { const g = { players: [], tick: 0, over: false, winner: -1 }; for (let i = 0; i < n; i++) { const p = newPlayer((seed || 1) * 7919 + i * 104729, i); p.out = { dmg: 0, rows: 0 }; g.players.push(p); } return g; }
  function target(g, i) { const n = g.players.length; for (let k = 1; k < n; k++) { const j = (i + k) % n; if (g.players[j].alive) return j; } return -1; }
  function step(g) { g.tick++; g.players.forEach((p, i) => { const before = p.out.rows; stepPlayer(p, p.out); const sent = p.out.rows - before; if (sent > 0) { const t = target(g, i); if (t >= 0) g.players[t].incoming += (p.aiLevel ? Math.ceil(sent * SKILL[p.aiLevel].atk) : sent) * 6; p.out.rows = 0; } });
    const alive = g.players.filter(p => p.alive); if (g.players.length > 1 ? alive.length <= 1 : !alive.length) { g.over = true; g.winner = alive.length ? alive[0].id : -1; } return g; }
  // AI: try every column/rotation, score the resulting board
  function heights(p) { const h = []; for (let x = 0; x < COLS; x++) { let y = ROWS; while (y > 0 && !p.grid[y - 1][x]) y--; h.push(y); } return h; }
  // cascade on a copy: settle, crash-flood, clear, repeat; returns { d: clears in a row, grid }
  function cascade(grid) { const q = { grid }; let d = 0; for (let i = 0; i < 8; i++) { settle(q); const cl = crashes(q); if (!cl.size) break; d++; for (const k of cl) q.grid[Math.floor(k / 10)][k % 10] = null; } return { d, grid: q.grid }; }
  function landings(grid, a, b) { const out = [], p = { grid }; if (!b) return out; // [{ x, rot, cells }] every column and turn where the pair fits and lands
    for (let rot = 0; rot < 4; rot++) for (let x = 0; x < COLS; x++) { let pc = { x, y: SPAWNY, rot, a, b }; if (!fits(p, pc)) continue; while (fits(p, { ...pc, y: pc.y - 1 })) pc = { ...pc, y: pc.y - 1 }; out.push({ x, rot, cells: cells(pc) }); }
    return out; }
  function placeOn(grid, cs) { const q = grid.map(r => r.slice()); for (const [cx, cy, g] of cs) if (cy < ROWS) q[cy][cx] = g; return q; }
  function chainDepth(p, cs) { return cascade(placeOn(p.grid, cs)).d; }
  function aiPlan(p, level, budget) { if (!p.piece) return null; /* budget: look at this many landings per call and return undefined until all are done (the rival thinks over a few frames) */ const st = budget ? (p._pp && p._pp.a === p.piece.a ? p._pp : (p._pp = { a: p.piece.a, i: 0, best: null })) : { i: 0, best: null }; let seen = 0; const sk = SKILL[Math.max(1, Math.min(5, level || 1))], cw = sk.cw, deep = sk.deep;
    for (let idx = st.i; idx < 4 * COLS; idx++) { const rot = Math.floor(idx / COLS), x = idx % COLS; if (budget && seen >= budget) { st.i = idx; return undefined; } let pc = { ...p.piece, x, rot, y: SPAWNY }; if (!fits(p, pc)) continue; while (fits(p, { ...pc, y: pc.y - 1 })) pc = { ...pc, y: pc.y - 1 };
      let sc = 0; const cs = cells(pc);
      for (const [cx, cy, g] of cs) { sc -= cy * 1.2; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue; const h = p.grid[ny][nx] || cs.find(c => c[0] === nx && c[1] === ny)?.[2]; if (!h || h === g) continue;
          if (h.t === g.t) sc += g.k === 'crash' || h.k === 'crash' ? 14 : 4; } }
      for (const [cx, cy, g] of cs) if (g.k === 'crash') { let same = 0; for (let yy = 0; yy < ROWS; yy++) for (let xx = 0; xx < COLS; xx++) if (p.grid[yy][xx] && p.grid[yy][xx].t === g.t) same++; sc += Math.min(same, 8) * .5; }
      if (cw) { const r1 = cascade(placeOn(p.grid, cs)); if (r1.d >= 2) sc += cw * 25 * (r1.d - 1); { let pot = 0; const g1 = r1.grid; for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS && g1[y][x]; y++) { if (g1[y][x].k === 'crash') continue; const q = g1.map(r => r.slice()); q[y][x] = null; const dd = cascade(q).d; if (dd > pot) pot = dd; } if (pot >= 2) sc += cw * POT * (pot - 1); } if (deep && p.next && p.next[1]) { let bd = 0; for (const l2 of landings(r1.grid, p.next[0], p.next[1])) { const d2 = cascade(placeOn(r1.grid, l2.cells)).d; if (d2 > bd) bd = d2; } if (bd >= 2) sc += cw * deep * 25 * (bd - 1); } } seen++; if (cs.some(c => c[1] >= ROWS - 2)) sc -= 40; if (!st.best || sc > st.best.sc) st.best = { x, rot, sc }; }
    if (budget) p._pp = null; return st.best; }
  /* the easiest rival is for a first game: it moves slower and its attacks are smaller (skills 2-5 unchanged) */
  /* rival skill 1 (easy) .. 5 (hard): ticks between moves, attack size, and how hard it looks for crash chains (cw: this landing, deep: the next pair too). A simulated child beats skill 1 about 73/100, skill 3 about 44, skill 5 about 23; skill 3 makes about one x2 chain in two minutes, skill 5 about one x3 in four. */
  const POT = 20; // weight of a board that one lucky clear would turn into a chain
  const SKILL = [null, { delay: 28, atk: 0.4, cw: 0, deep: 0 }, { delay: 24, atk: 0.55, cw: 0, deep: 0 }, { delay: 17, atk: 0.6, cw: 1, deep: 1 }, { delay: 14, atk: 0.7, cw: 1.5, deep: 1.5 }, { delay: 10, atk: 0.8, cw: 2, deep: 2 }];
  function aiAct(p, level) { p.aiLevel = level; const delay = SKILL[Math.max(1, Math.min(5, level))].delay; if (!p.alive || p.phase !== 'fall' || !p.piece) return null;
    if (!p._pl || p._plFor !== p.piece.a) { const r = aiPlan(p, level, 3); if (r !== undefined) { p._pl = r; p._plFor = p.piece.a; } }   /* three landings a tick: the plan is ready after about eight ticks, not in one long frame */
    if (p.tick % delay || p._plFor !== p.piece.a) return null; const pl = p._pl; if (!pl) return null; if (p.piece.rot !== pl.rot) return 'rot'; if (p.piece.x < pl.x) return 'right'; if (p.piece.x > pl.x) return 'left'; return 'down'; }
  const api = { SKILL,  COLS, ROWS, NCOL, newGame, newPlayer, step, stepPlayer, input, aiAct, aiPlan, target, cells, gem, crashes, powerize, settle, rng };
  if (typeof module !== 'undefined') module.exports = api; else root.GemCore = api;
})(this);
