import {test} from 'node:test'; import assert from 'node:assert/strict';
import {shake, fitFov, damp, distToFit} from './camkit.js';
test('shake never passes its ceiling, however hard the game hits', () => {
  for (let t = 0; t < 5; t += 1 / 240) for (const v of shake(50, 0.3, t, false)) assert.ok(Math.abs(v) <= 0.3);
});
test('shake is smooth: 1 ms apart is nearly the same place', () => {
  for (let t = 0; t < 3; t += 0.01) { const a = shake(0.3, 0.3, t, false), b = shake(0.3, 0.3, t + 0.001, false); for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) < 0.02); }
});
test('asking for less motion quarters it', () => {
  assert.ok(Math.abs(shake(0.3, 1, 1.2, true)[0] - shake(0.3, 1, 1.2, false)[0] / 4) < 1e-9);
});
test('an upright phone gets the promised width; a wide screen is untouched', () => {
  const v = fitFov(54, 412 / 915, 44), h = 2 * Math.atan(Math.tan(v * Math.PI / 360) * 412 / 915) * 180 / Math.PI;
  assert.ok(Math.abs(h - 44) < 0.01);
  assert.equal(fitFov(54, 915 / 412, 44), 54);
});
test('damping does not depend on the frame rate', () => {
  let a = 0, b = 0; for (let i = 0; i < 30; i++) a = damp(a, 10, 5, 1 / 30); for (let i = 0; i < 120; i++) b = damp(b, 10, 5, 1 / 120);
  assert.ok(Math.abs(a - b) < 1e-9);
});
test('distToFit', () => { assert.ok(Math.abs(distToFit(1, 90, 1) - 1) < 1e-9); });
