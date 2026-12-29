import { Lane, power, launch, step } from './core.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL', m); } };
const run = (L, f) => { for (let i = 0; i < 900; i++) { f?.(); L.update(1 / 60); } };
const L = new Lane(); L.shoot(0.9, 0); run(L); ok(L.score === 3 && L.streak === 1 && L.left === 4, 'the perfect throw is a swish worth 3: ' + L.score);
const M = new Lane(); M.shoot(0.2, 0); run(M); ok(M.score === 0 && M.streak === 0, 'a weak throw misses');
const S = new Lane(); run(S, () => { if (S.cool === 0) S.shoot(0.9, 0); }); ok(S.over && S.best === 5 && S.score === 15 && S.paid === 3 && S.msg === 'PERFECT!', 'five swishes: ' + S.score + ' paid ' + S.paid + S.msg);
const D = new Lane(); let k = 0; run(D, () => { if (D.cool === 0 && k < 5) { D.shoot(k === 3 ? 0.2 : 0.9, 0); k++; } }); ok(D.over && D.best === 3 && D.paid === 1 && D.score === 12, 'a streak of 3 pays 1: ' + D.best + D.paid);
ok(D.shoot(0.7, 0) === null, 'no sixth ball');
{ const O = new Lane(), b = [1, 2, 3, 4, 5].map(() => { O.cool = 0; return O.shoot(0.9, 0); }); for (const [i, m] of [[1, true], [2, true], [4, true], [0, false], [3, false]]) O.settle(b[i], m); ok(O.best === 2 && O.streak === 1, 'balls that come down out of order: the streak follows the throws: ' + O.best + O.streak); }
for (const [v, inn] of [[5.6, false], [6.6, true], [9, true], [11, true], [15, false]]) { const Q = new Lane(); Q.shoot(power(v), 0); run(Q); ok((Q.score > 0) === inn, 'a hand at ' + v + ' shoulder widths a second goes in: ' + inn); }   // seeing the throw itself: core/motion/motion.test.mjs
if (bad) process.exit(1); console.log('rimriot core ok');
