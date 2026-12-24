// gameui/toyworld.js: a toy world behind a 3D board game: a hillside by day (windmill, village, trees, drifting clouds, one sun with shadows)
// or a castle arena at sunset (stone court, torches, small spectators). Own code, no pictures: chunky rounded toys in a few merged meshes.
//
//   import { createToyWorld } from '../../gameui/toyworld.js';
//   const world = createToyWorld(T, scene, { kind: 'hillside' });     // or 'arena'; T is the game's own three.js (the puzzle games' vendored one)
//   after the camera is placed or resized:  world.fit(cam);           // the layers are re-sized to fill the view (cheap when nothing changed)
//   every frame:                            world.update(seconds);    // clouds drift, windmill turns, torches flicker, spectators cheer
//   world.dispose();                                                  // gives back the sky and every buffer
//
// How it is built: three flat layers (far, middle, near) are put at different depths behind the board, each one scaled so it exactly fills the
// view at its depth (so the picture is the same at any camera distance), and every layer is one merged mesh with vertex colours, lit by the game's
// own lights. Shadows are flat darker shapes on the ground, all thrown the same way from the one sun. About 9 draw calls, no textures but two
// tiny gradients, nothing allocated per frame.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const col = (T, hex) => new T.Color(hex);
const gradientTexture = (T, stops, w = 2, h = 256) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, h);
  for (const [t, color] of stops) gr.addColorStop(t, color); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
};
const glowTexture = (T) => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
};

// a pile of coloured primitives that becomes one mesh
class Pile {
  constructor(T) { this.T = T; this.geos = []; }
  add(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, rz = 0) {
    const T = this.T, g = geo.clone(), m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, rz)), new T.Vector3(sx, sy, sz));
    g.applyMatrix4(m); const n = g.attributes.position.count, c = col(T, color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); this.geos.push(g); return this;
  }
  mesh(material) { const g = mergeGeometries(this.geos, false); for (const x of this.geos) x.dispose(); this.geos = []; return new this.T.Mesh(g, material); }
}

