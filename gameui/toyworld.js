// gameui/toyworld.js: a toy world behind a 3D board game. Own code, no pictures: chunky rounded toys in a few merged meshes with the light baked in.
//   'hillside' (Word Wheel): a meadow in the morning, a seaside, an autumn and a snowy day, from the same parts (hills, windmill or lighthouse, village, trees, clouds, one sun).
//   'arena'    (Gem Brawl):  a castle court by day, at sunset, and at night with torches, with small spectators in the stands.
//
//   import { createToyWorld } from '../../gameui/toyworld.js';
//   const world = createToyWorld(T, scene, { kind: 'hillside', mood: 0 });   // T is the game's own three.js; mood = the chapter or stage number, any integer
//   world.setMood(n);            // another version of the same world (rebuilds it: do it when a chapter or stage starts, not every frame)
//   world.fit(cam);              // after the camera is placed or resized: the layers are re-sized to fill the view (cheap when nothing changed)
//   world.update(seconds);       // every frame: clouds and snow drift, the windmill turns, torches flicker, spectators cheer
//   world.cheer(0..1);           // arena: the stands get up and cheer for a second or two
//   world.dispose();             // gives back the sky and every buffer
//
// How it is built: three layers (far, middle, near) sit at different depths behind the board and are each scaled to fill the view at their depth, so the
// picture is the same at any camera distance. Everything that stands on a hill is placed by sampling that hill's height. The light is baked into the vertex
// colours from one sun (bright on the sun side, cooler in the shade, shadows thrown the same way), so the games' own lights do not matter. About 10 draw calls.
import { makeFans } from '../kit/fans.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hex = (T, h) => new T.Color(h);
const mix = (a, b, t) => a + (b - a) * t;
const gradientTexture = (T, stops, h = 256) => {
  const c = document.createElement('canvas'); c.width = 2; c.height = h; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, h);
  for (const [t, color] of stops) gr.addColorStop(t, color); g.fillStyle = gr; g.fillRect(0, 0, 2, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
};
const glowTexture = (T) => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
};

// ------------------------------------------------------------------ the moods: the colours and the few parts that change
const HILL0 = [
  // 0 meadow, morning
  { sky: [[0, '#6ab4ee'], [0.5, '#a8d8f6'], [0.8, '#d9efff'], [1, '#f4f7e6']], haze: 0xdcecff, mount: 0xaebfe2, hills: [0x9bd78e, 0x86c97f, 0x6fb86f], foliage: [0x5fb260, 0x6cbf6a, 0x7fcf78], pine: [0x3f8f5a, 0x4aa266, 0x58b574], roofs: [0xe0705a, 0x6a8fd0, 0xd9604a, 0x5a9a6a, 0xe0a050], walls: [0xfff1d6, 0xffe3b8, 0xf7dcc0], flowers: [0xff8aa8, 0xffd166, 0xffffff, 0xb28cff], light: [1.1, 1.05, 0.9], shade: [0.62, 0.7, 0.9], sun: 0xfffbe8, glow: 0xfff0a8, cloud: 0xffffff, extra: 'windmill', shadow: 0x5ea462 },
  // 1 seaside
  { sky: [[0, '#4aa6e8'], [0.5, '#8fd0f4'], [0.8, '#cdeefd'], [1, '#fdf3dc']], haze: 0xd6f0ff, mount: 0x9fc0dc, hills: [0xf1dfa8, 0xe8d198, 0xdcc388], foliage: [0x4cae6e, 0x62c27c, 0x7fd48f], pine: [0x2f9a6a, 0x3fb07b, 0x55c590], roofs: [0x2fb5b0, 0xff7a6a, 0x3f86d8, 0xffc24a, 0x2fb5b0], walls: [0xffffff, 0xfff6e0, 0xe9f6ff], flowers: [0xff7aa8, 0xffe06a, 0xffffff, 0x7ac8ff], light: [1.12, 1.06, 0.9], shade: [0.66, 0.74, 0.95], sun: 0xfffbe8, glow: 0xfff0b0, cloud: 0xffffff, extra: 'lighthouse', sea: 0x3aa6d8, shadow: 0xc8b078 },
  // 2 autumn
  { sky: [[0, '#8fb6dc'], [0.5, '#f0c8a0'], [0.8, '#ffd9a8'], [1, '#ffe9c0']], haze: 0xffe0bc, mount: 0xb8a0a8, hills: [0xd8a84a, 0xc98a3a, 0xa8742e], foliage: [0xe0601e, 0xf0902a, 0xd8382a], pine: [0x6a8a3a, 0x7a9a44, 0x5a7a30], roofs: [0x9a4a2a, 0x7a5a8a, 0xb8602a, 0x4a7a5a, 0xc89a3a], walls: [0xfff0d6, 0xf7dcb8, 0xf0d0a8], flowers: [0xffb040, 0xe05a2a, 0xffe08a, 0xffffff], light: [1.12, 1.0, 0.82], shade: [0.6, 0.64, 0.82], sun: 0xffeec0, glow: 0xffc880, cloud: 0xfffaf0, extra: 'windmill', pumpkins: true, shadow: 0x8a5a24 },
  // 3 snow
  { sky: [[0, '#a9c4e0'], [0.5, '#cfdff0'], [0.8, '#e8f0f8'], [1, '#f6f9fc']], haze: 0xe8f0fa, mount: 0xc6d4ea, hills: [0xf4f8ff, 0xe6eef9, 0xd6e2f2], foliage: [0xdfe9f4, 0xcddcee, 0xeaf1fa], pine: [0x3f7f6a, 0x4a8f78, 0x58a088], roofs: [0xc8504a, 0x4a6aa8, 0xb8503a, 0x4a8a6a, 0xd89a3a], walls: [0xfff4e0, 0xffe9c8, 0xf7e2c8], flowers: [0xffffff, 0xc8e0ff], light: [1.04, 1.04, 1.04], shade: [0.64, 0.72, 0.96], sun: 0xfffdf0, glow: 0xffffff, cloud: 0xffffff, extra: 'windmill', snow: true, shadow: 0xb4c4e0 },
];
// the six Word Wheel chapters, in the game's order: meadow, seaside, TWILIGHT, AUTUMN, SNOWFIELD, CANDY LAND (the same parts, other colours)
const HILL = [HILL0[0], HILL0[1],
  { ...HILL0[0], sky: [[0, '#2c2268'], [0.3, '#6a3f98'], [0.58, '#d8607e'], [0.82, '#ff9a6e'], [1, '#ffc88a']], haze: 0xe89a8a, mount: 0x5a3f86, hills: [0x5f9070, 0x4a7a62, 0x3a6450], foliage: [0x3a7a62, 0x468a6c, 0x2f6a58], pine: [0x2a6a58, 0x347a64, 0x1f5a4a], roofs: [0xc2554a, 0x5a6ab0, 0xb04a5a, 0x4a8a7a, 0xd09040], walls: [0xf0d8c0, 0xe8c8b0, 0xe0c0b0], flowers: [0xff9ac0, 0xffd98a, 0xffffff, 0xc0a0ff], light: [1.2, 0.92, 0.78], shade: [0.5, 0.5, 0.84], sun: 0xffc468, glow: 0xff9060, cloud: 0xffb8a8, shadow: 0x2a2a58, dusk: true, stars: true },
  { ...HILL0[2], sky: [[0, '#5a9ae0'], [0.5, '#9ccaf0'], [0.8, '#d4e8f4'], [1, '#f8efd2']], haze: 0xe8e6d8, mount: 0xa8a4bc, cloud: 0xffffff },
  HILL0[3],
  { ...HILL0[0], sky: [[0, '#b8a0ff'], [0.5, '#ffc4ea'], [0.8, '#ffe4f4'], [1, '#fff4d4']], haze: 0xffe6f4, mount: 0xe0c4ff, hills: [0xaef0d2, 0xffc8e4, 0xff9fcf], foliage: [0xff7ac0, 0x7ae0c0, 0xb08cff, 0xffd166], pine: [0xff7ac0, 0x7ae0c0, 0xb08cff], roofs: [0xff7aa8, 0x7ad8ff, 0xffd166, 0xb08cff, 0x7ae0c0], walls: [0xfff0f8, 0xf0fff8, 0xfff8e0], flowers: [0xffffff, 0xff5a9a, 0xffe06a, 0x5ad8ff], light: [1.08, 1.04, 1.0], shade: [0.72, 0.7, 0.92], sun: 0xfffbe8, glow: 0xffe8f4, cloud: 0xffc4e4, shadow: 0xd090b8, candy: true },
];
const ARENA = [
  // 0 day
  { sky: [[0, '#5aa8ee'], [0.4, '#9ed2f6'], [0.75, '#d8f0ff'], [1, '#fff4d8']], mount: 0x8aa6d0, haze: 0xd8ecff, stone: 0xdcc8aa, stoneD: 0xb8a088, roof: 0xd8505e, floor: 0xe6c690, floorD: 0xc8a674, wood: 0x8a5a3c, light: [1.1, 1.05, 0.92], shade: [0.66, 0.7, 0.9], sun: 0xfffbe8, glow: 0xfff0a8, sunPos: [0.5, 0.55], torch: 0.35, stars: false, night: false },
  // 1 sunset
  { sky: [[0, '#6a4a98'], [0.2, '#b2559a'], [0.42, '#ff7f6e'], [0.7, '#ffb778'], [1, '#ffd89a']], mount: 0x6a3f86, haze: 0xffa68a, stone: 0xc9a98f, stoneD: 0xa8876f, roof: 0xc2455a, floor: 0xd9b78a, floorD: 0xb8966a, wood: 0x7a4a34, light: [1.16, 0.98, 0.84], shade: [0.6, 0.55, 0.82], sun: 0xffc860, glow: 0xffb060, sunPos: [0.42, 0.04], torch: 0.75, stars: false, night: false },
  // 2 night
  { sky: [[0, '#0e1236'], [0.35, '#1a2058'], [0.7, '#2c3578'], [1, '#4a4a8a']], mount: 0x232a5a, haze: 0x3a4280, stone: 0x6a6f9a, stoneD: 0x4a4f78, roof: 0x7a3a6a, floor: 0x7a7aa0, floorD: 0x5a5a82, wood: 0x3a2a3e, light: [0.82, 0.9, 1.15], shade: [0.5, 0.55, 0.9], sun: 0xf6f8ff, glow: 0xcfd8ff, sunPos: [0.5, 0.5], torch: 1.0, stars: true, night: true },
];
const ARENA_OF = [0, 1, 2, 0];   // stage number -> arena mood (the stages are meadow, sunset, night, seaside)

