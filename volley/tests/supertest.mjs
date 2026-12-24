// A real super slam in the core: the third touch of a perfect set, met at the top of a jump, ends with the ball in the sand. node volley/tests/supertest.mjs
import {newMatch, step, DT} from '../core.js';
const m = newMatch({humans: [0, null, null, null], seed: 7});
const p = m.players[0], b = m.ball;
for (const q of [m.players[2], m.players[3]]) { q.state = 'down'; q.st = -5; }   /* the other side is on the sand: nobody digs it */
m.phase = 'rally'; m.phaseT = 1; m.poss = 0; m.touches = 2; m.last = 1; m.rally = 3;
p.x = -3; p.z = 0; p.y = 1.3; p.vy = 0.2; p.state = 'jump'; p.vx = p.vz = 0;
b.held = false; b.tossed = false; b.perfect = true; b.x = -3; b.z = 0; b.y = p.y + 2.55; b.vx = b.vy = b.vz = 0;
const ev = []; let t = 0, landed = null;
for (let i = 0; i < 120 * 6; i++) {
  step(m, [{mx: 1, mz: 0, a: true, b: false}], DT);
  for (const e of m.events.splice(0)) { ev.push(e.type + '@' + (i * DT).toFixed(2)); if (e.type === 'land') landed = e; }
  if (landed) break;
}
console.log(ev.join(' '));
const ok = ev.some((e) => e.startsWith('super')) && landed && landed.sup && m.score[0] === 1;
console.log(ok ? 'ok   a super slam leaves the ball in the sand' : 'FAIL no super / no landing: ' + JSON.stringify(landed));
process.exit(ok ? 0 : 1);
