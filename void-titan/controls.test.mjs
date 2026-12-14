// aaa-controls-help-stale: the Settings controls help names every action main.js KEYS0 binds, with the key that does it.
import {readFileSync} from 'node:fs';
import {controlsHtml} from './learn.js';

const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');
const src = main.match(/const KEYS0=\{([^}]*)\}/)[1];
const binds = [...src.matchAll(/(\w+):'(\w+)'/g)].map(([, code, act]) => ({code, act}));
const keyName = (code) => code.replace(/^Key/, '');
const word = {l: 'move', r: 'move', u: 'jump', d: 'drop', a: 'light', m: 'medium', hv: 'heavy', s0: 'specials', s1: 'specials', s2: 'specials',
  i0: 'items', i1: 'items', i2: 'items', i3: 'items', ts: 'team surge'};
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };

// each group of the help is one <span>: the keys, then what they do
const groups = [...controlsHtml().split('<br>')[0].matchAll(/<span[^>]*>(.*?)<\/span>/g)].map((m) => ({
  keys: [...m[1].matchAll(/<kbd>(.*?)<\/kbd>/g)].map((k) => k[1]), what: m[1].replace(/<kbd>.*?<\/kbd>/g, '').trim()}));
check(binds.length >= 15, `KEYS0 read from main.js (${binds.length} bindings)`);
for (const {code, act} of binds) {
  const g = groups.find((x) => x.what.startsWith(word[act] || '?'));
  check(!!g && g.keys.includes(keyName(code)), `${keyName(code)} (${act}) is listed under "${word[act]}"`);
}
const touch = controlsHtml({touch: true});
for (const name of ['LIGHT', 'MED', 'HVY', 'specials', 'item', 'TEAM SURGE', 'jump', 'drop']) check(touch.includes(name), `touch help names ${name}`);
check(!/\bHIT\b|\bhit\b/.test(touch + controlsHtml()), 'no "hit" button is named (there are light, medium and heavy)');
check(controlsHtml({players: 2}).includes('Player 2') && !controlsHtml().includes('Player 2'), 'player 2 keys show only with two players');
// movelist-items-surge: the pause menu's move list names the item and TEAM SURGE buttons for keyboard, pad and touch
{
  const {moveListHtml} = await import('./learn.js');
  for (const [slot, words] of [[0, ['K L I O', 'pad hold RT + X Y B A', 'T · pad D-pad up']], [1, ['Num 4 to Num 7', 'Num . · pad D-pad up']]]) {
    const html = moveListHtml(0, slot);
    for (const w of words) { const ok = html.includes(w); console.log(`${ok ? 'PASS' : 'FAIL'} move list (player ${slot + 1}) says "${w}"`); if (!ok) fails++; }
  }
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
