// node kit/loop.test.mjs : a failing frame is reported once and the loop goes on; 60 failing frames in a row end in the PLAY AGAIN hook
import assert from 'assert';
let q = [], id = 0; globalThis.requestAnimationFrame = (f) => { q.push(f); return ++id; }; globalThis.cancelAnimationFrame = () => { q = []; };
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {}, body: null };
const { startLoop, MAX_BAD } = await import('./loop.js');
const run = (n, t0 = 0) => { for (let i = 0; i < n && q.length; i++) { const f = q.shift(); f(t0 + (i + 1) * 17); } };
let ok = 0; const t = (name, f) => { f(); ok++; console.log('ok', name); };
t('a step that throws once: reported once, draw still runs, the loop goes on', () => { q = []; let steps = 0, draws = 0, errs = []; startLoop({ step: () => { steps++; if (steps === 2) throw new Error('boom'); }, draw: () => { draws++; }, onError: (e) => errs.push(e.message) }); run(10); assert.deepEqual(errs, ['boom']); assert.equal(draws, 10); assert(steps > 5); });
t('the same error every frame is reported once', () => { q = []; const errs = []; const L = startLoop({ step: () => { throw new Error('same'); }, draw() {}, onError: (e) => errs.push(e.message), onGiveUp() {} }); run(30); assert.deepEqual(errs, ['same']); assert.equal(L.running, true); });
t('a draw that throws does not stop step', () => { q = []; let steps = 0; const L = startLoop({ step: () => { steps++; }, draw: () => { throw new Error('d'); }, onError() {}, onGiveUp() {} }); run(20); assert(steps >= 15); assert.equal(L.running, true); });
t('60 failing frames in a row give up once; good frames in between reset the count', () => { q = []; let bad = true, gave = 0; const L = startLoop({ step() {}, draw: () => { if (bad) throw new Error('x'); }, onError() {}, onGiveUp: () => { gave++; } }); run(MAX_BAD - 1); assert.equal(gave, 0); bad = false; run(1); bad = true; run(MAX_BAD - 1); assert.equal(gave, 0); run(1); assert.equal(gave, 1); assert.equal(L.running, false); assert.equal(q.length, 0); });
t('a failing reporter does not stop the loop', () => { q = []; let d = 0; startLoop({ step() { throw new Error('a'); }, draw: () => { d++; }, onError() { throw new Error('reporter'); }, onGiveUp() {} }); run(5); assert.equal(d, 5); });
t('a healthy loop is unchanged: fixed steps, paused means no steps', () => { q = []; let steps = 0; const L = startLoop({ step: () => { steps++; }, draw() {} }); run(60); assert(steps > 40 && steps < 70); L.setPaused(true); const s = steps; run(10); assert.equal(steps, s); L.stop(); });
console.log(ok, 'passed');
