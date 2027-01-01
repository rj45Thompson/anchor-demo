// The first street: three kinds, three different answers, each met alone first. Four players who only know ONE answer meet each kind; the right answer has to be the best for its kind.
import * as C from './core.js';
let bad = 0; const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const DT = 1 / 60, foeOf = (g) => g.fighters.find((f) => f.team === 1 && f.state !== 'ko');
const ORDER = ['pigeon', 'presser', 'baker'], ANSWER = {pigeon: 'block', presser: 'grab', baker: 'dodge'};
// 1. who comes, and that each is alone
for (const seed of [1, 2, 3, 77, 912]) {
  const g = C.newGame({seed}), p = g.players[0], seen = []; let most = 0;
  for (let t = 0; t < 60 * 200 && seen.length < 3; t++) {
    p.hp = 120; p.inv = 0; const f = foeOf(g); most = Math.max(most, g.fighters.filter((o) => o.team === 1 && o.state !== 'ko').length);
    if (f && !seen.some((s) => s.id === f.id)) seen.push({id: f.id, kind: f.kind, way: f.way});
    if (f && Math.abs(f.x - p.x) < 1.6 && t % 30 === 0) C.damage(g, f, 20, -f.face, 2, true, p);
    C.step(g, DT, [{}]);
  }
  check(seen.map((s) => s.kind).join() === ORDER.join() && seen.every((s) => s.way === ANSWER[s.kind]), `seed ${seed}: rat, enforcer, butcher, each with his own way (${seen.map((s) => s.kind + ':' + s.way)})`);
  check(most === 1, `seed ${seed}: never two at once while they are learnt`);
}
// 2. the four one-answer players. All of them hit when the foe is open (reeling, or after his blow); they differ in what they do otherwise.
function duel(kind, plan, seed) {
  const g = C.newGame({seed}), p = g.players[0]; g.objects = []; g.spawned = ORDER.indexOf(kind); g.spawnT = 0; p.x = 20; p.z = 2.1;
  let lost = 0, hp = p.hp, t = 0, at = 0, side = 0;
  for (; t < 60 * 60; t++) {
    const f = foeOf(g); if (!f && t > 60) break;
    let i = {}; if (!f || f.state !== 'attack') side = 0;
    if (f) {
      const dx = f.x - p.x, dz = f.z - p.z, near = Math.abs(dx) < 1.22 && Math.abs(dz) < 0.6, dir = Math.sign(dx) || 1, m = f.state === 'attack' ? C.moveFor(f) : null;
      const coming = m && f.t > 0.22 && f.t < m.b, open = f.stagger > 0 || (m && f.t >= m.b), tap = t - at >= 14, go = {x: Math.abs(dx) > 1.08 ? dir : 0, z: Math.abs(dz) > 0.3 ? Math.sign(dz) : 0};
      const hit = () => { if (near && tap) { at = t; return {x: dir * 0.2, punch: true}; } return near ? {} : go; };
      if (plan === 'mash') i = hit();
      else if (plan === 'block') i = coming ? {block: true} : open ? hit() : m ? {} : near ? {} : go;
      else if (plan === 'dodge') i = coming && Math.abs(dz) < 1.1 ? {z: side ||= p.z > 2.9 ? -1 : p.z < 1.3 ? 1 : -Math.sign(dz) || 1} : open ? hit() : m ? {} : near ? {} : go;
      else if (plan === 'grab') i = p.held != null ? (tap ? (at = t, {punch: true}) : {}) : !m && Math.abs(dx) < 1.22 && near && tap ? (at = t, {grab: true, x: dir * 0.2}) : !m && Math.abs(dx) < 1.22 && near || p.state !== 'idle' && p.state !== 'walk' ? {} : {x: Math.abs(dx) > 1.1 ? dir : 0, z: go.z};
    }
    C.step(g, DT, [i]); lost += Math.max(0, hp - p.hp); hp = p.hp = 120;
  }
  return {lost, secs: t / 60};
}
const N = 24, mean = (kind, plan) => { const r = Array.from({length: N}, (_, s) => duel(kind, plan, 100 + s * 37)); const a = (k) => r.reduce((x, o) => x + o[k], 0) / N; return {lost: a('lost'), secs: a('secs')}; };
const score = (r) => r.lost + r.secs * 1.2;   // health lost, and time
for (const kind of ORDER) {
  const T = Object.fromEntries(['mash', 'block', 'grab', 'dodge'].map((q) => [q, mean(kind, q)])), best = Object.keys(T).sort((a, b) => score(T[a]) - score(T[b]));
  console.log(kind.padEnd(8), Object.entries(T).map(([q, r]) => `${q} ${r.lost.toFixed(1)} hp ${r.secs.toFixed(1)} s`).join('   '));
  check(best[0] === ANSWER[kind], `${kind}: ${ANSWER[kind]} is the best answer (best: ${best[0]})`);
  check(score(T[best[1]]) > score(T[best[0]]) * 1.25, `${kind}: and clearly better than the next one (${best[1]})`);
  check(T.mash.secs < 55, `${kind}: somebody who only hits still gets through (${T.mash.secs.toFixed(0)} s)`);
}
{ const all = ORDER.map((k) => mean(k, 'mash').lost); check(all.every((l) => l < 60), `a newcomer who only hits loses less than half a bar to each (${all.map((l) => l.toFixed(0))})`); }
// 3. they pay what the Rat paid, and other streets keep their own men
check(ORDER.every((k) => C.WAYS[k].coins.join() === C.KINDS.pigeon.coins.join()), 'all three pay what the Rat pays');
{ const g = C.newGame({seed: 5}); g.beaten = ['bigcoo', 'crumb', 'auditor']; C.enterArea(g, 'tower'); for (let t = 0; t < 600 && !foeOf(g); t++) C.step(g, DT, [{}]); const f = foeOf(g); check(f?.way && f.hp > C.KINDS[f.kind].hp * 0.99, 'the tower\'s men keep the tower\'s double strength, less what an answer takes off, and each has his answer too'); }
process.exit(bad ? 1 : 0);
