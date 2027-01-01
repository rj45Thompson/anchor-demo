// Chain cancels and combo scaling. A landed light blow may be cancelled into a stronger one; never into a weaker one, never before it lands; each blow in a string hurts a tenth less.
//   node brawler/tests/cancel.mjs
import * as C from '../core.js';
const DT = 1 / 240; let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const setup = (dx) => { const g = C.newGame({seed: 3}); g.spawnT = 1e9; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.x += 50; }); const p = g.players[0]; p.hp = 1e5; p.face = 1;
  for (let i = 0; i < 60; i++) C.step(g, 1 / 60, [{}]); const e = C.spawnForTest(g, 'baker', p.x + dx, p.z); e.hp = 1e5; e.stats && (e.stats.defence = 99); return {g, p, e}; };
const when = (first, second, dx, at = 0.2) => { const {g, p, e} = setup(dx); let started = null, t = 0; const log = [];
  for (; t < 1.5; t += DT) { const inp = {move: t < DT * 2 ? first : (t >= at && t < at + DT * 2 ? second : undefined)}; C.step(g, DT, [inp]); if (p.state === 'attack' && p.move === second && started === null) started = t; e.state === 'hurt' || (e.x = p.x + dx, e.state = 'idle'); }
  return started; };
const jabEnd = C.MOVES.jab.dur;
const c1 = when('jab', 'hook', 1.0, 0.2); check(c1 !== null && c1 < jabEnd - 0.01, `jab (landed) -> hook starts at ${c1?.toFixed(2)} s, before the jab would have ended (${jabEnd} s)`);
const c2 = when('jab', 'hook', 3.0, 0.2); check(c2 === null || c2 > C.MOVES.jab.b + 0.04, `jab that whiffs -> hook comes only when the jab is over (${c2?.toFixed(2)} s)`);
const c3 = when('hook', 'jab', 1.0, 0.3); check(c3 === null || c3 >= C.MOVES.hook.dur - 0.02, `hook -> jab is not a cancel (${c3?.toFixed(2)} s, hook lasts ${C.MOVES.hook.dur} s)`);
const c4 = when('hook', 'upper', 1.0, 0.3); check(c4 !== null && c4 < C.MOVES.hook.dur - 0.01, `hook (landed) -> uppercut cancels at ${c4?.toFixed(2)} s`);
{ const {g, p, e} = setup(1.0); const hps = []; let hp = e.hp; for (let i = 0; i < 4; i++) { e.inv = 0; e.state = 'hurt'; e.stagger = 5; C.damage(g, e, 10, 1, 0, false, p); hps.push(Math.round((hp - e.hp) * 10) / 10); hp = e.hp; }
  check(hps[0] > hps[1] && hps[1] > hps[2] && hps[2] > hps[3], `combo scaling: four blows in a string do ${hps.join(', ')}`); }
{ const {g, p} = setup(3.0); const seq = []; let last = ''; const rec = () => { const k = p.state + ':' + (p.move || ''); if (k !== last) { last = k; seq.push(k); } };
  C.step(g, 1 / 60, [{move: 'upper'}]); rec(); C.step(g, 1 / 60, [{}]); rec(); C.step(g, 1 / 60, [{special: true, cancel: true}]); rec(); for (let i = 0; i < 40; i++) { C.step(g, 1 / 60, [{}]); rec(); }
  check(seq.join('>') === 'attack:upper>attack:spin', `chord (heavy punch + heavy kick): the first finger's uppercut is taken back and the special runs (${seq.join(' > ')})`); }
console.log(bad ? `FAIL ${bad}` : 'ok   cancels and scaling'); process.exit(bad ? 1 : 0);
