// node hockey/tests/cup.test.mjs      the cup: every team plays, the right ones go on, it always ends
import assert from 'node:assert/strict'; import { newCup, next, report, table, foe, levelNow } from '../cup.js';
let won = 0, out = [0, 0, 0, 0, 0];
for (let k = 0; k < 600; k++) {
  const c = newCup(k % 6, k % 3, k + 1); assert.equal(new Set(c.groups.flat()).size, 6); let n = 0;
  while (!c.done) { const g = next(c); assert.ok(g && (g.a === c.team || g.b === c.team)); assert.ok(foe(c) >= 0 && foe(c) !== c.team); assert.ok(levelNow(c) <= 2 && levelNow(c) >= c.level); const w = (k * 31 + n * 17) % 5 > 0; report(c, w ? 4 : 1, w ? 1 : 4); n++; assert.ok(n <= 4); }
  if (c.won) { won++; assert.equal(n, 4); assert.equal(c.games.filter((g) => g.r).length, 9); } out[n]++; assert.ok(n >= 2); assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
}
{ const c = newCup(2, 0, 5); report(c, 9, 0); report(c, 9, 0); assert.equal(table(c, 0)[0].t, 2); assert.equal(c.stage, 2); const d = newCup(2, 0, 5); report(d, 0, 9); report(d, 0, 9); assert.ok(d.done && !d.won); }
console.log('cup ok', 'won', won, 'of 600, matches played', out.join('/'));
