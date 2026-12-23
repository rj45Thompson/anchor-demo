// night.js - the strip after dark (RJ/lobby 12-23: "wet black strip that mirrors the lights, haze, neon and a city behind, coloured rim light on the paint").
// Everything is made in code (no models, no credits): a probe scene of dark sky and neon panels for the wet road and the paint to reflect (PMREM),
// a skyline ring with lit windows and signs, a dim blue moon, and two coloured rim lights. Used when the address has ?night.
// night(THREE, renderer, scene, sunLight, hemi) -> { env, ring, rims }
export const NIGHT_ON = typeof location !== 'undefined' && /[?&]night\b/.test(location.search);

function skylineTexture(THREE) {
  const w = 2048, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, 'rgba(5,8,20,0)'); sky.addColorStop(0.55, 'rgba(40,24,70,.55)'); sky.addColorStop(1, 'rgba(255,92,150,.55)');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);                       // the glow of the city on the haze
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < w;) {
    const bw = 24 + r() * 60, bh = 50 + r() * r() * 170;
    g.fillStyle = '#05060d'; g.fillRect(x, h - bh, bw, bh);
    for (let wy = h - bh + 8; wy < h - 6; wy += 9) for (let wx = x + 4; wx < x + bw - 6; wx += 8) {
      if (r() < 0.38) { g.fillStyle = r() < 0.7 ? 'rgba(255,200,120,.9)' : r() < 0.5 ? 'rgba(120,220,255,.9)' : 'rgba(255,90,200,.9)'; g.fillRect(wx, wy, 3, 4); }
    }
    if (r() < 0.12) { g.fillStyle = r() < 0.5 ? '#ff2fa0' : '#20d8ff'; g.fillRect(x + bw * 0.2, h - bh - 6, bw * 0.6, 4); g.shadowColor = g.fillStyle; g.shadowBlur = 12; g.fillRect(x + bw * 0.2, h - bh - 6, bw * 0.6, 4); g.shadowBlur = 0; }
    x += bw + r() * 6;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

function probeEnv(THREE, renderer) {
  const probe = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), new THREE.MeshBasicNodeMaterial({ color: 0x060914, side: THREE.BackSide, fog: false })); probe.add(dome);
  const panel = (color, k, x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide, fog: false }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); probe.add(m);
  };
  panel(0xff2fa0, 6, -40, 14, -30, 26, 10); panel(0x20d8ff, 6, 42, 12, -26, 26, 9); panel(0xffb040, 5, 0, 10, -60, 40, 6);   // neon signs
  panel(0x8a7bff, 3, 30, 30, 40, 40, 12); panel(0xff5c96, 2.5, -45, 6, 35, 30, 6); panel(0xfff1dc, 6, 0, 60, 0, 40, 40); panel(0xdfe8ff, 3, 0, 20, 60, 60, 14);   // the glow of the city, a moon overhead
  return new THREE.PMREMGenerator(renderer).fromScene(probe, 0.02).texture;
}

export function night(THREE, renderer, scene, sun, hemi) {
  const env = probeEnv(THREE, renderer);
  scene.environment = env; scene.environmentIntensity = 2.2;
  scene.fog = new THREE.Fog(0x0a1020, 50, 1100);                   // haze the lamps glow in
  sun.color.set(0x8fa8ff); sun.intensity = 1.2;                    // a blue moon
  if (hemi) { hemi.color.set(0x3b4f86); hemi.groundColor.set(0x08080c); hemi.intensity = 0.4; }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1500, 1500, 520, 48, 1, true), new THREE.MeshBasicNodeMaterial({ map: skylineTexture(THREE), transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  ring.material.map.repeat.set(2, 1); ring.position.y = 120; ring.name = 'night-city'; ring.renderOrder = -1; ring.frustumCulled = false;
  scene.add(ring);
  const rim = (color, k, x, y, z) => { const l = new THREE.DirectionalLight(color, k); l.position.set(x, y, z); scene.add(l, l.target); return l; };
  const rims = [rim(0xff2fa0, 5, -14, 9, -22), rim(0x20d8ff, 4.5, 16, 8, -24)];   // coloured rims from behind and beside the cars
  return { env, ring, rims };
}

// light pools on the wet road under every lamp, and a long bright streak toward the camera under each (what a lamp looks like in a puddle),
// instanced, additive, no extra lights
export function nightDecals(THREE, parent, spots) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 2, 64, 64, 62); rg.addColorStop(0, 'rgba(255,226,170,1)'); rg.addColorStop(0.25, 'rgba(255,200,130,.55)'); rg.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mat = (k) => new THREE.MeshBasicNodeMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: new THREE.Color(k, k, k) });
  const geo = new THREE.PlaneGeometry(1, 1);
  const pools = new THREE.InstancedMesh(geo, mat(0.4), spots.length), streaks = new THREE.InstancedMesh(geo, mat(0.7), spots.length);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), m = new THREE.Matrix4();
  spots.forEach((s, i) => {
    pools.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, 0.02, s.z), q, new THREE.Vector3(14, 14, 1)));
    streaks.setMatrixAt(i, m.compose(new THREE.Vector3(s.x - 6, 0.025, s.z), q, new THREE.Vector3(22, 0.9, 1)));
  });
  pools.renderOrder = streaks.renderOrder = 2; pools.frustumCulled = streaks.frustumCulled = false; pools.name = streaks.name = 'night-light';
  parent.add(pools, streaks); return { pools, streaks };
}
// lights that ride with the player's car (one Group, app.js moves it): a soft warm one above, a magenta and a cyan one low at its flanks, so black paint
// shows its shape (the specular line along the body) instead of vanishing in the dark
export function carLight(THREE, scene) {
  const g = new THREE.Group(), add = (color, k, d, x, y, z) => { const l = new THREE.PointLight(color, k, d, 2); l.position.set(x, y, z); g.add(l); };
  add(0xfff0d8, 8, 12, -1.5, 3.2, 0); add(0xff2fa0, 16, 9, -0.5, 1.1, 2.6); add(0x20d8ff, 16, 9, -0.5, 1.1, -2.6);
  scene.add(g); return g;
}
