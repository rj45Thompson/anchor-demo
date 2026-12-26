// Word Wheel #169: everyday three-letter words from the game's own valid list (APE, ARE, TAR, DEN) must not be answered "bad".
import fs from 'node:fs'; import { createRequire } from 'node:module'; const C = createRequire(import.meta.url)('../core.js');
const L = JSON.parse(fs.readFileSync(new URL('../wordlist.json', import.meta.url), 'utf8')); let miss = 0, lv = 0, ex = {};
for (let n = 1; n <= 60; n++) { const sp = C.spec(n), g = C.newGame(1, n * 7919 + 13, L, sp.size, sp.max); let hit = false;
  for (const w of ['ape', 'are', 'tar', 'den', 'rep', 'ape', 'apt', 'pal', 'eat']) if (C.canMake(w, g.lv.letters) && !g.lv.words.some(p => p.w === w) && !g.lv.bonus.includes(w)) { hit = true; ex[w] = (ex[w] || 0) + 1; } if (hit) lv++; }
console.log((lv === 0 ? 'PASS' : 'FAIL') + ' everyday words answered "NOT A WORD" in ' + lv + ' of the first 60 levels ' + JSON.stringify(ex));
const g = C.newGame(1, 7919 + 13, L, 5, 6), ok = (w) => C.submit(g, 0, w).kind;
console.log((ok('xqz') === 'bad' ? 'PASS' : 'FAIL') + ' control: nonsense is still refused');