// a pile of coloured primitives that becomes one mesh with the light baked in
class Pile {
  constructor(T) { this.T = T; this.geos = []; }
  add(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, rz = 0) {
    const T = this.T, g = geo.clone(), m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, rz)), new T.Vector3(sx, sy, sz));
    g.applyMatrix4(m); const n = g.attributes.position.count, c = hex(T, color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); this.geos.push(g); return this;
  }
  /** a hill: the strip under the curve y = h(x), from x0 to x1, down to `bottom`; the normal leans with the slope so the sun side is bright */
  hill(h, x0, x1, color, bottom = -2) {
    const T = this.T, steps = Math.max(2, Math.ceil((x1 - x0) / 0.06)), pos = [], nor = [], col = [], idx = [], c = hex(T, color), top = c.clone().multiplyScalar(1.05), low = c.clone().multiplyScalar(0.82);
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (x1 - x0) * i / steps, y = h(x), s = (h(x + 0.02) - h(x - 0.02)) / 0.04, l = Math.hypot(s, 1, 0.5), nx = -s / l, ny = 1 / l, nz = 0.5 / l;
      pos.push(x, y, 0, x, bottom, 0); nor.push(nx, ny, nz, nx, ny, nz); col.push(top.r, top.g, top.b, low.r, low.g, low.b);
      if (i < steps) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); this.geos.push(g); return this;
  }
  mesh(T, mood, fog = 0, haze = 0xffffff) {
    const g = mergeGeometries(this.geos, false); for (const x of this.geos) x.dispose(); this.geos = [];
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, L = [0.55, 0.62, 0.56], lt = mood.light, sh = mood.shade, hz = hex(T, haze);
    for (let i = 0; i < P.count; i++) {
      const k = clamp(0.5 + 0.5 * (N.getX(i) * L[0] + N.getY(i) * L[1] + N.getZ(i) * L[2]) * 1.15, 0, 1);   // 0 in the shade, 1 facing the sun
      let r = C.getX(i) * mix(sh[0], lt[0], k), gg = C.getY(i) * mix(sh[1], lt[1], k), b = C.getZ(i) * mix(sh[2], lt[2], k);
      if (fog) { r = mix(r, hz.r, fog); gg = mix(gg, hz.g, fog); b = mix(b, hz.b, fog); }
      C.setXYZ(i, Math.min(1, r), Math.min(1, gg), Math.min(1, b));
    }
    return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }));
  }
}

