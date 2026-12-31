// node hockey/tests/person.mjs [games]      a made-up person (slow eyes, 7 taps a second) against each computer level
import { newMatch, step } from '../rules.js';
import { mulberry32 } from '../../kit/rng.js';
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
if (process.argv[1].endsWith('person.mjs')) for (const skill of [0.3, 0.9]) for (let level = 0; level < 3; level++) {
  const N = +(process.argv[2] || 40), t = { us: 0, them: 0, sh: 0, shT: 0, won: 0, fights: 0, min: 0 };
  for (let k = 0; k < N; k++) { const m = newMatch({ seed: 90 + k, level, lineups: [[0, 1, 1, 2], [2, 1, 1, 2]], seats: [{ team: 0 }] }), h = person(k + 1, { skill, lag: skill > 0.6 ? 10 : 18, tap: skill > 0.6 ? 7 : 10 }); let n = 0; while (m.phase !== 'over' && n++ < 90000) { step(m, h(m)); if (m.phase === 'break') m.t = 99; } t.us += m.score[0] / N; t.them += m.score[1] / N; t.sh += m.shots[0] / N; t.shT += m.shots[1] / N; t.won += m.winner === 0 ? 1 / N : 0; t.fights += m.fights / N; t.min += n / 3600 / N; }
  console.log('skill', skill, 'level', level, Object.entries(t).map(([k, v]) => k + ' ' + v.toFixed(2)).join('  '));
}
