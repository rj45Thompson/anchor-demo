// node kit/input.test.mjs
import assert from 'node:assert/strict'; import { makeControls } from './input.js';
const io = (o = {}) => ({ keys: new Set(), pointer: { x: 0, y: 0, down: false, pressed: false }, touches: new Map(), pads: [], ...o });
{ const c = makeControls({ mode: 'tap' }); const i = io(); assert.equal(c.read(0, i).tap, false); i.pointer.pressed = true; assert.equal(c.read(0, i).tap, true); }
{ const c = makeControls({ mode: 'drag', pullPx: 100 }), i = io(); i.pointer = { x: 200, y: 200, down: true, pressed: true }; c.read(0, i); i.pointer = { x: 200, y: 280, down: true, pressed: false }; const d = c.read(0, i); assert.ok(d.drag.power > 0.79 && d.drag.y < -0.79, 'pulling down aims up');
  i.pointer = { x: 200, y: 280, down: false, pressed: false }; const r = c.read(0, i); assert.ok(r.release && r.release.y < -0.79 && r.release.power > 0.79, 'release flicks the other way'); assert.equal(c.read(0, i).release, null, 'one release only'); }
{ const c = makeControls({ mode: 'stick', buttons: [{ id: 'punch', key: 'KeyJ' }, { id: 'jump', key: 'KeyK' }], keys: [{ left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' }] }); c.fit({ w: 800, h: 400 });
  const i = io(); i.touches.set(1, { id: 1, x: 120, y: 300, sx: 100, sy: 300 }); i.pointer.down = true; const a = c.read(0, i); assert.ok(a.x > 0.2 && Math.abs(a.y) < 1e-9, 'stick right of its start');
  const b = c.state; const btn = c.read(0, io()); i.touches.set(2, { id: 2, x: 800 - 0.9 * Math.max(26, 400 * 0.075) - 8 - Math.max(26, 400 * 0.075), y: 400 - 0.9 * Math.max(26, 400 * 0.075) - 8 - Math.max(26, 400 * 0.075) - 22, sx: 0, sy: 0 });
  const both = c.read(0, i); assert.ok(both.punch && both.pressed.punch, 'a second finger presses punch while the stick is held'); assert.ok(both.x > 0.2, 'stick stays held'); assert.ok(!c.read(0, i).pressed.punch, 'pressed fires once');
  c.read(0, io()); const k = io(); k.keys.add('KeyD'); k.keys.add('KeyJ'); const kr = c.read(0, k); assert.equal(kr.x, 1); assert.ok(kr.punch && kr.pressed.punch, 'keyboard feeds the same object');
  assert.deepEqual(Object.keys(c.read(1, io())).includes('x'), true); }
{ const c = makeControls({ mode: 'tap', map: (r) => (r.tap ? { drop: true } : null) }), i = io(); i.pointer.pressed = true; assert.deepEqual(c.read(0, i), { drop: true }, 'map turns the object into the game input'); }
console.log('input ok');
