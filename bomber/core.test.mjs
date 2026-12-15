import { makeGame, step, botInput, W, H, DT } from './core.js';
import assert from 'node:assert';
// 1. level shape: pillars fixed, spawn corners clear
const g0 = makeGame(5);
assert.equal(g0.grid[2][2], 1); assert.equal(g0.grid[1][1], 0); assert.equal(g0.grid[1][2], 0); assert.equal(g0.grid[H - 2][W - 2], 0);
// 2. walking stops at a pillar and never enters it
const g1 = makeGame(5, 1); const p = g1.players[0]; for (let i = 0; i < 90; i++) step(g1, { 0: { r: 1 } });
assert.ok(p.x > 1 && p.x < 14 && g1.grid[Math.round(p.y)][Math.round(p.x)] === 0);
for (let i = 0; i < 90; i++) step(g1, { 0: { d: 1 } }); assert.ok(g1.grid[Math.round(p.y)][Math.round(p.x)] === 0, 'never inside a wall');
// 3. a bomb blows a crate, drops at most chain, and kills its owner who stays
const g2 = makeGame(9, 2); const a = g2.players[0]; a.x = 1; a.y = 1; g2.grid[1][2] = 2; g2.grid[1][3] = 0;
step(g2, { 0: { b: 1 } }); assert.equal(g2.bombs.length, 1);
for (let i = 0; i < 90; i++) step(g2, {}); assert.equal(g2.grid[1][2], 0); assert.equal(a.alive, false);
assert.equal(g2.winner, 1);
// 4. leaving the bomb works: walk off and stay alive
const g3 = makeGame(9, 2); for (let x = 1; x < 8; x += 1) g3.grid[3][x] = 0; const b = g3.players[0]; step(g3, { 0: { b: 1 } }); for (let i = 0; i < 20; i++) step(g3, { 0: { d: 1 } }); for (let i = 0; i < 25; i++) step(g3, { 0: { r: 1 } });
const bx = b.x; for (let i = 0; i < 100; i++) step(g3, { 0: { r: 1 } }); assert.ok(b.alive, 'ran out of the blast'); 
// 5. four bots finish a match (someone wins or time passes) without a wall breach or NaN
const g4 = makeGame(3, 4); const memo = [0, 1, 2, 3].map(() => ({ cool: 0, hunt: g4.seed % 2 }));
for (let i = 0; i < 30 * 120 && g4.winner === null; i++) { const inp = {}; for (const q of g4.players) { memo[q.id].cool -= DT; inp[q.id] = botInput(g4, q, memo[q.id]); } step(g4, inp);
  for (const q of g4.players) if (q.alive) { assert.ok(Number.isFinite(q.x) && g4.grid[Math.round(q.y)][Math.round(q.x)] !== 1, 'bot inside pillar'); } }
console.log('bots: winner', g4.winner, 't', g4.t.toFixed(1), 'alive', g4.players.filter((q) => q.alive).length, 'kills', g4.players.map((q) => q.kills));
console.log('core ok');
