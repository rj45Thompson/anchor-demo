// The school room dressed as a mad scientist's lab (RJ 12-16). Only the school builds any of this: arcade/hall.js calls it when
// ROOM === 'school'. All of it is drawn here (canvas textures and plain geometry), no downloads. No import of three: node tests load hall.js.
import {PROPS_3D} from './props.js';
export const LAB_NEON = {PINK: '#7dff4f', CYAN: '#36f5c5', GOLD: '#ffb020', VIO: '#a46bff'};

// the floor: worn lab tiles, a few cracked, one or two stained with something that glows
export function labFloor(canvas, size) {
  return canvas(size, size, (g) => {
    let s = 41; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, n = 6, c = size / n, k = size / 1024;
    g.fillStyle = '#03100d'; g.fillRect(0, 0, size, size);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 0.8 + rnd() * 0.4, base = (x + y) % 2 ? [20, 62, 50] : [10, 30, 28];
      g.fillStyle = `rgb(${base.map((b) => Math.round(b * v)).join(',')})`; g.fillRect(x * c + 4 * k, y * c + 4 * k, c - 8 * k, c - 8 * k);
      if (rnd() < 0.3) { g.strokeStyle = '#020806'; g.lineWidth = 3 * k; g.beginPath(); let px = x * c + rnd() * c, py = y * c + 8 * k; g.moveTo(px, py); for (let i = 0; i < 4; i++) { px += (rnd() - 0.5) * c * 0.4; py += c * 0.22; g.lineTo(px, py); } g.stroke(); }
    }
    for (const [x, y, r] of [[0.3, 0.62, 0.07], [0.74, 0.24, 0.05]]) {
      const gr = g.createRadialGradient(x * size, y * size, 0, x * size, y * size, r * size);
      gr.addColorStop(0, 'rgba(125,255,79,.55)'); gr.addColorStop(1, 'rgba(125,255,79,0)'); g.fillStyle = gr; g.fillRect(0, 0, size, size);
    }
  });
}

// the walls: riveted iron plate
export function labWall(canvas) {
  return canvas(256, 512, (g, w, h) => {
    g.fillStyle = '#0b1512'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 128) {
      g.fillStyle = '#13241e'; g.fillRect(6, y + 6, w - 12, 116); g.fillStyle = '#1d352c'; g.fillRect(6, y + 6, w - 12, 4); g.fillStyle = '#050b09'; g.fillRect(6, y + 118, w - 12, 4);
      g.fillStyle = '#5d7a68'; for (const x of [22, w - 22]) for (const dy of [24, 104]) { g.beginPath(); g.arc(x, y + dy, 6, 0, 7); g.fill(); }
    }
  });
}

function chalk(canvas) {
  return canvas(768, 480, (g, w, h) => {
    g.fillStyle = '#5a3d1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#10271d'; g.fillRect(20, 20, w - 40, h - 40);
    g.fillStyle = g.strokeStyle = '#dfeee2'; g.lineWidth = 4; g.lineCap = 'round'; g.textAlign = 'left';
    g.font = 'italic 700 58px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('the cat sat on the ___', 58, 112);
    g.font = 'italic 600 46px "Segoe Print", "Comic Sans MS", cursive';
    [['mat', 0.82], ['sofa', 0.13], ['moon', 0.04]].forEach(([word, p], i) => {
      const y = 208 + i * 82; g.fillText(word, 80, y); g.strokeRect(246, y - 38, 380 * p + 14, 42);
      for (let x = 254; x < 246 + 380 * p; x += 22) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y - 34); g.stroke(); }
    });
    g.fillStyle = '#ffd86b'; g.fillText('guess the next word!', 250, 436);
  });
}

