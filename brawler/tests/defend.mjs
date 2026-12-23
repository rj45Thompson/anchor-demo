// The defensive special: the chord while blocking costs health, makes you untouchable for ~0.4 s, and throws everybody around you back.   node brawler/tests/defend.mjs
import * as C from '../core.js';
const DT = 1 / 60; let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const g = C.newGame({seed: 41}); g.spawnT = 1e9; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.x += 50; }); const p = g.players[0]; p.hp = 5000; for (let i = 0; i < 40; i++) C.step(g, DT, [{}]);
const a = C.spawnForTest(g, 'baker', p.x + 0.9, p.z), b = C.spawnForTest(g, 'baker', p.x - 0.9, p.z + 0.2); for (const f of [a, b]) { f.hp = 1e5; Object.assign(f, {state: 'idle'}); f.goal = null; }
const d0 = [Math.abs(a.x - p.x), Math.abs(b.x - p.x)], hp0 = p.hp; let hurt = false;
C.step(g, DT, [{block: true}]);   // up and holding the guard
C.step(g, DT, [{block: true, special: true, cancel: true}]); const paid = hp0 - p.hp;
let sawBurst = false; for (let t = 0; t < 0.6; t += DT) { C.step(g, DT, [{block: true}]); sawBurst ||= p.state === 'attack' && p.move === 'burst'; }
const d1 = [Math.abs(a.x - p.x), Math.abs(b.x - p.x)];
check(sawBurst, 'special while blocking starts the burst, not the whirlwind');
check(paid >= 13 && paid <= 16, `it costs 14 health (${paid.toFixed(0)})`);
check(d1[0] > d0[0] + 0.8 && d1[1] > d0[1] + 0.8, `both Butchers are thrown back (${d0.map((x) => x.toFixed(1))} -> ${d1.map((x) => x.toFixed(1))} m)`);
const g2 = C.newGame({seed: 42}); g2.spawnT = 1e9; g2.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.x += 50; }); const q = g2.players[0]; q.hp = 5000; for (let i = 0; i < 40; i++) C.step(g2, DT, [{}]);
C.step(g2, DT, [{special: true}]); let spin = false; for (let t = 0; t < 0.4; t += DT) { C.step(g2, DT, [{}]); spin ||= q.state === 'attack' && q.move !== 'burst'; }
check(spin, 'without the guard up the special is the ordinary one');
console.log(bad ? `FAIL ${bad}` : 'ok   defensive special'); process.exit(bad ? 1 : 0);
