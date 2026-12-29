// One moment of a real round for the picture check: somebody who aims (rules.js Aimer) is in the middle of a stroke. still.html?seed=&f= (which round, how many sixtieths of a second into it) &dull=1
import { createView, place } from './view.js';
import { createHud } from '../beachkeeper/hud.js';
import { Round, Aimer, SKILL, ROUND_S } from './rules.js';
const q = new URLSearchParams(location.search), W = innerWidth, H = innerHeight, por = H > W, seed = +(q.get('seed') || (por ? 1 : 385)), stop = +(q.get('f') || (por ? 1273 : 1281)), $ = (v) => document.getElementById(v);
const V = await createView($('c'), W, H), hud = await createHud($('hud')); hud.fit(W, H, devicePixelRatio);
await new Promise((r) => setTimeout(r, 1200)); V.fit(W, H);   // the painted sky and sand come in behind
const R = new Round({ seed, tall: V.por, blade: q.get('dull') ? { rest: 1e9 } : {} }), A = new Aimer(seed, SKILL(0.97)); if (q.get('dull')) R.blades[0].forEach((b) => { b.ready = false; });
for (let f = 0; f <= stop; f++) { A.hands(R).forEach((p, i) => R.hand(0, i, p)); const ev = R.update(1 / 60); if (f > stop - 240) { place(V, R, ev, 1 / 60); V.crowd.tick(R.t, 1 / 60, Math.min(1, V.cheer), null); } }
hud.draw({ score: R.score[0], left: Math.ceil(ROUND_S - R.t) }); for (let i = 0; i < 3; i++) { V.frame(R.t, 0.016); await new Promise(requestAnimationFrame); }
const I = V.renderer.info; window.__info = { calls: I.render.calls, tris: I.render.triangles, geo: I.memory.geometries, tex: I.memory.textures, t: R.t, got: R.blades[0].map((b) => b.s?.got?.length), left: R.things.map((o) => o.type + o.id) }; window.__V = V; window.__R = R; window.__done = true;
