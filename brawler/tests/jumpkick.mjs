// RJ 12-17: "sometimes the jump kick goes the wrong way". A jump kick must carry the fighter the way they face, and pressing left or right in the air turns them first.
import * as C from '../core.js';
let bad = 0;
const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const DT = 1 / 60;
const run = (g, secs, inp = {}) => { for (let t = 0; t < secs; t += DT) C.step(g, DT, [inp]); };
function start(face, kind = 'mags') {
  const g = C.newGame(); g.objects = []; g.spawnT = 1e9; g.fighters = [g.players[0]];
  const p = g.players[0]; p.kind = kind; p.x = 20; p.z = 2; p.face = face;
  return [g, p];
}
function kickAfter(face, air) {   // jump facing `face`; `air` is the stick held in the air; then kick. Returns [face, vx] at the kick
  const [g, p] = start(face);
  run(g, 0.05, {jump: true}); run(g, 0.05, {});
  run(g, 0.12, air);   // already in the air, steering
  run(g, 0.03, {...air, kick: true});
  return [p.state, p.move, p.face, p.vx];
}
for (const kind of ['mags', 'dez']) for (const [name, face, air, want] of [['facing right, no stick', 1, {}, 1], ['facing left, no stick', -1, {}, -1], ['facing right, then left in the air', 1, {x: -1}, -1], ['facing left, then right in the air', -1, {x: 1}, 1]]) {
  const [g, p] = start(face, kind);
  run(g, 0.05, {jump: true}); run(g, 0.1, air); run(g, 0.03, {...air, kick: true});
  check(p.state === 'attack' && p.move === 'jumpkick' && p.face === want && Math.sign(p.vx) === want, `${kind}, ${name}: the jump kick goes ${want > 0 ? 'right' : 'left'} (state ${p.state}, face ${p.face}, vx ${p.vx.toFixed(1)})`);
}
process.exit(bad ? 1 : 0);
