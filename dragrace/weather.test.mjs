// node dragrace/weather.test.mjs : the rain day of the strip (dragcars/weather.js), its plain numbers and how the page uses it
import assert from 'node:assert/strict'; import fs from 'node:fs';
import { RAIN, RING, SHAFTS, ringHeight, columnGlow, shaftPlaces } from '../dragcars/weather.js';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, a + ' is not ' + b);
for (const k of ['near', 'far', 'splash']) assert.equal(RAIN.low[k] * 2, RAIN.high[k], 'low draws half the ' + k + ' drops');
assert.ok(RAIN.high.near + RAIN.high.far + RAIN.high.splash <= 7000, 'no more quads than the 7000 of before');
near(ringHeight(0, 0), 1); assert.equal(ringHeight(0.1, RING.life), 0); assert.equal(ringHeight(0.1, -0.1), 0);
for (let t = 0; t < RING.life; t += 0.02) { const top = RING.speed * t, left = (1 - t / RING.life) ** 2; near(ringHeight(top, t), left, 1e-9); for (let d = 0; d < 0.5; d += 0.01) assert.ok(Math.abs(ringHeight(d, t)) <= left + 1e-9, 'the crest at ' + top + ' m is the highest'); }
assert.ok(Math.abs(ringHeight(RING.cell / 2, RING.life * 0.9)) < 0.02, 'a ring is gone before it meets the edge of its square');
near(columnGlow(0), 1); near(columnGlow(1), 0); near(columnGlow(-1), 0); for (let u = 0; u < 0.94; u += 0.05) { assert.ok(columnGlow(u) > columnGlow(u + 0.05)); near(columnGlow(u), columnGlow(-u)); }
const at = shaftPlaces(); assert.equal(at.length, SHAFTS.count); assert.deepEqual(at, shaftPlaces());
for (const [i, p] of at.entries()) { assert.ok(Math.abs(p.z) - p.width / 2 > 9 && Math.abs(p.z) <= SHAFTS.side[1], 'beside the road: ' + JSON.stringify(p)); assert.ok(p.x >= SHAFTS.from && p.x <= SHAFTS.to); if (i) assert.ok(p.x > at[i - 1].x + 5, 'never two in one place'); }
assert.ok(at.some((p) => p.z > 0) && at.some((p) => p.z < 0));
const w = read('dragcars/weather.js'), app = read('dragcars/app.js'), fx = read('dragcars/fx.js');
assert.match(w, /from '\.\.\/core\/gfx\/rain\.js'/); for (const [n, s] of [['weather.js', w], ['app.js', app], ['fx.js', fx]]) assert.doesNotMatch(s, /\bAssets\/|\.prefab|\.hlsl|\.shader\b|sunTracker|godRays/i, n + ': nothing taken from another project\'s files');
assert.match(app, /if \(NIGHT_ON\) shafts\.mesh\.visible = false; else rainDay\.shaft\(shafts\);/);
assert.doesNotMatch(w, /\.pow2?\(|T\.pow2?\(/, 'a power of a number below 0 is undefined on the graphics card (the rings were black holes): write x.mul(x)');
console.log('weather ok');
