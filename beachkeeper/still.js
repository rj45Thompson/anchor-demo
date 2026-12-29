// A finished moment of a real match for the picture check: the ball just before your hand, the next spiker in the air. still.html?seed=&lanes=2&at=caught
import { createView, place } from './view.js';
import { createHud } from './hud.js';
import { newMatch, step, ROUND, arriveAt } from './core.js';
const q = new URLSearchParams(location.search), lanes = +(q.get('lanes') || 1), seedQ = +q.get('seed'), W = innerWidth, H = innerHeight, por = H > W;
await document.fonts.load("700 40px 'Chakra Petch'");
const V = await createView(document.getElementById('c'), W, H, { lanes }), hud = await createHud(document.getElementById('hud')); hud.fit(W, H, devicePixelRatio); V.fit(W, H);
let S = null;
for (let seed = seedQ || (q.get('at') ? 1 : 98823); seed < (seedQ ? seedQ + 1 : 99999) && !S; seed++) {
  const M = newMatch({ seed, lanes: Array.from({ length: lanes }, () => ({ kind: 'bot', skill: 0.95 })) });
  for (let g = 0; g < 60 * 58 && !S; g++) { step(M); if (M.t < 20) continue; const L = M.lanes[0];
    if (q.get('at') === 'caught') { if (L.balls.some((b) => b.touched && b.kind === (q.get('kind') || 'normal') && M.t - b.caughtAt > 0.05 && M.t - b.caughtAt < 0.1)) S = M; continue; }
    const a = L.balls.find((b) => b.state === 'fly' && b.kind === 'normal' && !b.touched && arriveAt(b) - M.t < 0.15 && arriveAt(b) - M.t > 0.125 && b.spiker === 0 && !b.feint && b.tx > 0.1 && b.tx < 0.95 && b.ty > 0.9 && b.ty < 1.45), b2 = L.balls.find((b) => b !== a && b.kind === 'normal' && b.hitAt - M.t > 0 && b.hitAt - M.t < 0.2 && b.spiker === 0);
    if (a && b2 && !L.burning && L.balls.every((b) => (b.touched ? M.t - b.caughtAt > 0.34 : b.state !== 'done')) && L.balls.filter((b) => !b.touched).length === 2) { S = M; const h = L.hands; h[1].x = a.tx + 0.24; h[1].y = a.ty - 0.31; h[0].x = -0.6; h[0].y = por ? 0.2 : 0.26; } }   // the still: the right hand reaches into the ring, the left one waits
}
window.__found = !!S; S ||= newMatch({ seed: 1 });
let t = 10; for (let i = 0; i < 90; i++) { place(V, S, 0.016); V.frame(t, 0.016); t += 0.016; if (i % 10 === 0) await new Promise(requestAnimationFrame); }
hud.draw({ score: S.lanes[0].score, left: Math.max(0, ROUND - S.t) | 0, combo: S.lanes[0].combo, mult: S.lanes[0].mult });
await new Promise((r) => setTimeout(r, 900)); V.fit(W, H); for (let i = 0; i < 3; i++) { V.frame(t, 0.016); t += 0.016; }
const R = V.renderer.info; window.__info = { calls: R.render.calls, tris: R.render.triangles, geo: R.memory.geometries, tex: R.memory.textures, t: S.t }; window.__V = V; window.__done = true;
(function loop() { place(V, S, 0); V.frame(t, 0); if (!window.__stop) setTimeout(loop, 300); })();
