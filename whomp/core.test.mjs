import { Lane, level, HOLES, ROUND, WAVE, WAVES, REST, waveOf, resting } from './core.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL', m); } };
ok(level(50).up < level(0).up && level(50).gap < level(0).gap && level(50).many > level(0).many && level(50).decoy > level(0).decoy, 'ramps');
const L = new Lane(7); let t = 0, hits = 0;
for (let i = 0; i < 600; i++) { t += 0.05; L.update(0.05, t); const k = L.holes.findIndex((h) => h && h.kind !== 'decoy' && h.age > 0.2); if (k >= 0 && L.strike(k, t)) hits++; }
ok(hits > 10 && L.score > 0 && L.best >= 3, 'a perfect player scores and combos');
const D = new Lane(3); t = 0; let wrong = 0;
for (let i = 0; i < 900 && !wrong; i++) { t += 0.05; D.update(0.05, t + 30); const k = D.holes.findIndex((h) => h && h.kind === 'decoy' && h.age > 0.2); if (k >= 0) { D.score = 100; wrong = D.strike(k, t) === 'wrong' ? 1 : 0; } }
ok(wrong && D.score === 75 && D.combo === 0, 'decoy costs 25 and the combo');
const M = new Lane(5); t = 0; for (let i = 0; i < 400; i++) { t += 0.05; M.update(0.05, t); } ok(M.missed > 5 && M.combo === 0, 'unhit moles are missed');
const A = new Lane(9), B = new Lane(9); A.update(1.2, 1.2); B.update(1.2, 1.2); ok(JSON.stringify(A.holes) === JSON.stringify(B.holes), 'same seed, same lane');
const Hm = new Lane(11); let ht = 0, got = [];
for (let i = 0; i < 2400 && !got.length; i++) { ht += 0.05; Hm.update(0.05, ht + 20); const k = Hm.holes.findIndex((h) => h && h.kind === 'helmet' && h.age > 0.2); if (k >= 0) { const a = Hm.strike(k, ht), b = Hm.strike(k, ht + 0.01); got = [a, b]; } }
ok(got[0] === 'dink' && got[1] === 'helmet' && Hm.score >= 25, 'a helmet takes two whomps and pays 25+');
ok(ROUND === WAVE * WAVES && [0, 19, 20, 41, 60].map(waveOf).join() === '0,0,1,2,2', 'three waves fill the round');
for (let w = 1; w < WAVES; w++) ok(level(w * WAVE).gap > level(w * WAVE - 0.01).gap && level(w * WAVE).gap < level((w - 1) * WAVE).gap && level((w + 1) * WAVE - 0.01).gap < level(w * WAVE - 0.01).gap, `wave ${w + 1} starts calmer than the last one ended, and gets faster than it`);
ok(resting(WAVE - REST / 2) && !resting(WAVE + 1) && !resting(ROUND - 1), 'a breath between waves, none at the end');
{ const C = new Lane(1), hit = (t) => { C.holes[0] = { kind: 'mole', age: 0.3, life: 9, hit: false, hp: 1 }; C.strike(0, t); }; let t = WAVE - REST - 0.1; for (const _ of [0, 1, 2]) hit(t); while (t < WAVE + 1) { t += 1 / 60; C.holes.fill(null); C.update(1 / 60, t); } hit(t); ok(C.combo === 4, 'the breath between waves keeps the combo'); }
// a made-up player with a person's reaction: sees a mole after 0.3 to 0.55 s, one whomp at a time, slips now and then. Every wave must stay playable and pay more than the one before
const play = (seed, see, slip) => { const L = new Lane(seed), out = Array.from({ length: WAVES }, () => ({ up: 0, hit: 0, pts: 0 })); let q = seed * 7 + 1, busy = 0; const r = () => ((q = q * 16807 % 2147483647) / 2147483647), old = new Set();
  for (let t = 0; t < ROUND; t += 1 / 60) { L.update(1 / 60, t); const w = out[waveOf(t)]; for (const h of L.holes) if (h && !old.has(h)) { old.add(h); h.see = see + r() * 0.25; h.skip = r() < slip; if (h.kind !== 'decoy') w.up++; } if ((busy -= 1 / 60) > 0) continue; const k = L.holes.findIndex((h) => h && !h.hit && h.kind !== 'decoy' && !h.skip && h.age > h.see); if (k < 0) continue; busy = 0.24; const a = L.score, s = L.strike(k, t); if (s && s !== 'dink') { w.hit++; w.pts += L.score - a; } } return { score: L.score, w: out }; };
const crowd = (see, slip) => { const g = Array.from({ length: 200 }, (_, i) => play(i + 1, see, slip)), sum = (f) => g.reduce((a, x) => a + f(x), 0); return { score: Math.round(sum((x) => x.score) / 200), sorted: g.map((x) => x.score).sort((a, b) => a - b), waves: [0, 1, 2].map((w) => ({ rate: +(sum((x) => x.w[w].hit) / sum((x) => x.w[w].up)).toFixed(2), up: +(sum((x) => x.w[w].up) / 200).toFixed(1), pts: Math.round(sum((x) => x.w[w].pts) / 200) })) }; };
for (const [nm, see, slip] of [['slow', 0.5, 0.2], ['normal', 0.3, 0.1], ['quick', 0.2, 0.03]]) { const c = crowd(see, slip); console.log(nm, c.score, 'p10', c.sorted[20], 'p90', c.sorted[180], JSON.stringify(c.waves)); if (nm === 'normal') { ok(c.waves[2].rate > 0.5, 'a normal player still gets over half in the last wave'); ok(c.waves[0].up < c.waves[1].up && c.waves[1].up < c.waves[2].up, 'more moles every wave'); } }
if (bad) process.exit(1); console.log('whomp core ok');
