// The state machine on a stub actor: stride matching (cycles per second = speed / stride), the blend weight between walk and run, jump arc mapping, landing recovery. node anim/state.test.mjs
import {readFileSync} from 'node:fs';
import {Machine} from './state.js';
const G = JSON.parse(readFileSync(new URL('./graphs/fighter.json', import.meta.url)));
let bad = 0; const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const dur = {walk: 1.2667, run: 0.8, guard: 4, jump: 2, retreat: 0.8667, block_high: 1.25};
function stub() { const a = {tracks: [], play(name, o = {}) { const k = {clip: {name, duration: dur[name]}, t: o.from ?? 0, speed: o.speed ?? 1, fade: o.fade ?? 0.15, age: 0}; if (!a.tracks.length) k.fade = 0; a.tracks.push(k); return k; }}; return a; }
function run(m, secs, inp) { for (let t = 0; t < secs; t += 1 / 60) { m.update(1 / 60, inp); for (const k of m.a.tracks) k.age += 1 / 60; } }
for (const v of [1.109, 2.2, 3.225]) {
  const a = stub(), m = new Machine(a, G); run(m, 1, {mode: 'walk', speed: v, t: 0}); const p0 = m.phase; run(m, 0.5, {mode: 'walk', speed: v, t: 0});
  const cyc = (((m.phase - p0) + 1) % 1) * 2, w = (v - 1.109) / (3.225 - 1.109), stride = (1 - w) * 1.109 * 1.2667 + w * 3.225 * 0.8;
  const sk = G.states.loco.strideScale || 1; check(Math.abs(cyc - v / (stride * sk)) < 0.06, `at ${v} m/s the feet make ${cyc.toFixed(2)} cycles a second (want ${(v / (stride * sk)).toFixed(2)})`);
}
{ const a = stub(), m = new Machine(a, G); run(m, 1, {mode: 'walk', speed: 2.2, t: 0});
  const names = a.tracks.map((k) => k.clip.name); check(names.includes('walk') && names.includes('run'), `between walk and run both captures are playing (${names})`); }
{ const a = stub(), m = new Machine(a, G); run(m, 0.2, {mode: 'jump', speed: 0, t: 0, flight: 0.74}); const t0 = m.base.t; run(m, 0.37, {mode: 'jump', speed: 0, t: 0.37, flight: 0.74});
  check(Math.abs(t0 - 0.68) < 0.05 && Math.abs(m.base.t - 1.04) < 0.05, `the jump clip runs from push-off ${t0.toFixed(2)} to the top ${m.base.t.toFixed(2)} at half flight`);
  run(m, 0.05, {mode: 'idle', speed: 0, t: 0}); check(m.state === 'land', 'touching down starts the landing recovery'); run(m, 0.3, {mode: 'idle', speed: 0, t: 0}); check(m.state === 'idle', 'and it ends after a quarter second'); }
process.exit(bad ? 1 : 0);
