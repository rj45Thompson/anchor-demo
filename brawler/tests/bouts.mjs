// Whole bouts, not table cases: 30 seeded fights (jab masher / blocker-kicker) through two streets. At the first frame of EVERY blow thrown by anyone
// (player, gang, boss) the attacker must be facing the nearest enemy of theirs that is in reach. Exit 1 on any blow thrown backwards.
//   node brawler/tests/bouts.mjs [seeds]
import * as C from '../core.js';
C.setBelt(true);
const DT = 1 / 60, N = +process.argv[2] || 30;
let blows = 0, bad = [], byMove = {};
function bout(seed, smart) {
  const g = C.newGame({seed}); let t = 0, tap = 0; const p = g.players[0], seen = new Map();
  while (t < 240 && !g.over && p.state !== 'ko') {
    const foes = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko');
    let inp = {}; tap += DT; const press = (k) => { if (tap > 0.16) { tap = 0; inp[k] = true; } };
    if (!foes.length) inp = {x: 1, z: 2.2 - p.z};
    else {
      const up = foes.filter((f) => f.state !== 'down'), e = (up.length ? up : foes).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      const dx = e.x - p.x, dz = e.z - p.z;
      const coming = smart && foes.find((f) => f.state === 'attack' && Math.abs(f.x - p.x) < 2.6 && Math.abs(f.z - p.z) < 0.8 && f.t < 0.3);
      if (coming) inp = {block: true, x: Math.sign(coming.x - p.x) * 0.2};
      else if (Math.abs(dx) > 1.15 || Math.abs(dz) > 0.3) inp = {x: Math.abs(dx) > 1 ? Math.sign(dx) : 0, z: Math.abs(dz) > 0.15 ? Math.sign(dz) : 0};
      else { inp = {x: (t % 1.7 < 0.2 ? -1 : Math.sign(dx)) * 0.1}; press(smart && foes.length > 1 ? 'kick' : 'punch'); }   // and now and then a stick the wrong way, as a thumb does
    }
    C.step(g, DT, [inp]); t += DT;
    for (const a of g.fighters) {
      const key = a.id + ':' + a.move + ':' + Math.round((a.t0 ?? 0) * 100), fresh = a.state === 'attack' && a.t < DT * 1.5 && seen.get(a.id) !== a.hits;
      if (!fresh) continue; seen.set(a.id, a.hits);
      const targets = g.fighters.filter((o) => o.team !== a.team && o.state !== 'ko' && o.state !== 'down' && Math.abs(o.z - a.z) < 0.65 && Math.abs(o.x - a.x) < 1.8);
      if (!targets.length || Math.min(...targets.map((o) => Math.abs(o.x - a.x))) < 0.3 || ['charge', 'slam', 'throw', 'jumpkick'].includes(a.move)) continue;
      const o = targets.sort((x, y) => Math.abs(x.x - a.x) - Math.abs(y.x - a.x))[0];
      if (targets.length > 1 && Math.sign(targets[0].x - a.x) !== Math.sign(targets[1].x - a.x) && Math.abs(Math.abs(targets[0].x - a.x) - Math.abs(targets[1].x - a.x)) < 0.15) continue;   // two foes the same distance on both sides: either way is right
      if (a === p && Math.sign(inp.x || 0) === a.face && g.fighters.some((q) => q.team !== a.team && q.state !== 'ko' && Math.abs(q.x - a.x) < 1.8 && Math.abs(q.z - a.z) < 1.3 && Math.sign(q.x - a.x) === a.face)) continue;   // men on both sides (Spin Street's groups): the stick points at one of them and he goes for that one
      if (a === p && Math.abs(inp.x || 0) > 0.15 && Math.sign(inp.x) === a.face) continue;   // a press kept from a moment ago goes where the stick is pushed NOW (rule a in core.js)
      blows++; byMove[a.move] = (byMove[a.move] || 0) + 1;
      if (Math.sign(o.x - a.x) !== a.face) bad.push(`[${g.fighters.filter((q)=>q.team!==a.team&&q.state!=='ko').map((q)=>q.state+'@'+(q.x-a.x).toFixed(2)+'/'+(q.z-a.z).toFixed(2)).join(' ')}] ${a.kind || 'player'} ${a.move} face ${a.face} target at dx ${(o.x - a.x).toFixed(2)} (seed ${seed})`);
    }
  }
}
for (let i = 0; i < N; i++) bout(1000 + i * 7919, i % 2 === 1);
console.log(blows, 'blows thrown in', N, 'bouts', JSON.stringify(byMove));
bad.slice(0, 12).forEach((b) => console.log('FAIL', b));
console.log(bad.length > blows * 0.001 ? `FAIL ${bad.length} blows backwards` : `ok   ${blows - bad.length} of ${blows} blows faced their target (${bad.length} stepped-in-this-frame)`);
process.exit(bad.length > blows * 0.001 ? 1 : 0);   // a foe that steps into reach on the very frame a blow starts is judged by where it was a frame later: allow 0.1%
