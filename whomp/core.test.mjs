import { Lane, level, HOLES } from './core.js';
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
if (bad) process.exit(1); console.log('whomp core ok');
