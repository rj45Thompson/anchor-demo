// node places.test.mjs   every place a game names exists with its files on disk; in PILLOW ROYALE a knocked-out fruit throws again within 5 s and costs nobody a heart
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAMES } from './main_games.mjs';
import pillow from './games/pillow.js';
const src = fs.readFileSync(new URL('./places.js', import.meta.url), 'utf8'), ids = [...src.matchAll(/^  (\w+): \{ mood:/gm)].map((m) => m[1]);
const files = [...src.matchAll(/U\('([^']+)'\)/g)].map((m) => m[1]); assert.ok(files.length > 10);
for (const f of files) assert.ok(fs.existsSync(new URL('../' + f, import.meta.url)), 'missing ' + f);
const used = GAMES.filter((g) => g.place); assert.ok(used.length >= 4); for (const g of used) assert.ok(ids.includes(g.place), g.id + ' names ' + g.place); assert.equal(new Set(used.map((g) => g.place)).size, used.length, 'two games share a place');
{ const c = pillow.make(5, 4), none = () => [0, 1, 2, 3].map(() => ({ a: false, h: false, x: 0 })), run = (s, f) => { for (let k = 0; k < s * 60; k++) c.step(1 / 60, f(k)); };
  c.hp[0] = 1; c.sw[1] = .02; c.tg[1] = 0; run(.1, none); assert.equal(c.alive[0], 0, 'out'); assert.equal(c.label(0), 'OUT'); c.ev.length = 0;
  const hp = c.hp.slice(), place = c.score[0]; run(4.8, (k) => { const i = none(); i[0].a = k % 20 === 0; return i; });
  assert.equal(c.label(0), 'TAP!'); assert.ok(c.ev.some((e) => e[0] === 'puff' && e[1] !== 0), 'a thrown pillow lands within 5 s'); assert.deepEqual(c.hp, hp, 'and takes no heart'); assert.equal(c.score[0], place, 'nor changes the places');
  const d = pillow.make(5, 4); d.off = [0, 0, 1, 0]; for (let k = 0; k < 600; k++) d.step(1 / 60, none().map((q) => ({ ...q, a: true }))); assert.equal(d.side(2), false, 'an empty seat never throws'); }
console.log('places ok');
