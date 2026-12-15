// The lobby client's pure rules: stick-scaled walk speed, the phone camera pull, the day's fastest-kill board, the mod of the day.
import {walkSpeed, camPull} from '../arcade/lobby.js';
import {recordKill, fastestToday, modOfDay, FAST_KEY} from './records.js';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
ok(Math.abs(walkSpeed(0.3) - 0.3 * walkSpeed(1)) < 1e-9, 'a 30% stick walks at 30% speed');
ok(walkSpeed(1) === walkSpeed(2) && walkSpeed(-1) === 0, 'speed is clamped to the full push');
ok(camPull(1280, 720) === 1, 'a desktop frame keeps the camera where it was');
ok(camPull(800, 400) > 1.3 && camPull(800, 400) <= 1.45, 'the 800x400 phone pulls back: ' + camPull(800, 400));
const mem = () => { const m = {}; return {getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }}; };
const st = mem(), d = new Date(2026, 11, 10);
ok(fastestToday(st, d).length === 0, 'no kills yet');
recordKill(st, 'A', 90, d); recordKill(st, 'B', 60.04, d); recordKill(st, 'C', 120, d); recordKill(st, 'D', 75, d);
const rows = fastestToday(st, d); ok(rows.length === 3 && rows[0].boss === 'B' && rows[0].s === 60 && rows[1].boss === 'D' && rows[2].boss === 'A', 'top 3 fastest, sorted: ' + JSON.stringify(rows));
ok(fastestToday(st, new Date(2026, 11, 11)).length === 0, 'tomorrow starts an empty board');
const bad = mem(); bad.setItem(FAST_KEY, '{nope'); ok(fastestToday(bad, d).length === 0 && recordKill(bad, 'X', 5, d).length === 1, 'a corrupt record starts over');
ok(modOfDay(d).name && modOfDay(d).name === modOfDay(new Date(2026, 11, 10, 23)).name, 'one mod all day');
console.log(fails ? fails + ' FAILED' : 'lobby client PASS');