export function createToyWorld(T, scene, { kind = 'hillside', seed = 7, depth = [150, 112, 78] } = {}) {
  const old = { background: scene.background };
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), emissive = new T.MeshBasicMaterial({ vertexColors: true });
  const SUNG = new T.SphereGeometry(1, 28, 18), SPH = new T.SphereGeometry(1, 10, 7), CONE = new T.ConeGeometry(1, 1, 9), CYL = new T.CylinderGeometry(1, 1, 1, 9), BOX = new T.BoxGeometry(1, 1, 1), PRISM = new T.CylinderGeometry(1, 1, 1, 3), PLANE = new T.PlaneGeometry(1, 1);
  CONE.translate(0, 0.5, 0); CYL.translate(0, 0.5, 0); BOX.translate(0, 0.5, 0); PRISM.translate(0, 0.5, 0);
  const root = new T.Group(); root.name = 'toyworld'; scene.add(root);
  const layers = depth.map((z, i) => { const g = new T.Group(); g.userData.z = z; root.add(g); return g; });   // far, middle, near
  const glow = glowTexture(T);
  let built = -1, aspect = 1, glowPts = null, clouds = [], blades = null, flames = null, fans = null, sun = null, sunGlow = null, camState = '';
  const disposables = [];
  const keep = (o) => { disposables.push(o); return o; };

  // ---------------------------------------------------------------- the sky
  const SKY = kind === 'arena'
    ? [[0, '#6a4a98'], [0.2, '#b2559a'], [0.42, '#ff7f6e'], [0.7, '#ffb778'], [1, '#ffd89a']]
    : [[0, '#6ab4ee'], [0.5, '#a8d8f6'], [0.8, '#d9efff'], [1, '#f4f7e6']];
  const skyTex = keep(gradientTexture(T, SKY)); scene.background = skyTex;

  // ---------------------------------------------------------------- shared little pieces
  const SUNDIR = -1;   // the one sun is up on the right, so every shadow falls to the left
  function tree(p, x, y, s, kindOfTree, r) {
    if (kindOfTree === 0) { p.add(CYL, 0x7a5636, x, y, 0, 0.035 * s, 0.14 * s, 0.035 * s); p.add(SPH, [0x5fb260, 0x6cbf6a, 0x56a45a][(r() * 3) | 0], x, y + 0.2 * s, 0, 0.12 * s, 0.13 * s, 0.1 * s); p.add(SPH, 0x7fcf78, x - 0.03 * s, y + 0.26 * s, 0.03, 0.07 * s, 0.07 * s, 0.06 * s); }
    else { p.add(CYL, 0x6b4a2e, x, y, 0, 0.03 * s, 0.07 * s, 0.03 * s); p.add(CONE, 0x3f8f5a, x, y + 0.04 * s, 0, 0.12 * s, 0.17 * s, 0.1 * s); p.add(CONE, 0x4aa266, x, y + 0.14 * s, 0, 0.095 * s, 0.15 * s, 0.08 * s); p.add(CONE, 0x58b574, x, y + 0.24 * s, 0, 0.07 * s, 0.13 * s, 0.06 * s); }
  }
  function shadow(p, x, y, w, color) { p.add(SPH, color, x + SUNDIR * w * 0.9, y, -0.02, w * 1.5, w * 0.16, 0.01, 0, 0.0); }   // a long flat patch thrown to the left
  function house(p, x, y, s, wall, roof) {
    p.add(BOX, wall, x, y, 0, 0.16 * s, 0.1 * s, 0.1 * s); p.add(PRISM, roof, x, y + 0.1 * s, 0, 0.12 * s, 0.17 * s, 0.075 * s, Math.PI / 2, 0);
    p.add(BOX, 0x8a5a3a, x + 0.02 * s, y, 0.052 * s, 0.03 * s, 0.05 * s, 0.01); p.add(BOX, 0xffe9a8, x - 0.045 * s, y + 0.05 * s, 0.052 * s, 0.026 * s, 0.026 * s, 0.01);
  }
  function cloud(p, x, y, s) { for (const [dx, dy, r] of [[0, 0, 0.075], [0.07, 0.02, 0.06], [-0.07, 0.015, 0.055], [0.03, 0.045, 0.05], [-0.02, 0.04, 0.045]]) p.add(SPH, 0xffffff, x + dx * s, y + dy * s, 0, r * s, r * 0.72 * s, r * 0.6 * s); }

  // ---------------------------------------------------------------- build for an aspect (width / height of the view); local units: 1 = half the view height
  function build(a) {
    for (const g of layers) { g.traverse((o) => o.geometry?.dispose?.()); for (const c of [...g.children]) g.remove(c); }
    // on a tall narrow view the toys are made smaller, so a tree is not half the width of the screen; they stand on the bottom edge of the view
    const cs = Math.min(1, Math.max(0.5, a)), L = layers.map((g) => { const inner = new T.Group(); inner.scale.setScalar(cs); inner.position.y = -1 + cs + (a < 1 ? 0.5 * (1 - a) : 0); g.add(inner); return inner; });   // tall view: the horizon is lifted so the hills show in the gap above the wheel
    clouds = []; glowPts = null; blades = flames = fans = sun = sunGlow = null; aspect = a; const r = rnd(seed), W = Math.max(a, 0.5) * 1.18 / cs, wide = a > 1;
    const far = new Pile(T), mid = new Pile(T), near = new Pile(T);
    if (kind === 'hillside') {
      // far: pale mountains, one sun
      far.add(SPH, 0xb9c8e8, -W * 0.55, -0.42, 0, 0.9, 0.5, 0.3).add(SPH, 0xc4d2ee, W * 0.45, -0.46, 0, 1.0, 0.52, 0.3).add(SPH, 0xaebfe2, -W * 0.05, -0.55, 0, 0.8, 0.4, 0.3);
      far.add(CONE, 0xe8eefb, -W * 0.55, -0.12, 0, 0.12, 0.1, 0.1).add(CONE, 0xe8eefb, W * 0.45, -0.1, 0, 0.14, 0.11, 0.1);
      L[0].add(keep(far.mesh(mat)));
      sun = new T.Mesh(SUNG, keep(new T.MeshBasicMaterial({ color: 0xfff3b0 }))); sun.scale.setScalar(0.13); sun.position.set(W * 0.62, 0.66, 0.1); L[0].add(sun);
      sunGlow = new T.Sprite(keep(new T.SpriteMaterial({ map: glow, color: 0xfff0a8, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }))); sunGlow.scale.setScalar(0.5); sunGlow.position.copy(sun.position); sunGlow.position.z = 0.05; L[0].add(sunGlow);
      // middle: rolling hills, the windmill, a village, trees
      const g1 = 0x8fd08a, g2 = 0x7cc27c, g3 = 0x6bb870;
      mid.add(SPH, g1, -W * 0.7, -0.62, 0, 0.95, 0.5, 0.35).add(SPH, g2, W * 0.1, -0.7, 0, 1.2, 0.5, 0.35).add(SPH, g3, W * 0.8, -0.58, 0, 0.9, 0.46, 0.35);
      const wx = (wide ? W * 0.08 : W * 0.55), wy = wide ? -0.02 : -0.15;   // landscape: between the crossword and the wheel, where the picture is open
      shadow(mid, wx, wy - 0.01, 0.12, 0x5ea462);
      mid.add(CYL, 0xf3ead6, wx, wy, 0, 0.07, 0.26, 0.07).add(CYL, 0xf3ead6, wx, wy + 0.0, 0, 0.085, 0.05, 0.085).add(CONE, 0xd8604a, wx, wy + 0.26, 0, 0.095, 0.1, 0.095).add(BOX, 0x7a5a3a, wx, wy, 0.07, 0.03, 0.05, 0.01);
      for (const [vx, vy, s, wall, roof] of [[-0.55, -0.37, 1, 0xfff1d6, 0xe0705a], [-0.25, -0.43, 0.85, 0xffe3b8, 0x6a8fd0], [0.12, -0.4, 1.1, 0xfff1d6, 0xd9604a], [0.42, -0.45, 0.9, 0xf7dcc0, 0x5a9a6a], [0.7, -0.38, 1.0, 0xffe9c8, 0xe0a050]]) { const x = vx * W * 0.9; shadow(mid, x, vy - 0.005, 0.09 * s, 0x5ea462); house(mid, x, vy, s, wall, roof); }
      for (let i = 0; i < 16; i++) { const x = (r() * 2 - 1) * W, y = -0.3 - r() * 0.28; if (Math.abs(x - wx) < 0.15) continue; shadow(mid, x, y - 0.01, 0.07, 0x5ea462); tree(mid, x, y, 0.9 + r() * 0.5, r() < 0.55 ? 0 : 1, r); }
      mid.add(BOX, 0xe9d9ae, 0, -0.62, 0.05, 0.12, 0.012, 0.01, 0).add(BOX, 0xe9d9ae, -0.2, -0.54, 0.05, 0.09, 0.012, 0.01, 0.4);   // a path
      L[1].add(keep(mid.mesh(mat)));
      blades = new T.Group(); blades.position.set(wx, wy + 0.22, 0.09); L[1].add(blades);
      const bp = new Pile(T); for (let k = 0; k < 4; k++) { const a2 = k * Math.PI / 2; bp.add(BOX, 0x8a5a3a, Math.cos(a2) * 0.0, 0, 0, 0.012, 0.012, 0.012); bp.add(BOX, 0xfdf6e6, -Math.sin(a2) * 0.08, Math.cos(a2) * 0.08 - 0.0, 0, k % 2 ? 0.14 : 0.03, k % 2 ? 0.03 : 0.14, 0.008); }
      blades.add(keep(bp.mesh(mat)));
      // near: big framing hills, trees at the edges, flowers, a fence
      const n1 = 0x5fae68, n2 = 0x4f9c5c;
      near.add(SPH, n1, -W * 0.85, -1.12, 0, 0.95, 0.62, 0.5).add(SPH, n2, W * 0.9, -1.1, 0, 0.9, 0.6, 0.5).add(SPH, n1, 0, -1.4, 0, 1.4, 0.55, 0.5);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (W * (0.62 + i * 0.13) + r() * 0.05), y = -0.55 + r() * 0.12; shadow(near, x, y - 0.015, 0.1, 0x3f8a52); tree(near, x, y, 1.05 + r() * 0.4, (i + (s > 0 ? 1 : 0)) % 2, r); }
      for (let i = 0; i < 26; i++) { const x = (r() * 2 - 1) * W, y = -0.84 - r() * 0.1; near.add(SPH, [0xff8aa8, 0xffd166, 0xffffff, 0xb28cff][(r() * 4) | 0], x, y, 0.1, 0.012, 0.012, 0.012); }
      for (let i = -5; i <= 5; i++) { const x = W * 0.12 * i - W * 0.5, y = -0.7 - Math.abs(i) * 0.004; near.add(BOX, 0xb88a5a, x, y, 0.1, 0.012, 0.07, 0.012); } near.add(BOX, 0xc99a68, -W * 0.5, -0.67, 0.1, W * 0.7, 0.012, 0.01);
      L[2].add(keep(near.mesh(mat)));
      // clouds: two bands that drift across and wrap
      for (let band = 0; band < 2; band++) {
        const p = new Pile(T), n = wide ? 4 : 3, span = W * 2.4, spots = []; for (let i = 0; i < n; i++) spots.push([(i / n * 2 - 1) * W * 1.1 + r() * 0.2, 0.8 + r() * 0.8]);
        for (const off of [0, span]) for (const [x, sz] of spots) cloud(p, x + off, 0, sz);   // two copies side by side so the drift wraps without a seam: one mesh
        const m = keep(p.mesh(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: band ? 0.7 : 0.9, depthWrite: false })));
        m.position.set(0, band ? 0.5 : 0.78, 0.2 + band * 0.05); m.userData = { span, speed: band ? 0.012 : 0.02 }; L[band ? 0 : 1].add(m); clouds.push(m);
      }
    } else {
      // ARENA at sunset. far: purple mountains, a big low sun
      far.add(SPH, 0x6a3f86, -W * 0.5, -0.45, 0, 1.0, 0.55, 0.3).add(SPH, 0x7a4a92, W * 0.55, -0.5, 0, 0.9, 0.5, 0.3).add(SPH, 0x5a3478, 0, -0.62, 0, 1.1, 0.45, 0.3);
      L[0].add(keep(far.mesh(mat)));
      sun = new T.Mesh(SUNG, keep(new T.MeshBasicMaterial({ color: 0xffe0a0 }))); sun.scale.setScalar(0.2); sun.position.set(W * 0.42, 0.04, 0.1); L[0].add(sun);
      sunGlow = new T.Sprite(keep(new T.SpriteMaterial({ map: glow, color: 0xffb060, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending }))); sunGlow.scale.setScalar(1.3); sunGlow.position.set(sun.position.x, sun.position.y, 0.05); L[0].add(sunGlow);
      // middle: the castle court wall with towers, crenellations, flags, spectator stands
      const stone = 0xc9a98f, stoneD = 0xa8876f, roofC = 0xc2455a;
      const wallY = -0.28, wallH = 0.2;
      mid.add(BOX, stone, 0, wallY, 0, W * 2.1, wallH, 0.12);
      for (let x = -W * 1.04; x < W * 1.04; x += 0.1) mid.add(BOX, stone, x, wallY + wallH, 0, 0.055, 0.045, 0.12);   // crenellations
      mid.add(BOX, stoneD, 0, wallY + 0.01, 0.065, W * 2.1, 0.02, 0.01);
      for (const s of [-1, 1]) { const x = s * W * 0.9; mid.add(CYL, stone, x, wallY - 0.1, 0, 0.1, 0.5, 0.1).add(CYL, stoneD, x, wallY + 0.34, 0, 0.115, 0.04, 0.115).add(CONE, roofC, x, wallY + 0.38, 0, 0.13, 0.26, 0.13).add(CYL, 0x6a4a3a, x, wallY + 0.64, 0, 0.006, 0.12, 0.006); mid.add(BOX, 0xffd166, x + 0.05, wallY + 0.72, 0, 0.1, 0.06, 0.01); }
      // stands: tiers of seats on the wall's two flanks, in front of the wall
      const tiers = 4, per = wide ? 12 : 6; const people = [];
      for (const s of [-1, 1]) for (let t = 0; t < tiers; t++) {
        const y = wallY - 0.06 - t * 0.07; mid.add(BOX, 0x7a4a34, s * W * (wide ? 0.5 : 0.62), y - 0.02, 0.02 + t * 0.02, W * (wide ? 0.62 : 0.5), 0.04, 0.08);
        for (let i = 0; i < per; i++) { const x = s * W * (wide ? 0.5 : 0.62) + (i / (per - 1) - 0.5) * W * (wide ? 0.58 : 0.46), c = [0xe2573d, 0x4a7ee0, 0xffd166, 0x5cc08a, 0xb87ae0, 0xffffff][(r() * 6) | 0]; people.push([x + (r() - 0.5) * 0.02, y + 0.0, 0.04 + t * 0.02, c, r()]); }
      }
      for (const s of [-1, 1]) mid.add(BOX, 0x6a4636, s * W * (wide ? 0.5 : 0.62), wallY - 0.5, 0.0, W * (wide ? 0.64 : 0.52), 0.45, 0.1);   // the terrace the tiers stand on
      const pp = new Pile(T), armP = []; for (const [x, y, z, c, ph] of people) { pp.add(CYL, c, x, y, z, 0.018, 0.045, 0.018).add(SPH, 0xf0c9a0, x, y + 0.057, z, 0.016, 0.016, 0.016).add(SPH, [0x5a3a22, 0x2a1e18, 0xd9a441, 0x8a4a2a][(ph * 4) | 0], x, y + 0.066, z, 0.017, 0.011, 0.017); armP.push([x + 0.022, y + 0.03, z, ph]); }
      mid.geos.push(...pp.geos); pp.geos = [];
      L[1].add(keep(mid.mesh(mat)));
      // arms: instanced so they can wave
      const arms = new T.InstancedMesh(CYL, keep(new T.MeshLambertMaterial({ color: 0xf0c9a0 })), armP.length); arms.userData.p = armP; fans = arms; L[1].add(arms);
      // torches along the wall: a bracket, a flame (animated) and a glow
      const tp = new Pile(T), fl = []; for (let i = -4; i <= 4; i++) { const x = i * W * 0.22; if (Math.abs(x) > W * 0.75) continue; tp.add(CYL, 0x4a3a30, x, wallY + 0.02, 0.08, 0.008, 0.07, 0.008); fl.push([x, wallY + 0.11, 0.09]); }
      L[1].add(keep(tp.mesh(mat)));
      const flames2 = new T.InstancedMesh(CONE, keep(new T.MeshBasicMaterial({ color: 0xffb040 })), fl.length); flames2.userData.p = fl; flames = flames2; L[1].add(flames2);
      const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(fl.flatMap(([x, y, z]) => [x, y + 0.02, z + 0.02]), 3));
      glowPts = new T.Points(pg, keep(new T.PointsMaterial({ map: glow, color: 0xff9a40, size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending }))); glowPts.frustumCulled = false; L[1].add(glowPts); glowPts.userData.cs = cs;
      // near: the court floor and its stone rim, banners, two big hanging flags
      near.add(SPH, 0xd9b78a, 0, -1.55, 0, W * 1.5, 0.9, 0.5); near.add(CYL, 0x8a6a58, 0, -1.07, 0.1, W * 1.5, 0.05, 0.3);
      for (const s of [-1, 1]) { near.add(BOX, 0xe2573d, s * W * 0.95, 0.2, 0.1, 0.12, 0.5, 0.02).add(CONE, 0xe2573d, s * W * 0.95, -0.08, 0.1, 0.06, 0.1, 0.02, 0, Math.PI); near.add(BOX, 0xffd166, s * W * 0.95, 0.35, 0.115, 0.04, 0.04, 0.01); }
      for (let i = 0; i < 20; i++) { const x = (r() * 2 - 1) * W, y = -0.95 - r() * 0.1; near.add(SPH, 0xc8a478, x, y, 0.1, 0.02 + r() * 0.02, 0.01, 0.02); }
      L[2].add(keep(near.mesh(mat)));
    }
    built = a;
  }

  // ---------------------------------------------------------------- fit to the camera
  const _v = new T.Vector3();
  function fit(cam) {
    const a = cam.aspect, key = [cam.position.x.toFixed(2), cam.position.y.toFixed(2), cam.position.z.toFixed(2), cam.fov, a.toFixed(3)].join();
    if (key === camState) return; camState = key;
    if (built < 0 || Math.abs(Math.min(a, 3) - built) > 0.25 || (a > 1) !== (built > 1)) build(Math.min(a, 3));
    const hh = Math.tan(cam.fov * Math.PI / 360);
    cam.getWorldDirection(_v); layers.forEach((g, i) => {
      const D = cam.position.z + depth[i], h = hh * D * 1.06;   // a little larger than the view so the edges never show
      g.scale.setScalar(h); g.position.set(cam.position.x, cam.position.y, -depth[i]);
      g.userData.scale = h;
    });
    if (glowPts) glowPts.material.size = 0.22 * layers[1].userData.scale * glowPts.userData.cs;   // the glow dots are sized in world units: follow the layer's size
    // the layers are drawn in local units where 1 = half a view height; the horizon sits in the lower half so the board and the sky stay clear
    if (clouds.length) for (const c of clouds) c.userData.t = c.userData.t ?? 0;
  }

  // ---------------------------------------------------------------- every frame
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), S3 = new T.Vector3(), V3 = new T.Vector3(), E = new T.Euler();   // reused: nothing is allocated per frame
  let armTick = 0;
  function update(t) {
    if (blades) blades.rotation.z = -t * 0.6;
    for (const c of clouds) { const { span, speed } = c.userData; c.position.x = -((t * speed * 2) % span); }
    if (flames) { const p = flames.userData.p; for (let i = 0; i < p.length; i++) { const f = 1 + Math.sin(t * 11 + i * 2.1) * 0.2 + Math.sin(t * 17 + i) * 0.12; V3.set(p[i][0], p[i][1] - 0.01, p[i][2]); S3.set(0.018 * f, 0.06 * f, 0.018 * f); M4.compose(V3, Q.identity(), S3); flames.setMatrixAt(i, M4); } flames.instanceMatrix.needsUpdate = true; }
    if (fans && (armTick++ & 1) === 0) {   // the arms wave at 30 steps a second: plenty, and half the work
      const p = fans.userData.p; S3.set(0.006, 0.035, 0.006);
      for (let i = 0; i < p.length; i++) { const w = Math.sin(t * 5 + p[i][3] * 9) * 0.6 - 0.3; E.set(0, 0, w + 2.4 + (Math.sin(t * 3 + p[i][3] * 20) > 0.7 ? 0.6 : 0)); Q.setFromEuler(E); V3.set(p[i][0], p[i][1], p[i][2]); M4.compose(V3, Q, S3); fans.setMatrixAt(i, M4); }
      fans.instanceMatrix.needsUpdate = true;
    }
    if (sunGlow) sunGlow.material.opacity = (kind === 'arena' ? 0.85 : 0.75) + Math.sin(t * 0.7) * 0.05;
  }

  function dispose() { scene.remove(root); for (const g of layers) g.traverse((o) => o.geometry?.dispose?.()); for (const d of disposables) d.dispose?.(); mat.dispose(); emissive.dispose(); for (const g of [SUNG, SPH, CONE, CYL, BOX, PRISM, PLANE]) g.dispose(); scene.background = old.background; }
  return { fit, update, dispose, root, layers, get kind() { return kind; } };
}
