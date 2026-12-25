// night.js - the strip after dark (RJ/lobby 12-23: "wet strip with reflections of the tree and lamps, glowing tyre smoke, grandstand full, skyline").
// Everything is made in code (no models, no credits). Used when the address has ?night.
//   nightSky(THREE, scene)                 the sky dome (horizon glow, stars, moon) and two rings of skyline; one Group that follows the camera
//   night(THREE, renderer, scene, sun, hemi, o)  the light: a blue moon, haze, the reflection probe (baked file or built), returns { env }
//   nightRoad(THREE, material, o)          the wet road: lamp pools and the lamps' and the tree's reflections as streaks, all in the road's own shader
//   nightStands(THREE, materials)          the grandstand lit by the floodlights (the crowd glows in its own colours)
//   carLight(THREE, scene)                 lights that ride with the player's car
export const NIGHT_ON = typeof location !== 'undefined' && (/[?&]night\b/.test(location.search) || document.documentElement.classList.contains('nightlook'));   // ?night, or the page's own default (index.html NIGHT_DEFAULT)

// dev knobs (?night&nt=pool:0.1,env:1.5): numbers by name, for tuning in one session
const NT = typeof location === 'undefined' ? {} : Object.fromEntries(((location.search.match(/[?&]nt=([^&]*)/) || [, ''])[1]).split(',').filter(Boolean).map((p) => p.split(':')));
export const nt = (k, d) => (NT[k] === undefined ? d : +NT[k]);

function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// one ring of skyline: dark blocks with lit windows, signs; the far ring is hazier (small lights, violet haze)
function skylineTexture(THREE, seed, far) {
  const w = 2048, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), r = rnd(seed);
  const glow = g.createLinearGradient(0, 0, 0, h);
  if (far) { glow.addColorStop(0, 'rgba(60,40,110,0)'); glow.addColorStop(0.6, 'rgba(120,60,140,.45)'); glow.addColorStop(1, 'rgba(255,120,120,.7)'); }
  else { glow.addColorStop(0, 'rgba(5,8,20,0)'); glow.addColorStop(0.55, 'rgba(40,24,70,.35)'); glow.addColorStop(1, 'rgba(255,92,150,.45)'); }
  g.fillStyle = glow; g.fillRect(0, 0, w, h);                       // the glow of the city on the haze
  for (let x = 0; x < w;) {
    const bw = (far ? 30 : 24) + r() * (far ? 80 : 60), bh = (far ? 40 : 50) + r() * r() * (far ? 120 : 170);
    g.fillStyle = far ? '#1a1432' : '#05060d'; g.fillRect(x, h - bh, bw, bh);
    if (far) { g.fillStyle = 'rgba(255,190,140,.55)'; for (let k = 0; k < bw * bh / 150; k++) g.fillRect(x + 2 + r() * (bw - 5), h - bh + 4 + r() * (bh - 8), 2, 2); }
    else for (let wy = h - bh + 8; wy < h - 6; wy += 9) for (let wx = x + 4; wx < x + bw - 6; wx += 8) {
      if (r() < 0.42) { g.fillStyle = r() < 0.7 ? 'rgba(255,214,140,1)' : r() < 0.5 ? 'rgba(130,230,255,1)' : 'rgba(255,100,210,1)'; g.fillRect(wx, wy, 3, 4); }
    }
    if (r() < (far ? 0.05 : 0.14)) { g.fillStyle = r() < 0.5 ? '#ff2fa0' : '#20d8ff'; g.shadowColor = g.fillStyle; g.shadowBlur = 12; g.fillRect(x + bw * 0.2, h - bh - 6, bw * 0.6, 4); g.shadowBlur = 0; }
    if (r() < 0.2) { g.fillStyle = far ? '#1a1432' : '#05060d'; g.fillRect(x + bw * 0.48, h - bh - 24, 2, 24); g.fillStyle = '#ff3a3a'; g.fillRect(x + bw * 0.48 - 1, h - bh - 26, 4, 3); }   // an aerial with a red light
    x += bw + r() * 6;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

function skyGradient(THREE) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);                  // the top row is the zenith, the middle the horizon
  gr.addColorStop(0, '#02040c'); gr.addColorStop(0.28, '#050a1e'); gr.addColorStop(0.40, '#141238'); gr.addColorStop(0.46, '#3a2257'); gr.addColorStop(0.495, '#8a3b6c'); gr.addColorStop(0.505, '#2a1030'); gr.addColorStop(0.6, '#07060f'); gr.addColorStop(1, '#030308');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function moonTexture(THREE) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const halo = g.createRadialGradient(128, 128, 10, 128, 128, 126); halo.addColorStop(0, 'rgba(210,225,255,.55)'); halo.addColorStop(0.3, 'rgba(150,175,255,.18)'); halo.addColorStop(1, 'rgba(120,140,255,0)');
  g.fillStyle = halo; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#eef3ff'; g.beginPath(); g.arc(128, 128, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(150,165,205,.55)'; for (const [x, y, r] of [[120, 120, 6], [136, 133, 5], [126, 140, 3.5]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 12-24 the sky is a PAINTED picture, two meshes (lobby: "first only road, your car, the tree and a painted sky picture"): the dome carries the gradient, the stars and the moon in one