export function createToyWorld(T, scene, { kind = 'hillside', mood: mood0 = 0, seed = 7, depth = [150, 112, 78], renderer = null, bake: wantBake0 = true, maxRatio = 1.5 } = {}) {
  let wantBake = wantBake0;
  const old = { background: scene.background }, disposables = [];
  const keep = (o) => { disposables.push(o); return o; };
  const SUNG = new T.SphereGeometry(1, 64, 40), SPH = new T.SphereGeometry(1, 12, 8), CONE = new T.ConeGeometry(1, 1, 10), CYL = new T.CylinderGeometry(1, 1, 1, 10), BOX = new T.BoxGeometry(1, 1, 1), PRISM = new T.CylinderGeometry(1, 1, 1, 3), GABLE = (() => { const g = new T.BufferGeometry(), v = [-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, -0.5, 0, -0.5, 0, 1, -0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0, 1, -0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, 0, 1, -0.5, 0.5, 0, 0.5, 0, 1, -0.5, 0, 1, 0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, 0.5]; g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(Array.from({ length: v.length / 3 }, (_, i) => i)); g.computeVertexNormals(); return g; })();   // indexed like the other parts so they merge
  CONE.translate(0, 0.5, 0); CYL.translate(0, 0.5, 0); BOX.translate(0, 0.5, 0); PRISM.translate(0, 0.5, 0);
  const root = new T.Group(); root.name = 'toyworld'; scene.add(root);
  const layers = depth.map((z) => { const g = new T.Group(); g.userData.z = z; root.add(g); return g; });   // the LIVE parts: only what moves
  // BAKED: with a renderer the still parts (sky, hills, houses, trees, the stands, sun, stars, glow) are drawn ONCE into a texture at screen size x min(pixel ratio, maxRatio)
  // and shown as the scene background: one full-screen picture. It is redrawn only when the view, the size, the chapter or the arena changes (or a lost context comes back).
  // Without a renderer, or if the render target fails, everything is drawn live (the same parts, no baking) so nothing is lost.
  if (typeof location !== 'undefined' && /[?&]live=1/.test(location.search)) wantBake = false;   // ?live=1: draw everything live (for comparing)
  let baked = false, rt = null, bakeScene = null, bakeCam = null, statics = null, needBake = false;
  const tmpV = new T.Vector2(), onRestored = () => { needBake = true; };
  function initBake() {
    if (!renderer || !wantBake || baked || statics === false) return;
    try {
      bakeScene = new T.Scene(); bakeCam = new T.PerspectiveCamera();
      statics = depth.map((z) => { const g = new T.Group(); bakeScene.add(g); return g; });
      renderer.domElement.addEventListener('webglcontextrestored', onRestored);
      baked = ensureRT();
      if (!baked) { disposeBake(); statics = false; }
    } catch (e) { disposeBake(); statics = false; baked = false; }
  }
  function ensureRT() {
    renderer.getSize(tmpV); const ratio = Math.min(renderer.getPixelRatio(), maxRatio), w = Math.max(2, Math.round(tmpV.x * ratio)), h = Math.max(2, Math.round(tmpV.y * ratio));
    if (rt && rt.width === w && rt.height === h) return true;
    if (rt) rt.dispose();
    rt = new T.WebGLRenderTarget(w, h, { samples: 4, depthBuffer: true }); rt.texture.colorSpace = T.SRGBColorSpace; rt.texture.generateMipmaps = false;
    return !!rt;
  }
  function disposeBake() { try { renderer?.domElement.removeEventListener('webglcontextrestored', onRestored); } catch (e) {} rt?.dispose(); rt = null; baked = false; if (scene.background === bakedBg) scene.background = old.background; }
  let bakedBg = null;
  function bake() {
    if (!baked) return;
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = true;
    try { renderer.setRenderTarget(rt); renderer.render(bakeScene, bakeCam); } finally { renderer.setRenderTarget(prev); renderer.autoClear = ac; }
    scene.background = bakedBg = rt.texture; needBake = false;
  }
  const glow = glowTexture(T);
  let winPos = [], winPts = null, flyPts = null, mood = mood0, built = -1, builtMood = -1, glowPts = null, snowPts = null, starPts = null, clouds = [], blades = null, flames = null, folk = null, sun = null, sunGlow = null, camState = '', skyTex = null, lastCam = null;
  const L = (i) => layers[i];   // live
  const S = (i) => (baked ? statics[i] : layers[i]);   // still: baked when it can be
  const pick = (arr, r) => arr[(r() * arr.length) | 0];

  // ---------------------------------------------------------------- the parts
  function tree(p, x, y, s, round, M2, r) {
    if (M2.candy) { for (let i = 0; i < 4; i++) p.add(CYL, i % 2 ? 0xffffff : 0xff4a6a, x, y - 0.01 + i * 0.045 * s, 0, 0.012 * s, 0.046 * s, 0.012 * s); const c = pick(M2.foliage, r); p.add(SPH, c, x, y + 0.2 * s, 0, 0.1 * s, 0.1 * s, 0.07 * s); p.add(SPH, 0xffffff, x, y + 0.2 * s, 0.04 * s, 0.066 * s, 0.066 * s, 0.03 * s); p.add(SPH, c, x, y + 0.2 * s, 0.06 * s, 0.04 * s, 0.04 * s, 0.025 * s); return; }   // a lollipop: a ball with a swirl on a striped stick
    if (round) { p.add(CYL, 0x7a5636, x, y - 0.01, 0, 0.034 * s, 0.15 * s, 0.034 * s); p.add(SPH, pick(M2.foliage, r), x, y + 0.2 * s, 0, 0.13 * s, 0.14 * s, 0.11 * s); p.add(SPH, pick(M2.foliage, r), x - 0.05 * s, y + 0.16 * s, 0.02, 0.085 * s, 0.09 * s, 0.08 * s); p.add(SPH, pick(M2.foliage, r), x + 0.05 * s, y + 0.15 * s, 0.02, 0.08 * s, 0.085 * s, 0.075 * s); }
    else { p.add(CYL, 0x6b4a2e, x, y - 0.01, 0, 0.03 * s, 0.07 * s, 0.03 * s); for (let i = 0; i < 3; i++) p.add(CONE, M2.pine[i], x, y + (0.03 + i * 0.1) * s, 0, (0.13 - i * 0.03) * s, (0.17 - i * 0.012) * s, (0.11 - i * 0.025) * s); if (M2.snow) for (let i = 0; i < 3; i++) p.add(CONE, 0xf6faff, x, y + (0.07 + i * 0.1) * s, 0.01, (0.1 - i * 0.025) * s, (0.1 - i * 0.01) * s, (0.085 - i * 0.02) * s); }
  }
  function palm(p, x, y, s, M2) { p.add(CYL, 0x9a7a52, x, y - 0.01, 0, 0.02 * s, 0.26 * s, 0.02 * s, 0, 0.12); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; p.add(CONE, M2.pine[i % 3], x + 0.04 * s * Math.cos(a), y + 0.26 * s, 0.03 * Math.sin(a), 0.045 * s, 0.14 * s, 0.03 * s, a, Math.cos(a) > 0 ? -1.2 : 1.2); } }
  function shadowOf(p, x, y, w, color) { p.add(SPH, color, x - w * 0.9, y + 0.004, -0.03, w * 1.6, w * 0.13, 0.01); }   // the one sun is up on the right: every shadow falls to the left
  function house(p, x, y, s, wall, roof, M2) {   // walls, a visible gable (the triangle on the front), a roof that overhangs, a door, a lit window with a frame, a chimney
    const wl = 0.17 * s, wh = 0.11 * s, rw = wl * 1.34, rh = 0.12 * s;
    p.add(BOX, wall, x, y - 0.01, 0, wl, wh, 0.1 * s);
    p.add(GABLE, wall, x, y - 0.01 + wh, 0.052 * s, wl * 0.98, rh * 0.92, 0.01 * s);                  // the gable wall, in front, the same colour as the walls
    p.add(GABLE, roof, x, y - 0.01 + wh - 0.004 * s, 0, rw, rh * 1.06, 0.135 * s);                       // the roof: wider and deeper than the walls, so it overhangs
    p.add(BOX, 0x6a4a3a, x + wl * 0.62, y - 0.01 + wh + rh * 0.55, -0.01, 0.022 * s, 0.05 * s, 0.022 * s);   // chimney
    p.add(BOX, 0x7a4a2a, x + 0.026 * s, y - 0.01, 0.054 * s, 0.036 * s, 0.062 * s, 0.008 * s); p.add(SPH, 0xffd166, x + 0.04 * s, y + 0.02 * s, 0.062 * s, 0.004, 0.004, 0.004);   // door, knob
    p.add(BOX, 0x5a3a2a, x - 0.052 * s, y + 0.03 * s, 0.054 * s, 0.04 * s, 0.04 * s, 0.006 * s); p.add(BOX, 0xffe08a, x - 0.052 * s, y + 0.034 * s, 0.058 * s, 0.032 * s, 0.032 * s, 0.006 * s);   // window frame, lit glass
    if (M2.snow) p.add(GABLE, 0xf6faff, x, y - 0.01 + wh + rh * 1.0 - 0.012 * s, 0, rw * 0.5, rh * 0.18, 0.14 * s);
    if (M2.dusk) winPos.push(x - 0.052 * s, y + 0.034 * s, 0.07);   // a lit window glows at dusk
  }
  function houseOld(p, x, y, s, wall, roof, M2) {
    p.add(BOX, wall, x, y - 0.01, 0, 0.17 * s, 0.11 * s, 0.1 * s); p.add(PRISM, roof, x, y + 0.1 * s, 0, 0.125 * s, 0.17 * s, 0.078 * s, Math.PI / 2, 0);
    p.add(BOX, 0x8a5a3a, x + 0.025 * s, y - 0.01, 0.052 * s, 0.032 * s, 0.055 * s, 0.01); p.add(BOX, 0xffe9a8, x - 0.05 * s, y + 0.045 * s, 0.052 * s, 0.03 * s, 0.03 * s, 0.01);
    if (M2.snow) p.add(PRISM, 0xf6faff, x, y + 0.115 * s, 0.004, 0.13 * s, 0.07 * s, 0.082 * s, Math.PI / 2, 0);
  }
  function windmill(p, x, y, s, M2) { p.add(CYL, 0xf3ead6, x, y - 0.01, 0, 0.075 * s, 0.3 * s, 0.075 * s); p.add(CYL, 0xe4d9c0, x, y - 0.01, 0, 0.095 * s, 0.05 * s, 0.095 * s); p.add(CONE, M2.roofs[0], x, y + 0.29 * s, 0, 0.11 * s, 0.12 * s, 0.11 * s); p.add(BOX, 0x7a5a3a, x, y - 0.01, 0.075 * s, 0.035 * s, 0.06 * s, 0.01); if (M2.snow) p.add(CONE, 0xf6faff, x, y + 0.36 * s, 0.004, 0.09 * s, 0.05 * s, 0.09 * s); }
  function lighthouse(p, x, y, s) { for (let i = 0; i < 4; i++) p.add(CYL, i % 2 ? 0xe24a3a : 0xffffff, x, y - 0.01 + i * 0.085 * s, 0, (0.062 - i * 0.008) * s, 0.09 * s, (0.062 - i * 0.008) * s); p.add(CYL, 0x3a3a44, x, y + 0.34 * s, 0, 0.05 * s, 0.03 * s, 0.05 * s); p.add(SPH, 0xffe9a0, x, y + 0.385 * s, 0, 0.034 * s, 0.034 * s, 0.034 * s); p.add(CONE, 0xe24a3a, x, y + 0.4 * s, 0, 0.05 * s, 0.06 * s, 0.05 * s); }
  function cloud(p, x, y, s, color) { for (const [dx, dy, r] of [[0, 0, 0.075], [0.07, 0.02, 0.06], [-0.07, 0.015, 0.055], [0.03, 0.045, 0.05], [-0.02, 0.04, 0.045]]) p.add(SPH, color, x + dx * s, y + dy * s, 0, r * s, r * 0.7 * s, r * 0.55 * s); }

  // ---------------------------------------------------------------- build for an aspect and a mood; local units: 1 = half the view height, x from -aspect to aspect
  function build(a, moodIndex) {
    for (const g of [...layers, ...(baked ? statics : [])]) { g.traverse((o) => { o.geometry?.dispose?.(); }); for (const c of [...g.children]) g.remove(c); }
    for (const d of disposables.splice(0)) d.dispose?.();
    winPos = []; winPts = flyPts = null; clouds = []; glowPts = snowPts = starPts = blades = flames = folk = sun = sunGlow = null;
    const wide = a > 1, A = Math.max(a, 0.46) * 1.06, os = wide ? 1 : clamp(a * 1.25, 0.55, 1), r = rnd(seed + moodIndex * 31 + 5);   // os: how big the toys are (smaller on a narrow view)
    const mm = kind === 'arena' ? ARENA[ARENA_OF[((moodIndex % 4) + 4) % 4]] : HILL[((moodIndex % HILL.length) + HILL.length) % HILL.length];
    const far = new Pile(T), mid = new Pile(T), near = new Pile(T);
    if (skyTex) skyTex.dispose(); skyTex = gradientTexture(T, mm.sky); if (baked) bakeScene.background = skyTex; else scene.background = skyTex;
    if (kind === 'hillside') {
      // the three ridges: where the ground is at each x. Everything is put ON these.
      const ridgeMid = wide ? -0.3 : -0.04, ridgeNear = wide ? -0.7 : -0.52, ridgeFar = wide ? -0.12 : 0.14;
      const hMid = (x) => ridgeMid + 0.07 * Math.sin(x * 1.6 + 0.6) + 0.04 * Math.sin(x * 3.3 + 2.1), hNear = (x) => ridgeNear + 0.09 * Math.sin(x * 1.2 + 3.1) + 0.04 * Math.sin(x * 2.8 + 0.4), hFar = (x) => ridgeFar + 0.1 * Math.sin(x * 0.9 + 1.0) + 0.06 * Math.abs(Math.sin(x * 2.1 + 0.5));
      if (mm.sea) {   // the sea: a flat blue behind everything, a bright line at the horizon, a far island, two sailboats, sparkles. Nothing of the hills stands in it.
        const hz = wide ? -0.02 : 0.2;
        far.add(BOX, mm.sea, 0, -1.6, -0.2, A * 2.4, hz + 1.6, 0.1).add(BOX, 0xe8f8ff, 0, hz - 0.004, -0.19, A * 2.4, 0.014, 0.1);
        far.add(SPH, 0x8fb8a0, A * 0.55, hz, -0.15, 0.32, 0.07, 0.1).add(SPH, 0x7aa890, A * 0.72, hz, -0.15, 0.2, 0.05, 0.1);
        for (const [bx, bs] of [[-A * 0.35, 1], [A * 0.12, 0.7]]) { far.add(BOX, 0x8a5a3a, bx, hz - 0.1 * bs, -0.1, 0.07 * bs, 0.02 * bs, 0.03).add(GABLE, 0xffffff, bx, hz - 0.08 * bs, -0.1, 0.055 * bs, 0.09 * bs, 0.008, 0, 0); }
        for (let i = 0; i < 14; i++) { const x = (r() * 2 - 1) * A, y = hz - 0.05 - r() * (wide ? 0.4 : 0.6); far.add(BOX, 0xffffff, x, y, -0.1, 0.03 + r() * 0.04, 0.006, 0.01); }
      } else far.hill(hFar, -A * 1.1, A * 1.1, mm.mount);
      if (mm.snow) for (let x = -A; x < A; x += 0.5) { const y = hFar(x); if (y > ridgeFar + 0.1) far.add(CONE, 0xffffff, x, y - 0.03, 0.01, 0.09, 0.07, 0.05); }
      S(0).add(far.mesh(T, mm, 0.28, mm.haze));
      sun = new T.Mesh(SUNG, keep(new T.MeshBasicMaterial({ color: mm.sun, toneMapped: false, fog: false }))); const sunX = A * (mm.dusk ? 0.5 : 0.66), sunY = mm.dusk ? (wide ? 0.0 : 0.3) : (wide ? 0.62 : 0.78), sunZ = mm.dusk ? -0.05 : 0.1; sun.scale.setScalar(0.12 * os + 0.02); sun.position.set(sunX, sunY, sunZ); S(0).add(sun);
      sunGlow = new T.Sprite(keep(new T.SpriteMaterial({ toneMapped: false, fog: false, map: glow, color: mm.glow, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }))); sunGlow.scale.setScalar(0.5 * os + 0.15); sunGlow.position.set(sunX, sunY, sunZ - 0.01); S(0).add(sunGlow);
      if (mm.stars) { const n = 70, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (r() * 2 - 1) * A; pos[i * 3 + 1] = 0.3 + r() * 0.8; pos[i * 3 + 2] = -0.1; } const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); starPts = new T.Points(g, keep(new T.PointsMaterial({ toneMapped: false, fog: false, map: glow, color: 0xffffff, size: 0.024, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending }))); S(0).add(starPts); }
      mid.hill(hMid, -A * 1.1, A * 1.1, mm.hills[0]);
      // what stands on the middle ridge. Landscape: the windmill in the gap between crossword and wheel, the village in the free strip bottom-left; upright: left and right above the wheel.
      const place = wide ? { mill: [A * 0.04, 0.9], village: [-A * 0.62, -A * 0.4, -A * 0.22], trees: [-0.95, -0.5, 0.18, 0.5, 0.78] } : { mill: [-A * 0.55, 1.0], village: [A * 0.3, A * 0.5, A * 0.72], trees: [-0.9, -0.2, 0.15, 0.95] };
      const [mx, ms] = place.mill; shadowOf(mid, mx, hMid(mx), 0.12 * ms * os, mm.shadow);
      if (mm.extra === 'lighthouse') { mid.add(SPH, 0x8a8a92, mx, hMid(mx) - 0.01, 0.02, 0.1 * os, 0.045 * os, 0.06).add(SPH, 0x9a9aa4, mx + 0.07 * os, hMid(mx) - 0.01, 0.03, 0.05 * os, 0.03 * os, 0.04); lighthouse(mid, mx, hMid(mx) + 0.03 * os, 1.0 * os * ms, mm); } else windmill(mid, mx, hMid(mx), 1.0 * os * ms, mm);   // the lighthouse stands on a rock
      place.village.forEach((x, i) => { const s = (0.8 + r() * 0.35) * os; shadowOf(mid, x, hMid(x), 0.1 * s, mm.shadow); house(mid, x, hMid(x), s, pick(mm.walls, r), mm.roofs[i % mm.roofs.length], mm); });
      for (const t of place.trees) { const x = t * A, s = (0.75 + r() * 0.35) * os; shadowOf(mid, x, hMid(x), 0.08 * s, mm.shadow); if (mm.sea && r() < 0.6) palm(mid, x, hMid(x), s, mm); else tree(mid, x, hMid(x), s, r() < 0.55, mm, r); }
      S(1).add(mid.mesh(T, mm, 0.03, mm.haze));
      if (mm.dusk) { const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(winPos, 3)); winPts = new T.Points(g, keep(new T.PointsMaterial({ toneMapped: false, fog: false, map: glow, color: 0xffc860, size: 0.17, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending }))); S(1).add(winPts); }
      if (mm.extra !== 'lighthouse') { blades = new T.Group(); blades.position.set(mx, hMid(mx) + 0.28 * os * ms, 0.09); L(1).add(blades); const bp = new Pile(T); for (let k = 0; k < 4; k++) { const a2 = k * Math.PI / 2; bp.add(BOX, 0x8a5a3a, 0, 0, 0, 0.012, 0.012, 0.012); bp.add(BOX, 0xfdf6e6, -Math.sin(a2) * 0.11 * os, Math.cos(a2) * 0.11 * os, 0, k % 2 ? 0.2 * os : 0.04 * os, k % 2 ? 0.04 * os : 0.2 * os, 0.008); } blades.add(bp.mesh(T, mm)); }
      // near ground: big framing hills, a fence that follows the ground, flowers or pumpkins or a snowman, trees at the edges
      near.hill(hNear, -A * 1.1, A * 1.1, mm.hills[2]);
      for (const side of [-1, 1]) for (let i = 0; i < 2; i++) { const x = side * A * (0.78 + i * 0.13) + (r() - 0.5) * 0.05, s = (1.0 + r() * 0.3) * os; shadowOf(near, x, hNear(x), 0.1 * s, mm.shadow); if (mm.sea) palm(near, x, hNear(x), s * 1.2, mm); else tree(near, x, hNear(x), s * 1.2, (i + (side > 0 ? 1 : 0)) % 2, mm, r); }
      const f0 = wide ? -A * 0.62 : -A * 0.7, f1 = wide ? -A * 0.18 : A * 0.2;   // the fence: posts and two rails, on the ground
      if (mm.candy) { for (let x = f0; x <= f1; x += 0.09) { const y = hNear(x); for (let i = 0; i < 4; i++) near.add(CYL, i % 2 ? 0xffffff : 0xff4a6a, x, y - 0.01 + i * 0.022 * os, 0.03, 0.009 * os + 0.003, 0.024 * os, 0.009 * os + 0.003); near.add(CYL, 0xff4a6a, x + 0.012, y + 0.082 * os, 0.03, 0.026, 0.01 * os + 0.003, 0.012, 0, Math.PI / 2); } }
      else { for (let x = f0; x <= f1; x += 0.07) near.add(BOX, 0xc99a68, x, hNear(x) - 0.01, 0.03, 0.016 * os + 0.004, 0.08 * os, 0.016);
      for (let x = f0; x < f1; x += 0.07) { const y0 = hNear(x), y1 = hNear(x + 0.07), ang = Math.atan2(y1 - y0, 0.07); for (const hh of [0.032, 0.06]) near.add(BOX, 0xd8aa78, x + 0.035, (y0 + y1) / 2 + hh * os, 0.04, 0.074, 0.014 * os + 0.003, 0.012, 0, ang); } }
      for (let i = 0; i < 28; i++) { const x = (r() * 2 - 1) * A, y = hNear(x) + 0.02 + r() * 0.07; if (mm.pumpkins) near.add(SPH, 0xf08a2a, x, y, 0.1, 0.028, 0.022, 0.028); else if (!mm.snow || r() < 0.3) near.add(SPH, pick(mm.flowers, r), x, y, 0.1, 0.012, 0.012, 0.012); }
      if (mm.snow) { const x = A * 0.42, y = hNear(x); near.add(SPH, 0xffffff, x, y + 0.05, 0.1, 0.06, 0.06, 0.05).add(SPH, 0xffffff, x, y + 0.13, 0.1, 0.045, 0.045, 0.04).add(CONE, 0xf08a2a, x, y + 0.135, 0.14, 0.008, 0.03, 0.008, 0, -Math.PI / 2).add(CYL, 0x3a3a44, x, y + 0.165, 0.1, 0.04, 0.03, 0.04); }
      S(2).add(near.mesh(T, mm, 0, mm.haze));
      if (mm.dusk) { const n = 16, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (r() * 2 - 1) * A; pos[i * 3 + 1] = hNear(pos[i * 3]) + 0.05 + r() * 0.25; pos[i * 3 + 2] = 0.12; } const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.userData.base = pos.slice(); flyPts = new T.Points(g, keep(new T.PointsMaterial({ toneMapped: false, fog: false, map: glow, color: 0xd8ff7a, size: 0.03, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending }))); L(2).add(flyPts); }
      // clouds: two bands that drift across and wrap
      for (let band = 0; band < 2; band++) {
        const p = new Pile(T), n = wide ? 4 : 3, span = A * 2.4, spots = []; for (let i = 0; i < n; i++) spots.push([(i / n * 2 - 1) * A * 1.1 + r() * 0.2, (0.8 + r() * 0.8) * (0.6 + 0.4 * os)]);
        for (const off of [0, span]) for (const [x, sz] of spots) cloud(p, x + off, 0, sz, mm.cloud);   // two copies side by side so the drift wraps without a seam: one mesh
        const m = p.mesh(T, { light: [1, 1, 1], shade: [1, 1, 1] }, 0, 0xffffff); m.material.dispose(); m.material = keep(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, transparent: true, opacity: band ? 0.8 : 0.95, depthWrite: false }));
        m.position.set(0, (band ? 0.5 : 0.78) + (wide ? 0 : 0.06), 0.2 + band * 0.05); m.userData = { span, speed: band ? 0.012 : 0.02 }; L(band ? 0 : 1).add(m); clouds.push(m);
      }
      if (mm.snow) { const n = 90, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (r() * 2 - 1) * A; pos[i * 3 + 1] = r() * 2 - 1; pos[i * 3 + 2] = 0.3 + r() * 0.2; } const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); snowPts = new T.Points(g, keep(new T.PointsMaterial({ toneMapped: false, fog: false, map: glow, color: 0xffffff, size: 0.018, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }))); snowPts.frustumCulled = false; snowPts.userData = { A }; L(2).add(snowPts); }
    } else {
      // ARENA. far: mountains, the sun (or the moon), stars at night
      far.hill((x) => -0.4 + 0.18 * Math.sin(x * 1.1 + 0.7) + 0.08 * Math.abs(Math.sin(x * 2.3)), -A * 1.1, A * 1.1, mm.mount);
      S(0).add(far.mesh(T, mm, 0.35, mm.haze));
      sun = new T.Mesh(SUNG, keep(new T.MeshBasicMaterial({ color: mm.sun, toneMapped: false, fog: false }))); sun.scale.setScalar((mm.night ? 0.09 : 0.19) * (0.6 + 0.4 * os)); sun.position.set(A * mm.sunPos[0] * (wide ? 1 : 0.8), mm.sunPos[1], 0.1); S(0).add(sun);
      sunGlow = new T.Sprite(keep(new T.SpriteMaterial({ toneMapped: false, fog: false, map: glow, color: mm.glow, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }))); sunGlow.scale.setScalar(mm.night ? 0.6 : 1.3); sunGlow.position.set(sun.position.x, sun.position.y, 0.05); S(0).add(sunGlow);
      if (mm.stars) { const n = 90, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (r() * 2 - 1) * A; pos[i * 3 + 1] = -0.1 + r() * 1.1; pos[i * 3 + 2] = 0.2; } const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); starPts = new T.Points(g, keep(new T.PointsMaterial({ toneMapped: false, fog: false, map: glow, color: 0xffffff, size: 0.016, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false }))); starPts.frustumCulled = false; S(0).add(starPts); }
      // middle: the court wall with towers and crenellations; the stands with spectators; torches
      const wallY = wide ? -0.3 : -0.18, wallH = 0.22, dim = (x, c) => hex(T, c).multiplyScalar(0.55 + 0.45 * clamp((Math.abs(x) - A * 0.18) / (A * 0.55), 0, 1)).getHex();   // dimmer toward the board
      mid.add(BOX, mm.stone, 0, wallY, 0, A * 2.2, wallH, 0.12);
      for (let x = -A * 1.08; x < A * 1.08; x += 0.1) mid.add(BOX, mm.stone, x, wallY + wallH, 0, 0.056, 0.05, 0.12);
      mid.add(BOX, mm.stoneD, 0, wallY + 0.01, 0.065, A * 2.2, 0.02, 0.01);
      for (const s of [-1, 1]) { const x = s * A * 0.88; mid.add(CYL, mm.stone, x, wallY - 0.1, 0, 0.1, 0.52, 0.1).add(CYL, mm.stoneD, x, wallY + 0.36, 0, 0.116, 0.04, 0.116).add(CONE, mm.roof, x, wallY + 0.4, 0, 0.135, 0.27, 0.135).add(CYL, 0x6a4a3a, x, wallY + 0.67, 0, 0.006, 0.13, 0.006).add(BOX, 0xffd166, x + 0.05, wallY + 0.75, 0, 0.1, 0.06, 0.01); mid.add(BOX, mm.night ? 0xffd070 : 0x3a2a40, x, wallY + 0.2, 0.1, 0.026, 0.05, 0.01); }
      // the wall is laid in stones, no two courses the same, with long house banners between the towers
      { let k = 0; for (let y = wallY + 0.035; y < wallY + wallH - 0.02; y += 0.034) for (let x = -A * 1.08 + (k++ % 2) * 0.05; x < A * 1.08; x += 0.1) { const q = r(); if (q < 0.55) mid.add(BOX, hex(T, mm.stone).lerp(hex(T, mm.stoneD), 0.25 + q).getHex(), x + (r() - 0.5) * 0.012, y, 0.06, 0.062 + r() * 0.03, 0.026, 0.004); } }
      const HOUSE = [0xc2453c, 0x3f69b8, 0xe0a83c, 0x4a9a6a]; for (let i = -5; i <= 5; i++) { if (i % 2 === 0) continue; const x = i * A * 0.15, c = dim(x, HOUSE[(i + 5) % 4]); mid.add(BOX, c, x, wallY + 0.075, 0.07, 0.056, 0.115, 0.006).add(CONE, c, x, wallY + 0.08, 0.07, 0.028, 0.035, 0.003, 0, Math.PI).add(BOX, dim(x, 0xf2e2b8), x, wallY + 0.105, 0.075, 0.02, 0.055, 0.004).add(BOX, 0x5a4030, x, wallY + 0.188, 0.075, 0.07, 0.008, 0.008); }
      // the stands: stepped benches with the shared block people (kit/fans.js): no two alike, everyone with a habit of their own; api.cheer() gets them on their feet
      const tiers = wide ? 3 : 4, cx = A * (wide ? 0.5 : 0.62), wd = A * (wide ? 0.58 : 0.62), spots = [], step = wide ? 0.108 : 0.078, PH = wide ? 0.158 : 0.142;
      for (const s of [-1, 1]) for (let t = tiers - 1; t >= 0; t--) {
        const y = wallY - 0.09 - t * 0.105, zz = 0.02 + t * 0.05;
        mid.add(BOX, dim(s * cx, mm.wood), s * cx, y - 0.045 - 0.075, zz, wd * 1.04, 0.11, 0.06); mid.add(BOX, dim(s * cx, hex(T, mm.wood).lerp(hex(T, 0xffd9a0), 0.28).getHex()), s * cx, y - 0.022, zz + 0.012, wd * 1.05, 0.016, 0.07);
        for (let x = s * cx - wd * 0.48 + r() * 0.03; x < s * cx + wd * 0.48; x += step * (0.86 + r() * 0.5)) { if (r() < 0.1) continue; spots.push({ x, y: y - 0.006, z: zz + 0.02, ry: -Math.sign(x) * (0.15 + r() * 0.35), s: PH, mood: [0, 1, 2, 3, 7, 5, 6, 0, 2][(r() * 9) | 0], ...(r() < 0.1 ? { prop: 3, mood: 3 } : {}) }); }
      }
      for (const s of [-1, 1]) mid.add(BOX, dim(s * cx, mm.wood), s * cx, wallY - 0.6, 0, wd * 1.04, 0.24, 0.1);   // the terrace the benches stand on
      folk = makeFans(T, spots, { lift: mm.night ? 0.16 : 0.3, seed: 40 + ((moodIndex % 4) + 4) % 4, palette: { shirts: [0xc4503f, 0xdcae4c, 0x4a78b4, 0xe8dcc0, 0x4c946a, 0x7c5490, 0xb86c40, 0x8fb0c4], pants: [0x5a4634, 0x3f4a66, 0x7a6448, 0x4a5a48], hats: [0xb8483c, 0x3f69a8, 0xe0c890, 0x4a7a58] }, extra: { key: 'arena' + A.toFixed(2), patch: (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `vCol *= mix(0.5, 1.0, smoothstep(${(A * 0.12).toFixed(3)}, ${(A * 0.6).toFixed(3)}, abs(instanceMatrix[3].x)));\n#include <project_vertex>`); } } });
      folk.mesh.material.fog = false; folk.mesh.material.toneMapped = false; folk.mesh.receiveShadow = false; folk.mesh.material.color.setRGB(...mm.light.map((v) => v * (mm.night ? 0.8 : 1))); keep(folk.mesh.material); L(1).add(folk.mesh);
      S(1).add(mid.mesh(T, mm, 0.05, mm.haze));
      // torches: a bracket, an animated flame and a glow, along the wall
      const tp = new Pile(T), fl = []; for (let i = -4; i <= 4; i++) { const x = i * A * 0.2; if (Math.abs(x) > A * 0.78) continue; tp.add(CYL, 0x4a3a30, x, wallY + 0.02, 0.08, 0.009, 0.075, 0.009); fl.push([x, wallY + 0.115, 0.09]); }
      S(1).add(tp.mesh(T, mm, 0));
      const flames2 = new T.InstancedMesh(CONE, keep(new T.MeshBasicMaterial({ color: 0xffb040, toneMapped: false, fog: false })), fl.length); flames2.userData.p = fl; flames2.frustumCulled = false; flames = flames2; L(1).add(flames2);
      const pg = keep(new T.BufferGeometry()); pg.setAttribute('position', new T.Float32BufferAttribute(fl.flatMap(([x, y, z]) => [x, y + 0.02, z + 0.02]), 3));
      glowPts = new T.Points(pg, keep(new T.PointsMaterial({ toneMapped: false, fog: false, map: glow, color: 0xff9a40, size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0.25 + 0.6 * mm.torch, depthWrite: false, blending: T.AdditiveBlending }))); glowPts.frustumCulled = false; S(1).add(glowPts);
      // near: the court floor with its stone rim, two banners, some pebbles
      near.hill((x) => (wide ? -0.84 : -0.78) + 0.03 * Math.sin(x * 1.4), -A * 1.1, A * 1.1, mm.floor); near.add(CYL, mm.floorD, 0, (wide ? -0.86 : -0.8) - 0.02, 0.1, A * 1.2, 0.03, 0.3);
      for (const s of [-1, 1]) { const x = s * A * 0.96; near.add(BOX, 0xe2573d, x, 0.05, 0.1, 0.11, 0.5, 0.02).add(CONE, 0xe2573d, x, -0.23, 0.1, 0.055, 0.1, 0.02, 0, Math.PI).add(BOX, 0xffd166, x, 0.52, 0.115, 0.04, 0.04, 0.01); }
      for (let i = 0; i < 22; i++) { const x = (r() * 2 - 1) * A, y = (wide ? -0.88 : -0.82) - r() * 0.1; near.add(SPH, mm.floorD, x, y, 0.1, 0.02 + r() * 0.02, 0.01, 0.02); }
      S(2).add(near.mesh(T, mm, 0, mm.haze));
    }
    built = a; builtMood = moodIndex;
  }

  // ---------------------------------------------------------------- fit to the camera
  // a game may zoom or shift its picture after fit() (room for buttons under the board): the baked picture and the living parts follow together
  let seen = ''; const viewOf = (c) => c.zoom.toFixed(3) + (c.view && c.view.enabled ? '/' + c.view.offsetX.toFixed(0) + '/' + c.view.offsetY.toFixed(0) : '');
  function fit(cam) {
    lastCam = cam; seen = viewOf(cam);
    const a = cam.aspect, key = [cam.position.x.toFixed(2), cam.position.y.toFixed(2), cam.position.z.toFixed(2), cam.fov, a.toFixed(3), mood, seen, renderer ? renderer.getSize(tmpV).x + 'x' + tmpV.y + '@' + renderer.getPixelRatio() : ''].join();
    if (key === camState) return; camState = key;
    initBake();
    if (baked && !ensureRT()) { disposeBake(); statics = false; built = -1; }
    if (built < 0 || builtMood !== mood || Math.abs(Math.min(a, 3) - built) > 0.25 || (a > 1) !== (built > 1)) build(Math.min(a, 3), mood);
    const hh = Math.tan(cam.fov * Math.PI / 360);
    const scaleSet = (g, i) => { const D = cam.position.z + depth[i], h = hh * D * 1.06 / Math.min(1, cam.zoom); g.scale.setScalar(h); g.position.set(cam.position.x, cam.position.y, -depth[i]); g.userData.scale = h; };
    layers.forEach(scaleSet); if (baked) statics.forEach(scaleSet);
    if (glowPts) glowPts.material.size = 0.22 * layers[1].userData.scale;   // the dots are sized in world units: follow the layer's size
    if (snowPts) snowPts.material.size = 0.018 * layers[2].userData.scale;
    if (starPts) starPts.material.size = 0.016 * layers[0].userData.scale;
    if (winPts) winPts.material.size = 0.17 * layers[1].userData.scale;
    if (flyPts) flyPts.material.size = 0.03 * layers[2].userData.scale;
    if (baked) { bakeCam.copy(cam, false); bakeCam.position.copy(cam.position); bakeCam.quaternion.copy(cam.quaternion); bakeCam.fov = cam.fov; bakeCam.aspect = cam.aspect; bakeCam.near = cam.near; bakeCam.far = cam.far; bakeCam.updateProjectionMatrix(); bakeCam.updateMatrixWorld(true); bake(); }
  }

  // ---------------------------------------------------------------- every frame
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), S3 = new T.Vector3(), V3 = new T.Vector3(), E = new T.Euler(); let folkT = 0, folkJoy = 0;
  function update(t) {
    if (!enabled) return;
    if (lastCam && viewOf(lastCam) !== seen) fit(lastCam);
    if (needBake && baked) bake();
    if (blades) blades.rotation.z = -t * 0.6;
    for (const c of clouds) { const { span, speed } = c.userData; c.position.x = -((t * speed * 2) % span); }
    if (snowPts) { const p = snowPts.geometry.attributes.position, A = snowPts.userData.A; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - 0.0035 - (i % 5) * 0.0006, x = p.getX(i) + Math.sin(t * 0.8 + i) * 0.0008; if (y < -1) y = 1; p.setXY(i, x > A ? -A : x, y); } p.needsUpdate = true; }
    if (flyPts) { const p = flyPts.geometry.attributes.position, b = flyPts.geometry.userData.base; for (let i = 0; i < p.count; i++) p.setXY(i, b[i * 3] + Math.sin(t * 0.7 + i * 1.7) * 0.05, b[i * 3 + 1] + Math.sin(t * 0.9 + i * 2.3) * 0.035); p.needsUpdate = true; flyPts.material.opacity = 0.6 + Math.sin(t * 2.2) * 0.3; }
    if (starPts && !baked) starPts.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.1;
    if (flames) { const p = flames.userData.p; for (let i = 0; i < p.length; i++) { const f = 1 + Math.sin(t * 11 + i * 2.1) * 0.2 + Math.sin(t * 17 + i) * 0.12; V3.set(p[i][0], p[i][1] - 0.01, p[i][2]); S3.set(0.02 * f, 0.065 * f, 0.02 * f); M4.compose(V3, Q.identity(), S3); flames.setMatrixAt(i, M4); } flames.instanceMatrix.needsUpdate = true; }
    if (folk) { const dt = clamp(t - folkT, 0, 0.1); folkT = t; folkJoy = Math.max(0, folkJoy - dt); folk.tick(t, dt, Math.min(1, folkJoy * 1.4), { x: 0, z: 0.7 }); }
    if (sunGlow && !baked) sunGlow.material.opacity = (kind === 'arena' ? 0.85 : 0.55) + Math.sin(t * 0.7) * 0.05;
  }
  function setMood(i) { i = Math.round(i) | 0; if (i === mood) return; mood = i; camState = ''; if (lastCam) fit(lastCam); }
  function dispose() { scene.remove(root); for (const g of layers) g.traverse((o) => o.geometry?.dispose?.()); for (const d of disposables) d.dispose?.(); glow.dispose(); skyTex?.dispose(); for (const g of [SUNG, SPH, CONE, CYL, BOX, PRISM, GABLE]) g.dispose(); scene.background = old.background; disposeBake(); }
  let enabled = true;
  /** for measuring: switch the whole toy world off and on again (off: nothing drawn, no rebaking) */
  function setEnabled(on) { enabled = !!on; root.visible = enabled; if (baked) scene.background = enabled ? rt.texture : old.background; else if (skyTex) scene.background = enabled ? skyTex : old.background; if (enabled && baked) needBake = true; }
  const api = { cheer(v = 1) { folkJoy = Math.max(folkJoy, v * 1.8); }, fit, update, setMood, setEnabled, dispose, root, layers, get baked() { return baked; }, get kind() { return kind; }, get mood() { return mood; } };
  if (typeof location !== 'undefined' && /[?&]probe=1/.test(location.search)) window.__toy = api;   // ?probe=1: the measuring script reaches the world here
  return api;
}
