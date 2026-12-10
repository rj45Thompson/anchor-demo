// What one sim tick costs (PERF_WASM_WEBGPU.md): a fight against the Champion with 3 CPU heroes (Storm + 2 more, fixed picks),
// every hero and the boss kept at full HP so the fight keeps going, 6 s warm-up, then 3600 ticks (60 s of fight at 60 Hz) timed one by one.
// step() + cpuInput() per hero + snapshot() (main.js calls snapshot once per drawn frame), each timed on its own.
//   node void-titan/polish/tools/sim_bench.mjs
import {ROSTER, newState, addHero, pickBoss, step, cpuInput, snapshot} from '../../sim.js';
const DT = 1 / 60, picks = ['Storm', 'Frost', 'Aegis'].map(n => ROSTER.findIndex(r => r.n === n));
if (picks.includes(-1)) throw new Error('a picked hero is not in ROSTER: ' + picks);
const S = newState();for (const ch of picks) addHero(S, {ch, cpu: true});
if (!pickBoss(S, 'champion')) throw new Error('pickBoss champion failed');
const immortal = () => {for (const h of S.heroes) {h.hp = h.maxHp = 99999;h.inv = 999;h.down = false}S.boss.hp = S.boss.max};
const tick = () => {const inp = {};for (const h of S.heroes) inp[h.id] = cpuInput(S, h, DT);step(S, DT, inp);S.fx.length = 0};
for (let i = 0; i < 360; i++) {immortal();tick()}
const tStep = [], tSnap = [], {performance} = globalThis;
for (let i = 0; i < 3600; i++) {immortal();const a = performance.now();tick();const b = performance.now();snapshot(S);tSnap.push(performance.now() - b);tStep.push(b - a)}
if (S.phase !== 'play') throw new Error('the fight ended during the bench: ' + S.phase);
const q = (v, p) => {v = v.slice().sort((x, y) => x - y);return v[Math.min(v.length - 1, Math.floor(v.length * p))]};
const mean = v => v.reduce((s, x) => s + x, 0) / v.length;
console.log(JSON.stringify({ticks: tStep.length, heroes: S.heroes.length, projs: S.projs.length, zones: S.zones.length,
 step_ms: {mean: +mean(tStep).toFixed(4), med: +q(tStep, .5).toFixed(4), p90: +q(tStep, .9).toFixed(4), p99: +q(tStep, .99).toFixed(4)},
 snapshot_ms: {mean: +mean(tSnap).toFixed(4), med: +q(tSnap, .5).toFixed(4), p90: +q(tSnap, .9).toFixed(4)}}));