// canvas; the skyline is one ring. It was seven meshes and five materials (dome, stars, moon, two rings), all built before the first picture
function paintedSky(THREE) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rnd(5);
  const gr = g.createLinearGradient(0, 0, 0, H);                      // the top row is the zenith, the middle the horizon
  gr.addColorStop(0, '#02040c'); gr.addColorStop(0.28, '#050a1e'); gr.addColorStop(0.40, '#141238'); gr.addColorStop(0.46, '#3a2257'); gr.addColorStop(0.495, '#8a3b6c'); gr.addColorStop(0.505, '#2a1030'); gr.addColorStop(0.6, '#07060f'); gr.addColorStop(1, '#030308');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 520; i++) { const el = (6 + r() * r() * 84) * Math.PI / 180, y = H / 2 - (el / Math.PI) * H, x = r() * W, a = 0.35 + r() * 0.6; g.fillStyle = 'rgba(223,232,255,' + a.toFixed(2) + ')'; g.fillRect(x, y, r() < 0.12 ? 2 : 1, r() < 0.12 ? 2 : 1); }   // the stars
  const d = [2300, 800, -820], th = Math.acos(d[1] / Math.hypot(...d)), mu = ((Math.atan2(d[2], -d[0]) / (2 * Math.PI)) + 1) % 1, mx = mu * W, my = (th / Math.PI) * H;   // where the dome's uv puts the moon's direction
  const halo = g.createRadialGradient(mx, my, 3, mx, my, 70); halo.addColorStop(0, 'rgba(210,225,255,.6)'); halo.addColorStop(0.3, 'rgba(150,175,255,.2)'); halo.addColorStop(1, 'rgba(120,140,255,0)'); g.fillStyle = halo; g.fillRect(mx - 70, my - 70, 140, 140);
  g.fillStyle = '#eef3ff'; g.beginPath(); g.arc(mx, my, 9, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function nightSky(THREE, scene) {
  const grp = new THREE.Group(); grp.name = 'night-sky';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16), new THREE.MeshBasicNodeMaterial({ map: paintedSky(THREE), side: THREE.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -3; dome.frustumCulled = false; grp.add(dome);
  const t = skylineTexture(THREE, 11, false); t.repeat.set(2, 1);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1500, 1500, 520, 48, 1, true), new THREE.MeshBasicNodeMaterial({ map: t, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, color: new THREE.Color(1.5, 1.5, 1.5) }));
  ring.position.y = 120; ring.name = 'night-city'; ring.renderOrder = -1; ring.frustumCulled = false; ring.userData.late = true; grp.add(ring);   // the city joins a moment after the first picture (the dome's glow stands behind it)
  scene.add(grp); return grp;
}

