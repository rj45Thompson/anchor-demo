// A paid round must be playable to its end with keys and with a gamepad, whichever input opened the machine (12-28 review of Suds/SMASHED/lobby, item 3).
// Hoops card: runs arcade/hoopsgame.js in node with a stand-in for the page. Pad for the 3D machines: padkeys.js (pure).
// node --test arcade/tests/pad-rounds.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import {codesOf, diff, DEFAULT} from '../play3d/padkeys.js';

const store = {}; globalThis.localStorage = {getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }};
const listeners = {}, queue = [], made = [];
const stub = () => { const kids = {}, el = new Proxy({style: {}, classList: {add() {}, remove() {}, toggle() {}}, hidden: false, disabled: false, value: '0', textContent: '', children: [],
  querySelector: (q) => kids[q] || (kids[q] = stub()), appendChild() {}, setAttribute() {}, getContext: () => new Proxy(() => {}, {get: () => () => {}, apply: () => {}}), addEventListener() {}, setPointerCapture() {}}, {get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; }}); return el; };
globalThis.document = {createElement: () => { const e = stub(); made.push(e); return e; }, head: stub(), body: stub()};
globalThis.addEventListener = (t, f) => { (listeners[t] ||= []).push(f); };
globalThis.requestAnimationFrame = (f) => queue.push(f); globalThis.cancelAnimationFrame = () => {};
globalThis.Image = class { set src(v) {} };
const pump = (ms = 0, n = 40) => { for (let i = 0; i < n && queue.length; i++) { const q = queue.splice(0); for (const f of q) f(performance.now() + ms); } };
const key = (type, code, repeat = false) => { let stopped = false; for (const f of listeners[type] || []) f({code, repeat, stopImmediatePropagation() { stopped = true; }, preventDefault() {}}); return stopped; };

const {createHoops} = await import('../hoopsgame.js'); const {balance, earn} = await import('../coins.js');
const sfx = {play() {}};
function fresh() { earn(5 - balance()); const h = createHoops({sfx}); h.open(); const box = made[made.length - 1], shoot = box.querySelector('#hoopShoot'), go = box.querySelector('#hoopGo'); return {h, shoot, go}; }

for (const code of ['KeyE', 'Enter', 'Space']) test(`hoops, keys: ${code} starts a round and letting go of ${code} throws the ball`, () => {
  const {shoot} = fresh(); const t0 = balance();
  key('keydown', code); assert.equal(balance(), t0 - 1, 'the round took one token'); assert.equal(shoot.disabled, false);
  key('keydown', code); pump(300, 2); key('keyup', code);
  assert.equal(shoot.disabled, true, 'the ball left the hand (busy until it lands)');
  pump(2000); assert.equal(shoot.disabled, false, 'ball 2 is ready'); key('keyup', code);
});
test('hoops, pad: A down starts, A down then up throws, a whole 5-ball round ends and A starts the next', () => {
  const {h, shoot, go} = fresh(); const t0 = balance();
  h.hold(); assert.equal(balance(), t0 - 1); assert.equal(go.disabled, true);
  for (let i = 0; i < 5; i++) { h.hold(); pump(200, 2); h.release(); assert.equal(shoot.disabled, true, 'ball ' + (i + 1) + ' thrown'); pump(2000); }
  assert.equal(go.disabled, false, 'round over: AGAIN is ready'); assert.equal(shoot.disabled, true);
  const b = balance(); h.hold(); assert.equal(balance(), b - 1, 'A starts the next round'); assert.equal(shoot.disabled, false);
});
test('hoops, keys: E after a finished round starts the next one (it did nothing before)', () => {
  const {shoot} = fresh(); key('keydown', 'KeyE'); key('keyup', 'KeyE');
  for (let i = 0; i < 5; i++) { key('keydown', 'Space'); pump(200, 2); key('keyup', 'Space'); pump(2000); }
  const b = balance(); key('keydown', 'KeyE'); assert.equal(balance(), b - 1);
});
test('pad for the 3D machines: A is Space + Enter, stick and d-pad are arrows, release lets go, none held = nothing', () => {
  const pad = (axes, ...on) => ({axes, buttons: Array.from({length: 17}, (_, i) => ({pressed: on.includes(i)}))});
  assert.deepEqual([...codesOf([pad([0, 0], 0)], DEFAULT)].sort(), ['Enter', 'Space']);
  assert.deepEqual([...codesOf([pad([-0.9, 0.2])], DEFAULT)], ['ArrowLeft']); assert.deepEqual([...codesOf([pad([0, 0], 12, 15)], DEFAULT)].sort(), ['ArrowRight', 'ArrowUp']);
  assert.equal(codesOf([pad([0.1, -0.1]), null], DEFAULT).size, 0, 'drift is nothing');
  const a = codesOf([pad([0, 0], 0)]), d1 = diff(new Set(), a), d2 = diff(a, new Set()); assert.deepEqual(d1.down.sort(), ['Enter', 'Space']); assert.deepEqual(d2.up.sort(), ['Enter', 'Space']); assert.equal(diff(a, a).down.length + diff(a, a).up.length, 0);
  const whack = {stick: false, buttons: {4: ['KeyQ'], 0: ['KeyS']}}; assert.deepEqual([...codesOf([pad([1, 0], 4, 0)], whack)].sort(), ['KeyQ', 'KeyS']);
});

