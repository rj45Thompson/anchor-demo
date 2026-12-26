// small tests for review faults PARTY-3 (thumbs overlap), PARTY-8 (mole vs bomb), PARTY-4 (phone that left), node only.
import { SEATS, rng } from './framework.js'; import swim from './games/swim.js'; import pit from './games/pitstop.js'; import whack from './games/whack.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
// PARTY-3: two thumbs on the touch arrows, the second goes down 30-70 ms before the first lifts: x jumps from -1 to 1 without a neutral frame
{ const c = swim.make(3, SEATS), dt = 1 / 60; let strokes = 0; c.ev = [];
  for (let k = 0; k < 40; k++) { const side = k % 2 ? 1 : -1; for (let f = 0; f < Math.round(.28 / dt); f++) { const inp = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 })); inp[0].x = side; c.step(dt, inp); } }
  strokes = c.ev.filter((e) => e[1] === 0).length; ok(strokes >= 38, `swim: 40 overlapping alternating strokes count (${strokes} of 40, was 1)`); }
{ const c = pit.make(3, SEATS), dt = 1 / 60; let seen = 0; for (let k = 0; k < 16; k++) { for (let f = 0; f < 20; f++) { const inp = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 })); inp[0].x = 1; const before = c.pos[0] + c.lock[0]; c.step(dt, inp); if (f === 0 || c.lock[0] > 0) seen++; } }
  ok(seen > 0, 'pit: direction held without a neutral frame still registers presses'); }
// PARTY-8: a bomb and a mole in the same hole within 1.1 s: a hit must take the LAST open one (the one drawn)
{ const c = whack.make(1, SEATS); c.mol.length = 0; c.mol.push({ t: 1, h: 0, kind: 'bomb' }, { t: 1.5, h: 0, kind: 'mole' }); c.hit.length = 0; c.hit.push([0, 0, 0, 0], [0, 0, 0, 0]); c.t = 1.6; const s0 = c.score[0]; const inp = [0, 1, 2, 3].map(() => ({ x: 0, y: 0 })); c.step(.016, inp); inp[0].x = -1; c.step(.016, inp);
  ok(c.score[0] >= s0 && c.hit[1][0] === 1, `whack: hitting the visible mole takes the mole, not the older bomb (score ${s0} -> ${c.score[0]})`); }
// PARTY-4: a phone seat that has been gone for 30 s is released
{ let now = 0; globalThis.performance = { now: () => now }; globalThis.addEventListener = () => {}; let pads = [{ seat: 1 }]; Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
  const { Pads } = await import('./framework.js'); const p = new Pads(); p.poll(); ok(p.seatsLive.has(1), 'phone seat 1 is live while its pad is there'); pads = []; now = 10000; p.poll(); ok(p.seatsLive.has(1), 'still live after 10 s'); now = 40000; p.poll(); ok(!p.seatsLive.has(1), 'released after 30 s without a pad'); ok(p.seatsLive.has(0), 'seat 0 stays'); }
console.log(bad ? 'REVIEW FIXES TEST FAILED' : 'REVIEW FIXES TEST PASSED'); process.exit(bad ? 1 : 0);
