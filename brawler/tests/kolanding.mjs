// where a knocked-out body lands: sideways distance, peak height, air time, slide, for every kind and the moves that finish.   node brawler/tests/kolanding.mjs
import * as C from '../core.js';
export function land(kind, mv, opts = {}) {
  const g = C.newGame(); const p = g.players[0]; C.enterArea(g, 'spin', 20); p.x = 20; p.z = 2.2; p.face = 1;
  const f = C.spawnForTest(g, kind, 21.1, 2.2); f.hp = 1; f.z = 2.2; const m = C.MOVES[mv];
  C.damage(g, f, 999, 1, m.kb, !!m.down, Object.assign(Object.create(p), {state: 'attack', move: mv, hits: [], t: 0.2}));
  const x0 = f.x; let t = 0, ymax = 0, tl = null, bounces = 0, vyPrev = 0, xl = null;
  for (; t < 6; t += 1 / 60) {
    const vy = f.vy; C.step(g, 1 / 60, [{}]); ymax = Math.max(ymax, f.y);
    if (tl === null && f.y <= 0 && t > 0.1) { tl = t; xl = f.x - x0; }
    if (f.y <= 0 && vy < -1 && f.vy > 0) bounces++;
    if (tl !== null && Math.abs(f.vx) < 0.05 && f.y <= 0) break;
  }
  return {kind, mv, state: f.state, hp: f.hp, landAt: +(tl ?? -1).toFixed(2), landDx: +(xl ?? -1).toFixed(2), restDx: +(f.x - x0).toFixed(2), ymax: +ymax.toFixed(2), bounces, rest: +t.toFixed(2)};
}
if (process.argv[1].endsWith('kolanding.mjs')) {
  let n = 0, bad = 0; const check = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
  const kinds = Object.keys(C.KINDS).filter((k) => C.KINDS[k].team === 1);
  for (const kind of kinds) for (const mv of ['jab', 'kick', 'heavykick', 'upper', 'turnkick']) {
    const r = land(kind, mv); if (process.env.KOLOG) console.log(JSON.stringify(r));
    check(r.state === 'ko', kind + '/' + mv + ' is knocked out');
    check(r.restDx > 0.5 && r.restDx <= 2.8, kind + '/' + mv + ': the body comes to rest ' + r.restDx + ' m from the blow (inside 2.8 m, so the camera frames it at 390 px wide)');
    check(r.bounces === 1, kind + '/' + mv + ': one bounce (' + r.bounces + ')');
    check(r.ymax <= 0.7 && r.landAt < 0.7, kind + '/' + mv + ': a low arc that lands within 0.7 s');
  }
  const small = land('pigeon', 'heavykick').restDx, big = land('baker', 'heavykick').restDx; check(big < small, 'heavier kinds fly less');
  console.log(`kolanding: ${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
}
