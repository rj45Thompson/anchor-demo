// Pop Stack core: engine-free panel-swap rules. Original mechanics-only design.
(function (root) {
  const COLS = 6, ROWS = 13, NCOL = 5;
  const HOVER = 8, CLEAR = 36, FALLEVERY = 2;
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function newPlayer(seed, id) {
    const p = { id, rnd: rng(seed), grid: [], garb: {}, gid: 1, scroll: 0, tick: 0, cur: { x: 2, y: 4 }, chain: 0, bestChain: 0,
      incoming: [], alive: true, level: 1, score: 0, raising: false, frozen: 0, events: [], sent: 0, clearing: 0 };
    for (let r = 0; r < ROWS; r++) p.grid.push(new Array(COLS).fill(null));
    for (let r = 0; r <= 5; r++) fillRow(p, r, r === 5 ? 0.5 : 1);
    return p;
  }
  function fillRow(p, r, dens) {
    for (let c = 0; c < COLS; c++) {
      if (p.rnd() > dens && r > 0) { p.grid[r][c] = null; continue; }
      let t, n = 0;
      do { t = Math.floor(p.rnd() * NCOL); n++;
        const a = p.grid[r], bad = (c >= 2 && a[c - 1] && a[c - 2] && a[c - 1].t === t && a[c - 2].t === t) ||
          (r >= 2 && p.grid[r - 1][c] && p.grid[r - 2][c] && p.grid[r - 1][c].t === t && p.grid[r - 2][c].t === t) ||
          (r >= 1 && p.grid[r + 1] && p.grid[r + 1][c] && p.grid[r + 2] && p.grid[r + 2][c] && p.grid[r + 1][c].t === t && p.grid[r + 2][c].t === t);
        if (!bad) break; } while (n < 20);
      p.grid[r][c] = { t, st: 0, tm: 0, ch: false };
    }
  }
  const idle = (c) => c && c.st === 0 && c.t >= 0;
  function swap(p) {
    const { x, y } = p.cur; if (!p.alive || y < 1) return false;
    const a = p.grid[y][x], b = p.grid[y][x + 1];
    const ok = (c) => !c || (c.t >= 0 && (c.st === 0));
    if (!ok(a) || !ok(b) || (!a && !b)) return false;
    p.grid[y][x] = b; p.grid[y][x + 1] = a;
    if (a) a.ch = false; if (b) b.ch = false;
    return true;
  }
  function move(p, d) { const c = p.cur;
    if (d === 'left') c.x = Math.max(0, c.x - 1); else if (d === 'right') c.x = Math.min(COLS - 2, c.x + 1);
    else if (d === 'up') c.y = Math.min(ROWS - 1, c.y + 1); else if (d === 'down') c.y = Math.max(1, c.y - 1); }
  function input(p, k) { if (k === 'swap') return swap(p); if (k === 'raise') { p.raising = true; return true; } move(p, k); return true; }
  function gravity(p) {
    // garbage falls as a unit; blocks hover then fall
    for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const cell = p.grid[r][c]; if (!cell || cell.g) continue;
      if (cell.st === 3) continue;
      const below = p.grid[r - 1][c];
      if (!below) {
        if (cell.st === 0) { cell.st = 1; cell.tm = cell.ch ? HOVER : 2; }
        else if (cell.st === 1) { if (--cell.tm <= 0) cell.st = 2; }
        if (cell.st === 2 && p.tick % FALLEVERY === 0) { p.grid[r - 1][c] = cell; p.grid[r][c] = null; }
      } else if (cell.st === 2) { cell.st = 0; }
      else if (cell.st === 1) { cell.st = 0; }
    }
    for (const id in p.garb) { const g = p.garb[id]; if (p.tick % FALLEVERY) continue;
      let free = g.y > 1; for (let c = g.x; c < g.x + g.w && free; c++) if (p.grid[g.y - 1][c]) free = false;
      if (free) { for (let r = 0; r < g.h; r++) for (let c = g.x; c < g.x + g.w; c++) { p.grid[g.y + r - 1][c] = p.grid[g.y + r][c]; p.grid[g.y + r][c] = null; } g.y--; } }
  }
  function matches(p) {
    const hit = new Set();
    const ok = (r, c) => { const k = p.grid[r][c]; return idle(k) ? k.t : -1; };
    for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const t = ok(r, c); if (t < 0) continue;
      let n = 1; while (c + n < COLS && ok(r, c + n) === t) n++; if (n >= 3) for (let i = 0; i < n; i++) hit.add(r * 10 + c + i);
      n = 1; while (r + n < ROWS && ok(r + n, c) === t) n++; if (n >= 3) for (let i = 0; i < n; i++) hit.add((r + i) * 10 + c); }
    return hit;
  }
  function resolve(p, out) {
    const hit = matches(p); if (!hit.size) return;
    let chained = false; const cells = [...hit];
    for (const k of cells) { const r = Math.floor(k / 10), c = k % 10; const cell = p.grid[r][c]; if (cell.ch) chained = true; }
    p.chain = chained ? p.chain + 1 : 1; p.bestChain = Math.max(p.bestChain, p.chain);
    const n = cells.length;
    for (const k of cells) { const cell = p.grid[Math.floor(k / 10)][k % 10]; cell.st = 3; cell.tm = CLEAR; }
    // garbage adjacent to cleared cells breaks
    const broke = new Set();
    for (const k of cells) { const r = Math.floor(k / 10), c = k % 10;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc;
        if (rr >= 1 && rr < ROWS && cc >= 0 && cc < COLS) { const g = p.grid[rr][cc]; if (g && g.g) broke.add(g.g); } } }
    for (const id of broke) breakGarbage(p, +id);
    p.score += n * 10 * p.chain; p.clearing = Math.max(p.clearing, CLEAR);
    const send = []; if (n >= 4) send.push({ w: Math.min(n - 1, COLS), h: 1, why: 'combo' });
    if (p.chain >= 2) send.push({ w: COLS, h: Math.min(10, p.chain * (p.chain - 1) / 2), why: 'chain' });   // a chain pays clearly more than single pops: 1, 3, 6, 10 rows
    p.sent += send.length; p.slowUntilMatch = false; p.events.push({ type: 'match', n, chain: p.chain, cells });
    for (const s of send) out.push(s);
  }
  function breakGarbage(p, id) {
    const g = p.garb[id]; if (!g) return;
    for (let c = g.x; c < g.x + g.w; c++) { p.grid[g.y][c] = { t: Math.floor(p.rnd() * NCOL), st: 0, tm: 0, ch: true }; }
    g.h--; g.y++;
    if (g.h <= 0) delete p.garb[id];
    p.events.push({ type: 'garbageBreak', id });
  }
  function dropGarbage(p) {
    if (!p.incoming.length || p.clearing > 0) return;
    const s = p.incoming[0]; let x = s.w === COLS ? 0 : Math.floor(p.rnd() * (COLS - s.w + 1));
    /* review 12-25 (67): a block too tall for the free height at the top is cut to what fits; the rest stays queued */
    let free = 0; for (let r = ROWS - 1; r >= 0 && free < s.h; r--) { let any = false; for (let c = x; c < x + s.w; c++) if (p.grid[r][c]) any = true; if (any) break; free++; }
    if (free === 0) return;
    const h = Math.min(s.h, free), y = ROWS - h;
    if (h === s.h) p.incoming.shift(); else s.h -= h;
    const id = p.gid++; p.garb[id] = { id, x, y, w: s.w, h };
    for (let r = y; r < y + h; r++) for (let c = x; c < x + s.w; c++) p.grid[r][c] = { t: -1, g: id, st: 0 };
  }
  function riseSpeed(p) { return (0.004 + 0.0007 * (p.level - 1)) * (p.rise || 1) * (p.raising ? 12 : 1) * (p.slowUntilMatch ? .75 : 1); }
  function stepPlayer(p, out) {
    if (!p.alive) return; p.tick++; p.events.length = 0;
    if (p.tick % (p.lvEvery || 900) === 0) p.level = Math.min(20, p.level + 1);
    // clearing timers
    let busy = false;
    for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const k = p.grid[r][c];
      if (k && k.st === 3) { busy = true; if (--k.tm <= 0) { p.grid[r][c] = null;
        for (let rr = r + 1; rr < ROWS; rr++) { const u = p.grid[rr][c]; if (u && !u.g) u.ch = true; } } } }
    if (p.clearing > 0) p.clearing--;
    gravity(p);
    resolve(p, out);
    let moving = busy;
    for (let r = 1; r < ROWS && !moving; r++) for (let c = 0; c < COLS; c++) { const k = p.grid[r][c]; if (k && !k.g && k.st !== 0) { moving = true; break; } }
    if (!moving && p.chain) { p.events.push({ type: 'chainEnd', chain: p.chain }); p.chain = 0; for (let r = 1; r < ROWS; r++) for (const k of p.grid[r]) if (k) k.ch = false; }
    dropGarbage(p);
    if (!moving) { p.scroll += riseSpeed(p); if (p.scroll >= 1) { p.scroll = 0; push(p); } } else p.raising = false;
    if (!moving && p.raising && p.tick % 30 === 0) p.raising = false;
  }
  function garbCanFall(p, g) { if (!g || g.y <= 1) return false; for (let c = g.x; c < g.x + g.w; c++) if (p.grid[g.y - 1][c]) return false; return true; }
  function push(p) {
    /* review 12-25 (68): a rock block still falling in the top row is not "over the top": wait for it to land */
    for (let c = 0; c < COLS; c++) { const k = p.grid[ROWS - 1][c]; if (k && k.g && garbCanFall(p, p.garb[k.g])) return; }
    if (p.safeUntil && p.tick < p.safeUntil && p.grid[ROWS - 1].some(Boolean)) {   /* the first match against KIT: no loss in the first minute, however badly it is played: the top two rows are cleared once instead */
      for (let r = ROWS - 1; r >= ROWS - 2; r--) for (let c = 0; c < COLS; c++) { const k = p.grid[r][c]; if (k && k.g) { const id = k.g; delete p.garb[id]; for (let rr = 0; rr < ROWS; rr++) for (let cc = 0; cc < COLS; cc++) { const q = p.grid[rr][cc]; if (q && q.g === id) p.grid[rr][cc] = null; } } else p.grid[r][c] = null; }
      p.events.push({ type: 'save' }); }
    for (let c = 0; c < COLS; c++) if (p.grid[ROWS - 1][c]) { p.alive = false; p.events.push({ type: 'dead' }); return; }
    for (let r = ROWS - 1; r >= 1; r--) p.grid[r] = p.grid[r - 1];
    p.grid[0] = new Array(COLS).fill(null); fillRow(p, 0, 1);
    for (const id in p.garb) p.garb[id].y++;
    if (p.cur.y < ROWS - 1) p.cur.y++;
  }
  // opts.rise (1 = the old speed) and opts.lvEvery (ticks between speed-ups) let a first match be gentler
  function newGame(n, seed, opts) { const g = { players: [], tick: 0, winner: -1, over: false }, o = opts || {};
    for (let i = 0; i < n; i++) { const q = newPlayer((seed || 1) * 7919 + (o.mirror ? 0 : i * 104729), i); if (o.rise) q.rise = o.rise; if (o.rr && i >= 1) q.rise = (q.rise || 1) * o.rr;  /* rr: the rival's stack climbs this many times faster (the gentle first rivals) */ if (o.lvEvery) q.lvEvery = o.lvEvery; if (i === 0 && o.rows) { for (let r = 6; r < o.rows; r++) fillRow(q, r, 1); for (let r = o.rows; r <= 5; r++) for (let c = 0; c < COLS; c++) q.grid[r][c] = null; } g.players.push(q); }
    if (o.rain) g.rain = o.rain; if (o.rainH) g.rainH = o.rainH;
    if (o.gentle) { g.gentle = true; g.players[0].safeUntil = 3600; g.players[0].slowUntilMatch = true; }   /* the first match against KIT: no rocks for 30 s, small ones after, a slower rise until the first match, never lost in the first minute */
    return g; }
  function target(g, i) { const n = g.players.length; for (let k = 1; k < n; k++) { const j = (i + k) % n; if (g.players[j].alive) return j; } return -1; }
  function step(g) {
    g.tick++;
    if (g.rain && g.tick % g.rain === 0 && g.players[0].alive && !(g.gentle && g.tick < 3600)) { g.players[0].incoming.push({ w: COLS, h: g.rainH || 1 }); g.players[0].rocksIn = (g.players[0].rocksIn || 0) + COLS * (g.rainH || 1); }   // the ladder's "rock rain": a row of rocks on the player now and then
    g.players.forEach((p, i) => { const out = []; stepPlayer(p, out); const t = target(g, i);
      if (t >= 0) for (const s0 of out) { const s = g.gentle && t === 0 ? (g.tick < 1800 ? null : { ...s0, w: Math.min(s0.w, 4), h: 1 }) : s0; if (s) { g.players[t].incoming.push(s); g.players[t].rocksIn = (g.players[t].rocksIn || 0) + s.w * s.h; } } });   /* rocksIn: the cells that really arrived (the page warns from this, not from what the rival sent) */
    const alive = g.players.filter(p => p.alive);
    if (g.players.length > 1 ? alive.length <= 1 : alive.length === 0) { g.over = true; g.winner = alive.length ? alive[0].id : -1; }
    return g;
  }
  // AI: find a swap that creates a match; return the desired cursor + whether to swap
  function aiPlan(p) {
    let best = null;
    for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS - 1; x++) {
      const a = p.grid[y][x], b = p.grid[y][x + 1];
      if (!(a || b) || (a && !idle(a)) || (b && !idle(b))) continue;
      p.grid[y][x] = b; p.grid[y][x + 1] = a;
      const n = matches(p).size; p.grid[y][x] = a; p.grid[y][x + 1] = b;
      if (n) { const d = Math.abs(p.cur.x - x) + Math.abs(p.cur.y - y); const sc = n * 10 - d; if (!best || sc > best.sc) best = { x, y, sc }; }
    }
    return best;
  }
  // level 1..5: reaction delay in ticks per action
  function aiAct(p, level) {
    const T = [60, 26, 18, 12, 8, 5, 3, 2], lv = Math.max(0, Math.min(7, level)), lo = Math.floor(lv), hi = Math.min(7, lo + 1), delay = Math.round(T[lo] + (T[hi] - T[lo]) * (lv - lo));   // a skill between two whole numbers reacts in between
    if (p.tick % delay) return null;
    const plan = aiPlan(p); if (!plan) { p.raising = p.chain === 0 && stackLow(p); return null; }
    if (p.cur.x < plan.x) return 'right'; if (p.cur.x > plan.x) return 'left';
    if (p.cur.y < plan.y) return 'up'; if (p.cur.y > plan.y) return 'down';
    return 'swap';
  }
  function stackLow(p) { for (let c = 0; c < COLS; c++) if (p.grid[7][c]) return false; return true; }
  // The rival ladder (one rule or speed each; fighter and stage are existing art). rise = how fast both stacks climb (kept low: a harder rung is a smarter rival and more rocks, not a faster stack), lv = the rival's skill (fractions allowed),
  // rows = the player's starting height, rain = ticks between rock rows that fall on the player, rainH = how many rows each time.
  const LADDER = [
    { name: 'KIT', fighter: 1, stage: 0, lv: 1, rise: .32, rr: 3.2, lvEvery: 2400, rain: 2800, note: 'a gentle warm-up' },
    { name: 'BRUNO', fighter: 2, stage: 1, lv: 1.7, rise: .42, rr: 2.2, lvEvery: 2400, rain: 1500, note: 'rocks fall now and then' },
    { name: 'HOP', fighter: 3, stage: 2, lv: 2.4, rise: .32, rr: 1.6, lvEvery: 2400, rain: 1450, rows: 7, note: 'you start with a taller stack' },
    { name: 'EMBER', fighter: 1, stage: 3, lv: 3, rise: .30, lvEvery: 2400, rain: 1300, rows: 7, note: 'smarter, and more rocks' },
    { name: 'HONEY', fighter: 2, stage: 0, lv: 3.8, rise: .30, lvEvery: 2400, rain: 1050, rows: 8, note: 'rocks fall more often' },
    { name: 'DEW', fighter: 3, stage: 1, lv: 4, rise: .16, lvEvery: 3000, rain: 740, note: 'slow and steady, rocks all the time' },
    { name: 'NOVA', fighter: 1, stage: 2, lv: 5, rise: .15, lvEvery: 3000, rain: 600, note: 'the champion: relentless rocks' }];
  const api = { LADDER, COLS, ROWS, newGame, newPlayer, step, stepPlayer, input, swap, move, matches, aiPlan, aiAct, target, rng, CLEAR };
  if (typeof module !== 'undefined') module.exports = api; else root.PanelCore = api;
})(this);