// add(geo, mat, x, y, z, ry) puts a still mesh in the room (it is merged later); `live` is a group that is never merged, for what moves
export function dressLab({T, load, camera, scene, place, add, tex, canvas, lit, spill, live, high, HALL}) {
  const iron = new T.MeshStandardMaterial({color: 0x26302d, roughness: 0.45, metalness: 0.8});
  const copper = new T.MeshStandardMaterial({color: 0xb8692f, roughness: 0.35, metalness: 0.9, emissive: 0x3a1500});
  const wood = new T.MeshStandardMaterial({color: 0x3b2a18, roughness: 0.85});
  const liquid = (c) => new T.MeshBasicMaterial({color: c, transparent: true, opacity: 0.82, fog: false});
  const glass = new T.MeshBasicMaterial({color: 0xbfffe8, transparent: true, opacity: 0.16, depthWrite: false, fog: false});
  // a prop with a model in school/props.js is that model; without one it is the stand-in drawn below. true: the model took the place
  const model = (slot, x, y, z, yaw = 0) => { const m = PROPS_3D[slot]; if (!m || !place) return false; place(m.glb, m.h, x, y, z, yaw + (m.yaw || 0)); return true; };

  // the chalkboard, on the back wall across from READ ME
  if (!model('chalkboard', 6.7, 0, HALL.back + 0.9, -0.25)) add(new T.PlaneGeometry(3.7, 2.31), new T.MeshBasicMaterial({map: tex(chalk(canvas)), color: 0xc4d4c8, fog: false}), 6.35, 5.0, HALL.back + 0.16);

  // two Tesla coils in the back corners
  const coils = [];
  for (const s of [-1, 1]) {
    const x = s * 9.15, z = -5.5;
    if (!model('coil', x, 0, z)) {
      add(new T.CylinderGeometry(0.75, 0.95, 0.7, 24), iron, x, 0.35, z);
      add(new T.CylinderGeometry(0.3, 0.34, 4.4, 20), copper, x, 2.9, z);
      for (let i = 0; i < (high ? 14 : 7); i++) { const r = add(new T.TorusGeometry(0.4, 0.05, 6, 24), copper, x, 1.0 + i * (high ? 0.28 : 0.58), z); r.rotation.x = Math.PI / 2; }
      const top = add(new T.TorusGeometry(0.72, 0.3, 12, 32), iron, x, 5.3, z); top.rotation.x = Math.PI / 2;
      add(new T.SphereGeometry(0.42, 20, 12), lit('#c9a6ff'), x, 5.55, z);
    }
    spill(4.6, 4.6, LAB_NEON.VIO, x, 5.4, HALL.back + 0.1, 0, 0.5);
    coils.push({x, y: 5.55, z});
  }
  const arcs = [], arcMat = new T.MeshBasicMaterial({color: 0xe4d2ff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false});
  const seg = new T.BoxGeometry(1, 0.045, 0.045), N = 6;
  for (const c of coils) for (let a = 0; a < (high ? 3 : 2); a++) {
    const bits = Array.from({length: N}, () => { const m = new T.Mesh(seg, arcMat); live.add(m); return m; }); arcs.push({c, bits});
  }
  const from = new T.Vector3(), to = new T.Vector3(), X = new T.Vector3(1, 0, 0), d = new T.Vector3();
  const strike = () => {
    for (const {c, bits} of arcs) {
      const a = Math.random() * Math.PI * 2, up = Math.random() * 1.5 - 0.5, len = 1.1 + Math.random() * 0.9;
      from.set(c.x + Math.cos(a) * 0.4, c.y, c.z + Math.sin(a) * 0.4);
      for (let i = 0; i < N; i++) {
        to.set(c.x + Math.cos(a) * (0.4 + len * (i + 1) / N), c.y + up * (i + 1) / N, c.z + Math.sin(a) * (0.4 + len * (i + 1) / N));
        to.x += (Math.random() - 0.5) * 0.32; to.y += (Math.random() - 0.5) * 0.4;
        const m = bits[i]; d.subVectors(to, from); m.scale.x = d.length(); m.position.addVectors(from, to).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(X, d.normalize());
        from.copy(to);
      }
    }
  };
  strike();
  // the sparks are the professional effects from vfx/lib (RJ 12-16 "use all the VFX packs"). The box arcs above are up only until they arrive
  let fx = null, last = null, nextBolt = 2;
  if (camera && scene) import('../vfx/lib/fx.js').then(({loadFx}) => loadFx(T, scene, high ? ['shock', 'fire'] : ['shock'])).then((f) => {
    fx = f; arcs.forEach(({bits}) => bits.forEach((m) => { m.visible = false; }));
    for (const c of coils) f.play('tesla', {position: live.localToWorld(new T.Vector3(c.x, c.y, c.z)), scale: 1.5});
  }).catch((e) => console.warn('lab: the effects did not load, the plain arcs stay', e));

  // benches of flasks down both side walls, each flask with bubbles rising in it
  const cols = [0x7dff4f, 0xa46bff, 0xffb020, 0x36f5c5], bubbles = [];
  const bub = new T.SphereGeometry(0.055, 8, 6), bubMat = new T.MeshBasicMaterial({color: 0xf2fff0, transparent: true, opacity: 0.85, fog: false});
  for (const s of [-1, 1]) {
    const x = s * (HALL.x - 0.75);
    if (PROPS_3D.bench && place) { for (const bz of [-2.3, -0.4, 1.6, 3.5]) model('bench', x, 0, bz, s * -Math.PI / 2); }   // the model is one bench: four down each wall, a flask set on each
    else {
      add(new T.BoxGeometry(1.25, 0.14, 7.6), wood, x, 1.2, 0.6);
      for (const z of [-2.9, 0.6, 4.1]) add(new T.BoxGeometry(1.1, 1.14, 0.16), iron, x, 0.57, z);
    }
    [-2.3, -0.4, 1.6, 3.5].forEach((z, i) => {
      const c = cols[(i + (s > 0 ? 1 : 0)) % 4], h = 0.75 + (i % 2) * 0.35, base = 1.27;
      spill(2.4, 2.9, c, s * (HALL.x - 0.07), base + 0.9, z, -s * Math.PI / 2, 0.42);
      if (model('flask', x, base, z)) return;
      add(new T.CylinderGeometry(0.16, 0.5, h, 20), liquid(c), x, base + h / 2, z);
      add(new T.CylinderGeometry(0.13, 0.57, h + 0.28, 20, 1, true), glass, x, base + (h + 0.28) / 2, z);
      add(new T.CylinderGeometry(0.13, 0.13, 0.6, 14, 1, true), glass, x, base + h + 0.55, z);
      for (let b = 0; b < (high ? 5 : 2); b++) {
        const m = new T.Mesh(bub, bubMat); live.add(m);
        bubbles.push({m, x, z, y0: base + 0.1, top: h + 0.75, p: Math.random(), v: 0.22 + Math.random() * 0.3});
      }
    });
    // cables sagging along the wall above the bench
    for (let k = 0; k < 4; k++) {
      const z0 = -6 + k * 3.6, pts = Array.from({length: 9}, (_, i) => new T.Vector3(s * (HALL.x - 0.22), 7.5 - Math.sin(i / 8 * Math.PI) * (0.8 + (k % 2) * 0.5), z0 + i * 0.45));
      add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.06, 6), iron, 0, 0, 0);
    }
  }

  // the host (RJ 12-16: a mad scientist in the lab), left of Blueprint. Idles, waves when you arrive and now and then after. Its wave clip
  // walks off after 4.5 s, so only that much is played before fading back to idle
  let host = null, hostLast = null;
  if (load) load('scientist-host.glb').then((got) => {
    const o = got.scene, b = new T.Box3().setFromObject(o, true), k = 2.25 / (b.max.y - b.min.y);
    const h = new T.Group(); o.scale.multiplyScalar(k); o.position.y = -b.min.y * k; o.traverse((n) => { if (n.isMesh) { n.frustumCulled = false; n.castShadow = high; } });
    h.add(o); h.position.set(-2.05, 0, -2.75); h.rotation.y = 0.32; live.add(h);
    const mix = new T.AnimationMixer(o), clip = (name) => { const c = got.animations.find((a) => a.name === name); if (!c) throw new Error('the host has no "' + name + '" clip'); return mix.clipAction(c); };
    host = {mix, idle: clip('idle'), wave: clip('wave'), waving: false, at: null, next: null};
    host.wave.setLoop(T.LoopOnce, 1); host.idle.play();
    globalThis.__labHost = host;
  }).catch((e) => console.error('lab: the host did not load', e));
  const hostTick = (t) => {
    const dt = Math.min(0.1, hostLast === null ? 0.016 : Math.max(0, t - hostLast)); hostLast = t;
    if (host.next === null) host.next = t + 1.2;
    if (!host.waving && t > host.next) { host.waving = true; host.at = t; host.wave.reset().play(); host.idle.crossFadeTo(host.wave, 0.35, false); }
    else if (host.waving && t - host.at > 4.1) { host.waving = false; host.next = t + 22; host.idle.enabled = true; host.idle.reset().play(); host.wave.crossFadeTo(host.idle, 0.4, false); }
    host.mix.update(dt);
  };

  let next = 0;
  return (t) => {
    if (host) hostTick(t);
    if (fx) {
      fx.update(Math.min(0.1, last === null ? 0.016 : Math.max(0, t - last)), camera); last = t;
      if (t > nextBolt) { nextBolt = t + 3 + Math.random() * 3; const c = coils[Math.random() < 0.5 ? 0 : 1]; fx.play('discharge', {position: live.localToWorld(new T.Vector3(c.x, c.y, c.z)), scale: 2.4}); }
    }
    if (t >= next || t < next - 1) { strike(); next = t + 0.09 + Math.random() * 0.16; }
    arcMat.opacity = 0.55 + Math.random() * 0.45;
    for (const b of bubbles) { const u = (b.p + t * b.v) % 1; b.m.position.set(b.x + Math.sin(t * 2 + b.p * 9) * 0.09 * (1 - u), b.y0 + u * b.top, b.z + Math.cos(t * 1.7 + b.p * 7) * 0.09 * (1 - u)); b.m.scale.setScalar(0.6 + u); }
  };
}
