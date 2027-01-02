// node hockey/tests/rules.test.mjs [games]      whole matches between bots, then every rule by itself. The jobs are shared out to workers at low priority
import assert from 'node:assert/strict';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { newMatch, step, TYPES, PENALTY, CLOCK, onIce } from '../rules.js';
import { measure } from './crowd.mjs';
import { beginners, clumsy } from './person.mjs';
const N = isMainThread ? +(process.argv[2] || 1000) : workerData.N, BLOCKS = 40, jobs = [], sums = [];
let said = []; const say = (t) => said.push(t);
const ok = (n, f) => jobs.push({ n, f });                // a rule: one job
const run = (m, inp = () => [], max = 60 * 1500, see) => { let n = 0; while (m.phase !== 'over' && n++ < max) { step(m, inp(m)); if (m.phase === 'break') m.t = 99; if (see) see(m); } return n; };
function check(m) {
  for (const s of m.s) { if (!Number.isFinite(s.x + s.z + s.vx + s.dir)) throw Error('NaN skater ' + s.st); if (Math.abs(s.x) > 24.01 || Math.abs(s.z) > 10.01) throw Error('skater out ' + s.x + ' ' + s.z); }
  const p = m.p; if (!Number.isFinite(p.x + p.z + p.y)) throw Error('NaN puck'); if (Math.abs(p.x) > 24.01 || Math.abs(p.z) > 10.01) throw Error('puck out');
}
ok('the same seed gives the same match', () => { const a = newMatch({ seed: 9 }), b = newMatch({ seed: 9 }); run(a); run(b); assert.deepEqual([a.score, a.tick, a.shots], [b.score, b.tick, b.shots]); });
/** whole matches, cut into blocks: every block is a job and gives back its sums, the sums are judged together */
const block = (b) => {
  const T = { goals: 0, shots: 0, saves: 0, fights: 0, pens: 0, ice: 0, checks: 0, so: 0, ot: 0, wins: [0, 0], max: 0 }; let maxT = 0;
  const lv = [0, 0, 0];
  for (let k = b; k < N; k += BLOCKS) {
    const r = (n) => (k * 7919 + n * 104729) % 81, line = (v) => [v % 3, ((v / 3) | 0) % 3, ((v / 9) | 0) % 3, ((v / 27) | 0) % 3]; let so = 0;
    const m = newMatch({ seed: k + 1, speed: 1 + (k % 5), level: k % 3, lineups: [line(r(1)), line(r(2))] }), n = run(m, undefined, undefined, (q) => { if (k % 20 === 0) check(q); if (q.so) so = 1; });
    assert.equal(m.phase, 'over', 'match ' + k + ' did not end: ' + n); assert.ok(m.score[0] !== m.score[1]); const g = m.score[0] + m.score[1]; lv[k % 3] += g;
    T.goals += g; T.shots += m.shots[0] + m.shots[1]; T.saves += m.saves[0] + m.saves[1]; T.fights += m.fights; T.pens += m.pens[0] + m.pens[1]; T.ice += m.icings; T.checks += m.checks[0] + m.checks[1]; T.so += so; T.ot += m.period === 4 ? 1 : 0; T.wins[m.winner]++; T.max = Math.max(T.max, ...m.score); maxT = Math.max(maxT, n);
  }
  return { T, lv, maxT };
};
for (let b = 0; b < BLOCKS; b++) jobs.push({ n: '', f: () => block(b) });
const judge = () => {
  const T = sums[0].T, lv = sums[0].lv; let maxT = 0; assert.equal(sums.length, BLOCKS); for (const q of sums) { maxT = Math.max(maxT, q.maxT); if (q === sums[0]) continue; for (const k in T) if (k === 'wins') q.T.wins.forEach((v, j) => { T.wins[j] += v; }); else if (k === 'max') T.max = Math.max(T.max, q.T.max); else T[k] += q.T[k]; q.lv.forEach((v, j) => { lv[j] += v; }); }
  assert.equal(T.wins[0] + T.wins[1], N);
  for (const k of ['goals', 'shots', 'saves', 'fights', 'pens', 'ice', 'checks']) T[k] = +(T[k] / N).toFixed(2); T.longestMin = +(maxT / 3600).toFixed(1); T.byLevel = lv.map((v) => +(v / N * 3).toFixed(1)); say('    ' + JSON.stringify(T));
  assert.ok(T.goals > 3 && T.goals < 12, 'goals a match ' + T.goals); assert.ok(T.max < 25); assert.ok(Math.abs(T.wins[0] / N - 0.5) < 0.1);
};
ok('a harder computer beats an easier one', () => { let w = 0; for (let k = 0; k < 80; k++) { const m = newMatch({ seed: 500 + k, levels: k % 2 ? [2, 0] : [0, 2] }); run(m); if (m.winner === (k % 2 ? 0 : 1)) w++; } say('    hard beats easy ' + w + ' of 80'); assert.ok(w > 60); });
ok('body types: thin is fastest and wins face-offs, heavy shoots hardest and is hardest to move', () => {
  const [t, d, v] = TYPES; assert.ok(t.max > d.max && d.max > v.max && t.face > d.face && d.face > v.face && v.shot > d.shot && d.shot > t.shot && v.mass > d.mass && d.mass > t.mass);
  let w = 0; for (let k = 0; k < 300; k++) { const m = newMatch({ seed: k, lineups: [[0, 0, 0, 0], [2, 2, 2, 2]] }); let f = null; while (!f) { step(m); f = m.ev.find((e) => e.k === 'faceoff'); } if (f.team === 0) w++; }
  say('    thin wins ' + w + ' of 300 face-offs against heavy'); assert.ok(w > 185);
});
const live = (o = {}) => {
  const m = newMatch({ seed: 3, seats: [{ team: 0 }, { team: 1 }], ...o }); while (m.phase !== 'play') step(m, []); m.p.own = -1; m.p.vx = m.p.vz = 0;
  for (const s of m.s) Object.assign(s, { x: (s.team ? 1 : -1) * (6 + s.role), z: 9 * (s.role & 1 ? 1 : -1), vx: 0, vz: 0, st: 'skate', cool: 0 }); return m;
};
const give = (m, i, x, z, dir = 0) => { const s = m.s[i]; s.x = x; s.z = z; s.dir = dir; Object.assign(m.p, { own: i, gk: -1, x: x + Math.cos(dir), z, from: -1 }); m.icing = null; m.seats[s.team].c = i; };
ok('holding the shot button makes the shot faster, a tap is only a fake', () => {
  const v = (n) => { const m = live(); give(m, 1, 0, 0); let e = null; for (let i = 0; i < 90 && !e; i++) { step(m, [{ x: 1, z: 0, b: i < n }]); e = m.ev.find((q) => q.k === 'shot' || q.k === 'fake'); } return e; };
  const a = v(3), b = v(20), c = v(58); assert.equal(a.k, 'fake'); assert.equal(b.k, 'shot'); assert.ok(c.v > b.v * 1.25);
});
ok('a full shot into the open corner is a goal, then a face-off in the middle', () => {
  const m = live(); give(m, 3, 9, 0); let g = null; for (let i = 0; i < 200 && !g; i++) { step(m, [{ x: 1, z: i > 20 ? -0.7 : 0, b: i < 40 }, { x: 0, z: 1 }]); g = m.ev.find((e) => e.k === 'goal'); }
  assert.ok(g && g.team === 0); assert.deepEqual(m.score, [1, 0]); for (let i = 0; i < 260; i++) step(m, []); assert.equal(m.phase, 'setup'); assert.equal(m.spot, 0);
});
ok('up and down also move the goalkeeper', () => { const m = live(), z = m.g[0].z; for (let i = 0; i < 12; i++) step(m, [{ x: 0, z: -1 }]); assert.ok(m.g[0].z < z - 0.6); });
ok('a heavy check knocks a thin player down; a thin one only starts a tussle with a heavy', () => {
  const f = (lu) => { const m = live({ lineups: lu }); give(m, 5, 3, 0, Math.PI); Object.assign(m.s[1], { x: 0.4, z: 0, vx: 5 }); m.seats[0].c = 1; let r = 'none'; for (let k = 0; k < 40 && r === 'none'; k++) { step(m, [{ x: 1, z: 0, a: k > 2 }]); if (m.ev.some((e) => e.k === 'down' && e.i === 5)) r = 'down'; else if (m.ev.some((e) => e.k === 'battle')) r = 'battle'; } return r; };
  assert.equal(f([[2, 2, 2, 2], [0, 0, 0, 0]]), 'down'); assert.equal(f([[0, 0, 0, 0], [2, 2, 2, 2]]), 'battle');
});
const fight = (pa, pb) => {
  const m = live(), log = []; give(m, 5, 0, 0, Math.PI); m.s[1].x = -1.6; m.s[1].z = 0; m.seats[0].c = 1;
  for (let i = 0; i < 900 && !log.includes('penalty') && !log.includes('won'); i++) { const on = m.battle || m.brawl; step(m, [{ x: on ? 0 : 1, z: 0, a: on && pa && i % pa < pa / 2 }, { x: 0, z: 0, a: on && pb && i % pb < pb / 2 }]); log.push(...m.ev.map((e) => e.k)); } return [m, log];
};
ok('puck battle: pressing faster wins the puck', () => { const [m, l] = fight(6, 0); assert.ok(l.includes('battle') && l.includes('won'), l.join()); assert.equal(m.p.own, 1); });
ok('a long battle becomes a pile-up; one player goes to the box, his side is short, and he comes back', () => {
  const [m, l] = fight(8, 8); assert.ok(l.includes('brawl') && l.includes('penalty'), l.join()); const out = m.s.find((s) => s.st === 'box'); assert.ok(out); assert.equal(m.s.filter((s) => s.team === out.team && onIce(s)).length, 3);
  let t = 0; while (out.box > 0 && t++ < 60 * 200 && m.phase !== 'over') step(m, []); assert.equal(out.box, 0); assert.ok(t > (PENALTY / CLOCK) * 60 - 5);
});
ok('icing: from behind the middle over the goal line, first touched by the other side; not when short of players', () => {
  const f = (short, x) => {
    const m = live(), l = []; if (short) { m.s[0].st = 'box'; m.s[0].box = 999; } give(m, 1, x, 7); for (const s of m.s) if (s.team) { s.x = 12; s.z = -8; }
    for (let i = 0; i < 500 && !l.some((e) => e.why || (e.k === 'take' && e.i > 3)); i++) { step(m, [{ x: 1, z: 0, b: i < 40 }]); if (i === 41 && m.p.own < 0) { m.p.vx = 20; m.p.vz = 0; } l.push(...m.ev); } return [m, l];
  };
  const aimOff = (m) => m.next === 1 || m.next === 2;
  let [m, l] = f(false, -6); assert.equal((l.find((e) => e.k === 'whistle') || {}).why, 'icing', l.map((e) => e.k).join()); assert.ok(aimOff(m)); [m, l] = f(false, 3); assert.ok(!l.some((e) => e.why === 'icing')); [m, l] = f(true, -6); assert.ok(!l.some((e) => e.why === 'icing'));
});
ok('three quick presses of the shot button without the puck pull the team back to the goal', () => { const m = live(); give(m, 5, 5, 0, Math.PI); let g = 0; for (let i = 0; i < 40; i++) { step(m, [{ x: 0, z: 0, b: i % 8 < 4 }]); if (m.ev.some((e) => e.k === 'gather')) g++; } assert.ok(g >= 1 && m.gather[0] > 0); });
ok('a tie goes to penalty shots, then overtime without goalkeepers', () => {
  let so = 0, ot = 0, k = 0; for (; k < 60; k++) { const m = newMatch({ seed: 900 + k, tie: 2, level: k % 3 }); m.clock = 1; run(m, undefined, undefined, (q) => { if (q.so) so |= 1; if (q.sudden) { ot |= 1; assert.ok(q.noGoalie); } check(q); }); assert.equal(m.phase, 'over'); assert.ok(m.score[0] !== m.score[1]); } assert.ok(so, 'no shoot-out'); assert.ok(ot, 'no overtime');
});
ok('one-timer: hold the shot button while our pass is on its way and he hits it first time; a wrist shot is under half a hold, a slap shot over it', () => {
  const m = live(); give(m, 1, 6, -5); const r = m.s[2]; r.x = 9; r.z = 4; for (const s of m.s) if (s.team) { s.x = -15; s.z = s.role * 2 - 3; } const l = []; for (let i = 0; i < 70; i++) { step(m, [{ x: 0.3, z: 0.95, a: i < 2, b: i > 6 }]); l.push(...m.ev); }
  const e = l.find((q) => q.k === 'shot'); assert.ok(e && e.one && e.slap && e.i === 2, l.map((q) => q.k).join());
  for (const [n, slap] of [[16, false], [40, true]]) { const q = live(); give(q, 1, 6, 0); for (const s of q.s) if (s.team) s.x = -15; let g = null; for (let i = 0; i < n + 4; i++) { step(q, [{ x: 1, z: 0, b: i < n }]); g = g || q.ev.find((v) => v.k === 'shot'); } assert.equal(g.slap, slap); }
});
ok('a beginner on easy scores in the first period and is not flattened', () => { const r = beginners(40, 0, false), a = r.filter((v) => v[0] > 0).length, b = r.filter((v) => v[1] < 3).length; say('    scored ' + a + ' of 40, at most 2 against ' + b + ' of 40'); assert.ok(a >= 28 && b >= 32); });
ok('normal is a step, not a cliff: a beginner is overrun but loses the period by about two; nobody gets a hand in an even match or on hard', () => {
  const r = beginners(40, 1, false), av = (i) => r.reduce((q, v) => q + v[i], 0) / 40; say('    beginner on normal ' + av(0).toFixed(2) + ' - ' + av(1).toFixed(2)); assert.ok(av(1) < 3.6 && av(1) - av(0) < 3); const m = live(); m.opt.levels = [1, 1]; for (let i = 0; i < 30; i++) step(m, [{}]); assert.deepEqual(m.help, [0, 0]); m.opt.levels = [2, 2]; m.score = [0, 6]; m.shots = [0, 30]; step(m, [{}]); assert.deepEqual(m.help, [0, 0]);
});
ok('penalty shots: on easy a beginner scores some of them and the computer misses most', () => {
  const g = [0, 0], n = [0, 0]; for (let k = 1; k <= 30; k++) { const m = newMatch({ seed: 700 + k, level: 0, tie: 2, seats: [{ team: 0 }] }), h = clumsy(k); m.clock = 0.1; let q = 0; while (m.phase !== 'over' && !m.sudden && q++ < 60000) { step(m, h(m)); for (const e of m.ev) if (e.k === 'shotover') { n[e.team]++; g[e.team] += e.res === 'goal'; } } } say('    beginner ' + g[0] + ' of ' + n[0] + ', computer ' + g[1] + ' of ' + n[1]); assert.ok(g[0] / n[0] > 0.22 && g[1] / n[1] < 0.35);
});
ok('nobody crowds: one skater runs at the puck, the others hold their lanes', () => { const r = measure(6, false); say('    ' + JSON.stringify(r)); assert.ok(r.fiveOrMore < 0.02 && r.nearestMate > 5.6 && r.jamAtGoal < 0.01); });
ok('without the puck a tap far from rivals is a burst: faster, costs wind, three in a row and he is out of breath; with the puck there is none', () => {
  const go = (tap) => { const m = live(); give(m, 5, 18, 8); m.s[5].safe = 99; const s = m.s[1]; Object.assign(s, { x: -18, z: 0 }); for (const o of m.s) if (o.team) o.box = 0; m.seats[0].c = 1; let n = 0, puff = 0; const x0 = s.x; for (let i = 0; i < 50; i++) { step(m, [{ x: 1, z: 0, a: tap && i % 12 === 4 }]); n += m.ev.filter((e) => e.k === 'burst' && e.i === 1).length; puff += m.ev.filter((e) => e.k === 'puff').length; } return { way: s.x - x0, n, puff, wind: s.wind }; };
  const a = go(false), b = go(true); assert.equal(a.n, 0); assert.ok(b.n >= 2 && b.n <= 3, 'bursts ' + b.n); assert.ok(b.puff > 0 && b.wind < 0.5); assert.ok(b.way > a.way * 1.1, `${b.way} against ${a.way}`);
  const m = live(); give(m, 1, -10, 0); for (let i = 0; i < 20; i++) { step(m, [{ x: 1, z: 0, a: i === 5 }]); assert.ok(!m.ev.some((e) => e.k === 'burst' && e.i === 1)); }
});
ok('held without the puck the second button defends: between puck and goal, and the puck gets poked loose now and then', () => {
  let hits = 0, tries = 0; for (let k = 0; k < 12; k++) { const m = live({ seed: 40 + k }); give(m, 5, -4, 0, Math.PI); Object.assign(m.s[1], { x: -9, z: 5 }); m.seats[0].c = 1; let good = 0, n = 0; for (let i = 0; i < 150 && m.phase === 'play' && m.p.own === 5 && !m.battle; i++) { step(m, [{ x: 0, z: 0, b: true }, { x: 0, z: 0 }]); const c = m.s[m.seats[0].c]; if (i > 50) { n++; if (c.x < m.p.x) good++; } for (const e of m.ev) if (e.k === 'poke') { tries++; if (e.hit) hits++; } } assert.ok(!n || good / n > 0.8, `between ${good} of ${n}`); }
  say(`    ${hits} of ${tries} pokes free the puck`); assert.ok(hits >= 6 && hits < tries);
});
ok('two people on one side never steer the same skater', () => {
  const m = newMatch({ seed: 4, seats: [{ team: 0 }, { team: 0 }, { team: 1 }, { team: 1 }] });
  for (let i = 0; i < 60 * 90; i++) { step(m, [0, 1, 2, 3].map((k) => ({ x: Math.sin(i / 40 + k), z: Math.cos(i / 53 + k * 2), a: (i + k * 9) % 31 < 5, b: (i + k * 5) % 47 < 20 }))); if (m.phase === 'play') { assert.notEqual(m.seats[0].c, m.seats[1].c); assert.notEqual(m.seats[2].c, m.seats[3].c); } check(m); }
});
if (!isMainThread) parentPort.on('message', (i) => { said = []; try { const v = jobs[i].f(); parentPort.postMessage({ i, said, v: v || null }); } catch (e) { parentPort.postMessage({ i, said, bad: e.stack || String(e) }); } });
else {
  try { os.setPriority(10); } catch { /* not allowed here: then at normal priority */ }
  const n = Math.max(1, Math.min(12, Math.floor(os.cpus().length / 3))), res = []; let next = 0, left = jobs.length;
  await new Promise((done, fail) => { for (let k = 0; k < n; k++) { const w = new Worker(new URL(import.meta.url), { workerData: { N } }), give = () => { if (next < jobs.length) w.postMessage(next++); else w.terminate(); }; w.on('error', fail); w.on('message', (m) => { res[m.i] = m; give(); if (!--left) done(); }); give(); } });
  let bad = 0; const line = (name, m) => { for (const t of m.said) console.log(t); if (m.bad) { bad++; console.log('RED ' + name + '\n' + m.bad); } else console.log('ok  ' + name); };
  res.forEach((m, i) => { if (jobs[i].n) line(jobs[i].n, m); else if (m.bad) line('bot matches', m); else sums.push(m.v); });
  const last = { said: [] }; said = last.said; try { judge(); } catch (e) { last.bad = e.stack; } line(N + ' bot matches end with sane scores', last);
  console.log(bad ? bad + ' RED' : jobs.length - BLOCKS + 1 + ' tests passed'); process.exit(bad ? 1 : 0);
}
