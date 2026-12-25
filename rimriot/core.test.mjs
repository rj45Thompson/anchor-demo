import { Lane, Thrower, launch, step } from './core.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL', m); } };
const run = (L, f) => { for (let i = 0; i < 900; i++) { f?.(); L.update(1 / 60); } };
const L = new Lane(); L.shoot(0.9, 0); run(L); ok(L.score === 3 && L.streak === 1 && L.left === 4, 'the perfect throw is a swish worth 3: ' + L.score);
const M = new Lane(); M.shoot(0.2, 0); run(M); ok(M.score === 0 && M.streak === 0, 'a weak throw misses');
const S = new Lane(); run(S, () => { if (S.cool === 0) S.shoot(0.9, 0); }); ok(S.over && S.best === 5 && S.score === 15 && S.paid === 3 && S.msg === 'PERFECT!', 'five swishes: ' + S.score + ' paid ' + S.paid + S.msg);
const D = new Lane(); let k = 0; run(D, () => { if (D.cool === 0 && k < 5) { D.shoot(k === 3 ? 0.2 : 0.9, 0); k++; } }); ok(D.over && D.best === 3 && D.paid === 1 && D.score === 12, 'a streak of 3 pays 1: ' + D.best + D.paid);
ok(D.shoot(0.7, 0) === null, 'no sixth ball');
{ const O = new Lane(), b = [1, 2, 3, 4, 5].map(() => { O.cool = 0; return O.shoot(0.9, 0); }); for (const [i, m] of [[1, true], [2, true], [4, true], [0, false], [3, false]]) O.settle(b[i], m); ok(O.best === 2 && O.streak === 1, 'balls that come down out of order: the streak follows the throws: ' + O.best + O.streak); }
const th = new Thrower(); let r = null, y = 0.7; for (let i = 0; i < 40; i++) { const v = i < 6 ? 0 : i < 14 ? 0.9 * 5.5 * 0.18 : 0; y -= v / 60; r = th.feed(y, 0.5, 0.5, 0.18, 1 / 60) || r; }
ok(r && Math.abs(r.p - 0.9) < 0.12 && Math.abs(r.a) < 0.05, 'push-up gesture is read as a throw: ' + JSON.stringify(r));
const th2 = new Thrower(); let q = null, y2 = 0.7; for (let i = 0; i < 60; i++) { y2 -= 0.002; q = th2.feed(y2, 0.5, 0.5, 0.18, 1 / 60) || q; } ok(!q, 'slow lifting is not a throw');
if (bad) process.exit(1); console.log('rimriot core ok');
