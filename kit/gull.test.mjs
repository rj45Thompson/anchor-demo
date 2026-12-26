// node kit/gull.test.mjs: the gull flies where its beak points, turns without snapping, banks at most 25 degrees, flaps in bursts of 3 to 5 with 1.5 to 3 s of gliding, and its wing tips really move
import assert from 'node:assert/strict'; import { makeGullFlight, wingTip, MAX_BANK, BEAK } from './gull.js';
assert.deepEqual(BEAK, [0, 0, -1]);
for (const hz of [60, 20]) for (const seed of [1, 2, 3, 4]) {
  const f = makeGullFlight({ cx: 0, cy: 12, cz: -8, rx: 7, rz: 3.2, speed: 0.3, phase: seed * 1.3, seed }), dt = 1 / hz; let minDot = 1, maxSnap = 0, last = null, maxBank = 0, minTip = 9, maxTip = -9, prevYaw = null; const runs = []; let mode = null, runStart = 0, flapsSeen = 0, rises = 0, sinks = 0, y0 = f.y;
  for (let i = 0; i < 60 * hz; i++) { f.step(dt); const sp = Math.hypot(f.vx, f.vz) || 1, dot = (-Math.sin(f.yaw) * f.vx + -Math.cos(f.yaw) * f.vz) / sp; if (i > hz) minDot = Math.min(minDot, dot);
    if (prevYaw !== null) maxSnap = Math.max(maxSnap, Math.abs(((f.yaw - prevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI)); prevYaw = f.yaw; maxBank = Math.max(maxBank, Math.abs(f.bank)); const tip = wingTip(f); minTip = Math.min(minTip, tip); maxTip = Math.max(maxTip, tip);
    if (f.mode !== mode) { if (mode) runs.push({ mode, secs: (i - runStart) / hz, flaps: mode === 'flap' ? f.flapPhase : 0 }); mode = f.mode; runStart = i; }
    if (last !== null) { if (f.mode === 'flap' && f.y > last) rises++; if (f.mode === 'glide' && f.y < last) sinks++; } last = f.y; }
  const full = runs.slice(1), gl = full.filter((r) => r.mode === 'glide'), fl = full.filter((r) => r.mode === 'flap');
  console.log(`hz ${hz} seed ${seed}: beak.velocity min ${minDot.toFixed(3)}, biggest turn per frame ${(maxSnap * 180 / Math.PI).toFixed(1)} deg, max bank ${(maxBank * 180 / Math.PI).toFixed(1)} deg, wing tip height ${minTip.toFixed(2)}..${maxTip.toFixed(2)}, ${fl.length} flap bursts, glides ${Math.min(...gl.map((r) => r.secs)).toFixed(1)}..${Math.max(...gl.map((r) => r.secs)).toFixed(1)} s`);
  assert.ok(minDot > 0.95, 'beak . velocity > 0.95 over 60 s: ' + minDot); assert.ok(maxSnap < 10 * Math.PI / 180, 'no snap over 10 degrees per frame: ' + maxSnap * 180 / Math.PI); assert.ok(maxBank <= MAX_BANK + 1e-9, 'bank within 25 degrees');
  assert.ok(maxTip - minTip > 0.35, 'the wing tip moves: ' + (maxTip - minTip)); assert.ok(fl.length >= 6, 'it flaps in bursts'); assert.ok(gl.every((r) => r.secs >= 1.4 && r.secs <= 3.1), 'glides last 1.5 to 3 s: ' + gl.map((r) => r.secs.toFixed(2)));
  assert.ok(fl.every((r) => r.secs >= 3 * 0.41 && r.secs <= 5 * 0.42 + 0.05), 'bursts are 3 to 5 flaps: ' + fl.map((r) => r.secs.toFixed(2))); assert.ok(rises > sinks * 0.2 && sinks > 0, 'rises while flapping, sinks while gliding');
}
// it follows the camera up: the height centre moves towards the focus
const f2 = makeGullFlight({ cy: 5, seed: 9 }); for (let i = 0; i < 60 * 20; i++) f2.step(1 / 60, 25); assert.ok(f2.y > 18, 'follows the focus height: ' + f2.y);
console.log('gull ok');
