// Voxel stage: one three.js scene, flat-colour boxes, fitted camera, particles, shake. Uses global THREE (../three.min.js).
import { freeTree, keepSet } from './free.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { shake as camShake } from '../camkit/camkit.js';
import { loadWorld } from './world.js';
import { savedHeroNumber } from '../arcade/wear.js';
import { heroOf } from '../volley/hero.js';
import { transfer } from '../arcade/chars.js';
globalThis.THREE = T; const QS = new URLSearchParams(location.search), OLD = QS.get('oldlook') === '1'; // the game modules build with THREE.Group
/* the shared moves are made for the sprout's bones: the arcade's own converter lays them on this body, on the spot (played as they are they walk away from the marker and turn the kids sideways) */
const heroClips = (g, mv, wide) => ['idle', 'run', 'cheer'].map((k) => transfer(T, { clone: skClone }, g.animations.some((a) => a.name === k) ? g : mv, g, k, wide));
export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.r = new T.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(1);   // the first frame is drawn at pixel ratio 1; hiDpi() raises it once the menu is usable

    this.scene = new T.Scene(); this.scene.background = new T.Color(0x20123a);
    this.cam = new T.PerspectiveCamera(40, 1, 0.1, 200); this.fit = { w: 14, h: 8, cy: 0, tilt: 0.9 };
    this.hemi = new T.HemisphereLight(0xfff1d8, 0x3a2a66, 1.05); this.scene.add(this.hemi); const d = this.sun = new T.DirectionalLight(0xffffff, 0.9); d.position.set(7, 15, 10); this.scene.add(d);
    this.r.shadowMap.enabled = !OLD; this.r.shadowMap.type = T.PCFSoftShadowMap; d.castShadow = true; d.shadow.mapSize.set(1024, 1024); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.03; Object.assign(d.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 2, far: 45 }); this.cheer = 0; this.mood = 'day';
    this.shake = 0; this.theme = undefined; this.parts = []; this.t = 0; this.mats = {}; this.root = new T.Group(); this.scene.add(this.root);
    this.resize(); addEventListener('resize', () => this.resize());
  }
  // models: preload(names) once per game, then model(name, height) returns a normalised clone (feet on y=0, +Z front) or null if it failed
  /* the arcade character the player walks with (look only, seat 0): loads on demand, waits at most 5 s, a failure leaves the sprout */
  async loadHero() { if (this.hero !== undefined) return; const h = heroOf(savedHeroNumber()); if (!h) { this.hero = null; return; } this.hero = null; try { const lo = this.loader || (this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)); const [g, mv] = await Promise.race([Promise.all([lo.loadAsync(h.url), lo.loadAsync(new URL('../arcade/chars/moves.glb', import.meta.url).href)]), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 5000))]); this.hero = { id: h.id, scene: g.scene, animations: heroClips(g, mv, h.wide) }; } catch (e) { this.hero = undefined; console.warn('hero did not load, the sprout stays', e); } }
  async preload(names, quick) { if (this.wearOn) await this.loadHero(); this.mod = this.mod || {}; this.loader = this.loader || new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); this.W = this.W || loadWorld(this.loader).catch((e) => { console.warn('world', e); return null; });
    this.Wr = await this.W; if (this.Wr && !quick) await this.Wr.full(this.where); await Promise.all(names.filter((n) => !(n in this.mod)).map((n) => new Promise((ok) => { const lo = !OLD && QS.get('hi') !== '1', hi = () => this.loader.load(`shared/models/${n}.glb`, (g) => { this.mod[n] = g; ok(); }, undefined, () => { this.mod[n] = null; ok(); }); /* the four fruits: xs is the same body with fewer triangles and shorter clips, 0.57 instead of 1 MB */ if (lo) this.loader.load(`shared/models/${/^sprout-/.test(n) ? 'xs' : 'lo'}/${n}.glb`, (g) => { this.mod[n] = g; ok(); }, undefined, hi); else hi(); }))); }
  model(name, h = 1) { let g = this.mod && this.mod[name]; if (!g) return null; const hero = this.wearOn && name === 'sprout-red' && this.hero && this.hero.id !== 'sprout-red' ? this.hero : null; if (hero) g = hero; const o = skClone(g.scene); if (hero) o.updateWorldMatrix(true, true); const b = new T.Box3().setFromObject(o, !!hero), sz = b.getSize(new T.Vector3()), k = h / (sz.y || 1);
    if (this.wd && /^(sprout|runner)/.test(name)) o.traverse((m) => { if (m.isMesh) m.castShadow = true; }); const w = new T.Group(); o.scale.setScalar(k); o.position.set(hero ? 0 : -(b.min.x + b.max.x) / 2 * k, -b.min.y * k, hero ? 0 : -(b.min.z + b.max.z) / 2 * k); w.add(o); this.root.add(w); w.userData.size = sz.clone().multiplyScalar(k); if (hero) { const rg = new T.Mesh(new T.RingGeometry(h * 0.25, h * 0.36, 28), new T.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: 0.9, depthWrite: false })); rg.rotation.x = -Math.PI / 2; rg.position.y = 0.04; w.add(rg); (this.rings = this.rings || []).push([w, rg]); } if (this.wd && /^swimmer/.test(name)) this.blob(w, Math.max(sz.x, sz.z) * k * 0.55);
    if (g.animations.length) { const mx = new T.AnimationMixer(o); (this.mixers = this.mixers || []).push(mx); w.userData.act = {}; g.animations.forEach((a) => { w.userData.act[a.name] = mx.clipAction(a); }); w.userData.mixer = mx;
      w.play = (n, ts = 1) => { const a = w.userData.act[n]; if (!a) return; if (w.userData.cur !== n) { Object.values(w.userData.act).forEach((x) => x.fadeOut(.15)); a.reset().fadeIn(.15).play(); w.userData.cur = n; } a.timeScale = ts; }; w.play(w.userData.act.idle ? 'idle' : Object.keys(w.userData.act)[0]); }
    return w; }
  // voxel sprite from ascii rows ('X' filled) in the XY plane, depth d, with a dark outline slab behind. returns group; g.userData.fill = filled meshes
  voxel(rows, color, u = .4, out = 0xf2eaff, d = .5) { const g = new T.Group(), H = rows.length, W = rows[0].length, fill = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (rows[y][x] !== 'X') continue; const px = (x - (W - 1) / 2) * u, py = ((H - 1) / 2 - y) * u; fill.push(this.box(u * .96, u * .96, d, color, px, py, 0, g));
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H || rows[yy][xx] !== 'X') { const o = this.box(u * (dx ? .22 : 1), u * (dy ? .22 : 1), d * .9, out, px + dx * u * .6, py - dy * u * .6, -.02, g); } } }
    g.rotation.x = -(this.fit.tilt || .95); g.userData.fill = fill; g.setColor = (c) => fill.forEach((m) => (m.material = this.mat(c))); this.root.add(g); return g; }
  // like model() but sized by its longest side and laid along x
  modelLen(name, len) { const w = this.model(name, 1); if (!w) return null; const z = w.userData.size, L = Math.max(z.x, z.y, z.z), k = len / L; w.scale.setScalar(k); if (z.z === L) w.rotation.y = Math.PI / 2; else if (z.y === L) w.rotation.z = Math.PI / 2; return w; }
  blob(w, r) { if (!this.blobT) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(20,10,0,.55)'); g.addColorStop(.6, 'rgba(20,10,0,.3)'); g.addColorStop(1, 'rgba(20,10,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); this.blobT = new T.CanvasTexture(c); }
    const m = new T.Mesh(new T.CircleGeometry(Math.max(.5, r), 20), new T.MeshBasicMaterial({ map: this.blobT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; w.add(m); (this.blobs = this.blobs || []).push([m, w]); }
  // portrait layouts: everything created since child index n0 becomes one group moved by (dx, dy, dz)
  // the 2 x 2 portrait layout shared by every four-station game: you front left, blue front right, the two others behind on a sand step
  station(n0, i, cx) { const L = [[-1.85, 0, 3.2], [1.85, 0, 3.2], [-1.85, .3, -3.1], [1.85, .3, -3.1]][i], o = [L[0] - cx, L[1], L[2]]; (this.stOff = this.stOff || [])[i] = o; (this.stGroups = this.stGroups || []).push(this.stationize(n0, ...o)); if (i === 2) this.box(8.2, .5, 4.1, 0xe6c88a, 0, -.35, -3.1); }
  stretch(n0, k) { const g = this.stationize(n0, 0, 0, 0); g.scale.y = k; (this.stGroups = this.stGroups || []).push(g); return g; }
  stationize(n0, dx, dy, dz) { const g = new T.Group(); this.root.children.slice(n0).forEach((k) => g.add(k)); g.position.set(dx, dy, dz); this.root.add(g); return g; }
  mat(c) { return this.mats[c] || (this.mats[c] = new T.MeshLambertMaterial({ color: c })); }
  box(w, h, d, c, x = 0, y = 0, z = 0, parent = this.root) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), this.mat(c)); m.position.set(x, y, z); parent.add(m); if (this.wd && parent === this.root) { if (h <= 0.5 && w >= 9 && d >= 5) m.visible = false; else if (h >= 5 && w <= 4 && d <= 0.5) m.material = new T.MeshLambertMaterial({ color: c, transparent: true, opacity: .32, depthWrite: false }); } return m; }
  // code-made backdrop: sky gradient, voxel checker ground, hills and clouds. theme = [skyTop, skyBottom, groundA, groundB]
  backdrop(th = [0x2a1b5c, 0xff8a5c, 0x4a3a86, 0x433379]) { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), h = (n) => '#' + n.toString(16).padStart(6, '0'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, h(th[0])); g.addColorStop(.62, h(th[1])); g.addColorStop(1, h(th[1])); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    const tex = new T.CanvasTexture(c); this.scene.background = tex; const gp = new T.Group(); this.root.add(gp);
    for (let i = -9; i <= 9; i++) for (let j = -6; j <= 6; j++) this.box(2, .3, 2, (i + j) & 1 ? th[2] : th[3], i * 2, -.75, j * 2, gp);
    let k = 7; const rr = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 14; i++) { const hh = 2 + rr() * 5, x2 = -26 + i * 4 + rr() * 2; this.box(3 + rr() * 3, hh, 3, 0x2f2060 + (i % 3) * 0x0a0a0a, x2, hh / 2 - .5, -16 - rr() * 4, gp); }
    for (let i = 0; i < 6; i++) { const cx = -18 + i * 7 + rr() * 3, cy = 9 + rr() * 5; this.box(4, .9, 1.6, 0xffe9d0, cx, cy, -14, gp); this.box(2.4, .9, 1.4, 0xffe9d0, cx + 1, cy + .8, -14, gp); } }
  // what the next round shares and must keep on the card: the cached models' parts and the world's pictures and props
  keepShared() { const items = []; for (const g of [...Object.values(this.mod || {}), this.hero]) if (g && g.scene) g.scene.traverse((o) => { if (o.geometry) items.push(o.geometry); for (const m of [].concat(o.material || [])) items.push(m); }); if (this.Wr && this.Wr.shared) items.push(...this.Wr.shared()); return keepSet(items); }
  clear() { try { freeTree(this.root, this.keepShared()); this.root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton && o.skeleton.dispose) o.skeleton.dispose(); }); const bg = this.scene.background; if (bg && bg.isTexture) { bg.dispose(); this.scene.background = new T.Color(0x20123a); } } catch (e) { console.warn('free', e); } this.mixers = []; this.rings = []; this.blobs = []; this.stOff = null; this.stGroups = []; this.pscale = 0; while (this.root.children.length) this.root.remove(this.root.children[0]); this.parts.length = 0; this.wd = null; this.scene.fog = null; this.hemi.color.set(0xfff1d8); this.hemi.groundColor.set(0x3a2a66); this.hemi.intensity = 1.05; this.sun.intensity = 0.9; this.sun.color.set(0xffffff); this.sun.position.set(7, 15, 10);
    this.turn = !!(this.fit && this.fit.turn && this.cam.aspect < 1 && !OLD); const W = this.Wr; if (W && !OLD && !this.noWorld) this.wd = W.build(this); else this.backdrop(this.theme); }
  hiDpi() { const p = Math.min(devicePixelRatio || 1, 2); if (this.r.getPixelRatio() !== p) { this.r.setPixelRatio(p); this.resize(); } }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.place();
  }
  place() { // distance so a fit.w x fit.h footprint fits the view in portrait and landscape
    const f = this.fit, a = this.cam.aspect, vf = this.cam.fov * Math.PI / 180, pt = a < 1 && this.wd, th = this.turn ? 0.52 : pt ? Math.min(f.tilt, f.ptilt || 0.54) : f.tilt;
    const fw = this.turn ? f.h + 2.4 + (f.edge || 0) : f.w, fh = this.turn ? f.w : f.h, needH = (fh * Math.sin(th) + 1.6) / 2 / Math.tan(vf / 2), needW = (fw / 2) / (a * Math.tan(vf / 2));
    const D = Math.max(needH, needW) * (this.wd ? (pt ? (f.pw || .92) : 1.14 * (f.pull || 1)) : 1.1), ty = f.cy + (this.wd ? (this.turn ? 3.0 : pt ? 5.3 + (f.pup || 0) : 0.7 + (f.up || 0)) : 0); this.ty = ty; this.base = this.turn ? [(f.cx || 0) - D * Math.cos(th), ty + D * Math.sin(th), f.cz || 0] : [f.cx || 0, ty + D * Math.sin(th), D * Math.cos(th)]; this.cam.position.set(...this.base); this.cam.lookAt(f.cx || 0, ty, this.turn ? (f.cz || 0) : 0);
    if (this.wd && pt && this.signTop) { const tg = new T.Vector3(f.cx || 0, ty, 0); for (let n = 0; n < 10; n++) { this.cam.updateMatrixWorld(); if (this.signTop.clone().project(this.cam).y < .97) break; this.base = [0, 1, 2].map((q) => tg.getComponent(q) + (this.base[q] - tg.getComponent(q)) * 1.04); this.cam.position.set(...this.base); this.cam.lookAt(tg); } }   // the whole scoreboard stays in the picture
  }
  burst(x, y, z, color, n = 10, sp = 4) { if (this.pt) { if (this.stOff) { const o = this.stOff[Math.max(0, Math.min(3, Math.round(x / 3.7 + 1.5)))]; if (o) { x += o[0]; y += o[1]; z += o[2]; } } else if (this.pscale) { x *= this.pscale; y *= this.pscale; z *= this.pscale; } } for (let i = 0; i < n; i++) { const m = this.box(0.18, 0.18, 0.18, color, x, y, z); this.parts.push({ m, vx: (Math.random() - .5) * sp, vy: Math.random() * sp + 1, vz: (Math.random() - .5) * sp, life: .6 + Math.random() * .4 }); } }
  frame(dt) {
    this.t += dt; if (this.blobs) for (const [m, w] of this.blobs) { m.position.y = -0.58 - w.position.y; m.scale.setScalar(1 / Math.max(.5, 1 + w.position.y * .35)); m.parent && m.parent.parent ? 0 : 0; } this.cheer = Math.max(0, this.cheer - dt); this.wd && this.wd.tick(this.t, dt, this.cheer); for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.life -= dt; p.vy -= 12 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(Math.max(.05, p.life * 1.6)); if (p.life <= 0) { this.root.remove(p.m); p.m.geometry.dispose(); this.parts.splice(i, 1); } }
    this.mixers && this.mixers.forEach((m) => m.update(dt)); if (this.rings) for (const [w, rg] of this.rings) rg.visible = Math.abs(w.rotation.x) + Math.abs(w.rotation.z) < 0.25;   /* the seat ring stays flat: it is hidden while the body tumbles */ this.shake = Math.max(0, this.shake - dt * 3); const o = camShake(this.shake * .35, .7); this.cam.position.set(this.base[0] + o[0], this.base[1] + o[1], this.base[2] + o[2]); this.cam.lookAt(this.fit.cx || 0, this.ty ?? this.fit.cy, 0);
    this.pz = Math.max(0, (this.pz || 0) - dt * 2.2); this.cam.zoom = 1 + this.pz * .08; this.cam.updateProjectionMatrix();
    this.r.render(this.scene, this.cam);
  }
  // painted track texture on a lane box (canvas, no external art): 'grass' or 'dirt', lane number at the start, chevrons, finish checker at the far end
  lane(m, kind, n) { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'), g = kind === 'grass', B = g ? ['#6bbd5b', '#62b152'] : kind === 'road' ? ['#6a6e78', '#63676f'] : ['#b98a55', '#ad7e4a'];
    for (let k = 0; k < 16; k++) { x.fillStyle = B[k % 2]; x.fillRect(k * 64, 0, 64, 128); } let s = 7 + n * 13; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < 420; k++) { x.fillStyle = g ? (R() < .5 ? '#7ccd6a' : '#4f9c43') : kind === 'road' ? (R() < .5 ? '#767a84' : '#595d66') : (R() < .5 ? '#c79a63' : '#8f6236'); x.fillRect(R() * 1024, R() * 128, 3 + R() * 5, 3 + R() * 3); }
    x.fillStyle = '#ffffffcc'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1024, 14); x.fillRect(0, 114, 1024, 14);
    const F = { 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'] }[n] || [];
    x.fillStyle = '#ffffffdd'; F.forEach((row, ry) => [...row].forEach((v, rx) => { if (v === '1') x.fillRect(70 + rx * 14, 34 + ry * 12, 13, 11); }));
    x.fillStyle = '#ffffff66'; for (let k = 0; k < 3; k++) { const ox = 280 + k * 230; x.beginPath(); x.moveTo(ox, 44); x.lineTo(ox + 26, 64); x.lineTo(ox, 84); x.lineTo(ox + 12, 84); x.lineTo(ox + 38, 64); x.lineTo(ox + 12, 44); x.fill(); }
    for (let ry = 0; ry < 8; ry++) for (let rx = 0; rx < 3; rx++) { x.fillStyle = (rx + ry) % 2 ? '#20123a' : '#ffffff'; x.fillRect(970 + rx * 18, ry * 16, 18, 16); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; m.material = new T.MeshStandardMaterial({ map: t, roughness: 1 }); return m; }
  punch(k = 1) { this.cheer = Math.max(this.cheer, 1.1); this.pz = Math.min(1.5, (this.pz || 0) + k); this.shake = Math.max(this.shake, .25 * k); }
}
