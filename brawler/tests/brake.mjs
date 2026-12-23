// the reversal brake: running right, the stick flips left: the speed goes through zero in ~0.11 s (not in one frame); no brake at the start; an attack cancels it at once.
import * as C from '../core.js';
globalThis.__BRAKE = true;
let bad = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) bad++; };
const mk = () => { const g = C.newGame(); g.spawnT = 1e9; const p = g.players[0]; p.x = 20; p.z = 2; return {g, p}; };
{ const {g, p} = mk(); for (let i = 0; i < 30; i++) C.step(g, 1 / 60, [{x: 1}]); const v0 = p.vx; let n = 0, zero = -1; for (; n < 30; n++) { C.step(g, 1 / 60, [{x: -1}]); if (zero < 0 && p.vx <= 0) zero = n; if (p.vx <= -v0 + 1e-6) break; }
  ok(v0 > 3, 'running right at ' + v0.toFixed(2) + ' m/s'); ok(n >= 5 && n <= 9, 'the reversal takes ' + (n + 1) + ' frames (' + ((n + 1) / 60).toFixed(2) + ' s), not one'); ok(p.vx < v0, 'the first frame already slows it (input to movement 1 frame)'); }
{ const {g, p} = mk(); C.step(g, 1 / 60, [{x: 1}]); ok(p.vx > 3, 'no brake at the start: full speed in the first frame (' + p.vx.toFixed(2) + ')'); }
{ const {g, p} = mk(); for (let i = 0; i < 30; i++) C.step(g, 1 / 60, [{x: 1}]); C.step(g, 1 / 60, [{x: -1}]); C.step(g, 1 / 60, [{x: -1, move: 'jab'}]); C.step(g, 1 / 60, [{x: -1}]); ok(p.state === 'attack' && Math.abs(p.vx) < 1.8, 'an attack takes over on the first frame (' + p.state + ')'); }
{ const {g, p} = mk(); for (let i = 0; i < 30; i++) C.step(g, 1 / 60, [{x: 1}]); for (let i = 0; i < 12; i++) C.step(g, 1 / 60, [{x: 0}]); ok(Math.abs(p.vx) < 0.01, 'letting go stops him at once as before'); }
console.log(bad ? 'FAILED' : 'brake ok'); process.exit(bad ? 1 : 0);
