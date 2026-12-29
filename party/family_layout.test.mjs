// Family page: the last layout a phone gets in a round is that round's own one (phFor), for every round. Before: the auto-start click on PLAY (900 ms after ready) began a second night over a ?game= round and replaced the layout with another game's.
import { boot } from './test_harness.mjs'; import { GAMES } from './main_games.mjs'; import fs from 'node:fs';
const src = fs.readFileSync(new URL('./main.js', import.meta.url), 'utf8'), pick = (n) => src.match(new RegExp('^const ' + n + ' = (\\{.*\\});', 'm'))[1]; const GEST = (0, eval)('(' + pick('GEST') + ')'), PH = (0, eval)('(' + pick('PH') + ')'); const phFor = (id) => PH[GEST[id] || 'tap'];
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const id of Object.keys(GEST).filter((k) => GAMES.some((g) => g.id === k))) {
  const calls = []; globalThis.__fakeFam = { attach() {}, useButtons(k, l) { calls.push(JSON.stringify(l)); }, pads: {}, on() {}, ready() {}, roundOver() {}, error() {} };
  const w = await boot({ query: '?game=' + id, fps: 30 }); [0, 1, 2, 3].forEach((s) => w.pad(s)); await w.until(() => false, 8);
  ok(calls.length && calls[calls.length - 1] === JSON.stringify(phFor(id)), `${id}: last layout is its own (${calls.length} sends, last ${calls[calls.length - 1]})`);
}
console.log(bad ? 'FAMILY LAYOUT TEST FAILED' : 'FAMILY LAYOUT TEST PASSED'); process.exit(bad ? 1 : 0);
