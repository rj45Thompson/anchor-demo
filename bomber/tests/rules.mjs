// Rules that once went wrong. node rules.mjs
import { core, say } from './page.mjs';
console.log('-- two directions at once');
{
const { makeGame, step, W, H } = core;
const N = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
function walk(keys, open, first) {   // bare board, fighter in the middle, 1.5 s (45 steps)
  const g = makeGame(1, 2); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (open || g.grid[y][x] === 2) g.grid[y][x] = 0;
  const p = g.players[0]; p.x = 7; p.y = 5; g.players[1].x = 1; g.players[1].y = 11; if (open) p.x = 7;
  const inp = Object.fromEntries([...keys].map((k) => [k, 1]));
  if (first) for (let i = 0; i < 8; i++) step(g, { 0: { [first]: 1 } });
  const a = [p.x, p.y]; for (let i = 0; i < 45; i++) step(g, { 0: inp });
  return Math.hypot(p.x - a[0], p.y - a[1]);
}
for (const k of ['r', 'u', 'ld', 'dr', 'lu', 'ur']) { const d = walk(k, true); say(d > 2, `open floor, holding ${k.split('').join('+')} for 1.5 s: moved ${d.toFixed(2)} tiles`); }
const d1 = walk('r', false), d2 = walk('ur', false, 'r'), d3 = walk('lu', false, 'l'); say(d1 > 2, `lane between pillars, right only: ${d1.toFixed(2)} tiles`); say(d3 > 2, `lane, walking left and pressing up early for the next gap: ${d3.toFixed(2)} tiles`); say(d2 > 2, `lane, walking right and pressing up early for the next gap: ${d2.toFixed(2)} tiles`);
}
console.log('-- kicking a bomb that cannot slide');
{
const { makeGame, step } = core;
function k(wall) { const g = makeGame(1, 2); for (const r of g.grid) for (let x = 0; x < r.length; x++) if (r[x] === 2) r[x] = 0; if (wall) g.grid[1][5] = 2;
  const p = g.players[0]; p.kick = true; p.x = 2; p.y = 1; g.bombs.push({ id: 99, x: 4, y: 1, owner: 1, t: 9, range: 2, moving: null }); let n = 0; for (let i = 0; i < 60; i++) { step(g, { 0: { r: 1 } }); n += g.events.filter((e) => e.e === 'kick').length; } return n; }
const a = k(false), b = k(true); say(a <= 2, `control, free lane: ${a} kick events in 2 s`); say(b <= 2, `bomb already against a crate, keep walking into it 2 s: ${b} kick events`);
}
console.log('-- a chain and a crate');
{
const { makeGame, step, blastCells, dropBomb } = core;
function t(two) { const g = makeGame(1, 2); for (const r of g.grid) for (let x = 0; x < r.length; x++) if (r[x] === 2) r[x] = 0;
  g.grid[1][5] = 2; const [a, v] = g.players; a.maxBombs = 2; a.range = 3; v.x = 6; v.y = 1;   // victim right behind the crate at (5,1)
  a.x = 3; a.y = 1; dropBomb(g, a); if (two) { a.x = 4; dropBomb(g, a); } a.x = 1; a.y = 5; a.free.clear();
  const red = new Set(); let burned = false; while (g.t < 4 && v.alive) { for (const b of g.bombs) for (const c of blastCells(g.grid, b)) red.add(c + ''); step(g, {}); if (g.flames.some((f) => f.x === 6 && f.y === 1)) burned = true; }
  return { red: red.has('6,1'), alive: v.alive, t: g.t }; }
let r = t(false); say(r.alive === !r.red, `control, one bomb, crate, fighter behind it: tile ever marked red = ${r.red}, survived = ${r.alive}`);
r = t(true); say(r.alive || r.red, `two bombs side by side, crate, fighter behind it: tile ever marked red = ${r.red}, survived = ${r.alive} (t ${r.t.toFixed(2)} s)`);
}
