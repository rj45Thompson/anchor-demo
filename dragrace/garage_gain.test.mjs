// node dragrace/garage_gain.test.mjs   garage_gain.js (what the garage and the slip say each upgrade does) against the sim itself: every figure within 0.011 s
import { gainTable } from './garage_gain.mjs';
import { GAIN } from './garage_gain.js';
const T = gainTable(), TOL = 0.011; let bad = 0, n = 0;
const chk = (name, a, b) => { n++; const d = Math.abs(a - b); if (!(d <= TOL)) { bad++; console.log('FAIL ' + name + ': file ' + a + ', sim ' + b); } };
for (const car of Object.keys(T)) {
  if (!GAIN[car]) { bad++; console.log('FAIL no ' + car + ' in garage_gain.js'); continue; }
  chk(car + ' stock 60 ft', GAIN[car].stock.s60, T[car].stock.s60); chk(car + ' stock quarter', GAIN[car].stock.q, T[car].stock.q);
  for (const k of Object.keys(T[car])) if (k !== 'stock') T[car][k].forEach((lv, i) => { chk(car + ' ' + k + ' ' + (i + 1) + ' 60 ft', GAIN[car][k][i][0], lv[0]); chk(car + ' ' + k + ' ' + (i + 1) + ' quarter', GAIN[car][k][i][1], lv[1]); });
}
console.log(bad ? bad + ' of ' + n + ' figures off: run node dragrace/garage_gain.mjs --write' : 'ok: ' + n + ' figures match the sim');
process.exit(bad ? 1 : 0);
