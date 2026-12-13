// pad-items-surge: a gamepad reaches every item slot and TEAM SURGE, and the chord never fires the button's own action.
import {padActions, PAD_HELP} from './pad.js';
import {controlsHtml} from './learn.js';

let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
const on = (mem, ...b) => Object.entries(padActions((n) => b.includes(n), [0, 0], mem)).filter(([, v]) => v).map(([k]) => k).sort().join(',');

check(on({}, 12) === 'ts', 'd-pad up is team surge and nothing else');
[[2, 'i0', 'X'], [3, 'i1', 'Y'], [1, 'i2', 'B'], [0, 'i3', 'A']].forEach(([n, item, name]) => {
  const m = {}; on(m, 7);
  check(on(m, 7, n) === item, `RT + ${name} is ${item} only`);
  check(on(m, n) === item, `${name} still held after RT lets go stays ${item}: no new press`);
  on(m);
  check(!on(m, n).includes(item), `${name} on its own afterwards is its own action again`);
});
check(on({}, 7, 2) === 'i0', 'RT and X in the same frame is item 1');
check(on({}, 0) === 'u' && on({}, 1) === 's1' && on({}, 2) === 'a' && on({}, 3) === 's0', 'face buttons without RT: jump, special 2, light, special 1');
check(on({}, 4) === 'm' && on({}, 5) === 's2' && on({}, 6) === 'hv' && on({}, 7) === '', 'LB medium, RB third special, LT heavy, RT alone does nothing');
{ const m = {}; on(m, 2); check(on(m, 2, 7) === 'a', 'X held before RT keeps attacking, no item'); }

const pad = controlsHtml({padIn: true}).split('<b>Gamepad</b>')[1] || '';
check(pad.includes('items') && [PAD_HELP.itemMod, ...PAD_HELP.items].every((k) => pad.includes(`<kbd>${k}</kbd>`)), 'the Settings gamepad line names the item chord');
check(pad.includes('team surge') && pad.includes(`<kbd>${PAD_HELP.surge}</kbd>`), 'the Settings gamepad line names team surge');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
