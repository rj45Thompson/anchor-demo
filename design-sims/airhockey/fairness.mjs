// Skilled-bot fairness check (12-21): a human-like seat (phone finger / camera hand) against three skill-3 bots at game speed, headless, no rendering.
// node design-sims/airhockey/fairness.mjs [matches=300]    Reads air-hockey/core.mjs only; core.mjs is not changed.
import { createMatch, step, isOver, result, touchTarget, cameraTarget, toWorld, RULES, DT } from '../../air-hockey/core.mjs';
const N = +process.argv[2] || 300, R = RULES;
const gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2831853 * rnd());
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// seat frame of a table point: u across the goal line, v away from the own wall
const frame = (s) => { const o = toWorld(s, 0, 0, R.T), a = toWorld(s, 1, 0, R.T), b = toWorld(s, 0, 1, R.T); return (x, y) => [(x - o[0]) * (a[0] - o[0]) + (y - o[1]) * (a[1] - o[1]), (x - o[0]) * (b[0] - o[0]) + (y - o[1]) * (b[1] - o[1])]; };
// the human-like player: sees the table `lat` ms late, aims the paddle (never the puck) from a thumb/hand with noise, mostly defends and hits when the puck is in its zone
function human(S, s, cfg, rnd) {
  const f = frame(s), hist = [], inv = (u, v) => [Math.min(1, Math.max(0, (u - R.bumper * 0.6) / (R.T - R.bumper * 1.2))), Math.min(1, Math.max(0, v / R.zone))];
  let hu = R.T / 2, hv = R.padR + 6;                              // where the finger / hand is, in the seat frame
  return (dt) => {
    const k = Math.max(0, hist.length - 1 - Math.round(cfg.lat / 1000 / DT)), snap = hist[k] || null;
    hist.push(S.pucks.map((q) => [q.x, q.y, q.vx, q.vy])); if (hist.length > 60) hist.shift();
    let tu = R.T / 2, tv = 9, best = 1e9;
    for (const q of (snap || [])) { const [u, v] = f(q[0], q[1]), [wu, wv] = f(q[0] + q[2], q[1] + q[3]), vu = wu - u, vv = wv - v;   // velocity in seat frame (per second)
      const reach = v < R.zone - 2 && Math.hypot(vu, vv) < 85, tHit = vv < -4 ? Math.max(0, (v - 9) / -vv) : 99, score = reach ? v - 100 : vv < 0 ? tHit : 30 + v;
      if (score < best) { best = score; if (reach) { tu = u; tv = Math.max(R.padR + 2, v - 1); } else { tu = u + vu * Math.min(tHit, 1.2); tv = 9; } } }       // puck in the zone and slow enough: drive through it; otherwise block the line
    // finger speed limit and noise
    const sp = cfg.speed * dt, du = tu - hu, dv = tv - hv, d = Math.hypot(du, dv) || 1, m = Math.min(1, sp / d); hu += du * m; hv += dv * m;
    const [nx, ny] = inv(hu + gauss(rnd) * cfg.noise, hv + gauss(rnd) * cfg.noise); return (cfg.cam ? cameraTarget : touchTarget)(s, nx, ny);
  };
}
function play(seat0, seed, idx) {
  const OPP = (process.env.OPP || '3,3,3').split(',').map(Number), seats = [seat0.seat, { skill: OPP[0] }, { skill: OPP[1] }, { skill: OPP[2] }]; const S = createMatch({ seats, seed, matchIndex: idx }), rnd = rng(seed * 7 + 1);
  const drive = seat0.cfg ? human(S, 0, seat0.cfg, rnd) : null;
  while (!isOver(S)) { if (drive) step(S, [drive(DT), null, null, null], DT); else step(S, null, DT); }
  return result(S);
}
const CONFIGS = [
  ['skill-3 bot (reference)', { seat: { skill: 3 } }],
  ['skill-2 bot', { seat: { skill: 2 } }],
  ['skill-1 bot', { seat: { skill: 1 } }],
  ['phone finger, 90 ms lag, noise 1.5, 160 u/s', { seat: { skill: 2, lat: 0 }, cfg: { lat: 90, noise: 1.5, speed: 160 } }],
  ['phone finger, 150 ms lag, noise 3, 110 u/s (sloppy)', { seat: { skill: 2, lat: 0 }, cfg: { lat: 150, noise: 3, speed: 110 } }],
  ['camera hand + magnet, 150 ms lag, noise 3, 90 u/s', { seat: { skill: 2, lat: 0, cam: true, magnet: true }, cfg: { lat: 150, noise: 3, speed: 90, cam: true } }],
  ['camera hand, no magnet, same hand', { seat: { skill: 2, lat: 0, cam: true, magnet: false }, cfg: { lat: 150, noise: 3, speed: 90, cam: true } }],
];
const out = [];
for (const [name, c] of CONFIGS) { let w = 0, pts = 0, lives = 0; for (let i = 0; i < N; i++) { const r = play(c, 1000 + i, i); if (r.winner === 0) w++; lives += r.lives[0]; pts += r.points[0]; }
  const row = { name, win: +(w / N).toFixed(3), avgLives: +(lives / N).toFixed(2), avgPoints: +(pts / N).toFixed(2) }; out.push(row); console.log(`${name.padEnd(54)} win ${(row.win * 100).toFixed(1).padStart(5)}%  lives left ${row.avgLives}  points ${row.avgPoints}`); }
console.log(JSON.stringify({ N, vs: '3 x skill-3 bots', rows: out }));