// the light probe the wet road and the paint reflect: a dark dome, the horizon glow, neon signs and the glow of the city. Built here (PMREM) or read baked
// (houseofcars/data/night_probe.bin.gz, tools/bake_probe.mjs): app.js hands the baked one in o.probe
export const NIGHT_PROBE_SIZE = 64, NIGHT_PROBE_KEY = 'night3-64';   // the key is what the baked file carries: bump it with any change of the probe scene below
export function buildNightProbe(THREE, renderer, size = NIGHT_PROBE_SIZE) {
  const probe = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), new THREE.MeshBasicNodeMaterial({ map: skyGradient(THREE), side: THREE.BackSide, fog: false })); probe.add(dome);
  const panel = (color, k, x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide, fog: false }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); probe.add(m);
  };
  panel(0xff2fa0, 3.5, -40, 14, -30, 20, 7); panel(0x20d8ff, 1.3, 42, 12, -26, 14, 5); panel(0xffb040, 3, 0, 10, -60, 30, 5);   // neon signs
  panel(0x8a7bff, 2.5, 30, 30, 40, 30, 9); panel(0xff5c96, 2.2, -45, 6, 35, 24, 5); panel(0xfff1dc, 4, 0, 60, 0, 24, 24); panel(0xdfe8ff, 1.6, 0, 20, 60, 36, 8);   // the glow of the city, a moon overhead
  panel(0xfff0cc, 7, 40, 11, 12, 6, 2.4); panel(0xfff0cc, 7, -40, 11, 12, 6, 2.4); panel(0xfff0cc, 7, 40, 11, -12, 6, 2.4); panel(0xfff0cc, 7, -40, 11, -12, 6, 2.4);   // the lamps along the strip
  return new THREE.PMREMGenerator(renderer).fromScene(probe, 0.02, 0.1, 100, { size }).texture;
}

export function night(THREE, renderer, scene, sun, hemi, o = {}) {
  const env = o.probe ? o.probe.env : buildNightProbe(THREE, renderer);
  scene.environment = env; scene.environmentIntensity = nt('env', 3.2);
  scene.fog = new THREE.Fog(0x0b1226, 60, 1400);                   // haze the lamps glow in
  sun.color.set(0x9db4ff); sun.intensity = nt('moon', 2.2);
  if (!nt('shadow', 0)) sun.castShadow = false;                    // no moon shadow map: every lit material builds a depth pipeline for it too (MEASURED at CPU x4: night 21.1 against 25.6 s, 19.4 against 22.0 s; the first warm step 2.8 against 4.5 s); the car keeps its contact shadow                    // a blue moon
  if (hemi) { hemi.color.set(0x4a5f9c); hemi.groundColor.set(0x1c1420); hemi.intensity = nt('hemi', 1.0); }
  return { env };
}

