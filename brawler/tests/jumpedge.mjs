// The new low jump in the awkward places: landing on a foe, on or against a prop, at the arena edge, being hit in the air or in the crouch, a jump kick, a foe's jump kick.
// After each case the player is left alone for 4 s and must be back on the ground, idle (or down/getting up and then idle), with nothing stuck: y 0, vy 0, no takeoff, no landing timer,
// finite numbers, x inside the street.  node brawler/tests/jumpedge.mjs
import * as C from '../core.js';
const DT = 1 / 60; let bad = 0;
const finite = (f) => [f.x, f.y, f.z, f.vx, f.vy, f.vz, f.hp].every(Number.isFinite);
function settle(g, p, label, secs = 4) {
  let minY = 0, nan = false;
  for (let t = 0; t < secs; t += DT) { C.step(g, DT, [{}]); minY = Math.min(minY, p.y); if (!finite(p)) nan = true; }
  const A = C.AREAS[g.area], inside = p.x >= -0.01 && p.x <= A.length + 0.01;
  const ok = !nan && minY >= -1e-6 && p.y === 0 && p.vy === 0 && !(p.takeoff > 0) && !(p.landT > 0) && ['idle', 'ko'].includes(p.state) && inside;
  if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (ok ? '' : `  state ${p.state} y ${p.y} vy ${p.vy} takeoff ${p.takeoff} landT ${p.landT} x ${p.x.toFixed(2)} minY ${minY} nan ${nan}`));
}
const fresh = () => { const g = C.newGame({seed: 11}); g.spawnT = 1e9; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.x += 50; }); const p = g.players[0]; p.hp = 1e5; for (let i = 0; i < 30; i++) C.step(g, DT, [{}]); return [g, p]; };
const run = (g, secs, inpAt) => { for (let t = 0; t < secs; t += DT) C.step(g, DT, [inpAt(t)]); };
// 1. straight up and down, standing on a foe
{ const [g, p] = fresh(); const f = C.spawnForTest(g, 'baker', p.x, p.z); f.state = 'idle'; run(g, 0.8, (t) => ({jump: t < 0.05})); f.state = 'ko'; f.hp = 0; f.x += 60; settle(g, p, 'jump straight up on top of a foe'); }
// 1b. after a landing on a foe the two bodies are not inside each other
{ const [g, p] = fresh(); const f = C.spawnForTest(g, 'baker', p.x + 0.1, p.z); f.state = 'idle'; f.hp = 1e5; run(g, 1.0, (t) => ({jump: t < 0.05})); const d = Math.abs(f.x - p.x); const ok = d >= 0.4 || Math.abs(f.z - p.z) >= 0.4; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + `landing on a foe pushes the two apart (${d.toFixed(2)} m)`); }
// 2. running jump into a foe and through him
{ const [g, p] = fresh(); const f = C.spawnForTest(g, 'bigcoo', p.x + 1.0, p.z); f.state = 'idle'; run(g, 1.0, (t) => ({x: 1, jump: t < 0.05})); f.state = 'ko'; f.hp = 0; f.x += 60; settle(g, p, 'running jump into a boss'); }
// 3. into and over every prop on the street
for (const id of ['spin', 'market', 'yards']) { const g = C.newGame({seed: 12}); C.enterArea(g, id, 3); g.spawnT = 1e9; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.x += 80; }); const p = g.players[0]; p.hp = 1e5;
  const o = g.objects[0]; if (o) { p.x = o.x - 1.4; p.z = o.z; } run(g, 3, (t) => ({x: 1, jump: (t * 60 | 0) % 40 < 3})); settle(g, p, `jumping into props on ${id}`); }
// 4. the arena edges, jumping outward from both ends, and against a locked street
{ const [g, p] = fresh(); p.x = 0.7; run(g, 1.2, () => ({x: -1, jump: true})); settle(g, p, 'jump out of the left edge'); }
{ const [g, p] = fresh(); const L = C.AREAS[g.area].length; p.x = L - 0.7; run(g, 1.2, () => ({x: 1, jump: true})); settle(g, p, 'jump out of the right edge'); }
{ const [g, p] = fresh(); g.lock = {lo: p.x - 2, hi: p.x + 2}; run(g, 1.5, () => ({x: 1, jump: true})); g.lock = null; settle(g, p, 'jump against a street lock'); }
// 5. hit at every moment of the jump, with and without a knockdown, by a foe and by a boss
for (const [label, dmg, down, kind] of [['light', 6, false, 'baker'], ['knockdown', 22, true, 'baker'], ['boss slam', 32, true, 'bigcoo']]) for (let at = 0; at <= 0.6; at += 0.04) {
  const [g, p] = fresh(); const f = C.spawnForTest(g, kind, p.x + 1.0, p.z); let hit = false;
  for (let t = 0; t < 0.8; t += DT) { C.step(g, DT, [{jump: t < 0.05}]); if (!hit && t >= at) { hit = true; C.damage(g, p, dmg, 1, 5, down, f); f.state = 'ko'; f.hp = 0; f.x += 60; /* one blow, then the foe is gone */ } }
  const before = bad; settle(g, p, `hit (${label}) ${at.toFixed(2)} s into the jump`, 5); if (bad === before) continue;
}
// 6. the player's own jump kick, and a foe's
{ const [g, p] = fresh(); run(g, 1.4, (t) => ({x: 1, jump: t < 0.05, kick: t > 0.25 && t < 0.3})); settle(g, p, 'running jump kick'); }
for (const kind of ['auditor', 'karate', 'presser']) { const [g, p] = fresh(); const f = C.spawnForTest(g, kind, p.x + 2.5, p.z); let kicked = false;
  for (let t = 0; t < 12; t += DT) { C.step(g, DT, [{}]); if (f.state === 'attack' && f.move === 'jumpkick') kicked = true; if (f.state === 'ko') break; }
  const fok = [f.x, f.y, f.vy].every(Number.isFinite) && f.y >= -1e-6; if (!fok) bad++; console.log((fok ? 'ok   ' : 'FAIL ') + `${kind} foe jump kick (${kicked ? 'thrown' : 'not thrown in 12 s'}): finite, never under the floor`); }
console.log(bad ? `FAIL ${bad}` : 'ok   the jump holds up in every awkward place'); process.exit(bad ? 1 : 0);
