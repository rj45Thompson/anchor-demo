// TEAM VERSUS online: the room host starts a match with {t:'vs'}; the Room runs the same sim.js (CPUs included), so two rooms given the same
// setup and the same seed play the same match. Drives the real Room class (worker.js) with stand-in sockets, like room_mods.test.mjs.
import {Room} from './worker.js';
import {ROSTER} from '../sim.js';
export let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL room versus:', m); } };
const sock = () => ({sent: [], closed: null, send(x) { this.sent.push(JSON.parse(x)); }, close(code, why) { this.closed = why; }});
const room = () => { const r = new Room({}, {}); r.start = () => {}; return r; };
const realRandom = Math.random, seeded = (k) => { let s = k >>> 0; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const cfg = {t: 'vs', cpus: [{ch: 3, team: 0}, {ch: 5, team: 1}, {ch: 7, team: 1}], stocks: 2, ff: false, tl: 0, stage: 'knight'};

{ const r = room(), a = sock(), b = sock();
  r.onMsg(a, {t: 'hello', ch: 0, create: true}, 'VSAB'); r.onMsg(b, {t: 'hello', ch: 1}, 'VSAB');
  r.onMsg(b, cfg, 'VSAB'); ok(!r.S.vs, 'only the room host (its first player) can start a match');
  r.onMsg(a, {t: 'vs', stocks: 2, cpus: []}, 'VSAB'); ok(r.S.vs && r.S.heroes.length === 2 && r.S.heroes[0].team === 0 && r.S.heroes[1].team === 1, 'host starts: the two humans are split RED / BLUE');
  r.onMsg(a, {t: 'vs', stocks: 2, cpus: [{ch: 3, team: 0}, {ch: 5, team: 1}], teams: {[r.S.heroes[1].id]: 0}}, 'VSAB');
  ok(r.S.heroes.length === 4 && r.S.heroes.filter(h => h.cpu).length === 2 && r.S.heroes[1].team === 0, 'a restart with CPU fill and a team swap applies; the CPUs are in the sim');
  r.onMsg(a, {t: 'vs', stocks: 2, cpus: [{ch: 3, team: 1}, {ch: 5, team: 1}, {ch: 6, team: 1}, {ch: 7, team: 1}, {ch: 8, team: 1}, {ch: 9, team: 1}, {ch: 10, team: 1}]}, 'VSAB');
  ok(a.sent.some((m) => m.t === 'vserr'), 'a setup over 8 players is refused with a reason (vserr)');
  r.onMsg(a, {t: 'vs', cpus: [{ch: 999, team: 1}]}, 'VSAB'); ok(a.sent.filter((m) => m.t === 'vserr').length === 2, 'a CPU with a bad hero is refused');
  const c = sock(); r.onMsg(c, {t: 'hello', ch: 2}, 'VSAB'); ok(c.sent[0].t === 'full', 'no one joins a running versus match');
  r.onMsg(a, {t: 'vs', stocks: 3, cpus: [{ch: 3, team: 1}]}, 'VSAB'); for (let i = 0; i < 120; i++) r.tick && 0;
  r.S.heroes[0].stocks = 0; r.S.heroes[0].out = true; r.S.heroes[1].out = true; r.S.heroes[1].stocks = 0;
  const {step} = await import('../sim.js'); step(r.S, 1 / 60, {}); ok(r.S.phase === 'end' && r.S.vs.winner === 1, 'a team with no stocks left loses');
  r.onMsg(a, {t: 'again'}, 'VSAB'); ok(!r.S.vs && r.S.phase === 'select' && r.S.heroes.every((h) => !h.cpu), 'again: back to the boss select, the CPUs gone');
  r.onClose(a); r.onClose(b); }
// same setup, same seed: the same match (the room ticks the CPUs and steps the sim exactly as a browser does)
function played(seed) { seeded(seed); const r = room(), a = sock(); r.onMsg(a, {t: 'hello', ch: 0, create: true}, 'VSCD'); r.onMsg(a, cfg, 'VSCD');
  r.acc = 0; r.sendT = 0; let n = 0; const S = r.S; const origNow = Date.now; let t = 1e6; Date.now = () => t; r.last = t;
  for (let i = 0; i < 60 * 40 && S.phase === 'play'; i++) { t += 1000 / 60; r.tick(); n++; }
  Date.now = origNow; Math.random = realRandom; const snap = JSON.stringify(a.sent.filter((m) => m.t === 'snap').slice(-1).map((m) => m.s.vs)); r.onClose(a); return {n, snap, ko: JSON.stringify(S.vs.ko), t: S.vs.t}; }
{ const A = played(5), B = played(5), C = played(6); ok(A.t > 5 && A.snap === B.snap && A.ko === B.ko, 'two rooms with the same setup and seed play the same match (' + A.t.toFixed(1) + ' s)'); ok(A.ko !== C.ko || A.snap !== C.snap, 'a different seed plays differently'); }
if (!fails) console.log('PASS room versus: host-only start, CPU fill, team swap, refusals, no late joiners, again, deterministic room sim');
if (fails) process.exitCode = 1;
