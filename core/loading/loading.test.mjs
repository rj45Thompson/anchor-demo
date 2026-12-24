import test from 'node:test'; import assert from 'node:assert/strict';
import { LoadingModel, fetchAll, filmAllowed, tipAt } from './model.js';
const clock = () => { let t = 0; return { now: () => t, tick: (ms) => { t += ms; } }; };
test('percent comes from weighted steps, never backwards, 99 until ready', () => {
  const m = new LoadingModel([{ id: 'a', weight: 6 }, { id: 'b', weight: 3 }, { id: 'c', weight: 1 }]);
  assert.equal(m.percent, 0); m.progress('a', 0.5); assert.equal(m.percent, 30); m.progress('a', 0.2); assert.equal(m.percent, 30);
  m.done('a'); m.done('b'); m.done('c'); assert.equal(m.percent, 99); assert.equal(m.label, 'LOADING');
  m.ready(); assert.equal(m.percent, 100); assert.equal(m.label, 'READY');
});
test('"still working" after a stall, cleared by progress', () => {
  const c = clock(), m = new LoadingModel([{ id: 'a', weight: 1 }], { stallMs: 4000, now: c.now }); m.progress('a', 0.1);
  c.tick(3999); assert.equal(m.stalled, false); c.tick(1); assert.equal(m.stalled, true); assert.equal(m.label, 'STILL WORKING');
  m.progress('a', 0.2); assert.equal(m.stalled, false);
});
test('error is plain words with a retry; the bar keeps what it had', () => {
  const m = new LoadingModel([{ id: 'a', weight: 1 }]); m.progress('a', 0.6); let tries = 0; m.fail('The island did not download.', () => tries++);
  assert.equal(m.label, 'The island did not download.'); m.error.retry(); m.clearError(); assert.equal(tries, 1); assert.equal(m.error, null); assert.equal(m.percent, 60);
});
test('bad input: unknown/duplicate step, empty list, junk fractions', () => {
  assert.throws(() => new LoadingModel([])); assert.throws(() => new LoadingModel([{ id: 'a' }, { id: 'a' }]));
  const m = new LoadingModel([{ id: 'a', weight: 1 }]); assert.throws(() => m.progress('zz', 1)); m.progress('a', NaN); m.progress('a', 7); assert.equal(m.percent, 99);
});
test('fetchAll reports real bytes, 0..1, ends at 1', async () => {
  const mk = (n, chunks) => ({ ok: true, headers: { get: () => String(n) }, body: { getReader() { let i = 0; return { read: async () => (i < chunks ? { done: false, value: new Uint8Array(n / chunks) } : { done: true }) , _: i++ }; } } });
  const body = (n, chunks) => ({ ok: true, headers: { get: () => String(n) }, body: { getReader() { let i = 0; return { read: async () => (i++ < chunks ? { done: false, value: new Uint8Array(n / chunks) } : { done: true }) }; } } });
  const seen = []; const out = await fetchAll(['x', 'y'], (f) => seen.push(f), async (u) => (u === 'x' ? body(100, 4) : body(300, 3)));
  assert.equal(Object.keys(out).length, 2); assert.equal(seen.at(-1), 1); assert.ok(seen.every((f, i) => i === 0 || f >= 0));
  await assert.rejects(fetchAll(['bad'], () => {}, async () => ({ ok: false, status: 404 })));
});
test('film gate: never on data saver, weak phone, reduced motion; second visit under 3 s', () => {
  assert.equal(filmAllowed({}), true); assert.equal(filmAllowed({ saveData: true }), false); assert.equal(filmAllowed({ lowPower: true }), false);
  assert.equal(filmAllowed({ reducedMotion: true }), false); assert.equal(filmAllowed({ secondVisit: true, expectedMs: 2500 }), false); assert.equal(filmAllowed({ secondVisit: true, expectedMs: 6000 }), true);
});
test('tips: at most six words, change every 4 s', () => {
  const l = ['HOLD TO GUARD', 'one two three four five six seven', 'AIM AT BOATS']; assert.equal(tipAt(l, 0), 'HOLD TO GUARD'); assert.equal(tipAt(l, 3999), 'HOLD TO GUARD'); assert.equal(tipAt(l, 4000), 'AIM AT BOATS'); assert.equal(tipAt([], 0), '');
});