// ---- the wet road ---------------------------------------------------------------------------------------------------------------------------------
// Added to the road's emissive (strip-asphalt, strip-pad), per pixel, no extra draws, no lights:
//  - a pool of light under each lamp head of the lattice (x = i * every, both sides)
//  - the lamp's reflection: the mirror image of the head, as a long streak toward the camera (a Phong lobe on the view ray mirrored in the road)
//  - the same for the tree's bulbs (uniforms: lit or not, set by the run) and for the finish gantry's board
// o: { every, poleY, headY, headIn, lamps (nightLamps), treeX, treeZ, finishX, reach, gain }
export function nightRoad(THREE, mat, o) {
  const T = THREE.TSL, P = T.positionWorld, C = T.cameraPosition;
  const v = T.normalize(P.sub(C)), rf = T.vec3(v.x, v.y.negate(), v.z);          // the view ray mirrored in the road plane
  const wet = T.smoothstep(-0.35, 0.45, T.mx_noise_float(T.vec3(P.x.mul(0.045), 0, P.z.mul(0.09)))).mul(0.55).add(0.45);   // puddles: the sheen comes and goes along the strip
  const i0 = T.floor(P.x.div(o.every));
  const lampCol = T.vec3(1.0, 0.86, 0.62);
  let acc = T.vec3(0, 0, 0);
  const lobe = (L, col, az, el, k) => {                                          // L: a vec3 node (the source), col: a vec3 node; az, el: how tight the streak is across and along
    const d = L.sub(P), d2 = T.dot(d, d).add(1), dir = d.div(T.sqrt(d2));
    const lat = T.oneMinus(T.dot(T.normalize(rf.xz), T.normalize(d.xz))), ey = rf.y.sub(dir.y);   // across: the angle between the two bearings; along: the heights of the two rays
    const s = T.exp(lat.mul(-az)).mul(T.exp(ey.mul(ey).mul(-el)));
    return col.mul(s.mul(k).div(d2.mul(0.002).add(1)));
  };
  for (let k = -1; k <= (o.reach ?? 3); k++) for (const side of [-1, 1]) {   // 10 lamps: every lobe is shader to build, and at 4x CPU the whole road material was 4 s
    const L = T.vec3(i0.add(k).mul(o.every), o.headY, side * (o.poleY - o.headIn));
    const hd = P.xz.sub(T.vec2(L.x, side * 7)), pool = T.exp(hd.dot(hd).div(-nt('poolr', 60))).mul(nt('pool', 0.05));   // the pool of light the lamp throws on the strip
    acc = acc.add(lampCol.mul(pool)).add(lobe(L, lampCol, 3800, 320, nt('lamp', 3.2)));
  }
  // the crowd: bright colour along the far stands (x every 9 m, a colour each), reflected as smeared streaks in the road beside the far wall
  if (o.stands) for (let k = -1; k <= 4; k++) {
    const cx = T.floor(P.x.div(18)).add(k), h = T.fract(T.sin(cx.mul(12.9898)).mul(43758.5453)), hue = T.vec3(T.sin(h.mul(6.283)).mul(0.5).add(0.5), T.sin(h.mul(6.283).add(2.1)).mul(0.5).add(0.5), T.sin(h.mul(6.283).add(4.2)).mul(0.5).add(0.5));
    acc = acc.add(lobe(T.vec3(cx.mul(18).add(9), o.stands.y, o.stands.z), hue.mul(0.8).add(0.35), 1800, 260, nt('crowd', 0.55)));
  }
  const L = o.lamps, tx = o.treeX, tz = o.treeZ ?? 0.42;
  for (const b of L.bulbs) acc = acc.add(lobe(T.vec3(tx, b.y, 0), L.u[b.name], 4500, 400, nt('tree', 1.3)));   // the two bulbs of a row as one streak
  acc = acc.add(lobe(T.vec3(o.finishX, 6.6, 0), L.fin, 900, 300, 1.2));
  const base = mat.emissiveNode || T.vec3(mat.emissive.r, mat.emissive.g, mat.emissive.b);
  mat.emissiveNode = base.add(acc.mul(wet).mul(nt('road', 1)));
  mat.needsUpdate = true;
}
// the tree's bulbs as uniforms (one set shared by every road material): setLamp(name, lit) from the run's own lamp switch
export function nightLamps(THREE, bulbs) {
  const T = THREE.TSL, u = {}, col = {}, dark = new THREE.Color(0, 0, 0);
  for (const b of bulbs) { u[b.name] = T.uniform(new THREE.Color(0, 0, 0)); col[b.name] = new THREE.Color(b.color); }
  return { bulbs, u, fin: T.uniform(new THREE.Color(0xfff0cc).multiplyScalar(0.8)), setLamp(name, lit) { if (u[name]) u[name].value.copy(lit ? col[name] : dark); } };
}

// ---- the stands --------------------------------------------------------------------------------------------------------------------------------
// floodlit: each material glows in its own colour (the crowd's shirts and skins, the roof stripes), so the stands read as full and lit at night
export function nightStands(THREE, materials, k = 0.55) {
  const T = THREE.TSL;
  for (const m of materials) { if (!m || !m.isMeshStandardNodeMaterial) continue; m.emissiveNode = T.diffuseColor.rgb.mul(k); m.needsUpdate = true; }
}

