// Two small label rows: the leak label counts instead of overlapping, and the bottom "tap the grass" line steps aside for the leak hint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addLeakLabel } from '../render/leaklabel.js';
import { bottomHintHidden } from '../app/hintbar.js';

const base = { x: 800, y: 2000, c: '#fff' };
test('LB-01 two leaks of the same kind close together are ONE line that counts', () => {
  const fx = []; addLeakLabel(fx, 'Grunt', 1000, base); addLeakLabel(fx, 'Grunt', 1300, base);
  assert.equal(fx.length, 1); assert.equal(fx[0].s, 'Grunt got through x2');
  addLeakLabel(fx, 'Grunt', 1500, base); assert.equal(fx.length, 1); assert.equal(fx[0].s, 'Grunt got through x3'); assert.equal(fx[0].t, 1500, 'the line stays up while it keeps counting');
});
test('LB-02 mixed names stay one line per name, on different rows (never at the same place)', () => {
  const fx = []; addLeakLabel(fx, 'Grunt', 1000, base); addLeakLabel(fx, 'Zippit', 1100, base); addLeakLabel(fx, 'Grunt', 1200, base); addLeakLabel(fx, 'Bumble', 1250, base);
  assert.equal(fx.length, 3); assert.deepEqual(fx.map((f) => f.s), ['Grunt got through x2', 'Zippit got through!', 'Bumble got through!']);
  assert.equal(new Set(fx.map((f) => f.row)).size, 3, 'three different rows');
});
test('LB-03 once the line has faded a new leak starts a fresh "!" line on the first row; a freed row is reused', () => {
  const fx = []; addLeakLabel(fx, 'Grunt', 1000, base);
  const f = addLeakLabel(fx, 'Grunt', 1000 + 1800 + 10, base); assert.equal(f.s, 'Grunt got through!'); assert.equal(f.row, 0); assert.equal(fx.length, 2);
  const live = fx.filter((x) => 3000 - x.t < x.life); assert.equal(live.length, 1);
  const a = []; addLeakLabel(a, 'Grunt', 0, base); addLeakLabel(a, 'Zippit', 10, base); const old = a[0]; old.t = -5000;      // Grunt faded, Zippit (row 1) is up
  assert.equal(addLeakLabel(a, 'Bumble', 20, base).row, 0, 'row 0 is free again');
});
test('LB-04 no two live labels ever share a row, over a random stream of leaks', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, names = ['Grunt', 'Zippit', 'Bumble', 'Puff'], fx = [];
  for (let t = 0; t < 40000; t += 50 + rnd() * 600) {
    addLeakLabel(fx, names[Math.floor(rnd() * 4)], t, base);
    const live = fx.filter((f) => t - f.t < f.life), rows = live.map((f) => f.row);
    assert.equal(new Set(rows).size, rows.length, `rows at ${t}: ${rows}`); assert.equal(new Set(live.map((f) => f.leakName)).size, live.length, 'one line per name');
  }
});
test('LB-05 the bottom "Tap the grass" line hides while the leak hint is up, and otherwise as before', () => {
  const g = { towers: [], phase: 'wave' }, ui = { sel: null, modal: null, armed: null, leakHint: false };
  assert.equal(bottomHintHidden(g, ui), false, 'an empty board, nothing else up: shown');
  assert.equal(bottomHintHidden(g, { ...ui, leakHint: true }), true, 'the leak hint is up: hidden');
  assert.equal(bottomHintHidden({ ...g, towers: [{}] }, ui), true); assert.equal(bottomHintHidden(g, { ...ui, sel: {} }), true);
  assert.equal(bottomHintHidden(g, { ...ui, modal: {} }), true); assert.equal(bottomHintHidden({ ...g, phase: 'lost' }, ui), true);
});
