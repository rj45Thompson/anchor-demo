// Voxel stage: one three.js scene, flat-colour boxes, fitted camera, particles, shake. Uses global THREE (../three.min.js).
const T = globalThis.THREE;
export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.r = new T.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x20123a);
    this.cam = new T.PerspectiveCamera(40, 1, 0.1, 200); this.fit = { w: 14, h: 8, cy: 0, tilt: 0.9 };
    this.scene.add(new T.HemisphereLight(0xfff1d8, 0x3a2a66, 1.05)); const d = new T.DirectionalLight(0xffffff, 0.9); d.position.set(-6, 14, 8); this.scene.add(d);
    this.shake = 0; this.theme = undefined; this.parts = []; this.t = 0; this.mats = {}; this.root = new T.Group(); this.scene.add(this.root);
    this.resize(); addEventListener('resize', () => this.resize());
  }
  mat(c) { return this.mats[c] || (this.mats[c] = new T.MeshLambertMaterial({ color: c })); }
  box(w, h, d, c, x = 0, y = 0, z = 0, parent = this.root) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), this.mat(c)); m.position.set(x, y, z); parent.add(m); return m; }
  // code-made backdrop: sky gradient, voxel checker ground, hills and clouds. theme = [skyTop, skyBottom, groundA, groundB]
  backdrop(th = [0x2a1b5c, 0xff8a5c, 0x4a3a86, 0x433379]) { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), h = (n) => '#' + n.toString(16).padStart(6, '0'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, h(th[0])); g.addColorStop(.62, h(th[1])); g.addColorStop(1, h(th[1])); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    const tex = new T.CanvasTexture(c); this.scene.background = tex; const gp = new T.Group(); this.root.add(gp);
    for (let i = -9; i <= 9; i++) for (let j = -6; j <= 6; j++) this.box(2, .3, 2, (i + j) & 1 ? th[2] : th[3], i * 2, -.75, j * 2, gp);
    let k = 7; const rr = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 14; i++) { const hh = 2 + rr() * 5, x2 = -26 + i * 4 + rr() * 2; this.box(3 + rr() * 3, hh, 3, 0x2f2060 + (i % 3) * 0x0a0a0a, x2, hh / 2 - .5, -16 - rr() * 4, gp); }
    for (let i = 0; i < 6; i++) { const cx = -18 + i * 7 + rr() * 3, cy = 9 + rr() * 5; this.box(4, .9, 1.6, 0xffe9d0, cx, cy, -14, gp); this.box(2.4, .9, 1.4, 0xffe9d0, cx + 1, cy + .8, -14, gp); } }
  clear() { while (this.root.children.length) this.root.remove(this.root.children[0]); this.parts.length = 0; this.backdrop(this.theme); }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.place();
  }
  place() { // distance so a fit.w x fit.h footprint fits the view in portrait and landscape
    const f = this.fit, a = this.cam.aspect, vf = this.cam.fov * Math.PI / 180, th = f.tilt;
    const needH = (f.h * Math.sin(th) + 1.6) / 2 / Math.tan(vf / 2), needW = (f.w / 2) / (a * Math.tan(vf / 2));
    const D = Math.max(needH, needW) * 1.1; this.cam.position.set(0, f.cy + D * Math.sin(th), D * Math.cos(th)); this.cam.lookAt(0, f.cy, 0);
  }
  burst(x, y, z, color, n = 10, sp = 4) { for (let i = 0; i < n; i++) { const m = this.box(0.18, 0.18, 0.18, color, x, y, z); this.parts.push({ m, vx: (Math.random() - .5) * sp, vy: Math.random() * sp + 1, vz: (Math.random() - .5) * sp, life: .6 + Math.random() * .4 }); } }
  frame(dt) {
    this.t += dt; for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.life -= dt; p.vy -= 12 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(Math.max(.05, p.life * 1.6)); if (p.life <= 0) { this.root.remove(p.m); this.parts.splice(i, 1); } }
    this.shake = Math.max(0, this.shake - dt * 3); this.root.position.set((Math.random() - .5) * this.shake * .5, (Math.random() - .5) * this.shake * .5, 0);
    this.r.render(this.scene, this.cam);
  }
}
// text on a plane (canvas texture); set(text,color) only redraws when changed
export function label(S, w, h, parent) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d'), tex = new T.CanvasTexture(c);
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true })); (parent || S.root).add(m); let last = '';
  m.set = (txt, col = '#fff7e0', bg) => { const k = txt + col + bg; if (k === last) return; last = k; x.clearRect(0, 0, c.width, c.height); if (bg) { x.fillStyle = '#20123a'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = bg; x.fillRect(8, 8, c.width - 16, c.height - 16); }
    x.fillStyle = col; x.font = `700 ${Math.floor(c.height * .62)}px PartyFace, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, c.width / 2, c.height / 2 + 4); tex.needsUpdate = true; }; return m; }
