// node beachkeeper/hud.test.mjs : two words never lie over each other (GOAL! and +6 when the chest opens), on both shapes of phone
import { clear } from './hud.js';
let bad = 0; const ok = (c, s) => { console.log(c ? 'PASS' : 'FAIL', s); if (!c) bad++; };
for (const [W, H] of [[844, 390], [390, 844]]) {
  const box = (p, t) => { const w = p.s.length * p.size * 0.55; return { x: Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, p.x)), y: Math.max(p.low || 0, p.life > 0.9 && W > H ? p.size * 0.62 : 84, p.y - 30 * (t - p.t)), w, h: p.size }; };
  let s = 5, worst = 9, low = 0, most = 0; const r = () => (s = s * 16807 % 2147483647) / 2147483647, WORDS = [['GOAL!', 40, 1.2], ['+6', 46, 0.7], ['X4 +20', 40, 0.7], ['STAR!', 40, 1.2], ['DINO!', 32, 1.1]];
  for (let round = 0; round < 400; round++) { let pops = [], t = 0; for (let i = 0; i < 4; i++) { const [w, size, life] = WORDS[r() * WORDS.length | 0]; pops = clear(pops, { s: w, x: W * (0.3 + 0.4 * r()), y: H * (0.1 + 0.4 * r()), size, life, t }, box, t); most = Math.max(most, pops.length); const end = t + 0.05 + 0.5 * r(); for (; t < end; t += 1 / 60) { pops = pops.filter((p) => t - p.t < p.life); for (const a of pops) { low = Math.max(low, box(a, t).y); for (const b of pops) if (a !== b) { const A = box(a, t), B = box(b, t); if (Math.abs(A.x - B.x) < (A.w + B.w) / 2) worst = Math.min(worst, Math.abs(A.y - B.y) / ((A.h + B.h) / 2)); } } } } }
  ok(worst > 0.9, `${W}x${H}: words over each other at least ${worst.toFixed(2)} of their height apart`); ok(low < H * 0.8, `${W}x${H}: the lowest word at ${Math.round(low)} of ${H}`); ok(most > 1, `${W}x${H}: still up to ${most} words at once`);
}
const box = (p) => ({ x: p.x, y: p.y, w: 80, h: 30 }), one = clear([{ s: 'A', x: 0, y: 0, life: 1, t: 0 }], { s: 'B', x: 200, y: 0, life: 1, t: 0.1 }, box, 0.1); ok(one[1].y === 0, 'a word with room stays where it was asked for'); ok(clear([{ s: 'A', x: 0, y: 0, life: 1, t: 0 }], { s: 'B', x: 0, y: 0, life: 1, t: 0.9 }, box, 0.9).length === 1, 'a word that is nearly gone makes room');
console.log(bad ? 'hud: ' + bad + ' wrong' : 'hud ok'); process.exit(bad ? 1 : 0);