// ---- B leaves a 3D machine ----
import {makeLeave, bEdge} from '../play3d/padkeys.js';
test('B outside a paid round leaves at once', () => { let out = 0; const p = makeLeave({leave: () => out++}); assert.equal(p(), 'left'); assert.equal(out, 1); });
test('B during a paid round: the first warns, a second within 2 s leaves, a late second only warns again', () => {
  let t = 1000, out = 0, warns = 0; const p = makeLeave({busy: () => true, now: () => t, warn: () => warns++, leave: () => out++});
  assert.equal(p(), 'warned'); assert.equal([out, warns].join(), '0,1'); t += 1500; assert.equal(p(), 'left'); assert.equal(out, 1);
  t += 100; assert.equal(p(), 'warned'); t += 2500; assert.equal(p(), 'warned'); assert.equal(out, 1, 'too late: no leave');
});
test('B edge: one press is one edge, holding is not a second one', () => {
  const pad = (b) => ({buttons: Array.from({length: 17}, (_, i) => ({pressed: i === 1 && b}))}); let s = bEdge(false, [pad(true)]); assert.ok(s.edge); s = bEdge(s.down, [pad(true)]); assert.equal(s.edge, false); s = bEdge(s.down, [pad(false)]); assert.equal(s.down, false);
});
test('pad A is one key press, not two: held for 10 frames it is one down and one up (no double token, no double shot)', () => {
  const a = {axes: [0, 0], buttons: Array.from({length: 17}, (_, i) => ({pressed: i === 0}))}, none = {axes: [0, 0], buttons: Array.from({length: 17}, () => ({pressed: false}))};
  let held = new Set(), downs = 0, ups = 0; for (const p of [none, ...Array(10).fill(a), none, none]) { const n = codesOf([p]), d = diff(held, n); held = n; downs += d.down.length; ups += d.up.length; }
  assert.equal(downs, 2, 'Space + Enter once each'); assert.equal(ups, 2);
  // two pads holding A at once is still one press of each key
  const both = codesOf([a, a]); assert.equal(both.size, 2);
});

// ---- B asks twice in EVERY running round, on every machine ----
import fs from 'node:fs'; const AD = import.meta.dirname.replaceAll('\\', '/') + '/../';
const src = (f) => fs.readFileSync(AD + f, 'utf8');
test('2D hoops card: B idle closes at once; mid-round the first B warns and a second within 2 s closes (the token is not lost by one stray B)', () => {
  let closed = 0, t = 0; const {h} = fresh(), say = box_say();
  const hb = makeLeave({busy: () => h.running, now: () => t, warn: () => h.say('B again to leave'), leave: () => closed++});
  assert.equal(h.running, false, 'no round yet'); assert.equal(hb(), 'left');
  h.hold(); assert.equal(h.running, true, 'a paid round is running'); t = 10000; assert.equal(hb(), 'warned'); assert.equal(closed, 1, 'still open'); assert.match(say(), /B again to leave/);
  t += 1200; assert.equal(hb(), 'left'); assert.equal(closed, 2);
});
function box_say() { const box = made[made.length - 1]; return () => box.querySelector('#hoopSay').textContent; }
test('main.js sends pad B on the hoops card through the ask-twice rule', () => { const m = src('main.js'); assert.match(m, /bpad: hoopsB/); assert.match(m, /\(card\.bpad \|\| card\.close\)\(\)/); assert.match(m, /busy: \(\) => hoops\.running/); });
for (const [f, expr] of [['play3d/claw/claw.js', 'tokenRound'], ['play3d/skee/game.js', "go.hidden && state !== 'over'"], ['play3d/hoops/game.js', 'go.hidden && !done'], ['play3d/whack/game.js', "state === 'play'"]])
  test(`${f}: B asks twice while its round runs (${expr})`, () => { const s = src(f); assert.ok(s.includes('padLeave(() => ' + expr + ')'), 'padLeave with its own round state'); assert.match(s, /padLeave[,}]/); });
