// Where the camera stands so the board fits the free part of the screen. Pure maths on a THREE camera (no renderer), so node can check it (tests/fit.test.mjs).
// Upright, a tower in the outer columns is drawn wider than its square (TOWER_SCALE 1.75), so the board gets SIDE_MARGIN tiles of room on each side:
// no tower is cut off at the left or right edge. Wide screens look at the board sideways and get room on the left only (WIDE_LEFT).
export const SIDE_MARGIN = 0.5;
// Sideways (wide screens) the first row of the field is the left edge of the screen: a tall level-3 tower there (stone base about 0.9 of a square to each side of its middle, a ground ring
// further out) must not run off the screen, so the wide view keeps WIDE_LEFT squares of room on the left. Upright is untouched.
export const WIDE_LEFT = 0.6;
export function fitCamera(THREE, cam, { w, h, inset, cols, rows }) {
  const aw = w - inset.left - inset.right, ah = h - inset.top - inset.bottom;
  const wide = aw > ah * 1.1;
  const az = wide ? -Math.PI / 2 : 0, el = wide ? 0.95 : 1.13;
  cam.aspect = w / h; cam.clearViewOffset();
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const hx = cols / 2 + (wide ? 0 : SIDE_MARGIN), hz = rows / 2;
  const pts = [];
  for (const x of [-hx, hx]) for (const z of wide ? [-hz - 0.35 - WIDE_LEFT, hz + 0.55] : [-hz - 0.7, hz + 0.9]) for (const y of [0, 0.6]) pts.push(new THREE.Vector3(x, y, z));
  let lo = 5, hi = 150, box = null;
  for (let i = 0; i < 26; i++) {
    const d = (lo + hi) / 2;
    cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { const q = p.clone().project(cam); const sx = (q.x + 1) / 2 * w, sy = (1 - q.y) / 2 * h; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    box = { x0, x1, y0, y1 };
    if (x1 - x0 > aw || y1 - y0 > ah) lo = d; else hi = d;
  }
  const ox = (box.x0 + box.x1) / 2 - (inset.left + aw / 2), oy = (box.y0 + box.y1) / 2 - (inset.top + ah / 2);
  cam.setViewOffset(w, h, ox, oy, w, h); cam.userData.baseOff = [ox, oy];          // the boss pull (View.pullTick) moves the view from here and back
  cam.updateProjectionMatrix();
  return wide;
}
