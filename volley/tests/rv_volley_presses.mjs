// a) HIT (dive) and JUMP pressed in the freeze after a spike or a super slam, against the same press just after it.  b) a pad dropping out of a two-pad match.
import {loadVolley, url, check, done, pad, press} from './rv_volley.mjs';
const C = await import(url('volley/core.js')); const which = process.argv[2] || 'dive';
if (which === 'dive') {
  // real matches from the shipped rules; at a spike by the other side the state is copied and the person presses HIT at once, in the freeze, or on the first step after it
  const copy = (m) => { const s = structuredClone({...m, rand: null}); let r = 12345; s.rand = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296; return s; };
  const out = {inn: {n: 0, dive: 0, whiff: 0}, aft: {n: 0, dive: 0, whiff: 0}};
  for (let seed = 1; seed < 60; seed++) {
    const m = C.newMatch({humans: [0, null, null, null], seed, to: 15}); m.players.forEach((p) => { p.skill = p.team ? 0.6 : 0.78; });
    for (let t = 0; t < 120 * 400 && m.phase !== 'over'; t++) {
      const me = m.players[0]; C.step(m, [m.freeze > 0 ? {mx: 0, mz: 0, a: false, b: false} : C.think(m, me, C.DT)]);
      const hot = m.events.find((e) => (e.type === 'spike' || e.type === 'super') && e.team === 1); m.events.length = 0;
      if (!hot || !(m.freeze > 0) || me.y > 0 || !['idle', 'run'].includes(me.state)) continue;
      const low = C.whenAt(m.ball, 0.5); if (!low || low.x > -0.5) continue; const far = Math.hypot(low.x - me.x, low.z - me.z); if (far < 1.6 || far > 4.5) continue;
      const go = (during) => { const q = copy(m), p = q.players[0]; const no = {mx: 0, mz: 0, a: false, b: false}; if (during) { C.step(q, [{...no, a: true}]); } while (q.freeze > 0) C.step(q, [no]); if (!during) C.step(q, [{...no, a: true}]); let dove = p.state === 'dive', wh = 0; for (let i = 0; i < 60; i++) { C.step(q, [no]); dove ||= p.state === 'dive'; wh = Math.max(wh, p.whiff); } return {dove, wh}; };
      const a = go(true), b = go(false); if (!b.dove) continue;   // only the spikes a dive can answer
      out.inn.n++; out.aft.n++; if (a.dove) out.inn.dive++; if (b.dove) out.aft.dive++; if (a.wh > 0) out.inn.whiff++;
    }
  }
  check(out.aft.dive === out.aft.n && out.aft.n > 20, `control: HIT pressed on the first moment after the freeze starts the dive ${out.aft.dive} of ${out.aft.n} times`);
  check(out.inn.dive === out.inn.n, `HIT pressed in the freeze as they spike starts the dive ${out.inn.dive} of ${out.inn.n} times; and ${out.inn.whiff} of ${out.inn.n} times the arms are then "tired" for 0.75 s`);
}
if (which === 'screen') {   // how long the freeze is on the real page, and what a press in it does
  const P = await loadVolley(); await P.menu('PLAY'); await P.menu('QUICK MATCH'); await P.menu('NORMAL');
  for (const kind of ['spike', 'super']) for (const btn of ['b']) for (const during of [true, false]) {
    const m = __slam.m; let jumped = 0; m.phase = 'rally'; m.phaseT = 0; m.touches = 3; m.poss = 1; m.last = 2; m.rally = 5; m.freeze = kind === 'super' ? 0.34 : 0.11;
    const me = m.players[0]; Object.assign(me, {x: -0.9, z: 0, y: 0, vy: 0, state: 'idle', st: 0, whiff: 0, buf: 0}); if (btn === 'a') me.x = -7;
    Object.assign(m.players[1], {x: -8, z: 3}); Object.assign(m.ball, {held: false, tossed: false, sup: kind === 'super', hot: true, x: 1.6, y: 3.9, z: 0, vx: -9, vy: 1.5, vz: 0}); m.events.length = 0;
    m.events.push({type: kind, who: 2, team: 1, x: 1.6, y: 3.9, z: 0}); const t0 = P.T.now; let frozen = 0; const code = btn === 'b' ? 'KeyK' : 'KeyJ';
    await P.frame(1000 / 60, 3); if (during) { P.key(code); await P.frame(1000 / 60); P.key(code, false); } while (m.freeze > 0 && frozen++ < 400) await P.frame(1000 / 60); const ms = Math.round(P.T.now - t0);
    if (!during) { P.key(code); await P.frame(1000 / 60); P.key(code, false); } for (let i = 0; i < 20; i++) { await P.frame(1000 / 60); if (btn === 'b' ? me.y > 0 || me.state === 'jump' : me.state === 'dive') jumped = 1; }
    check(jumped, `${kind}, ${btn === 'b' ? 'JUMP (to block)' : 'HIT (to dive)'} pressed ${during ? '50 ms into the freeze (it lasts ' + ms + ' ms on screen)' : 'just after it'}: ${jumped ? 'it happens' : 'nothing happens'}`);
  }
}
if (which === 'pads') {
  const P = await loadVolley(); await P.menu('PLAY'); await P.menu('2 PLAYERS: VERSUS'); await P.menu('EASY'); const m = __slam.m, a = pad(0), b = pad(1);
  const run = async () => { m.phase = 'rally'; m.poss = -1; Object.assign(m.ball, {held: false, x: 6, y: 50, z: 0, vx: 0, vy: 0, vz: 0}); m.players[0].x = -5; m.players[2].x = 5; const z = [m.players[0].z = 0, m.players[2].z = 0]; await P.frame(1000 / 60, 24); return [m.players[0].z, m.players[2].z].map((v) => +v.toFixed(1)); };
  a.axes[1] = 1; globalThis.pads = [a, b, null, null]; let r = await run(); check(r[0] > 0.5 && r[1] === 0, `control, two pads, player 1 pushes his stick down: player 1's kid moved ${r[0]} m, player 2's ${r[1]} m`);
  globalThis.pads = [a, null, null, null]; r = await run(); check(r[0] > 0.5 && r[1] === 0, `player 2's pad drops out, player 1 still pushes: player 1's kid moved ${r[0]} m, player 2's (the other team) ${r[1]} m`);
}
done();
