// Hoops, Skee Ball, Whack a Mole: the end of a game and starting the next (review 107, 108, 165), on the shipped machines. node arcade/tests/machines-end.mjs
import { spawnSync } from 'node:child_process';
if (!process.argv[2]) { let bad = 0; for (const a of [['buzzer', '60'], ['buzzer', '60', 'control'], ['keys', 'hoops'], ['keys', 'skee'], ['whack'], ['whack', 'control'], ['tie', 'hoops'], ['tie', 'skee'], ['tie', 'whack']]) { const r = spawnSync(process.execPath, [import.meta.filename, ...a], { encoding: 'utf8' }); for (const l of r.stdout.split('\n')) if (/^\s*(FAIL|PASS|ok)/.test(l)) console.log(a.join(' ') + ': ' + l.trim()); if (/^\s*FAIL/m.test(r.stdout) || r.status || !/PASS|ok/.test(r.stdout)) { bad++; if (r.status) console.log(r.stderr.slice(-500)); } } console.log(bad ? bad + ' FAILED' : 'machines-end ok'); process.exit(bad ? 1 : 0); }
const { start, run, $, store, pointer, key } = await import('./hall-kit.mjs'); const what = process.argv[2]; process.argv.splice(2, 1);
if (what === 'buzzer') {
const H = +(process.argv[2] || 60), LAST = process.argv[3] !== 'control';
const g = await start('hoops'); run(0.1, H);
const flick = () => { pointer('pointerdown', 640, 600); pointer('pointermove', 640, 600 - 0.73 * 360); pointer('pointerup', 640, 600 - 0.73 * 360); };
let t = 0, atEnd = null, shots = 0; const L = []; let prev = '';
for (let i = 0; i < 60 * 50; i++) { const left = +$('#time').textContent || 45; if (i % 54 === 0 && atEnd === null && (LAST || i / 60 < 41)) { flick(); shots++; } run(1 / 60, H);
  const s = $('#say').textContent; if (s !== prev) { L.push([(i / 60).toFixed(1) + 's', s, 'score ' + g.score]); prev = s; }
  if (atEnd === null && $('#time').textContent === 0) { atEnd = {score: g.score, line: s, saved: +store.get('arcade.best.hoops')}; } }
console.log('at the buzzer:', JSON.stringify(atEnd)); console.log('after:', L.slice(-3).map((x) => x.join(' | ')).join('  ->  '));
const hud = $('#score').textContent, saved = +store.get('arcade.best.hoops'), shown = $('#say').classList.contains('on'), txt = $('#say').textContent;
console.log((hud === saved ? 'ok   ' : 'FAIL ') + `SCORE plate ${hud}, saved best ${saved} (should be the same)`);
console.log((/BEST|POINTS/.test(txt) && shown ? 'ok   ' : 'FAIL ') + `result line on screen: ${JSON.stringify(txt)}, visible ${shown} (should stay: NEW BEST / POINTS)`);
}
if (what === 'keys') {
const name = process.argv[2]; const g = await start(name); run(0.1);
const over = () => !$('#go').hidden; const throwIt = () => { key('keydown', 'Space'); run(name === 'hoops' ? 1.22 : 0.95); key('keyup', 'Space'); };
for (let i = 0; i < 60 && !over(); i++) { throwIt(); run(name === 'hoops' ? 0.4 : 3.2); } run(3);
console.log(name, 'game over, AGAIN on screen:', over(), 'score', g.score);
for (const c of ['Space', 'Enter', 'KeyE', 'KeyR', 'NumpadEnter']) { key('keydown', c); run(0.2); key('keyup', c); } $('#go').fire('click');   // Enter on the focused button makes a click
run(1); console.log((over() ? 'FAIL' : 'ok  ') + ` after Space, Enter, E, R and Enter-on-the-button (a click): AGAIN still waiting = ${over()} (should have restarted)`);
$('#go').fire('pointerdown'); run(0.2); console.log((over() ? 'FAIL' : 'ok  ') + ` control, a mouse press on AGAIN: restarted = ${!over()}`);
}
if (what === 'whack') {
const early = process.argv[2] !== 'control';
const g = await start('whack'); key('keydown', 'Space'); run(40.2); console.log('state after 40 s:', g.state, '| line:', $('#say').textContent);
console.log((/NEW BEST: 0/.test($('#say').textContent) ? 'FAIL ' : 'ok   ') + 'first game with nothing hit says: ' + $('#say').textContent);
run(early ? 0.5 : 2); key('keydown', 'Space'); let covered = 0, n = 0; run(39, 60, () => { n++; if (g.state === 'play' && !$('#go').hidden) covered++; });
console.log((covered ? 'FAIL ' : 'ok   ') + `pressed Space ${early ? 0.5 : 2} s after time-up: AGAIN button on screen for ${(covered / 60).toFixed(1)} s of the ${(n / 60).toFixed(0)} s played (should be 0)`);
}
if (what === 'tie') {   // the same score as the record is not a new record: a game with nothing hit, record 0
  const name = process.argv[2], g = await start(name); run(0.1); if (name === 'whack') { key('keydown', 'Space'); run(43); } else if (name === 'hoops') { key('keydown', 'Space'); run(.05); key('keyup', 'Space'); run(52); } else for (let i = 0; i < 9; i++) { key('keydown', 'Space'); run(.05); key('keyup', 'Space'); run(6); }
  const t = $('#say').textContent; console.log(`${g.score === 0 && /BEST: 0|\(best 0\)|best/.test(t) && !/NEW/.test(t) ? 'ok  ' : 'FAIL'} ${name}: score ${g.score}, record 0, the line says ${JSON.stringify(t)}`); }
process.exit(0);
