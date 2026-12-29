// Pillow Royale: a person's single press must swing (the input hub reports held=true on every press), a held press is the guard.
// node pillow_tap.test.mjs   (failed before the fix: 0 swings from presses that came with h:true)
import pillow from './games/pillow.js'; import { SEATS } from './framework.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const dt = 1 / 60, blank = () => ({ a: false, h: false, x: 0, y: 0, n: 0 });
function play(press) { const c = pillow.make(5, SEATS); let sw = 0, was = 0, guard = 0; for (let f = 0; f < 60 * 12 && !c.done; f++) { const inp = [0, 1, 2, 3].map(blank); press(inp[0], f); c.step(dt, inp); if (c.sw[0] > 0 && !was) sw++; was = c.sw[0] > 0; if (c.grd[0]) guard++; } return { sw, guard, hp: c.hp.slice() }; }
const tapHub = (i, f) => { if (f % 60 < 6) { i.h = true; if (f % 60 === 0) { i.a = true; i.n = 1; } } };   // 90 ms press once a second: the hub sends h on every frame of it, a only on the first
const slow = play((i, f) => { if (f % 66 < 6) { i.h = true; if (f % 66 === 0) { i.a = true; i.n = 1; } } }); ok(slow.sw >= 10, `a tap every 1.1 s (swing .55 s + cooldown .5 s = 1.05 s) swings every time (${slow.sw} of ~10 in 12 s)`);
const t = play(tapHub); ok(t.sw >= 11, `a tap EVERY second with h:true: ${t.sw} of 12 swing (a tap during the swing/cooldown is kept 0.4 s and swings as soon as it can; before: 6)`); ok(t.guard < 12 * 6, `taps are not guard (${t.guard} frames)`);
const hold = play((i, f) => { if (f > 30 && f < 150) i.h = true; }); ok(hold.guard > 60, `a held press is the guard (${hold.guard} frames)`);
const bare = play((i, f) => { if (f % 60 === 0) { i.a = true; i.n = 1; } }); ok(bare.sw >= 5, `control: a without h swings (${bare.sw})`);
{ const c = pillow.make(5, SEATS); for (let f = 0; f < 90; f++) { const inp = [0, 1, 2, 3].map(blank); if (f >= 20 && f < 70) { inp[0].a = f === 20; inp[0].n = f === 20 ? 1 : 0; inp[0].h = true; } if (f === 12) { inp[3].a = true; inp[3].n = 1; } c.step(dt, inp); } ok(c.hp[0] === 5 && c.stun[3] > 0, `a real press (a and h together), held, guards the rival's hit (hp ${c.hp[0]}, rival stunned ${c.stun[3] > 0})`); }
console.log(bad ? 'PILLOW TAP TEST FAILED' : 'PILLOW TAP TEST PASSED'); process.exit(bad ? 1 : 0);
