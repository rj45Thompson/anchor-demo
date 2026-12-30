// the beach terrace's ground: where the pool is, the dune with the water slide, how high the ground is under a walker, and the slide's path.
// Pure numbers (no THREE, no DOM): places.js walks on it, terrace.js draws it, node checks it (arcade/tests/terrace.mjs). Metres, the lobby's frame.
// The terrace opens off the hall's east end: the hall keeps x -39..39, the sand starts at x = 39.
export const TERRACE = {x0: 39, x1: 84, z0: -8.2, z1: 24, open: {z0: -4.7, z1: 6.5}};   // open: the hall's walk strip that runs straight on to the sand
export const POOL = {x0: 51, x1: 64, z0: 4, z1: 11, depth: 1.0};   // 13 x 7 m (RJ 12-29 r2: the 17 x 9 one pushed everything out of the picture)
// the slide: party/shared/models/slide.glb (a playground slide: tower with a roof and ladder, a yellow chute), scaled to about three people high and stood beside the pool,
// its chute running west into the pool. SLIDE_M: where its middle stands, the turn (pi: the chute goes towards -x), the scale in metres per model unit.
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const SLIDE_M = {x: 57.5, z: 1.4, yaw: -Math.PI / 2, k: 9.4, L: 1.0, H: 0.706, D: 0.577};   // behind the pool, in the middle of the view: the chute runs south (+z) into the water
// model-local point (lx along the chute, 0 = middle; y up as a share of the model's height; lz across) -> world
export const slideAt = (lx, y, lz) => ({x: SLIDE_M.x - lz * SLIDE_M.k, y: y * SLIDE_M.H * SLIDE_M.k, z: SLIDE_M.z + lx * SLIDE_M.k});   // yaw -pi/2: local +x -> world +z, local +z -> world -x
export const DUNE = {top: 0};   // (the first version was a dune; the ground is flat now)
// the sand the stands stand on: a soft mound along the back edge (the stands sink into the beach, not on a box)
export const groundY = (x, z) => 0.9 * sm((x - 45) / 3) * sm((70 - x) / 3) * sm((-5.0 - z) / 3.5);
const TOWER = 0.33, TOP = 0.78, START = -0.21, ENDX = 0.49, LZ = -0.08;   // the tower's lx, the platform's height share, where the chute starts and ends (tuned on the model)
export const RIDE_SPOT = (() => { const t = slideAt(-TOWER, 0, 0.55); return {x: t.x, z: t.z}; })();   // the foot of the ladder
// a ride: climb the ladder, slide down the chute, a short flight and a splash in the pool
export const RIDE = (() => { const p = [], base = slideAt(-TOWER, 0, 0.55), top = slideAt(-TOWER, TOP, LZ);
  for (let i = 0; i <= 8; i++) { const t = i / 8; p.push({x: base.x + (top.x - base.x) * t, z: base.z + (top.z - base.z) * t, y: top.y * t}); }
  for (let i = 1; i <= 24; i++) { const t = i / 24, q = slideAt(START + (ENDX - START) * t, TOP * (1 - t * t * 0.93) - 0.0, LZ); p.push({x: q.x, z: q.z, y: q.y}); }
  const e = p[p.length - 1], land = {x: e.x - 0.3, z: e.z + 1.6};
  for (let i = 1; i <= 8; i++) { const t = i / 8; p.push({x: e.x + (land.x - e.x) * t, z: e.z + (land.z - e.z) * t, y: Math.max(-0.45, e.y + 0.5 * Math.sin(t * Math.PI) - 1.6 * t * t)}); }
  return p; })();
export const RIDE_CLIMB = 8;   // the first points are the climb (a slow walk up the ladder), then the slide
export const EXIT = {x: (POOL.x0 + POOL.x1) / 2 + 3, z: POOL.z1 + 1.1};   // where a rider climbs out: the pool's steps on the south rim
// obstacles a walker goes round: the pool (a rounded rectangle, the walker keeps 0.35 m off the water)
export const inPool = (x, z, m = 0.35) => x > POOL.x0 - m && x < POOL.x1 + m && z > POOL.z0 - m && z < POOL.z1 + m;
export function outOfPool(x, z) {
  if (!inPool(x, z)) return {x, z};
  const m = 0.35, l = x - (POOL.x0 - m), r = POOL.x1 + m - x, t = z - (POOL.z0 - m), b = POOL.z1 + m - z, k = Math.min(l, r, t, b);
  return k === l ? {x: POOL.x0 - m, z} : k === r ? {x: POOL.x1 + m, z} : k === t ? {x, z: POOL.z0 - m} : {x, z: POOL.z1 + m};
}
// the walk area of the terrace as one rectangle that joins the hall's walk strip at x = 39
export const walkRect = () => ({x0: TERRACE.x0 - 3, x1: TERRACE.x1 - 1.2, z0: TERRACE.z0 + 3.5, z1: TERRACE.z1 - 1.2});
// the way to a spot across the terrace: if the straight line would cross the pool, aim for the nearer corner of the pool's rim first (the walker keeps 0.9 m off the water)
export function detour(from, to) {
  const m = 0.9, x0 = POOL.x0 - m, x1 = POOL.x1 + m, z0 = POOL.z0 - m, z1 = POOL.z1 + m;
  let t0 = 0, t1 = 1; const dx = to.x - from.x, dz = to.z - from.z;
  for (const [p, d, lo, hi] of [[from.x, dx, x0, x1], [from.z, dz, z0, z1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return to; } else { let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 >= t1) return to; } }
  if (inPool(from.x, from.z, 0.5)) return to;   // already at its edge: let the walk area push it along
  const cs = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => ({x, z})).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) + Math.hypot(to.x - a.x, to.z - a.z) - Math.hypot(b.x - from.x, b.z - from.z) - Math.hypot(to.x - b.x, to.z - b.z));
  return Math.hypot(cs[0].x - from.x, cs[0].z - from.z) < 0.3 ? to : cs[0];
}
