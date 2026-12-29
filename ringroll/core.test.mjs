import { Lane, Roller, roll, power } from './core.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL', m); } };
ok(roll(0.75, 0).pts === 100, 'dead centre is 100'); ok(roll(0.1, 0).pts === 0 && roll(1.3, 0).pts === 0, 'too soft or too hard scores nothing');
ok(roll(0.75, 0.5).pts === 50 || roll(0.75, 0.5).pts === 40, 'off to the side drops a ring: ' + roll(0.75, 0.5).pts); ok(roll(1.0, 0).pts < 100, 'harder lands higher up and scores less here');
const L = new Lane(); for (let i = 0; i < 9; i++) { L.shoot(0.75, 0); for (let k = 0; k < 100; k++) L.update(1 / 60); }
ok(L.over && L.score === 900 && L.left === 0 && L.shoot(0.75, 0) === null, 'nine bullseyes: ' + L.score);
const R = new Roller(); let r = null, y = 0.7; for (let i = 0; i < 40; i++) { const v = i < 6 ? 0 : i < 14 ? 0.75 * 3.4 * 0.18 : 0; y -= v / 60; r = R.feed(y, 0.5, 0.5, 0.42, 0.18, 1 / 60) || r; }
ok(r && Math.abs(r.p - 0.75) < 0.12 && Math.abs(r.a) < 0.05, 'a low upward swing reads as a roll ' + JSON.stringify(r));
const H = new Roller(); let q = null, y2 = 0.5; for (let i = 0; i < 40; i++) { const v = i < 6 ? 0 : i < 14 ? 0.75 * 3.4 * 0.18 : 0; y2 -= v / 60; q = H.feed(y2, 0.5, 0.5, 0.42, 0.18, 1 / 60) || q; } ok(!q, 'a swing that ends above the chest is not a roll');
const mj = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u)); for (const cam of [30, 15]) { let seen = 0, on = 0; for (let k = 0; k < 100; k++) { const T = new Roller(), d = 0.25 + 0.025 * (k % 10); let g = null; for (let t = 0; t < 1.5; t += 1 / cam) g = T.feed(0.42 + 0.18 * (2.4 - 1.8 * mj((t - 0.4 - (k * 0.0137) % 0.07) / d)), 0.5, 0.5, 0.42, 0.18, 1 / cam) || g; if (g) { seen++; if (roll(power(g.p), 0).pts) on++; } } ok(seen === 100 && on === 100, `real swings at ${cam} pictures a second: ${seen} of 100 seen, ${on} land on a ring`); }
if (bad) process.exit(1); console.log('ringroll core ok');
