// node core/gfx/gfx.test.mjs : the parts of core/gfx that are plain numbers. What the picture looks like: core/gfx/demo/shots.mjs.
import assert from 'node:assert/strict'; import fs from 'node:fs';
import { valueNoise, fbm, web, noisePixels } from './noise.js'; import { dropCounts, lensPull } from './rain.js'; import { mirrorSize } from './wet.js'; import { outwardPlanes, clipRay } from './rays.js'; import { scaleOf, SCALES, setPassScale } from './upscale.js'; import { waveNumbers, heightOf, LOOKS } from './water.js';
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok ' + name); }; const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
ok('noise joins its own edge and stays in 0 .. 1', () => { for (let i = 0; i < 40; i++) { const v = i / 40; for (const f of [valueNoise, fbm, web]) { near(f(0, v, 8, 3), f(1, v, 8, 3)); near(f(v, 0, 8, 3), f(v, 1, 8, 3)); const x = f(v, v * 0.37, 8, 3); assert.ok(x >= 0 && x <= 1); } } });
ok('the noise picture is the same every time and uses its range', () => { const a = noisePixels(64, 5), b = noisePixels(64, 5), c = noisePixels(64, 6); assert.deepEqual(a, b); assert.notDeepEqual(a, c); for (let k = 0; k < 4; k++) { let lo = 255, hi = 0; for (let i = k; i < a.length; i += 4) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } assert.ok(hi - lo > 90, 'channel ' + k + ' ' + lo + '..' + hi); } });
ok('drops follow the picture level, never negative', () => { const f = { near: 100, far: 200, splash: 10 }; assert.deepEqual(dropCounts(f, 0.5), { near: 50, far: 100, splash: 5 }); assert.deepEqual(dropCounts(f, -1), { near: 0, far: 0, splash: 0 }); assert.deepEqual(dropCounts(f, 9), f); });
ok('a long lens pulls, a wide one never pushes', () => { near(lensPull(60), 1); near(lensPull(90), 1); assert.ok(lensPull(20) > 3 && lensPull(20) < 3.5); assert.ok(Number.isFinite(lensPull(0))); });
ok('mirror picture is never empty', () => { assert.deepEqual(mirrorSize(1920, 1080, 0.5), [960, 540]); assert.deepEqual(mirrorSize(0, 0, 0.5), [2, 2]); });
ok('a ray is clipped to the shadow box, from outside, inside and past it', () => {
  // orthographic box: x and y from -2 to 2, depth 1 to 11 along -z
  const ortho = (z0) => [0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, z0 ? -0.2 : -0.1, 0, 0, 0, z0 ? -1.2 : -0.1, 1];
  for (const z0 of [0, -1]) {
    const P = outwardPlanes(ortho(z0), z0); assert.equal(P.length, 6);
    let r = clipRay([-10, 0, -5], [1, 0, 0], 100, P); near(r[0], 8, 1e-5); near(r[1], 12, 1e-5);
    r = clipRay([0, 0, -5], [0, 0, -1], 100, P); near(r[0], 0); near(r[1], 6, 1e-5);
    r = clipRay([0, 0, 0], [0, 0, -1], 4, P); near(r[0], 1, 1e-5); near(r[1], 4);
    r = clipRay([-10, 5, -5], [1, 0, 0], 100, P); assert.ok(r[0] > r[1]);
    r = clipRay([-10, 0, -5], [-1, 0, 0], 100, P); assert.ok(r[0] > r[1]);
  }
});
ok('scales: names, numbers, nonsense', () => { assert.equal(scaleOf('fast'), SCALES.fast); assert.equal(scaleOf(0.7), 0.7); assert.equal(scaleOf('0.5'), 0.5); assert.equal(scaleOf(0), 0.3); assert.equal(scaleOf(5), 1); assert.equal(scaleOf(NaN), 1); assert.equal(scaleOf('nope'), 1); });
ok('pass scale: old and new name of the call', () => { let got; setPassScale({ setResolution(s) { got = s; } }, 0.5); assert.equal(got, 0.5); setPassScale({ setResolutionScale(s) { got = -s; } }, 0.5); assert.equal(got, -0.5); assert.throws(() => setPassScale({}, 1)); });
ok('waves: height stays within their sum, and moves the way it points', () => {
  for (const k in LOOKS) { const w = LOOKS[k].waves.map(waveNumbers), top = w.reduce((s, x) => s + x.a, 0); for (let i = 0; i < 300; i++) assert.ok(Math.abs(heightOf(w, i * 1.7, i * 0.9, i * 0.13)) <= top + 1e-9); near(heightOf(w, 0, 0, 0), top); }
  const w = [waveNumbers({ dir: [1, 0], length: 10, height: 1 })], c = w[0].w / w[0].k; near(heightOf(w, 3, 0, 1), heightOf(w, 3 + c * 0.5, 0, 1.5), 1e-9);
});
ok('every borrowed file names its source, commit and licence', () => { const credits = fs.readFileSync(new URL('../../THIRD_PARTY_GFX.md', import.meta.url), 'utf8'); for (const f of ['rain', 'wet', 'rays', 'upscale', 'water']) { const t = fs.readFileSync(new URL(f + '.js', import.meta.url), 'utf8').split('\n').slice(0, 3).join(' '); const sha = t.match(/\b[0-9a-f]{40}\b/)?.[0]; assert.ok(sha && /MIT/.test(t) && /Copyright/.test(t), f); assert.ok(credits.includes(sha) && credits.includes(`core/gfx/${f}.js`), f + ' in credits'); } });
console.log(n + ' passed');
