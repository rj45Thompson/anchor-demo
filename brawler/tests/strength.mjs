// Light < medium < heavy: startup frames, hit-stun, counter hit, whiff recovery.   node brawler/tests/strength.mjs
import * as C from '../core.js';
const DT = 1 / 240; let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const f = (m) => Math.round(C.MOVES[m].a * 60);
check(f('jab') < f('hook') && f('hook') < f('upper'), `punch startup: LP ${f('jab')} < MP ${f('hook')} < HP ${f('upper')} frames`);
check(f('front') < f('kick') && f('kick') < f('heavykick'), `kick startup: LK ${f('front')} < MK ${f('kick')} < HK ${f('heavykick')} frames`);
check(C.MOVES.jab.dmg < C.MOVES.hook.dmg && C.MOVES.front.dmg <= C.MOVES.kick.dmg && C.MOVES.kick.dmg < C.MOVES.heavykick.dmg, 'damage rises with strength');
const setup = (kind = 'baker', dx = 1.0) => { const g = C.newGame({seed: 4}); g.spawnT = 1e9; g.fighters.filter((q) => q.team === 1).forEach((q) => { q.state = 'ko'; q.x += 50; }); const p = g.players[0]; p.hp = 1e5; p.face = 1; for (let i = 0; i < 60; i++) C.step(g, 1 / 60, [{}]); const e = C.spawnForTest(g, kind, p.x + dx, p.z); e.hp = 1e5; return {g, p, e}; };
const stun = (move) => { const {g, p, e} = setup(); let hurtT = null, t = 0; for (; t < 2; t += DT) { C.step(g, DT, [{move: t < DT * 2 ? move : undefined}]); if (e.state === 'hurt' && hurtT === null) hurtT = t; if (hurtT !== null && e.state !== 'hurt') return t - hurtT; if (e.state === 'attack') { e.state = 'idle'; } } return null; };
const s1 = stun('jab'), s2 = stun('hook');
check(s1 !== null && s2 !== null && s1 < s2, `hit-stun: jab ${s1?.toFixed(2)} s < hook ${s2?.toFixed(2)} s`);
{ const {g, p, e} = setup('baker', 1.0); Object.assign(e, {state: 'attack', move: 'kick', t: 0.02, hits: []}); const hp = e.hp; e.inv = 0; C.damage(g, e, 10, 1, 0, false, p); const hit = g.events.find((v) => v.type === 'hit');
  const {g: g2, p: p2, e: e2} = setup('baker', 1.0); e2.state = 'idle'; const hp2 = e2.hp; C.damage(g2, e2, 10, 1, 0, false, p2);
  check(Math.abs((hp - e.hp) / (hp2 - e2.hp) - 1.3) < 0.05 && hit?.counter, `counter hit: ${(hp - e.hp).toFixed(1)} damage in his startup vs ${(hp2 - e2.hp).toFixed(1)} otherwise (x1.3), flagged`); }
{ const run = (foe) => { const {g, p, e} = setup('baker', foe); let t = 0, free = null; for (let i = 0; t < 1.2 && i < 200; i++) { const still = g.hitstop > 0; C.step(g, DT, [{move: i < 2 ? 'hook' : undefined}]); if (!still) t += DT; /* his own time: the freeze of a hit is everybody's, not his */ e.state === 'hurt' || (e.x = p.x + foe, e.state = 'idle'); if (t > 0.1 && p.state === 'idle' && free === null) free = t; } return free; };
  const hitT = run(1.0), missT = run(4.0); check(missT > hitT * 1.15, `whiff recovery: a hook that hits is over at ${hitT.toFixed(2)} s, one that misses at ${missT.toFixed(2)} s`); }
console.log(bad ? `FAIL ${bad}` : 'ok   strength rules'); process.exit(bad ? 1 : 0);
