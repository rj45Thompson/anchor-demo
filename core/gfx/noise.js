// the small helpers of core/gfx: seeded noise that repeats without a seam (made here, no picture files), its texture, and hashes for shaders. Own code, except the sine-free hashes: "Hash without Sine", Dave Hoskins 2014, MIT (THIRD_PARTY_GFX.md).
export const SIZE = 256;

const lerp = (a, b, t) => a + (b - a) * t, fade = (t) => t * t * (3 - 2 * t);
export const cellHash = (x, y, seed) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// value noise, `cells` across the picture; the last cell joins the first
export function valueNoise(u, v, cells, seed) {
  const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), fx = fade(x - i), fy = fade(y - j), w = (k) => ((k % cells) + cells) % cells;
  const at = (a, b) => cellHash(w(a), w(b), seed);
  return lerp(lerp(at(i, j), at(i + 1, j), fx), lerp(at(i, j + 1), at(i + 1, j + 1), fx), fy);
}
export function fbm(u, v, cells, seed, octaves = 5) { let s = 0, a = 0.5, n = 0; for (let o = 0; o < octaves; o++) { s += a * valueNoise(u, v, cells << o, seed + o); n += a; a *= 0.5; } return s / n; }

// bright lines where two cells meet: the net of light on the floor of a pool, and foam
export function web(u, v, cells, seed) {
  const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), w = (k) => ((k % cells) + cells) % cells; let a = 9, b = 9;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const cx = i + di, cy = j + dj, d = Math.hypot(cx + cellHash(w(cx), w(cy), seed) - x, cy + cellHash(w(cx), w(cy), seed + 7) - y);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return Math.max(0, 1 - (b - a) * 2.2);
}

// r: wide clouds, g: the slope of g's own height in x, b: slope in y, a: web
export function noisePixels(size = SIZE, seed = 5) {
  const out = new Uint8Array(size * size * 4), H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = fbm(x / size, y / size, 8, seed + 20, 4);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)], b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = (y * size + x) * 4, u = x / size, v = y / size;
    out[k] = b((fbm(u, v, 4, seed) - 0.5) * 1.5 + 0.5);
    out[k + 1] = b((at(x + 1, y) - at(x - 1, y)) * 6 + 0.5);
    out[k + 2] = b((at(x, y + 1) - at(x, y - 1)) * 6 + 0.5);
    out[k + 3] = b(web(u, v, 8, seed + 40));
  }
  return out;
}

// one texture for everything in core/gfx; users > 0 keeps it, the last free() gives it back
const kept = new WeakMap();
export function noiseTexture(THREE) {
  let k = kept.get(THREE);
  if (!k) {
    const t = new THREE.DataTexture(noisePixels(), SIZE, SIZE, THREE.RGBAFormat); t.name = 'gfx-noise';
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    kept.set(THREE, k = { t, users: 0 });
  }
  k.users++;
  let mine = true;
  return { texture: k.t, free() { if (mine && (mine = false, --k.users === 0)) { k.t.dispose(); kept.delete(THREE); } } };
}

// hashes in the shader: 2 numbers in, 1 or 2 out
export function hashes({ TSL }) {
  const { Fn, fract, vec3, dot } = TSL;
  return {
    hash12: Fn(([p]) => { const q = fract(vec3(p.x, p.y, p.x).mul(0.1031)).toVar(); q.addAssign(dot(q, q.yzx.add(33.33))); return fract(q.x.add(q.y).mul(q.z)); }),
    hash22: Fn(([p]) => { const q = fract(vec3(p.x, p.y, p.x).mul(vec3(0.1031, 0.103, 0.0973))).toVar(); q.addAssign(dot(q, q.yzx.add(33.33))); return fract(q.xx.add(q.yz).mul(q.zy)); }),
  };
}
