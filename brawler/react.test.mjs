// Every blow, zone, side and body size asks for a clip that exists; reduced motion asks for none.  node brawler/react.test.mjs
import {readFileSync} from 'fs'; import {standClip, fallClip, fallTime, RISE_LEAD} from './react.js'; import * as CORE from './core.js'; const {MOVES, GRAV, lieTime, KINDS} = CORE;
const C = JSON.parse(readFileSync(new URL('../anim/clips/react.json', import.meta.url))).clips, used = new Set(); let n = 0, bad = 0;
for (const move of [null, 'unknown', ...Object.keys(MOVES)]) for (const zone of [null, 'head', 'torso', 'hips', 'thighL', 'shinR', 'foreL']) for (const fromFront of [true, false]) for (const solid of [true, false]) for (const big of [true, false]) for (const alt of [1, -1]) {
  const r = standClip({move, zone, fromFront, solid, big, alt}); n++; used.add(r.name); if (!C[r.name] || !(r.k > 0 && r.k <= 1.3)) { bad++; console.log('BAD', move, zone, r); }
}
if (standClip({move: 'jab', zone: 'head', reduced: true}) !== null) { bad++; console.log('BAD reduced'); }
const idle = Object.keys(C).filter((k) => !used.has(k)); if (idle.length) { bad++; console.log('BAD never used', idle); }
// falls: every blow has a fall and a get-up, and in the real rules the body meets the ground when the clip does, never runs back, and lies before it rises
const F = JSON.parse(readFileSync(new URL('../anim/clips/falls.json', import.meta.url))).clips, ok = (c, m) => { n++; if (!c) { bad++; console.log('BAD', m); } };
for (const move of [null, ...Object.keys(MOVES)]) for (const fromFront of [true, false]) { const c = fallClip({move, fromFront}); ok(F[c.fall]?.land > 0.3 && F[c.rise], 'fall ' + move); }
for (const kind of Object.keys(KINDS).filter((k) => KINDS[k].team === 1)) for (const [move, hp, vy2] of [['upper', 900], ['heavykick', 900], ['hook', 1], ['upper', 900, true], ['hurl', 900, false, 6.5]].map((a) => a)) for (const hz of [60, 30]) {
  const g = CORE.newGame(), p = g.players[0]; CORE.enterArea(g, 'spin', 20); p.x = 20; p.z = 2.2; const f = CORE.spawnForTest(g, kind, 21.1, 2.2); f.hp = f.max = hp; f.z = 2.2;
  CORE.damage(g, f, 9, 1, 6, true, Object.assign(Object.create(p), {state: 'attack', move, hits: [], t: 0.2})); if (move === 'hurl') f.vy = 6.5;
  const c = fallClip({move}), land = F[c.fall].land; let q = {t: 0.02, from: 0.02, land}, back = 0, at = null, last = q.t, jump = 0, again = false;
  for (let i = 0; i < hz * 2 && ['down', 'ko'].includes(f.state); i++) {
    CORE.step(g, 1 / hz, [{}]); if (!['down', 'ko'].includes(f.state)) break; if (vy2 && !again && f.t > 0.2) { again = true; CORE.damage(g, f, 5, 1, 2.5, true, Object.assign(Object.create(p), {state: 'attack', move: 'jab', hits: [], t: 0.1})); q = {t: q.t * 0.5, from: q.t * 0.5, land}; last = q.t; }
    const was = q.landed, t = fallTime(q, f, 1 / hz, GRAV); back = Math.max(back, last - t); jump = Math.max(jump, t - last); last = t; if (q.landed && !was) at = f.y;
  }
  ok(at !== null && at < 0.06, `${kind} ${move}: the clip lands with the body (${at})`); ok(back <= 1e-9 && jump < 4.5 / hz, `${kind} ${move}: no jump in the clip (${back} ${jump.toFixed(3)})`);
  if (hp > 1) ok(lieTime(f) - RISE_LEAD > 0.55, kind + ' lies before it rises');
}
{ const q = {t: 0.02, from: 0.02, land: 0.6}; let t = 0; for (let k = 0; k < 30; k++) t = fallTime(q, {state: 'down', t: k / 60, y: 0.2}, 1 / 60, GRAV); ok(q.landed && t >= 0.6 && t < 0.8, 'a guest without vy still lands'); }
{ const q = {t: 0.02, from: 0.02, land: 0.6}; fallTime(q, {state: 'down', t: 0.02, y: 0.1, vy: 5, koHop: true}, 1 / 60, GRAV); ok(!q.landed, 'a hero knocked out earlier and helped up still flies'); }
console.log(`react: ${n + 2 - bad}/${n + 2} passed`); process.exit(bad ? 1 : 0);
