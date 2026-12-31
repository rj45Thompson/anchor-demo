// Two headless players on the same first two streets: one only jabs, one blocks when somebody winds up and kicks into a crowd.
// node brawler/tests/bots.mjs [seeds]   Exit 1 unless blocking pays and a crowd can be cleared.
import * as C from '../core.js';
C.setBelt(true);
const DT = 1 / 60, N = +process.argv[2] || 40, MAX = 420;
function play(seed, smart) {
  const g = C.newGame({seed}); let t = 0, tap = 0;
  const p = g.players[0];
  while (t < MAX && !g.over && p.state !== 'ko') {
    const foes = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko');
    if (g.beaten.includes('crumb')) break;
    let inp = {}; tap += DT;
    const press = (k, every = 0.16) => { if (tap > every) { tap = 0; inp[k] = true; } };
    if (!foes.length) inp = {x: g.area === 'market' && p.x > C.AREAS.market.length - 5 ? 0 : 1, z: (2.2 - p.z)};
    else {
      const up = foes.filter((f) => f.state !== 'down');
      const e = (up.length ? up : foes).sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.z - p.z) - Math.abs(b.x - p.x) - Math.abs(b.z - p.z))[0];
      const dx = e.x - p.x, dz = e.z - p.z;
      const coming = smart && foes.find((f) => f.state === 'attack' && Math.abs(f.z - p.z) < 0.8 && Math.abs(f.x - p.x) < 2.6 && f.t < (C.moveFor(f)?.b ?? 0.3) && f.t > (C.moveFor(f)?.a ?? 0.1) - 0.2 && f.move !== 'charge');   // moveFor: the blow as this foe really throws it (since 2c9c1c89 their wind-ups are longer: a guard timed by the hero's own table was down again before the blow landed). The leader's slam is announced for 0.65 s and is guarded like the rest: since 894dfb95 it is what kills a player who stands there
      if (coming) inp = {block: true, x: Math.sign(coming.x - p.x) * 0.2};
      else if (g.lock && (e.x > g.lock.hi + 0.3 || e.x < g.lock.lo - 0.3)) inp = {x: Math.abs(p.x - (g.lock.lo + g.lock.hi) / 2) > 1.5 ? Math.sign((g.lock.lo + g.lock.hi) / 2 - p.x) : 0};   // step back and let them come in
      else if (Math.abs(dx) > 1.15 || Math.abs(dz) > 0.3) inp = {x: Math.abs(dx) > 1 ? Math.sign(dx) : 0, z: Math.abs(dz) > 0.15 ? Math.sign(dz) : 0};
      else {
        inp = {x: Math.sign(dx) * 0.1};
        const near = up.filter((f) => Math.abs(f.x - p.x) < 2 && Math.abs(f.z - p.z) < 0.9).length;
        press(smart && near >= 2 ? 'kick' : 'punch');
      }
    }
    C.step(g, DT, [inp]); t += DT;
  }
  return {t, kills: p.kills, area: g.area, row: g.progress.market || 0, done: g.beaten.includes('crumb'), ko: p.state === 'ko'};
}
const sum = (smart) => {
  const r = Array.from({length: N}, (_, i) => play(1000 + i * 7919, smart));
  const mean = (k) => r.reduce((a, x) => a + (+x[k]), 0) / N;
  return {secs: Math.round(mean('t')), kills: +mean('kills').toFixed(1), meatRow: +mean('row').toFixed(1), gangDone: r.filter((x) => x.row >= 10).length, finished: r.filter((x) => x.done).length, died: r.filter((x) => x.ko).length};
};
const jab = sum(false), block = sum(true);
console.log('jab masher ', JSON.stringify(jab)); console.log('blocks     ', JSON.stringify(block), 'of', N);
let bad = 0; const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
check(block.died < jab.died || (block.died === jab.died && block.secs > jab.secs), 'the player who blocks outlives the jab masher');
check(block.finished >= N * 0.2 && block.finished > jab.finished, 'the player who blocks and kicks into a crowd can finish Meat Row; the jab masher cannot');
check(block.meatRow >= jab.meatRow, 'the player who blocks gets at least as far down Meat Row');
process.exit(bad ? 1 : 0);
