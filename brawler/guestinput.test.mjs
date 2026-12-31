// The friend's buttons reach the host's game, however the messages fall between its frames.   node brawler/guestinput.test.mjs
import {GuestInput} from './guestinput.js';
import * as C from './core.js';
let bad = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) bad++; };
const run = (msgs, frames) => { const q = new GuestInput(), out = []; for (let f = 0; f < frames; f++) { for (const m of msgs[f] || []) q.take(m, f * 16); out.push(q.read(f * 16)); } return out; };
const moves = (o) => o.map((i) => i.move || '-').join(' ');
check(moves(run([[{move: 'jab'}, {}]], 3)) === 'jab - -', 'a blow and its release in the same frame: seen once');
check(moves(run([[{move: 'jab'}], [], [], [{}]], 5)) === 'jab - - - -', 'a late release does not repeat it');
check(moves(run([[{move: 'jab'}, {}, {move: 'jab'}, {}]], 4)) === 'jab - jab -', 'two of the same blow: two presses');
check(moves(run([[{move: 'jab'}, {move: 'hook'}, {}]], 4)) === 'jab - hook -', 'two different blows: both, in order');
{ const o = run([[{move: 'jab'}, {grab: true, cancel: true}, {}]], 2); check(o[0].grab && o[0].cancel && !o[0].move && !o[1].grab, 'a grab chord takes the first blow back'); }
{ const o = run([[{x: 1}]], 120); check(o[60].x === 1 && o[119].x === undefined, 'walking goes on until the friend is silent for 1.5 s'); }
{ // the real rules: the blow starts and hurts
  const g = C.newGame({area: 'yards'}); C.addPlayer(g, 'dez'); g.spawnT = 1e9; const q = new GuestInput(), p = g.players[1];
  q.take({move: 'front'}, 0); q.take({}, 0); let hit = false;
  for (let f = 0; f < 12; f++) { C.step(g, 1 / 60, [{}, q.read(f * 16)]); hit ||= p.state === 'attack' && p.move === 'front'; }
  check(hit, 'a front kick sent and released in one frame starts in the rules'); }
process.exit(bad ? 1 : 0);
