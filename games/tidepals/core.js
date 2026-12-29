// Tide Pals rules: the merge rules of the 2048 core (Cairn), with animals for numbers: two equal friends meet and become the next one.
// Levels 1..11 (shell .. whale). No numbers are shown to the player; this file only works with levels. Seeded, so a game can be replayed.
(function (root) {
  const N = 4, MAX = 11;
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function newGame(seed) { const g = { n: N, grid: Array.from({ length: N }, () => new Array(N).fill(0)), score: 0, moves: 0, over: false, best: 0, rnd: rng(seed || 1), seed: seed || 1 }; spawn(g); spawn(g); return g; }
  function empties(g) { const e = []; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!g.grid[r][c]) e.push([r, c]); return e; }
  function spawn(g) { const e = empties(g); if (!e.length) return null; const [r, c] = e[Math.floor(g.rnd() * e.length)], level = g.rnd() < .9 ? 1 : 2; g.grid[r][c] = level; g.best = Math.max(g.best, level); return { r, c, level }; }
  // the cells of line i in the order the friends slide towards (index 0 is the wall they slide to)
  function line(dir, i) { const out = []; for (let k = 0; k < N; k++) out.push(dir === 'left' ? [i, k] : dir === 'right' ? [i, N - 1 - k] : dir === 'up' ? [k, i] : [N - 1 - k, i]); return out; }
  // one move. Returns { moved, slides:[{from,to,level}], merges:[{to,level,from:[a,b]}], spawned } so the view can animate it.
  function move(g, dir) {
    if (g.over) return { moved: false, slides: [], merges: [], spawned: null };
    const slides = [], merges = []; let moved = false;
    for (let i = 0; i < N; i++) {
      const cells = line(dir, i), items = cells.map(([r, c]) => ({ r, c, level: g.grid[r][c] })).filter(x => x.level); const out = [];
      for (let k = 0; k < items.length; k++) { const a = items[k], b = items[k + 1];
        if (b && a.level === b.level && a.level < MAX) { out.push({ level: a.level + 1, from: [[a.r, a.c], [b.r, b.c]] }); k++; } else out.push({ level: a.level, from: [[a.r, a.c]] }); }
      out.forEach((o, k) => { const to = cells[k]; if (o.from.length === 2) { merges.push({ to, level: o.level, from: o.from }); g.score += 1 << o.level; g.best = Math.max(g.best, o.level); } o.from.forEach(f => { slides.push({ from: f, to, level: o.from.length === 2 ? o.level - 1 : o.level }); if (f[0] !== to[0] || f[1] !== to[1]) moved = true; }); });
      cells.forEach(([r, c], k) => { const v = out[k] ? out[k].level : 0; if (g.grid[r][c] !== v) moved = true; g.grid[r][c] = v; });
    }
    if (!moved) return { moved: false, slides: [], merges: [], spawned: null };
    g.moves++; const spawned = spawn(g); g.over = !canMove(g); return { moved: true, slides, merges, spawned };
  }
  function canMove(g) { if (empties(g).length) return true; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const v = g.grid[r][c]; if (v < MAX && ((c + 1 < N && g.grid[r][c + 1] === v) || (r + 1 < N && g.grid[r + 1][c] === v))) return true; } return false; }
  // The saved board of a game in play (what game.js stores after each move): put into a fresh game g if it is a real, still playable board.
  function restore(g, saved) {
    if (!saved || !Array.isArray(saved.grid) || saved.grid.length !== N) return false;
    for (const row of saved.grid) { if (!Array.isArray(row) || row.length !== N) return false; for (const v of row) if (!Number.isInteger(v) || v < 0 || v > MAX) return false; }
    const grid = saved.grid.map(r => r.slice()); if (!grid.some(r => r.some(v => v))) return false;
    const probe = { grid }; if (!canMove(probe)) return false;
    g.grid = grid; g.score = Number.isFinite(saved.score) && saved.score > 0 ? Math.floor(saved.score) : 0; g.moves = Number.isInteger(saved.moves) && saved.moves > 0 ? saved.moves : 0; g.over = false;
    g.best = Math.max(0, ...grid.map(r => Math.max(...r))); return true;
  }
  const api = { N, MAX, newGame, move, canMove, spawn, empties, rng, restore };
  if (typeof module !== 'undefined') module.exports = api; else root.TideCore = api;
})(this);
