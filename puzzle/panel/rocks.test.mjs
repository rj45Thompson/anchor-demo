// Review 12-25 (67, 68): a tall block of rocks is cut to the free height instead of waiting for ever; a rock row that lands as the stack steps up does not end the game. node puzzle/panel/rocks.test.mjs
import { createRequire } from 'module'; const C = createRequire(import.meta.url)('./core.js'); let bad = 0; const check = (w, ok) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const fill = (p, rows) => { for (let r = 1; r < C.ROWS; r++) for (let c = 0; c < 6; c++) p.grid[r][c] = r <= rows ? { t: (r * 2 + c) % 5, st: 0, tm: 0, ch: false } : null; };
{ const g = C.newGame(2, 5, { rise: .32 }), p = g.players[0]; fill(p, 4); p.incoming.push({ w: 6, h: 10 }); p.scroll = 0; let seen = 0; for (let i = 0; i < 600 && p.alive; i++) { C.step(g); seen = Math.max(seen, Object.keys(p.garb).length); }
  check('a 10-row block on a 4-row stack: some of it falls (cut to the free height)', seen > 0 || p.incoming.length === 0); }
{ const g = C.newGame(2, 5, { rise: .32 }), p = g.players[0]; fill(p, 4); p.incoming.push({ w: 6, h: 1 }); p.scroll = .9999; for (let i = 0; i < 6 && p.alive; i++) C.step(g); check('a rock row drops as the stack steps up a row: still alive', p.alive); }
{ const g = C.newGame(2, 5, { rise: .32 }), p = g.players[0]; fill(p, 4); p.incoming.push({ w: 6, h: 1 }); p.scroll = .5; for (let i = 0; i < 6 && p.alive; i++) C.step(g); check('control: rock row drops, stack half way up a row: alive', p.alive); }
process.exit(bad ? 1 : 0);
