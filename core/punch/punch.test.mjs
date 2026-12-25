import {createPunch, weights} from './punch.js';
let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const rec = () => { const calls = []; const f = (n) => (...a) => calls.push([n, ...a]); return {calls, juice: {shake: f('shake'), flash: f('flash'), burst: f('burst'), ring: f('ring'), pop: f('pop')}, impact: {hit: f('hit'), slow: f('slow')}, fx: {play: f('fx')}}; };
// ---- what a power means
{ const lo = weights(0.1), hi = weights(1), mid = weights(0.5);
  check(lo.stop < mid.stop && mid.stop < hi.stop && hi.stop <= 0.13 && lo.stop >= 0.03, `hit-stop grows with power: ${lo.stop.toFixed(3)} s a tap, ${hi.stop.toFixed(3)} s a finisher (never over 0.13 s)`);
  check(lo.shake < mid.shake && mid.shake < hi.shake && lo.sparks < hi.sparks && lo.vibrate < hi.vibrate && !lo.big && hi.big, 'shake, sparks and vibration grow with power; only a finisher is big');
  check(weights(-3).stop === weights(0).stop && weights(9).stop === weights(1).stop, 'power is clamped to 0..1'); }
// ---- 2D fan-out
{ const r = rec(), pun = createPunch({juice: r.juice, vibrate: false, seed: 5}); let squashed = 0;
  const out = pun({x: 100, y: 50, power: 0.9, text: '-24', target: {kick: (v) => { squashed = v; }}, dir: {x: 1, y: 0}, frame: 1});
  const names = r.calls.map((c) => c[0]);
  check(['shake', 'flash', 'burst', 'ring', 'pop'].every((n) => names.includes(n)), `2D: one call reaches shake, flash, burst, ring and pop (${names.join(', ')})`);
  check(squashed > 5 && out.stop > 0.1 && out.vibrated === false, `2D: the target spring is kicked (${squashed.toFixed(1)}), the hit-stop comes back as ${out.stop.toFixed(3)} s for the caller to apply, no vibration when it is off`);
  const pop = r.calls.find((c) => c[0] === 'pop'); check(pop[1] === '-24', 'the number is shown as given'); }
// ---- 3D fan-out
{ const r = rec(), pun = createPunch({impact: r.impact, fx: r.fx, vibrate: false});
  pun({point: [1, 2, 3], power: 1, dir: {x: 0, y: 0, z: 1}, frame: 1});
  const names = r.calls.map((c) => c[0]);
  check(names.includes('hit') && names.includes('fx') && names.includes('slow') && !names.includes('shake'), `3D: createImpact.hit, a finisher's slow motion and the sparks (${names.join(', ')}); no 2D calls`);
  const pun2 = createPunch({impact: r.impact, fx: {play() { throw new Error('family not loaded'); }}, vibrate: false}); let ok = true; try { pun2({point: [0, 0, 0], power: 0.5}); } catch { ok = false; } check(ok, 'an effect family that is not loaded does not stop the rest'); }
// ---- parts left out, no navigator
{ const pun = createPunch({}); let ok = true, out; try { out = pun({x: 1, y: 1, power: 0.5, text: 5}); pun({point: [0, 0, 0]}); pun(); } catch (e) { ok = false; } check(ok && out.stop > 0 && out.vibrated === false, 'nothing given, nothing to call: still returns the hit-stop and never throws (no navigator in node: vibration is skipped)'); }
// ---- vibration: guarded, rate limited, a pattern for a finisher
{ const got = []; let t = 0; const pun = createPunch({vibrate: (p) => got.push(p), clock: () => t});
  pun({x: 0, y: 0, power: 1}); t = 0.01; const second = pun({x: 0, y: 0, power: 1}); t = 0.2; pun({x: 0, y: 0, power: 0.3}); pun({x: 0, y: 0, power: 0.3, vib: false});
  check(got.length === 2 && Array.isArray(got[0]) && typeof got[1] === 'number' && second.vibrated === false, `vibration: a finisher buzzes a pattern, a second hit 10 ms later does not buzz (${JSON.stringify(got)}), vib:false skips it`);
  const throwing = createPunch({vibrate: () => { throw new Error('blocked'); }}); let fine = true; try { throwing({x: 0, y: 0}); } catch { fine = false; } check(fine, 'a browser that refuses vibration cannot break a hit'); }
// ---- a pile-up in one frame
{ const r = rec(), pun = createPunch({juice: r.juice, vibrate: false, maxSparksPerFrame: 40}); for (let i = 0; i < 10; i++) pun({x: i, y: 0, power: 1, frame: 7});
  const sparks = r.calls.filter((c) => c[0] === 'burst').reduce((s, c) => s + c[3].n, 0); check(sparks <= 40, `ten finishers in one frame make ${sparks} sparks, not ${10 * weights(1).sparks} (capped at 40 a frame)`); }
// ---- seeded
{ const run = (seed) => { const r = rec(), pun = createPunch({juice: r.juice, vibrate: false, seed}); for (let i = 0; i < 20; i++) pun({x: i, y: 0, power: 0.7, text: i, frame: i}); return JSON.stringify(r.calls.filter((c) => c[0] === 'burst' || c[0] === 'pop').map((c) => [c[0], c[1], c[3]?.color, c[2]])); };
  check(run(3) === run(3) && run(3) !== run(4), 'same seed and same hits give the same choices (colour, number offsets); another seed differs'); }
{ const r = rec(), a = createPunch({impact: r.impact, vibrate: false})({point: [0, 0, 0], power: 0.8, frame: 1}), b = createPunch({vibrate: false})({point: [0, 0, 0], power: 0.8});
  check(a.stop === 0 && a.hitStop > 0 && b.stop > 0 && b.stop === b.hitStop, `with an impact part the returned stop is 0 (createImpact freezes through impact.step()), hitStop still says ${a.hitStop.toFixed(3)} s; without one stop = hitStop`);
  const got = []; createPunch({popText: (pt, t, sz) => got.push([pt, t, sz]), vibrate: false})({point: [1, 2, 3], power: 0.5, text: '-9'});
  check(got.length === 1 && got[0][1] === '-9' && got[0][2] > 20, '3D: a popText(point, text, size) part receives the number; without one text is ignored'); }
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