// lights that ride with the player's car (one Group, app.js moves it): a soft warm one above, a magenta and a cyan one low at its flanks, so black paint
// shows its shape (the specular line along the body) instead of vanishing in the dark
export function carLight(THREE, scene) {
  const g = new THREE.Group(), add = (color, k, d, x, y, z) => { const l = new THREE.PointLight(color, k * nt('cl', 1), d, 2); l.position.set(x, y, z); g.add(l); };
  add(0xfff0d8, 6, 12, -1.5, 3.2, 0); add(0xffa860, 14, 11, -4.2, 2.4, 0); add(0xff2fa0, 6, 7, -0.5, 1.1, 2.6);
  scene.add(g); return g;
}

// a soft glow round every lamp head (one draw: Points with a round texture, sized in metres, the bloom does the rest)
export function nightGlow(THREE, parent, spots, color = 0xffe2b0, size = 5) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 1, 32, 32, 31); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.2, 'rgba(255,255,255,.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(spots.flat(), 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color, size, transparent: true, opacity: nt('glow', 1), depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pts.frustumCulled = false; pts.name = 'night-lamp-glow'; pts.renderOrder = 5; parent.add(pts); return pts;
}

// the car in the dark (lobby 12-24: "the black car vanishes in the night"): the Muscle's charcoal paint lifted to gunmetal (its materials are shared between runs: once), warm red tail lights that glow
// (a lit bar on the rear panel, found by a ray from behind), and a warm light behind and above it in carLight()
export function nightCar(THREE, group, B, key) {
  const c = B.origin[0] / 100, ex = B.box_extent[0] / 100, ey = B.box_extent[1] / 100;
  group.updateMatrixWorld(true);
  const meshes = []; group.traverse((o) => { if (o.isMesh && !(o.userData && o.userData.mark)) meshes.push(o); });
  if (key === 'tripo_muscle') for (const m of meshes) for (const mt of [].concat(m.material)) if (mt && mt.color && !mt.userData.nightLit) { mt.userData.nightLit = true; mt.color.multiply(new THREE.Color(2.5, 2.8, 3.5)); }
  const ray = new THREE.Raycaster(), tail = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(1, 0.06, 0.04).multiplyScalar(3.2), fog: false });
  const hit = (y, z) => { ray.set(new THREE.Vector3(c - ex - 2, y, z).applyMatrix4(group.matrixWorld), new THREE.Vector3(1, 0, 0).transformDirection(group.matrixWorld)); const h = ray.intersectObjects(meshes, false)[0]; return h ? group.worldToLocal(h.point.clone()) : null; };
  const down = new THREE.Raycaster(); down.set(new THREE.Vector3(c - 0.37 * ex * 2, 4, 0).applyMatrix4(group.matrixWorld), new THREE.Vector3(0, -1, 0));
  const dk = down.intersectObjects(meshes, false)[0], deckY = dk ? group.worldToLocal(dk.point.clone()).y : null;
  if (deckY === null) return null;
  const M = new THREE.Group(); M.name = 'night-car'; M.userData.mark = true;
  const chromeM = new THREE.MeshStandardNodeMaterial({ color: 0xd8dde2, roughness: 0.15, metalness: 1 }), lampM = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.85, 0.02, 0.015).multiplyScalar(1.5), fog: false });
  for (const side of [-1, 1]) {
    const p = hit(deckY - 0.3, side * ey * (key === 'tripo_hotrod' ? 0.5 : 0.62)); if (!p) continue;
    if (key === 'tripo_hotrod') {   // 12-24 two round lamps in chrome rings (flat pink bars looked wrong on the Hot Rod)
      const lamp = new THREE.Group(); lamp.userData.mark = true; lamp.position.set(p.x - 0.03, p.y, p.z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.017, 10, 28), chromeM); ring.rotation.y = Math.PI / 2; ring.userData.mark = true; lamp.add(ring);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 12), lampM); lens.scale.x = 0.55; lens.userData.mark = true; lamp.add(lens); M.add(lamp); continue;
    }
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.4), tail); b.position.set(p.x - 0.02, p.y, p.z); b.userData.mark = true; M.add(b);
  }
  group.add(M); return M;
}
