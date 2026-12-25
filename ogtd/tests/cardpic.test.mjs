// The picture on an upgrade card must never stop the card or the game: loader rejects, loader never answers, drawing throws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fillCardPicture, safeIcon } from '../app/cardpic.js';

const img = () => ({ src: undefined });
const manual = () => { const q = []; return { later: (f) => q.push(f), run: (n = 1) => { for (let i = 0; i < n && q.length; i++) q.shift()(); }, left: () => q.length }; };

test('CP-01 a picture that arrives is shown (after a few asks)', () => {
  const m = manual(), el = img(); let calls = 0;
  fillCardPicture(() => (++calls < 4 ? null : 'data:image/png;base64,AAAA'), el, { later: m.later });
  m.run(5); assert.equal(el.src, 'data:image/png;base64,AAAA');
});
test('CP-02 drawing throws: no exception, the card is left as it is, no more asks', () => {
  const m = manual(), el = img(); const r = fillCardPicture(() => { throw new Error('webgl lost'); }, el, { later: m.later });
  assert.equal(r, 'failed'); assert.equal(el.src, undefined); assert.equal(m.left(), 0);
});
test('CP-03 the loader REJECTS (the model never becomes ready): asks a bounded number of times, then stops; the card keeps its words', () => {
  const m = manual(), el = img(); let calls = 0;
  fillCardPicture(() => { calls++; return null; }, el, { later: m.later, tries: 60 });
  m.run(1000); assert.equal(el.src, undefined); assert.equal(calls, 62 - 1, 'asked 61 times, then gave up'); assert.equal(m.left(), 0);
});
test('CP-04 the loader NEVER ANSWERS: same, nothing blocks and nothing is left running', () => {
  const m = manual(), el = img(); fillCardPicture(() => null, el, { later: m.later });
  let spins = 0; while (m.left() && spins++ < 10000) m.run(); assert.ok(spins < 200); assert.equal(el.src, undefined);
});
test('CP-05 the card went away (modal closed) before the picture came: asking stops', () => {
  const m = manual(), el = img(); let alive = true, calls = 0;
  fillCardPicture(() => { calls++; return null; }, el, { later: m.later, alive: () => alive });
  m.run(2); alive = false; m.run(5); assert.ok(calls <= 4); assert.equal(m.left(), 0);
});
test('CP-06 the preload at game start survives a view whose icon() throws', () => {
  assert.equal(safeIcon({ icon() { throw new Error('boom'); } }, 'heart'), null);
  assert.equal(safeIcon({ icon: () => 'x' }, 'heart'), 'x');
});
