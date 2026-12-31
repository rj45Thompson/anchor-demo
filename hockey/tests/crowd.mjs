// node hockey/tests/crowd.mjs [games]      how tightly the skaters bunch up, and who may run after the puck
import { newMatch, step, onIce, RINK, dirOf } from '../rules.js';
import { person } from './person.mjs';
const N = +(process.argv[2] || 12), h = Math.hypot;
export function measure(N, human) {
  const t = { n: 0, near: 0, five: 0, mate: 0, chase: 0, slot: 0, loose: 0, goals: 0, shots: 0 };
  for (let k = 0; k < N; k++) {
    const m = newMatch({ seed: 300 + k, level: human ? k % 2 : 1, lineups: [[0, 1, 1, 2], [2, 1, 0, 1]], seats: human ? [{ team: 0 }] : [] }), P = human ? person(k + 1, { skill: 0.6, lag: 12 }) : () => []; let c = 0;
    while (m.phase !== 'over' && c++ < 90000) {
      step(m, P(m)); if (m.phase === 'break') m.t = 99; if (m.phase !== 'play' || m.battle || c % 6) continue; t.n++;
      const on = m.s.filter(onIce), d = on.map((s) => h(s.x - m.p.x, s.z - m.p.z)), near = d.filter((v) => v < 3.6).length; t.near += near; if (near >= 5) t.five++;
      let mm = 0; for (const s of on) { let b = 99; for (const o of on) if (o !== s && o.team === s.team) b = Math.min(b, h(o.x - s.x, o.z - s.z)); mm += b; } t.mate += mm / on.length;
      for (const team of [0, 1]) { const mine = m.p.own >= 0 ? m.s[m.p.own].team === team : false; if (!mine) t.chase = Math.max(t.chase, 0) + on.filter((s, i) => s.team === team && d[i] < 3.2).length / 2; const g = dirOf(team) * RINK.goalX; if (on.filter((s) => h(s.x - g, s.z) < 4).length >= 5) t.slot++; }
    }
    t.goals += (m.score[0] + m.score[1]) / N; t.shots += (m.shots[0] + m.shots[1]) / N;
  }
  const r = (v) => +(v / t.n).toFixed(3); return { nearPuck: r(t.near), fiveOrMore: r(t.five), nearestMate: r(t.mate), closeDefenders: r(t.chase), jamAtGoal: r(t.slot), goals: +t.goals.toFixed(1), shots: +t.shots.toFixed(1) };
}
if (process.argv[1].endsWith('crowd.mjs')) { console.log('bots  ', JSON.stringify(measure(N, false))); console.log('person', JSON.stringify(measure(N, true))); }
