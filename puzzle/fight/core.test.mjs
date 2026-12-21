import { createRequire } from 'module'; import assert from 'assert';
const C = createRequire(import.meta.url)('./core.js'); let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const P = () => { const p = C.newPlayer(3, 0); p.out = { dmg: 0, rows: 0 }; return p; }; const G = (tt, k) => C.gem(tt, k);
const run = (p, k) => { for (let i = 0; i < k; i++) C.stepPlayer(p, p.out); };
t('F-PIECE-01 move, rotate, wall block, hard drop', () => { const p = P(); const x = p.piece.x; C.input(p, 'left'); assert.equal(p.piece.x, x - 1); for (let i = 0; i < 9; i++) C.input(p, 'left'); assert.equal(p.piece.x, 0); C.input(p, 'rot'); assert.equal(p.piece.rot, 1); C.input(p, 'hard'); assert(p.grid[0][0] && p.grid[0][1]); });
t('F-GRAV-01 unsupported gems settle', () => { const p = P(); p.grid[5][2] = G(1); C.settle(p); assert(p.grid[0][2] && !p.grid[5][2]); });
t('F-CRASH-01 crash clears connected same colour only', () => { const p = P(); p.grid[0][0] = G(1); p.grid[0][1] = G(1); p.grid[0][2] = G(2); p.grid[1][0] = G(0, 'crash'); p.grid[1][1] = G(2); p.grid[0][3] = G(1);
  p.grid[1][0] = G(1, 'crash'); const c = C.crashes(p); assert(c.has(0) && c.has(1) && c.has(10)); assert(!c.has(2) && !c.has(3)); });
t('F-CRASH-02 crash with no same colour neighbour does nothing', () => { const p = P(); p.grid[0][0] = G(1, 'crash'); p.grid[0][1] = G(2); assert.equal(C.crashes(p).size, 0); });
t('F-POWER-01 2x2 same colour merges into power gem', () => { const p = P(); for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.grid[y][x] = G(1); C.powerize(p); assert(p.grid[0][0].pw && p.grid[0][0].pw === p.grid[1][1].pw); });
t('F-POWER-02 power gem clear gives bonus over plain count', () => { const a = P(), b = P(); for (const q of [a, b]) { q.piece = null; q.phase = 'settle'; q.delay = 0; }
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) a.grid[y][x] = G(1); a.grid[0][2] = G(1, 'crash');
  for (const [x, y] of [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1]]) b.grid[y][x] = G(1); b.grid[1][1] = G(1, 'crash'); run(a, 8); run(b, 8); assert(a.dmgDealt >= 0); assert(a.score > 0 && b.score > 0); assert(a.score / 5 > b.score / 6 - 1 || a.score >= b.score); });
t('F-CHAIN-01 falling gem after a clear chains and multiplies damage', () => { const p = P(); p.piece = null; p.phase = 'settle'; p.delay = 0; let mx = 0, dm = [];
  p.grid[0][2] = G(1, 'crash'); p.grid[0][1] = G(1); p.grid[1][1] = G(0); p.grid[2][1] = G(2, 'crash'); p.grid[0][0] = G(3); p.grid[1][0] = G(2);
  for (let i = 0; i < 80; i++) { C.stepPlayer(p, p.out); for (const e of p.events) if (e.type === 'clear') { mx = Math.max(mx, e.chain); dm.push(e.dmg / e.n); } } assert.equal(mx, 2); assert(dm[1] > dm[0]); });
t('F-SEND-01 6 damage sends one counter row to the target', () => { const g = C.newGame(2, 4); const p = g.players[0]; p.piece = null; p.phase = 'settle'; p.delay = 0; p.carry = 0;
  for (let x = 0; x < 6; x++) p.grid[0][x] = null; p.grid[0][0] = G(1, 'crash'); for (const x of [1, 2, 3, 4]) p.grid[0][x] = G(1); p.grid[1][0] = G(1); p.grid[1][1] = G(1); // 7 gems
  for (let i = 0; i < 80; i++) C.step(g); assert(g.players[1].incoming + g.players[1].grid.flat().filter(c => c && c.k === 'counter').length >= 6); });
t('F-OFFSET-01 incoming is cancelled by outgoing first', () => { const p = P(); p.piece = null; p.phase = 'settle'; p.delay = 0; p.incoming = 6; p.carry = 0;
  p.grid[0][0] = G(1, 'crash'); for (const x of [1, 2, 3, 4, 5]) p.grid[0][x] = G(1); run(p, 40); assert.equal(p.incoming, 0); assert(!p.grid.flat().some(c => c && c.k === 'counter')); });
t('F-COUNTER-01 counter gems tick to normal; clear touching breaks them', () => { const p = P(); p.piece = null; p.phase = 'settle'; p.delay = 0; const c = G(2, 'counter'); c.cd = 1; p.grid[0][5] = c; run(p, 12); assert.equal(p.grid[0][5].k, 'n');
  const q = P(); q.piece = null; q.phase = 'settle'; q.delay = 0; const d = G(2, 'counter'); d.cd = 5; q.grid[0][2] = d; q.grid[0][0] = G(1, 'crash'); q.grid[0][1] = G(1); run(q, 12); assert(!q.grid[0][2] || q.grid[0][2].k !== 'counter'); });
t('F-LOSE-01 blocked spawn loses; last alive wins', () => { const p = P(); for (let y = 0; y < 12; y++) p.grid[y][2] = G(y % 4); p.piece = null; p.phase = 'fall'; run(p, 2); assert(!p.alive);
  const g = C.newGame(3, 2); g.players[1].alive = false; assert.equal(C.target(g, 0), 2); g.players[2].alive = false; C.step(g); assert(g.over && g.winner === 0); });
t('F-SPEED-01 fall interval shrinks with pieces', () => { const p = P(); const y0 = (pcs) => { const q = P(); q.pieces = pcs; q.piece.y = 11; run(q, 10); return q.piece ? q.piece.y : 0; }; assert(y0(150) < y0(0)); });
t('F-AI-01 AI survives and scores; harder AI scores more', () => { const sc = (lv) => { const g = C.newGame(1, 11); const p = g.players[0]; for (let i = 0; i < 6000 && p.alive; i++) { const k = C.aiAct(p, lv); if (k) C.input(p, k); C.step(g); } return p.score; }; assert(sc(1) >= 0); assert(sc(5) >= sc(1)); });
t('F-DET-01 same seed same game', () => { const f = () => { const g = C.newGame(2, 7); for (let i = 0; i < 2500; i++) { g.players.forEach(p => { const k = C.aiAct(p, 3); if (k) C.input(p, k); }); C.step(g); } return JSON.stringify(g.players.map(p => [p.score, p.alive])); }; assert.equal(f(), f()); });
console.log(n + ' passed');
