// Every rule condition and action in the game has a name for the cards and a picture spec; an old or damaged save never draws "undefined". node minebot/checks/rules-complete.test.mjs
import { readFileSync } from 'node:fs';
import { CONDITIONS, ACTIONS, STARTER } from '../game.js';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r/g, '');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
const lit = (name) => { const m = html.match(new RegExp('const ' + name + ' = (\\{[\\s\\S]*?\\});\\n')); return m ? new Function('return ' + m[1])() : null; };
const ONE_C = lit('ONE_C'), ONE_A = lit('ONE_A'), SHORT_C = lit('SHORT_C'), SHORT_A = lit('SHORT_A');
const spec = html.match(/const SPEC = \{c: (\{[^\n]*\}),\n\s+a: (\{[^\n]*\})\};/); const SPEC = spec ? { c: new Function('return ' + spec[1])(), a: new Function('return ' + spec[2])() } : null;
ok(ONE_C && ONE_A && SHORT_C && SHORT_A && SPEC, 'the name and picture tables were found in index.html');
for (const [label, table, keys] of [['ONE_C', ONE_C, CONDITIONS], ['SHORT_C', SHORT_C, CONDITIONS], ['SPEC.c', SPEC.c, CONDITIONS], ['ONE_A', ONE_A, ACTIONS], ['SHORT_A', SHORT_A, ACTIONS], ['SPEC.a', SPEC.a, ACTIONS]]) {
  const missing = Object.keys(keys).filter((k) => !table[k]); ok(!missing.length, `${label} names every ${keys === CONDITIONS ? 'condition' : 'action'} (${Object.keys(keys).length})${missing.length ? ', missing: ' + missing.join(',') : ''}`);
}
// every rule the code can create has known ids: the starter, the lessons, the improve rule
for (const r of STARTER) ok(CONDITIONS[r.c] && ACTIONS[r.a], `starter rule ${r.c}/${r.a} is known`);
// the loader, taken from the page itself, run on old and damaged saves
const m = html.match(/let rules = \(\(\) => \{[^\n]*\}\)\(\);/); ok(!!m, 'the rule loader was found');
const load = (saved) => new Function('localStorage', 'CONDITIONS', 'ACTIONS', 'STARTER', m[0].replace('let rules =', 'return') )({ getItem: () => saved }, CONDITIONS, ACTIONS, STARTER);
const names = (rs) => rs.map((r) => r.c + '/' + r.a).join(' ');
ok(names(load(null)) === names(STARTER), 'no save: the starter rules');
ok(names(load('not json')) === names(STARTER), 'damaged save: the starter rules');
ok(names(load(JSON.stringify([{c: 'always', a: 'MINE'}, {c: 'moon_phase', a: 'MINE'}, {c: 'always', a: 'DANCE'}, null, {a: 'MINE'}]))) === 'always/MINE', 'old save with unknown ids: the unknown rules are dropped, the known stay');
ok(names(load(JSON.stringify([{c: 'moon_phase', a: 'DANCE'}]))) === names(STARTER), 'a save of only unknown rules: the starter rules, not an empty list');
ok(names(load(JSON.stringify([{c: 'can_improve', a: 'IMPROVE', extra: 1}]))) === 'can_improve/IMPROVE', 'the improve rule survives a reload');
console.log(bad ? `${bad} FAILED` : 'rules tests ok'); process.exit(bad ? 1 : 0);
