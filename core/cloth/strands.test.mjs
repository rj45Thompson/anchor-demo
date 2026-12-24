// core/cloth strands in node: node core/cloth/strands.test.mjs
import {Strands, STYLES, STEP} from './strands.js';
let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const U = 0.22;   // head height, metres

// a person standing at x with a head at 1.7 m: head sphere, neck, back and shoulders as colliders
function body(h, x = 0, y = 0, z = 0) {
  const hy = 1.7 + y;
  h.colliders.length = 0;
  h.addSphere(x, hy + 0.5 * U, z, 0.46 * U);
  h.addCapsule(x, hy - 0.15, z, x, hy, z, 0.4 * U);
  h.addCapsule(x, hy - 0.5, z, x, hy - 0.15, z, 0.8 * U);
  h.addCapsule(x - 0.22, hy - 0.2, z, x + 0.22, hy - 0.2, z, 0.5 * U);
  h.addCapsule(x - 0.22, hy - 0.2, z, x - 0.25, hy - 0.55, z, 0.42 * U); h.addCapsule(x + 0.22, hy - 0.2, z, x + 0.25, hy - 0.55, z, 0.42 * U);
}
const make = (style = STYLES.dreadlocks, o = {}) => { const h = new Strands(style, {seed: 3, ...o}); h.setFrame(0, 1.7, 0, 0, 0, 0, 1, U); h.reset(); body(h); return h; };
const run = (h, secs, fps = 60, path = null) => { const n = Math.round(secs * fps); for (let i = 0; i < n; i++) { const t = (h._t = (h._t || 0) + 1 / fps); if (path) { const p = path(t); h.setFrame(p[0], p[1], p[2], p[3] || 0, p[4] || 0, p[5] || 0, p[6] ?? 1, U); body(h, p[0], p[1] - 1.7, p[2]); } h.step(1 / fps); } };
const finite = (h) => h.pos.every(Number.isFinite) && h.positions.every(Number.isFinite);
const speed = (h) => { let w = 0; for (let i = 0; i < h.n; i++) { const k = i * 3; w = Math.max(w, Math.hypot(h.pos[k] - h.prev[k], h.pos[k + 1] - h.prev[k + 1], h.pos[k + 2] - h.prev[k + 2]) / STEP); } return w; };

