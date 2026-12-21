// Shared 3D stage for the puzzle games: cozy pastel scene, rounded voxel meshes, cute fighters, particle sprites, spells.
import * as T from 'three';
export { T };
export function createStage(canvas) {
  const ren = new T.WebGLRenderer({ antialias: true, canvas }); ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.localClippingEnabled = true; ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = .95; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 200);
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffc9de'); gr.addColorStop(.5, '#ffe3c9'); gr.addColorStop(1, '#c9e7ff'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const bg = new T.CanvasTexture(c); bg.colorSpace = T.SRGBColorSpace; scene.background = bg;
  scene.add(new T.HemisphereLight(0xfff4ee, 0xd9b8ff, .8));
  const sun = new T.DirectionalLight(0xfff0dd, 2.0); sun.position.set(-6, 14, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 }); sun.shadow.bias = -.0004; scene.add(sun);
  const gc = document.createElement('canvas'); gc.width = gc.height = 64; const gg = gc.getContext('2d'), rg = gg.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.4, 'rgba(255,255,255,.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64); const glow = new T.CanvasTexture(gc);
  const pool = []; let parts = [], shots = [];
  const sprite = (col, s) => { const m = pool.pop() || new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); m.material.color.set(col); m.material.opacity = 1; m.scale.set(s, s, 1); scene.add(m); return m; };
  const free = (s) => { scene.remove(s); pool.push(s); };
  function emit(pos, col, n, speed, life, size) { for (let i = 0; i < n; i++) { const s = sprite(i % 3 ? col : 0xffffff, size * (.6 + Math.random() * .8)); s.position.copy(pos); parts.push({ s, v: new T.Vector3((Math.random() - .5) * speed, (Math.random() - .3) * speed, Math.random() * speed * .4), t: life, life }); } }
  // named spell: kind 'orb' | 'beam' | 'rain'; level 1..3 (3 = screen flash). Returns nothing; calls onHit when it lands.
  function spell(from, to, kind, level, col, onHit) { const s = sprite(col, 1.6 + level * 1.0); s.position.copy(from); shots.push({ s, a: from.clone(), b: to.clone(), t: 0, kind, level, col, onHit });
    if (kind === 'rain') for (let i = 0; i < 6 + level * 4; i++) { const r = sprite(col, 1 + level * .3); r.position.set(to.x + (Math.random() - .5) * 6, to.y + 14 + Math.random() * 6, 2); parts.push({ s: r, v: new T.Vector3(0, -.5 - Math.random() * .3, 0), t: 28, life: 28 }); } }
  function step() { for (const p of parts) { p.s.position.add(p.v); p.v.y -= .01; p.t--; p.s.material.opacity = Math.max(0, p.t / p.life); } for (const p of parts) if (p.t <= 0) free(p.s); parts = parts.filter(p => p.t > 0);
    for (const h of shots) { h.t += 1 / (h.kind === 'beam' ? 18 : 32); const e = Math.min(1, h.t);
      if (h.kind === 'beam') { h.s.position.lerpVectors(h.a, h.b, e); for (let k = 0; k < 3; k++) { const tr = sprite(h.col, h.s.scale.x * .8); tr.position.lerpVectors(h.a, h.b, Math.max(0, e - k * .05)); parts.push({ s: tr, v: new T.Vector3(), t: 10, life: 10 }); } }
      else { h.s.position.lerpVectors(h.a, h.b, e); h.s.position.y += Math.sin(e * Math.PI) * (h.kind === 'rain' ? 0 : 3); const tr = sprite(h.col, h.s.scale.x * .65); tr.position.copy(h.s.position); parts.push({ s: tr, v: new T.Vector3(), t: 14, life: 14 }); }
      h.s.position.z = 2; if (e >= 1) { h.done = true; free(h.s); emit(h.b, h.col, 14 + h.level * 16, .6 + h.level * .1, 34, .8); const ring = sprite(h.col, 2); ring.position.copy(h.b); let k = 0; const grow = () => { k++; ring.scale.setScalar(2 + k * .5 * h.level); ring.material.opacity = 1 - k / 16; if (k < 16) requestAnimationFrame(grow); else free(ring); }; grow(); h.onHit && h.onHit(); } }
    shots = shots.filter(h => !h.done); }
  function reset() { for (const p of parts) free(p.s); for (const h of shots) free(h.s); parts = []; shots = []; }
  return { ren, scene, cam, sprite, emit, spell, step, reset, free };
}
export function roundedBox(w, h, d, r, seg = 3) { const g = new T.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, v = new T.Vector3(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = new T.Vector3(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z))); const dir = v.clone().sub(q); if (dir.lengthSq() > 0) dir.normalize().multiplyScalar(r); p.setXYZ(i, q.x + dir.x, q.y + dir.y, q.z + dir.z); } g.computeVertexNormals(); return g; }
export const box = (w, h, d, col, r = .12) => new T.Mesh(roundedBox(w, h, d, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), new T.MeshStandardMaterial({ color: col, roughness: .5 }));
export function faceTex(happy) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#3a2748'; g.lineWidth = 7; g.strokeStyle = '#3a2748'; g.lineCap = 'round';
  if (happy) { for (const x of [38, 90]) { g.beginPath(); g.arc(x, 56, 11, Math.PI, 0); g.stroke(); } } else for (const x of [40, 88]) { g.beginPath(); g.ellipse(x, 54, 8, 12, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 3, 49, 3.4, 0, 7); g.fill(); g.fillStyle = '#3a2748'; }
  g.beginPath(); g.arc(64, 78, happy ? 12 : 7, .1 * Math.PI, .9 * Math.PI); g.stroke(); g.fillStyle = 'rgba(255,120,150,.55)'; for (const x of [22, 106]) { g.beginPath(); g.ellipse(x, 76, 11, 7, 0, 0, 7); g.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
export const FIGHTERS = [{ name: 'Bun', spell: 'Moonbeam Bloom', kind: 'beam', col: 0xff8ad9, c: 0xfff0f5, a: 0xffb3c7, ears: 'long' }, { name: 'Kit', spell: 'Ember Pounce', kind: 'orb', col: 0xff9a3d, c: 0xffb86b, a: 0xff8a3d, ears: 'tri' },
  { name: 'Bruno', spell: 'Honey Quake', kind: 'rain', col: 0xffd24a, c: 0xc8946a, a: 0x8b5e3c, ears: 'round' }, { name: 'Hop', spell: 'Dew Tide', kind: 'beam', col: 0x4ad8ff, c: 0x8fe3a8, a: 0x3fb36b, ears: 'eyes' }];
export function fighter(k, faceMats) { const F = FIGHTERS[k % 4], g = new T.Group(); const body = box(1.3, 1.1, 1.0, F.a, .3); body.position.y = .75; const head = box(1.8, 1.5, 1.5, F.c, .4); head.position.y = 2.2; g.add(body, head);
  const face = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), faceMats[0]); face.position.set(0, 2.15, .76); g.add(face);
  const ear = (x, y, w, h) => { const e = box(w, h, .5, F.c, .2); e.position.set(x, y, 0); g.add(e); };
  if (F.ears === 'long') { ear(-.5, 3.5, .5, 1.5); ear(.5, 3.5, .5, 1.5); } if (F.ears === 'tri') { ear(-.7, 3.1, .6, .6); ear(.7, 3.1, .6, .6); } if (F.ears === 'round') { ear(-.85, 3.0, .6, .6); ear(.85, 3.0, .6, .6); }
  if (F.ears === 'eyes') for (const x of [-.55, .55]) { const e = new T.Mesh(new T.SphereGeometry(.38, 12, 10), new T.MeshStandardMaterial({ color: 0xffffff })); e.position.set(x, 3.1, 0); g.add(e); }
  const arm = (x) => { const a = box(.45, .9, .45, F.c, .18); a.position.set(x, .85, 0); g.add(a); return a; }; g.userData = { arms: [arm(-.95), arm(.95)], face, F };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
export function poseFighter(ch, m, t, i, faceMats, baseY) { const u = ch.userData; ch.position.y = baseY + (m === 1 ? Math.abs(Math.sin(t * .02)) * .6 : Math.sin(t * .003 + i) * .05); ch.rotation.z = m === 3 ? .9 : m === 2 ? Math.sin(t * .06) * .12 : 0; u.arms[0].rotation.z = m === 1 ? 2.6 : 0; u.arms[1].rotation.z = m === 1 ? -2.6 : 0; u.face.material = faceMats[m === 1 ? 1 : 0]; }
