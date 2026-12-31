// node hockey/tests/person.mjs [games]      a made-up person (slow eyes, 7 taps a second) against each computer level
import { newMatch, step } from '../rules.js';
import { mulberry32 } from '../../kit/rng.js';
/** the first period of so many matches of a beginner */
export function beginners(N, level, wild) { const r = []; for (let k = 0; k < N; k++) { const m = newMatch({ seed: 500 + k, level, lineups: [[0, 1, 1, 2], [2, 1, 1, 2]], seats: [{ team: 0 }] }), h = clumsy(k + 1, wild); while (m.phase !== 'horn' && m.phase !== 'over') step(m, h(m)); r.push([...m.score, ...m.shots]); } return r; }
export function person(seed, { lag = 14, tap = 8, skill = 0.6 } = {}) {
  const R = mulberry32(seed), old = []; let hold = 0, side = 1, n = 0, want = 0;
  return (m) => {
    n++; const c = m.seats[0].c, q = m.s[c]; old.push({ px: m.p.x + m.p.vx * 0.2, pz: m.p.z + m.p.vz * 0.2, gz: m.g[1].z, own: m.p.own }); if (old.length > lag) old.shift(); const o = old[0], beat = n % tap < 2; let x = 0, z = 0, a = false, b = false;
    if (m.battle || m.phase === 'brawl' || m.phase === 'setup' || m.p.gk === 0) a = beat;
    else if (m.phase === 'shoot' && m.so && m.so.i > 3) z = Math.abs(o.pz - m.g[0].z) > 0.4 ? Math.sign(o.pz - m.g[0].z) : 0;
    else if (q && m.p.own === c) {
      let foe = null, fd = 9; for (const s of m.s) if (s.team && s.st === 'skate') { const d = Math.hypot(s.x - q.x, s.z - q.z); if (d < fd) { fd = d; foe = s; } }
      const range = 8 + 4 * skill; if (q.x > 18.6 - range && q.x < 18 && Math.abs(q.z) < 7) { if (q.st === 'skate' && !hold) { hold = Math.round((0.35 + R() * 0.45) * 51); side = R() < skill ? (o.gz > 0 ? -1 : 1) : R() < 0.5 ? 0 : 1; } }
      if (hold > 0) { hold--; b = hold > 0; x = 0.7; z = side * 0.7; } else { x = 0.9; z = q.x > 16 ? -Math.sign(q.z) : foe && fd < 3.5 ? (foe.z > q.z ? -0.7 : 0.7) : -q.z * 0.06; if (fd < 2.4 && R() < 0.03 * skill) a = true; }
    } else if (q) { hold = 0; const dx = o.px - q.x, dz = o.pz - q.z, l = Math.hypot(dx, dz) || 1; x = dx / l; z = dz / l; if (m.p.own > 3 && l < 2.3 && R() < 0.05 + 0.05 * skill) a = true; if (l > 5 && R() < 0.02) b = true; want = a; }
    return [{ x, z, a, b }];
  };
}
/** somebody who has never played: mostly runs after the puck, holds the stick a while in any direction, presses anything for any time. wild: does not even look */
export function clumsy(seed, wild = false) {
  const R = mulberry32(seed * 77 + 5); let x = 0, z = 0, n = 0, a = 0, b = 0;
  return (m) => {
    if (n-- <= 0) { n = 15 + R() * 40; const q = m.s[m.seats[0].c], an = R() * 6.283; x = Math.cos(an); z = Math.sin(an); if (!wild && q && R() < 0.5) { const has = m.p.own === q.i, dx = has ? 17 - q.x : m.p.x - q.x, dz = has ? -q.z : m.p.z - q.z, l = Math.hypot(dx, dz) || 1; x = dx / l; z = dz / l; } if (R() < 0.12) x = z = 0; }
    if (a-- <= -20 && R() < 0.05) a = 2 + R() * 14; if (b-- <= -20 && R() < 0.035) b = 2 + R() * 35; return [{ x, z, a: a > 0, b: b > 0 }];
  };
}
const main = process.argv[1].endsWith('person.mjs');
if (main) for (const wild of [false, true]) for (const level of [0, 1]) { const N = 40, r = beginners(N, level, wild); const av = (i) => (r.reduce((q, v) => q + v[i], 0) / N).toFixed(2); console.log('beginner', wild ? 'random thumbs' : 'clumsy', 'level', level, 'period 1: us', av(0), 'them', av(1), 'shots', av(2), av(3), 'scored', r.filter((v) => v[0] > 0).length + '/' + N, 'at most 2 against', r.filter((v) => v[1] < 3).length + '/' + N); }
if (main) for (const skill of [0.3, 0.6, 0.9]) for (let level = 0; level < 3; level++) {
  const N = +(process.argv[2] || 40), t = { us: 0, them: 0, sh: 0, shT: 0, won: 0, fights: 0, min: 0 };
  for (let k = 0; k < N; k++) { const m = newMatch({ seed: 90 + k, level, lineups: [[0, 1, 1, 2], [2, 1, 1, 2]], seats: [{ team: 0 }] }), h = person(k + 1, { skill, lag: skill > 0.6 ? 10 : 18, tap: skill > 0.6 ? 7 : 10 }); let n = 0; while (m.phase !== 'over' && n++ < 90000) { step(m, h(m)); if (m.phase === 'break') m.t = 99; } t.us += m.score[0] / N; t.them += m.score[1] / N; t.sh += m.shots[0] / N; t.shT += m.shots[1] / N; t.won += m.winner === 0 ? 1 / N : 0; t.fights += m.fights / N; t.min += n / 3600 / N; }
  console.log('skill', skill, 'level', level, Object.entries(t).map(([k, v]) => k + ' ' + v.toFixed(2)).join('  '));
}
