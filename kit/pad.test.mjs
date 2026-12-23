// node kit/pad.test.mjs  (the pure state: stick vector, taps, chords)
import assert from 'node:assert/strict'; import { padState, SIZES } from './pad.js';
const p = padState();
p.stick(50, 0, 50); let r = p.read(); assert.equal(r.x, 1); assert.equal(r.y, 0); p.stick(120, 0, 50); assert.equal(p.read().x, 1, 'the stick is clamped to the ring'); p.stick(-10, 25, 50); r = p.read(); assert.ok(r.x < 0 && r.y > 0); p.stickOff(); assert.equal(p.read().x, 0);
p.press('jump', 1000); p.release('jump'); r = p.read(); assert.ok(r.jump && r.pressed.jump, 'a quick tap between frames is not missed'); assert.ok(!p.read().jump, 'and it fires once');
p.press('punch', 2000); r = p.read(); assert.ok(r.punch && r.pressed.punch); p.press('kick', 2050); r = p.read(); assert.ok(r.grab && r.cancel && !r.kick && !r.punch, 'punch + kick within 90 ms = grab (cancels the half-started punch)');
p.release('punch'); p.release('kick'); p.press('punch', 5000); p.release('punch'); p.press('kick', 5300); r = p.read(); assert.ok(r.kick && !r.grab, 'too far apart: two separate presses');
assert.deepEqual(Object.keys(SIZES), ['punch', 'kick', 'jump', 'block', 'grab', 'special']);
console.log('pad ok');
