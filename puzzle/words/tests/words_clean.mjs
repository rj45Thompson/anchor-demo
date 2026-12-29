// Word Wheel: no board and no hint ever asks for a word that is not for children, and every level still builds. Reads the blocked list and the stem filter of tools/extend_list.mjs. node tests/words_clean.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module'; const C = createRequire(import.meta.url)('../core.js');
const L = JSON.parse(fs.readFileSync(new URL('../wordlist.json', import.meta.url), 'utf8')), root = new URL('../tools/', import.meta.url);
const blocked = new Set(fs.readFileSync(new URL('blocked.txt', root), 'utf8').split(/\s+/).filter(Boolean)), STEM = new RegExp(/const STEM = \/(.*)\/;/.exec(fs.readFileSync(new URL('extend_list.mjs', root), 'utf8'))[1]);
let bad = 0; const fail = (m) => { bad++; if (bad < 6) console.log('FAIL ' + m); };
for (const w of L.common) if (blocked.has(w) || STEM.test(w)) fail('a board word is on the blocked list (' + w.length + ' letters)');
let levels = 0, board = 0;
for (let seed = 1; seed <= 300; seed++) for (const size of [5, 6, 7]) { let lv; try { lv = C.makeLevel(seed, L, size); } catch (e) { fail('level ' + seed + '/' + size + ' throws ' + e.message); continue; } levels++;
  if (!lv.words.length || lv.words.length < 5) fail('level ' + seed + '/' + size + ' has ' + lv.words.length + ' words');
  for (const p of lv.words) { board++; if (blocked.has(p.w) || STEM.test(p.w)) fail('level ' + seed + '/' + size + ' asks for a blocked word'); }
  const g = C.newGame(1, seed, L, size); const h = C.hint(g, 0); if (h && (blocked.has(g.lv.words[h.slot ?? 0]?.w) )) fail('hint on a blocked word'); }
console.log((bad ? 'FAIL ' : 'PASS ') + levels + ' levels build, ' + board + ' board words, none blocked; common ' + L.common.length + ' words, valid ' + L.valid.length);
process.exit(bad ? 1 : 0);
