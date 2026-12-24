// "Suds and Thunder still has a very bad stuck wrong way" (RJ 12-24). Random play: 200 seeds x 10000 steps. Every step compares the direction from the rules (face, stick, nearest foe) with the drawn
// body direction (the same yaw maths as view.js yawFor: target from face + aim, critically damped spring). Logs any picture more than 60 degrees from the rules for more than 0.35 s, and any FREE
// fighter whose rules face away from the stick (|x| > 0.5) or from the only near foe for more than 0.5 s.   node brawler/tests/stuckface.mjs [seeds] [steps]
import * as C from '../core.js';
globalThis.__ZONE = true;
const SEEDS = +process.argv[2] || 200, STEPS = +process.argv[3] || 10000, DT = 1 / 60;
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bad = {draw: [], stick: [], foe: []}; let worst = 0;
const MOVES = ['jab', 'hook', 'upper', 'front', 'kick', 'heavykick'];
for (let s = 0; s < SEEDS; s++) {
  seed = s * 7919 + 13; const g = C.newGame(); const p = g.players[0];
  if (s % 3 === 1) C.addPlayer(g, 'dez');
  let lagT = [0, 0], lg = [{}, {}], yaw = [], yawV = [], tDraw = [], tStick = [], tFoe = [], inp = [], hold = [];
  for (let i = 0; i < g.players.length; i++) { yaw[i] = undefined; yawV[i] = 0; tDraw[i] = tStick[i] = tFoe[i] = 0; inp[i] = {}; hold[i] = 0; }
  for (let n = 0; n < STEPS; n++) {
    const inputs = g.players.map((q, i) => {
      if (hold[i] <= 0) { const r = rnd(); inp[i] = {x: r < 0.25 ? 0 : (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.7 ? 1 : 0.4), z: rnd() < 0.7 ? 0 : (rnd() < 0.5 ? -1 : 1)}; hold[i] = Math.floor(5 + rnd() * 50); }
      hold[i]--; const o = {...inp[i]};
      const r = rnd(); if (r < 0.03) o.move = MOVES[Math.floor(rnd() * 6)]; else if (r < 0.035) o.jump = true; else if (r < 0.04) o.grab = true; else if (r < 0.043) o.special = true; else if (r < 0.06) o.block = true;
      return o;
    });
    if (n % 600 === 0) for (const q of g.players) q.meter = 1;
    if (n % 1500 === 0) for (const q of g.players) { q.hp = C.maxHp(q); if (q.state === 'ko') C.revive(g); }
    C.step(g, DT, inputs);
    for (let i = 0; i < g.players.length; i++) {
      const f = g.players[i], x = inputs[i].x || 0;
      // drawn yaw (view.js yawFor)
      let target = f.face > 0 ? -0.38 : Math.PI + 0.38, logic = f.face > 0 ? 0 : Math.PI;
      if (f.state !== 'ko' && f.state !== 'down') { let best = null, bd = 6; for (const o of g.fighters) { if (o.team === f.team || o.state === 'ko' || o.away) continue; const dx = o.x - f.x; if (dx * f.face > -0.3 && Math.abs(dx) < bd) { bd = Math.abs(dx); best = o; } }
        if (best) { const dz = best.z - f.z, dx = Math.max(0.6, Math.abs(best.x - f.x)); const aim = Math.max(-0.7, Math.min(0.7, Math.atan2(dz, dx))); target = f.face > 0 ? -0.38 - aim * 0.7 : Math.PI + 0.38 + aim * 0.7; logic = f.face > 0 ? -aim : Math.PI + aim; } }
      if (yaw[i] === undefined) yaw[i] = target;
      let d = wrap(target - yaw[i]); if (process.env.OLD) yaw[i] += d * (1 - Math.exp(-DT * 16)); else if (process.env.FAST) { const w = +process.env.FAST; yawV[i] += (w * w * d - 2 * w * yawV[i]) * DT; yaw[i] += yawV[i] * DT; } else { const w = 18; yawV[i] += (w * w * d - 2 * w * yawV[i]) * DT; yaw[i] += yawV[i] * DT; lagT[i] = Math.abs(d) > 1.05 ? lagT[i] + DT : 0; if (lagT[i] > 0.22) { yaw[i] = target - Math.max(-0.6, Math.min(0.6, d)); yawV[i] = 0; lagT[i] = 0; } }
      const err = Math.abs(wrap(yaw[i] - logic)); if (err > Math.PI / 3 && f.state !== 'ko' && f.state !== 'down' && f.state !== 'held') tDraw[i] += DT; else tDraw[i] = 0;
      if (tDraw[i] > 0.35 && !lg[i].d) { lg[i].d = 1; bad.draw.push({s, n, state: f.state, move: f.move, face: f.face, err: +(err * 57.3).toFixed(0), zone: !!g.zone}); }
      if (tDraw[i] === 0) lg[i].d = 0;
      worst = Math.max(worst, tDraw[i]);
      const free = ['idle', 'walk'].includes(f.state) && !g.hitstop && !g.zone;
      if (free && Math.abs(x) > 0.5 && Math.sign(x) !== f.face) tStick[i] += DT; else tStick[i] = 0;
      if (tStick[i] > 0.5 && !lg[i].s) { lg[i].s = 1; bad.stick.push({s, n, state: f.state, face: f.face, x}); } if (tStick[i] === 0) lg[i].s = 0;
      let near = g.fighters.filter((o) => o.team !== f.team && o.state !== 'ko' && !o.away && Math.abs(o.x - f.x) < 1.8 && Math.abs(o.z - f.z) < 0.9);
      if (free && near.length === 1 && Math.sign(near[0].x - f.x) !== f.face && Math.abs(near[0].x - f.x) > 0.25 && Math.abs(x) < 0.3) tFoe[i] += DT; else tFoe[i] = 0;
      if (tFoe[i] > 0.5 && !lg[i].f) { lg[i].f = 1; bad.foe.push({s, n, state: f.state, face: f.face, dx: +(near[0].x - f.x).toFixed(2)}); } if (tFoe[i] === 0) lg[i].f = 0;
    }
  }
}
const sum = (a) => { const m = {}; for (const e of a) m[e.state + (e.move ? ':' + e.move : '')] = (m[e.state + (e.move ? ':' + e.move : '')] || 0) + 1; return m; };
console.log(`${SEEDS} seeds x ${STEPS} steps; longest drawn-vs-rules gap over 60 deg: ${worst.toFixed(2)} s`);
console.log('picture >60 deg from the rules for >0.35 s:', bad.draw.length, JSON.stringify(sum(bad.draw)), bad.draw.slice(0, 3));
console.log('free fighter facing away from the stick >0.5 s:', bad.stick.length, JSON.stringify(sum(bad.stick)), bad.stick.slice(0, 3));
console.log('free fighter facing away from the only near foe >0.5 s:', bad.foe.length, JSON.stringify(sum(bad.foe)), bad.foe.slice(0, 3));
process.exit(bad.draw.length + bad.stick.length + bad.foe.length ? 1 : 0);
