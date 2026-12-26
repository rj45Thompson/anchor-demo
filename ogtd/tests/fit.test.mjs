// The camera fit (render/fit.js): upright, no tower and no path is cut off at the left or right edge at 390x844 (and a few other phones); landscape is the same as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { fitCamera } from '../render/fit.js';
import { classicBoard } from '../rules/board.js';

const CAND = [process.env.THREE_DIR, 'C:/Users/r_jay/AppData/Local/Temp/three175/node_modules/three', new URL('../../node_modules/three', import.meta.url).pathname.slice(1)].filter(Boolean);
const dir = CAND.find((d) => existsSync(d + '/build/three.module.js'));
const THREE = dir ? await import(pathToFileURL(dir + '/build/three.module.js').href) : null;
const U = 1 / 160, b = classicBoard(), COLS = b.cols, ROWS = b.rows;
const screen = (cam, w, h, cx, cy, y = 0) => { const v = new THREE.Vector3((cx) * b.tile * U - COLS / 2, y, (cy) * b.tile * U - ROWS / 2).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
const fit = (w, h, inset) => { const cam = new THREE.PerspectiveCamera(36, w / h, 0.1, 400); const wide = fitCamera(THREE, cam, { w, h, inset, cols: COLS, rows: ROWS }); cam.updateMatrixWorld(); return { cam, wide }; };
const UP = { top: 126, bottom: 62, left: 4, right: 4 };

test('FIT-01 upright: a tower in any column stays inside the screen (width 1.9 squares at most), phones 360 to 430 wide', { skip: !THREE && 'three not installed (set THREE_DIR)' }, () => {
  for (const [w, h] of [[390, 844], [360, 740], [412, 915], [430, 932], [375, 667]]) {
    const { cam, wide } = fit(w, h, UP); assert.equal(wide, false);
    for (let cx = 0; cx < COLS; cx++) for (const cy of [0.5, 8.5, 16.5]) {
      const [x, y] = screen(cam, w, h, cx + 0.5, cy), [xa] = screen(cam, w, h, cx, cy), [xb] = screen(cam, w, h, cx + 1, cy), half = (xb - xa) * 0.95;
      assert.ok(x - half >= 0 && x + half <= w, `${w}x${h} column ${cx}: tower spans ${(x - half).toFixed(1)}..${(x + half).toFixed(1)} of ${w}`);
    }
  }
});
test('FIT-02 upright: the whole board (path included) is on screen, the left and right gaps are equal, and a square is still at least 30 px at 390x844', { skip: !THREE && 'three not installed' }, () => {
  const { cam } = fit(390, 844, UP);
  const [l] = screen(cam, 390, 844, 0, 8), [r] = screen(cam, 390, 844, COLS, 8);
  assert.ok(l >= 0 && r <= 390); assert.ok(Math.abs(l - (390 - r)) < 6, `gaps ${l} / ${390 - r}`);
  assert.ok((r - l) / COLS >= 30, `square ${(r - l) / COLS}`);
  for (const l of b.legs) for (const [x, y] of [[l.ax, l.ay], [l.bx, l.by]]) { const [sx, sy] = screen(cam, 390, 844, x / b.tile, y / b.tile); assert.ok(sx > 0 && sx < 390 && sy > 0 && sy < 844); }
});
test('FIT-03 landscape 915x412: the view has room on the left (WIDE_LEFT) so a level-3 tower on the first row stays on screen; corners as recorded', { skip: !THREE && 'three not installed' }, () => {
  const { cam, wide } = fit(915, 412, { top: 31, bottom: 28, left: 8, right: 8 }); assert.equal(wide, true);   // the view halves top and bottom on a wide screen
  const at = (x, z) => { const v = new THREE.Vector3(x, 0, z).project(cam); return [(v.x + 1) / 2 * 915, (1 - v.y) / 2 * 412]; };
  const a = at(-5, -8.5), z = at(5, 8.5);
  for (const [got, want] of [[a[0], 69.06], [a[1], 376.97], [z[0], 745.7], [z[1], 53.21]]) assert.ok(Math.abs(got - want) < 0.5, `${got} vs ${want}`);
  const left = at(-5, -8.5)[0] - 0.9 * ((at(-5, -7.5)[0] - at(-5, -8.5)[0]) ** 2 + (at(-5, -7.5)[1] - at(-5, -8.5)[1]) ** 2) ** 0.5;   // the middle of the first row minus 0.9 of a square: the stone base of a tall tower
  assert.ok(left > 8, `a level-3 tower's base reaches x=${left.toFixed(1)}, on screen`);
});
test('FIT-04 landscape squares stay big: at least 46 px at 915x412 and 43 px at 844x390 (they were 48.4 and 44.6 before the left margin: about 3% less)', { skip: !THREE && 'three not installed' }, () => {
  for (const [w, h, min] of [[915, 412, 46], [844, 390, 43]]) {
    const { cam } = fit(w, h, { top: 31, bottom: 28, left: 8, right: 8 });
    const P = (cx, cy) => { const v = new THREE.Vector3(cx * b.tile * U - COLS / 2, 0, cy * b.tile * U - ROWS / 2).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    const a = P(0, 0), r = P(0, 1), c = P(1, 0);
    assert.ok(Math.hypot(r[0] - a[0], r[1] - a[1]) >= min && Math.hypot(c[0] - a[0], c[1] - a[1]) >= min, `${w}x${h}: ${Math.hypot(r[0] - a[0], r[1] - a[1]).toFixed(1)} / ${Math.hypot(c[0] - a[0], c[1] - a[1]).toFixed(1)}`);
  }
});
