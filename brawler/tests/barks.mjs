// RJ 12-18: names on the enemies and hundreds of barks that do not repeat.
import * as C from '../core.js';
import {BARKS, FIRST_BARKS, pick} from '../barks.js';
let bad = 0; const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const total = Object.values(BARKS).reduce((s, k) => s + Object.values(k).reduce((a, l) => a + l.length, 0), 0);
check(total >= 200, `there are ${total} lines (want 200 or more)`);
const g = C.newGame({seed: 5}); const rnd = () => C.rand(g);
let repeats = 0, prev = null, heardAll = true;
for (const [book, area] of [[BARKS, 'market'], [FIRST_BARKS, 'spin']]) for (const kind of Object.keys(book)) for (const moment of Object.keys(book[kind])) {   // the Enforcer and the Butcher have their own lines on the first street
  g.area = area; const n = book[kind][moment].length, seen = new Set(); prev = null;
  for (let i = 0; i < n * 5; i++) { const l = pick(g, kind, moment, rnd); if (l === prev) repeats++; prev = l; if (i < n) seen.add(l); }
  if (seen.size !== n) heardAll = false;
}
check(repeats === 0, `no line is said twice in a row (${repeats} repeats)`);
check(heardAll, 'every line is heard once before any comes round again');
const gg = C.newGame({seed: 9}); const names = new Set();
for (let i = 0; i < 6; i++) { gg.spawnT = 0; C.step(gg, 1 / 60, [{}]); }
for (let t = 0; t < 60 * 30; t++) { gg.players[0].hp = 120; if (t % 120 === 0) for (const f of gg.fighters) if (f.team === 1) { f.state = 'ko'; f.t = 9; } C.step(gg, 1 / 60, [{}]); for (const f of gg.fighters) if (f.team === 1 && f.name) names.add(f.name); }
check(names.size >= 2, `enemies on Spin Street have names of their own (${[...names].join(', ')})`);
process.exit(bad ? 1 : 0);