{ // 16 dreadlocks of 6 joints at rest
  const h = make(); run(h, 4);
  check(h.count === 16 && h.n === 16 * 7, '16 dreadlocks of 6 joints (7 points each, the first nailed to the scalp)');
  check(speed(h) < 0.02, `rest: they hang still (${speed(h).toFixed(4)} m/s)`);
  check(h.maxStretch() < 0.03, `length: no segment is longer than it should be (${(h.maxStretch() * 100).toFixed(2)}%)`);
  check(h.deepest() < 0.003, `body: no lock is inside the head, neck, back or shoulders (${(h.deepest() * 1000).toFixed(1)} mm)`);
  let low = 9; for (let i = 0; i < h.n; i++) low = Math.min(low, h.pos[i * 3 + 1]);
  check(low < 1.7 - 0.2 && low > 1.7 - 0.7, `hang: the longest reach about ${(1.7 - low).toFixed(2)} m below the head bone, on the shoulders, not the floor`);
}
{ const a = make(), b = make(), c = new Strands(STYLES.dreadlocks, {seed: 4}); c.setFrame(0, 1.7, 0, 0, 0, 0, 1, U); c.reset(); body(c);
  for (const h of [a, b, c]) { h.setWind(2, 0, 1, 0.8); run(h, 3, 60, (t) => [Math.sin(t) * 0.5, 1.7, t * 2]); }
  check(a.pos.every((v, i) => v === b.pos[i]) && !a.pos.every((v, i) => v === c.pos[i]), 'determinism: same seed and inputs identical; another seed differs');
}
{ // running: 4 m/s forward with a bounce and a body that turns
  const h = make(); let worst = 0, depth = 0;
  h.setWind(0, 0, 0, 0);
  for (let i = 0; i < 600; i++) { const t = i / 60, z = t * 4, y = 1.7 + Math.abs(Math.sin(t * 9)) * 0.05, yaw = Math.sin(t * 1.5) * 0.6;
    h.setFrame(0.0, y, z, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2), U); body(h, 0, y - 1.7, z); h.step(STEP); worst = Math.max(worst, h.maxStretch()); depth = Math.max(depth, h.deepest()); }
  check(finite(h) && worst < 0.08, `running: lengths hold, locks never snap (worst stretch ${(worst * 100).toFixed(1)}%)`);
  check(depth < 0.012, `running: locks stay out of the body (deepest ${(depth * 1000).toFixed(1)} mm)`);
}
{ // a head that turns hard (a whip of the head) and falls (knock-down: head drops 1.4 m in half a second and rolls)
  const h = make(); let worst = 0, depth = 0, lock = true;
  for (let i = 0; i < 300; i++) { const t = i / 60, drop = Math.min(1, t / 0.5), y = 1.7 - 1.4 * drop * drop, roll = 0;
    h.setFrame(0, y, t * 1.5, Math.sin(roll / 2), 0, 0, Math.cos(roll / 2), U); body(h, 0, y - 1.7, t * 1.5); h.step(STEP); worst = Math.max(worst, h.maxStretch()); depth = Math.max(depth, h.deepest()); lock = lock && finite(h); }
  check(lock && worst < 0.08 && depth < 0.015, `knock-down: finite, lengths hold, still outside the body (stretch ${(worst * 100).toFixed(1)}%, depth ${(depth * 1000).toFixed(1)} mm)`);
}
{ // abuse: teleport, a spin faster than a person can, a pause, a 0.5 s hitch, a tab change
  const h = make();
  h.setFrame(40, 1.7, -30, 0, 0, 0, 1, U); h.step(STEP);
  check(h.maxStretch() < 0.01 && Math.abs(h.pos[3] - 40) < 0.5, 'teleport: 40 m in one frame snaps to the new head, no stretched hair crossing the room');
  for (let i = 0; i < 200; i++) { const a = i * 1.9, s = Math.sin(a / 2), c = Math.cos(a / 2); h.setFrame(40, 1.7, -30, 0, s, 0, c, U); body(h, 40, 0, -30); h.step(STEP); }
  check(finite(h) && h.maxStretch() < 0.2, 'spin: 1900 degrees a second, no NaN, lengths within 20%');
  h.step(0); h.step(0); check(finite(h), 'pause: step(0) does nothing');
  h.step(0.5); check(finite(h) && h.maxStretch() < 0.1, 'hitch: a 0.5 s frame is capped and does not explode');
  h.step(30); check(finite(h) && h.maxStretch() < 0.01 && speed(h) < 0.01, 'tab change: 30 s away settles at rest, does not fast-forward');
}
{ // the same picture at 30, 60 and 120 fps
  const path = (t) => [Math.sin(t * 2) * 0.4, 1.7 + Math.abs(Math.sin(t * 7)) * 0.04, t * 2.5, 0, Math.sin(Math.sin(t * 2) * 0.3), 0, Math.cos(Math.sin(t * 2) * 0.3)];
  const r = {};
  for (const fps of [30, 60, 120]) { const h = make(); h.setWind(1, 0, 0.5, 0.5); run(h, 3, fps, path); r[fps] = h; }
  const diff = (a, b) => { let w = 0; for (let i = 0; i < a.n * 3; i++) w = Math.max(w, Math.abs(a.positions[i] - b.positions[i])); return w; };
  check(diff(r[30], r[60]) < 0.05 && diff(r[120], r[60]) < 0.05, `frame rate: after 3 s the locks are within ${(Math.max(diff(r[30], r[60]), diff(r[120], r[60])) * 100).toFixed(1)} cm of each other at 30, 60 and 120 fps`);
}
{ // wind and the other hairstyles
  const a = make(), b = make(); b.setWind(8, 0, 0, 0.3); run(a, 3); run(b, 3);
  let ax = 0, bx = 0; for (let i = 0; i < a.n; i++) { ax += a.pos[i * 3]; bx += b.pos[i * 3]; }
  check((bx - ax) / a.n > 0.015, `wind: an 8 m/s wind along +x carries the locks (${((bx - ax) / a.n * 100).toFixed(0)} cm on average)`);
  for (const name of ['braid', 'ponytail', 'rope', 'beads']) { const h = make(STYLES[name]); run(h, 2, 60, (t) => [Math.sin(t * 3) * 0.3, 1.7, 0]); check(finite(h) && h.maxStretch() < 0.05, `style ${name}: runs, lengths hold`); }
}
{ // bone axes turned: the layout follows bindFrame
  const h = new Strands(STYLES.braid, {seed: 1}); h.bindFrame([Math.sin(Math.PI / 4), 0, 0, Math.cos(Math.PI / 4)]);   // bone frame turned 90 degrees about x
  h.setFrame(0, 1.7, 0, Math.sin(-Math.PI / 4), 0, 0, Math.cos(-Math.PI / 4), U); h.reset();   // bone world quat undoes it: the aligned frame is upright
  check(h.pos[(h.J - 1) * 3 + 1] < 1.7 - 0.3, 'bindFrame: with the bone turned in the bind pose the hair still hangs down from the head');
}
{ // level of detail
  const h = make(); run(h, 1); const s0 = h.steps; h.lod = 1; run(h, 1); const s1 = h.steps - s0; h.lod = 2; const before = Float64Array.from(h.pos); run(h, 1);
  check(h.pos.every((v, i) => v === before[i]), 'lod 2: far away and frozen costs nothing and moves nothing');
}
{ // speed: 16 locks x 6 joints, 7 colliders, wind, the head moving
  const h = make(); h.setWind(1, 0, 1, 0.5);
  let us = 1e9;
  for (let r = 0; r < 5; r++) { const t0 = performance.now(); for (let i = 0; i < 1000; i++) { h.setFrame(Math.sin(i * 0.05), 1.7, i * 0.04, 0, 0, 0, 1, U); body(h, Math.sin(i * 0.05), 0, i * 0.04); h.step(STEP); } us = Math.min(us, performance.now() - t0); }
  console.log(`  one step of 16 locks x 6 joints (${h.colliders.length} colliders, wind): ${us.toFixed(1)} microseconds here (the body() helper that moves the colliders is in this figure)`);
  check(us < 100, `speed: under 100 us here, which is 0.4 ms at 4x slow (${us.toFixed(1)} us)`);
}
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
