import * as T from 'three';
const C = PanelCore, $ = (i) => document.getElementById(i);
const RELAY = 'https://phonepad-relay.tami-play.workers.dev';
const PAL = [0xff7a8a, 0x5fd8a8, 0x66b6ff, 0xffd166, 0xb892ff];
let cfg = { hu: 1, ai: 1, lv: 2 }, G = null, humans = [], over = null, paused = false, phones = null, acc = 0, last = 0, flash = 0, camShake = 0;
const KEYMAP = [{ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyZ: 'swap', Space: 'swap', KeyX: 'raise' }, { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyF: 'swap', KeyG: 'raise' }];
// ---- renderer / scene ----
const ren = new T.WebGLRenderer({ antialias: true, canvas: $('c') }); ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.localClippingEnabled = true; ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = .95;
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 200);
function sky() { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffc9de'); gr.addColorStop(.5, '#ffe3c9'); gr.addColorStop(1, '#c9e7ff'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
scene.background = sky();
scene.add(new T.HemisphereLight(0xfff4ee, 0xd9b8ff, .8));
const sun = new T.DirectionalLight(0xfff0dd, 2.0); sun.position.set(-6, 14, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 }); sun.shadow.bias = -.0004; scene.add(sun);
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const faceTex = (happy) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#3a2748'; g.lineWidth = 7; g.strokeStyle = '#3a2748'; g.lineCap = 'round';
  if (happy) { for (const x of [38, 90]) { g.beginPath(); g.arc(x, 56, 11, Math.PI, 0); g.stroke(); } } else for (const x of [40, 88]) { g.beginPath(); g.ellipse(x, 54, 8, 12, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 3, 49, 3.4, 0, 7); g.fill(); g.fillStyle = '#3a2748'; }
  g.beginPath(); g.arc(64, 78, happy ? 12 : 7, .1 * Math.PI, .9 * Math.PI); g.stroke(); g.fillStyle = 'rgba(255,120,150,.55)'; for (const x of [22, 106]) { g.beginPath(); g.ellipse(x, 76, 11, 7, 0, 0, 7); g.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const FACE = [faceTex(false), faceTex(true)];
function roundedBox(w, h, d, r, seg = 3) { const g = new T.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, v = new T.Vector3(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = new T.Vector3(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z))); const dir = v.clone().sub(q); if (dir.lengthSq() > 0) dir.normalize().multiplyScalar(r); p.setXYZ(i, q.x + dir.x, q.y + dir.y, q.z + dir.z); } g.computeVertexNormals(); return g; }
const BLOCK = roundedBox(.94, .94, .94, .16), ROCKG = (w, h) => roundedBox(w - .06, h - .06, .96, .14), PLANE = new T.PlaneGeometry(.78, .78);
const mats = PAL.map(c => new T.MeshStandardMaterial({ color: c, roughness: .38, metalness: 0, emissive: c, emissiveIntensity: .12 }));
const faceMats = FACE.map(t => new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
const rockMat = new T.MeshStandardMaterial({ color: 0xb9b3cf, roughness: .8 });
function mk(f) { return f; }
function box(w, h, d, col, r = .12) { return new T.Mesh(roundedBox(w, h, d, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), new T.MeshStandardMaterial({ color: col, roughness: .5 })); }
const FIGHTERS = [{ c: 0xfff0f5, a: 0xffb3c7, ears: 'long' }, { c: 0xffb86b, a: 0xff8a3d, ears: 'tri' }, { c: 0xc8946a, a: 0x8b5e3c, ears: 'round' }, { c: 0x8fe3a8, a: 0x3fb36b, ears: 'eyes' }];
function fighter(k) { const F = FIGHTERS[k % 4], g = new T.Group(); const body = box(1.3, 1.1, 1.0, F.a, .3); body.position.y = .75; const head = box(1.8, 1.5, 1.5, F.c, .4); head.position.y = 2.2; g.add(body, head);
  const face = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), faceMats[0]); face.position.set(0, 2.15, .76); g.add(face);
  const ear = (x, y, w, h) => { const e = box(w, h, .5, F.c, .2); e.position.set(x, y, 0); g.add(e); };
  if (F.ears === 'long') { ear(-.5, 3.5, .5, 1.5); ear(.5, 3.5, .5, 1.5); } if (F.ears === 'tri') { ear(-.7, 3.1, .6, .6); ear(.7, 3.1, .6, .6); } if (F.ears === 'round') { ear(-.85, 3.0, .6, .6); ear(.85, 3.0, .6, .6); }
  if (F.ears === 'eyes') { for (const x of [-.55, .55]) { const e = new T.Mesh(new T.SphereGeometry(.38, 12, 10), new T.MeshStandardMaterial({ color: 0xffffff })); e.position.set(x, 3.1, 0); g.add(e); } }
  const arm = (x) => { const a = box(.45, .9, .45, F.c, .18); a.position.set(x, .85, 0); a.userData.arm = x; g.add(a); return a; }; g.userData = { arms: [arm(-.95), arm(.95)], face, head, body };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
// ---- boards ----
let boards = [], parts = [], shots = [];
const pool = []; const sprite = (col, s) => { const m = pool.pop() || new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); m.material.color.set(col); m.scale.set(s, s, 1); m.visible = true; scene.add(m); return m; };
function clear() { for (const b of boards) scene.remove(b.root); for (const p of parts) { scene.remove(p.s); pool.push(p.s); } parts = []; for (const s of shots) { scene.remove(s.s); pool.push(s.s); } shots = []; boards = []; }
function makeBoard(i) { const root = new T.Group(), p = G.players[i];
  const back = box(6.5, 12.6, .6, 0xfff6ea, .3); back.position.set(0, 6.0, -.7); back.receiveShadow = true; root.add(back);
  const frame = box(7.1, 13.2, .5, 0xe9a9b8, .4); frame.position.set(0, 6.0, -1.05); frame.castShadow = true; root.add(frame);
  const ledge = box(7.3, .7, 1.4, 0xd9a073, .3); ledge.position.set(0, -.2, .1); ledge.castShadow = true; root.add(ledge);
  const clipB = new T.Plane(new T.Vector3(0, 1, 0), 0), clipT = new T.Plane(new T.Vector3(0, -1, 0), 12);
  const ch = fighter(i); ch.position.set(-1.4, 12.9, -.3); ch.scale.setScalar(.85); root.add(ch);
  const garbRoot = new T.Group(); root.add(garbRoot); scene.add(root);
  boards.push({ root, ch, clipB, clipT, cells: new Map(), rocks: new Map(), mood: 0, moodT: 0, shake: 0, p, tag: null, i }); }
function cellMesh(b, cell, r, c) { let m = b.cells.get(cell); if (!m) { const t = cell.t; const mat = mats[t].clone(); mat.clippingPlanes = [b.clipB, b.clipT]; const cube = new T.Mesh(BLOCK, mat); cube.castShadow = true; const face = new T.Mesh(PLANE, faceMats[0]); face.position.z = .48; const gr = new T.Group(); gr.add(cube, face); gr.userData = { cube, face, mat }; faceMats[0].clippingPlanes = faceMats[1].clippingPlanes = null; b.root.add(gr); gr.position.set(c - 2.5, r - 1 + .5 - 1, 0); m = gr; b.cells.set(cell, gr); } return m; }
function sync(b) { const p = b.p, seen = new Set(); b.root.updateMatrixWorld(); b.clipB.constant = 0; b.clipB.normal.set(0, 1, 0); b.clipB.constant = -b.root.position.y + .02; b.clipT.constant = b.root.position.y + 12.0;
  for (let r = 0; r < C.ROWS; r++) for (let c = 0; c < C.COLS; c++) { const k = p.grid[r][c]; if (!k || k.g) continue; seen.add(k); const m = cellMesh(b, k, r, c), tx = c - 2.5, ty = r - 1 + .5 + p.scroll;
      m.position.x += (tx - m.position.x) * .5; m.position.y += (ty - m.position.y) * (k.st === 2 ? .6 : .5);
      const clr = k.st === 3; const u = clr ? 1 - k.tm / C.CLEAR : 0; m.scale.setScalar(clr ? 1 + Math.sin(u * 9) * .06 - u * .5 : 1); m.userData.mat.emissiveIntensity = clr ? .9 : (r === 0 ? 0 : .12); m.userData.mat.color.setHex(PAL[k.t]).multiplyScalar(r === 0 ? .55 : 1);
      m.userData.face.material = faceMats[clr ? 1 : 0]; m.userData.face.visible = r > 0; }
  for (const [k, m] of b.cells) if (!seen.has(k)) { b.root.remove(m); b.cells.delete(k); }
  const rs = new Set(); for (const id in p.garb) { const q = p.garb[id]; rs.add(id); let m = b.rocks.get(id); if (!m || m.userData.h !== q.h) { if (m) b.root.remove(m); const mt = rockMat.clone(); mt.clippingPlanes = [b.clipB, b.clipT]; m = new T.Mesh(ROCKG(q.w, q.h), mt); m.userData.h = q.h; m.castShadow = true; b.root.add(m); b.rocks.set(id, m);
      const cr = new T.Mesh(new T.PlaneGeometry(q.w * .8, .12), new T.MeshBasicMaterial({ color: 0x8a82a8 })); cr.position.z = .49; m.add(cr); }
    m.position.set(q.x + q.w / 2 - 3, q.y - 1 + q.h / 2 + p.scroll, 0); }
  for (const [id, m] of b.rocks) if (!rs.has(id)) { b.root.remove(m); b.rocks.delete(id); }
  // cursor
  if (!b.cur) { b.cur = new T.Group(); const mat = new T.MeshBasicMaterial({ color: 0xffffff }); for (const [w, h, x, y] of [[2.1, .1, 0, .52], [2.1, .1, 0, -.52], [.1, 1.1, -1.0, 0], [.1, 1.1, 1.0, 0]]) { const e = new T.Mesh(new T.BoxGeometry(w, h, .12), mat); e.position.set(x, y, .6); b.cur.add(e); } b.root.add(b.cur); }
  b.cur.visible = p.alive; b.cur.position.set(p.cur.x - 2 , p.cur.y - 1 + .5 + p.scroll, 0); b.cur.scale.setScalar(1 + Math.sin(performance.now() * .008) * .03);
  // fighter mood
  const u = b.ch.userData, t = performance.now(); b.moodT > 0 && b.moodT--; if (!b.moodT) b.mood = 0; const m = !p.alive ? 3 : b.mood;
  b.ch.position.y = 12.9 + (m === 1 ? Math.abs(Math.sin(t * .02)) * .6 : Math.sin(t * .003 + b.i) * .05); b.ch.rotation.z = m === 3 ? .9 : m === 2 ? Math.sin(t * .06) * .12 : 0;
  u.arms[0].rotation.z = m === 1 ? 2.6 : 0; u.arms[1].rotation.z = m === 1 ? -2.6 : 0; u.face.material = faceMats[m === 1 ? 1 : 0]; if (b.shake > 0) { b.shake--; b.root.position.x = b.baseX + (Math.random() - .5) * .35; } else b.root.position.x = b.baseX; }
// ---- layout ----
function layout() { const n = G.players.length, port = innerHeight > innerWidth * 1.05, cols = n === 1 ? 1 : (port && n > 2 ? 2 : n), rows = Math.ceil(n / cols), bw = 8.4, bh = 17.4;
  boards.forEach((b, i) => { b.baseX = ((i % cols) - (cols - 1) / 2) * bw; b.root.position.set(b.baseX, -Math.floor(i / cols) * bh + (rows - 1) * bh / 2 - 8, 0); });
  const W = cols * bw, H = rows * bh, a = innerWidth / innerHeight, fov = cam.fov * Math.PI / 180, dh = H / 2 / Math.tan(fov / 2), dw = W / 2 / (Math.tan(fov / 2) * a), d = Math.max(dh, dw) * 1.04;
  cam.aspect = a; cam.position.set(0, 0, d); cam.lookAt(0, 0, 0); cam.rotation.x -= 0; cam.updateProjectionMatrix(); ren.setSize(innerWidth, innerHeight, false); }
// ---- input / menu ----
function seg(id, vals, key) { const el = $(id); el.innerHTML = ''; vals.forEach(v => { const b = document.createElement('button'); b.className = 'opt' + (cfg[key] === v ? ' on' : ''); b.textContent = v; b.onclick = () => { cfg[key] = v; if (key !== 'lv' && cfg.hu + cfg.ai > 4) { if (key === 'hu') cfg.ai = 4 - cfg.hu; else cfg.hu = 4 - cfg.ai; } if (cfg.hu + cfg.ai < 2) cfg.ai = 1; build(); }; el.appendChild(b); }); }
function build() { seg('hu', [1, 2, 3, 4], 'hu'); seg('ai', [0, 1, 2, 3], 'ai'); seg('lv', [1, 2, 3, 4, 5], 'lv'); }
function start() { clear(); const n = cfg.hu + cfg.ai; G = C.newGame(n, (Date.now() & 0xffff) || 7); humans = []; for (let i = 0; i < cfg.hu; i++) humans.push(i); for (let i = 0; i < n; i++) makeBoard(i); layout(); over = null; paused = false; flash = 0;
  $('menu').hidden = true; $('menubtn').style.display = 'block'; $('raise').style.display = matchMedia('(pointer:coarse)').matches ? 'block' : 'none'; $('over').hidden = true; }
$('start').onclick = start; $('over').onclick = start;
$('menubtn').onclick = () => { $('menu').hidden = false; paused = true; };
$('raise').onpointerdown = () => { if (G) C.input(G.players[0], 'raise'); };
addEventListener('keydown', (e) => { if (!G) return; for (let i = 0; i < 2; i++) { const k = KEYMAP[i][e.code]; if (k && humans.includes(cfg.hu === 1 ? 0 : i) && (cfg.hu > 1 || i < 2)) { C.input(G.players[cfg.hu === 1 ? 0 : i], k); e.preventDefault(); } } if (e.code === 'Enter' && over) start(); });
let drag = null; const rc = new T.Raycaster(), ndc = new T.Vector2();
function cellAt(px, py) { const b = boards[0]; if (!b) return null; ndc.set(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1); rc.setFromCamera(ndc, cam); const pl = new T.Plane(new T.Vector3(0, 0, 1), -b.root.position.z), pt = new T.Vector3(); if (!rc.ray.intersectPlane(pl, pt)) return null; const lx = pt.x - b.root.position.x, ly = pt.y - b.root.position.y; const x = Math.floor(lx + 3), y = Math.floor(ly - G.players[0].scroll + 1 + 0); return { x: Math.max(0, Math.min(5, x)), y: Math.max(1, Math.min(12, y)), px }; }
ren.domElement.addEventListener('pointerdown', (e) => { if (over) return start(); if (!G || paused) return; const c = cellAt(e.clientX, e.clientY); if (c) { drag = { x: e.clientX, c, done: false }; const p = G.players[0]; p.cur.x = Math.min(4, c.x); p.cur.y = c.y; } });
ren.domElement.addEventListener('pointermove', (e) => { if (!drag || drag.done) return; const dx = e.clientX - drag.x, pxCell = innerWidth / (G.players.length > 2 && innerHeight > innerWidth ? 14 : 7 * G.players.length + 2); if (Math.abs(dx) > pxCell * .5) { const p = G.players[0]; p.cur.x = Math.max(0, Math.min(4, dx > 0 ? drag.c.x : drag.c.x - 1)); p.cur.y = drag.c.y; C.swap(p); drag.done = true; } });
addEventListener('pointerup', () => { drag = null; });
const edge = {}; function readPad(pads, i) { const gp = pads.find(q => q.seat === i); if (!gp) return; const b = n => !!gp.buttons[n]?.pressed, m = { left: b(14), right: b(15), up: b(12), down: b(13), swap: b(0), raise: b(1) }; for (const k in m) { const key = i + k; if (m[k] && !edge[key]) C.input(G.players[i], k); edge[key] = m[k]; } }
// ---- vfx ----
function burst(b, cells, col) { for (const k of cells) { const r = Math.floor(k / 10), c = k % 10, p = b.p; for (let n = 0; n < 4; n++) { const s = sprite(n % 2 ? 0xffffff : col, .5 + Math.random() * .4); s.position.set(b.root.position.x + c - 2.5, b.root.position.y + r - .5 + p.scroll, 1); parts.push({ s, v: new T.Vector3((Math.random() - .5) * .25, Math.random() * .25 + .05, Math.random() * .1), t: 30 }); } } }
function spell(from, to, level) { const a = boards[from], z = boards[to], col = level >= 3 ? 0xff5ad9 : level === 2 ? 0xffb347 : 0x7be0ff, s = sprite(col, 1.6 + level * .9); s.position.copy(a.root.position).add(a.ch.position); shots.push({ s, a: s.position.clone(), b: z.root.position.clone().add(new T.Vector3(0, 7, 1)), t: 0, col, level, to }); }
function stepVfx() { for (const p of parts) { p.s.position.add(p.v); p.v.y -= .012; p.t--; p.s.material.opacity = p.t / 30; if (p.t <= 0) { scene.remove(p.s); pool.push(p.s); } } parts = parts.filter(p => p.t > 0);
  for (const h of shots) { h.t += 1 / 32; const e = Math.min(1, h.t); h.s.position.lerpVectors(h.a, h.b, e); h.s.position.y += Math.sin(e * Math.PI) * 3; h.s.position.z = 2;
    if (h.t % .09 < 1 / 32) { const tr = sprite(h.col, h.s.scale.x * .7); tr.position.copy(h.s.position); parts.push({ s: tr, v: new T.Vector3(0, 0, 0), t: 14 }); }
    if (e >= 1) { h.done = true; const z = boards[h.to]; z.shake = 8 + h.level * 6; z.mood = 2; z.moodT = 30; camShake = h.level * 3; flash = h.level >= 3 ? .5 : 0; for (let n = 0; n < 14 + h.level * 14; n++) { const s = sprite(n % 3 ? h.col : 0xffffff, .6 + Math.random() * .8); s.position.copy(h.b); parts.push({ s, v: new T.Vector3((Math.random() - .5) * .6, (Math.random() - .3) * .5, Math.random() * .3), t: 34 }); } scene.remove(h.s); pool.push(h.s); } }
  shots = shots.filter(h => !h.done); }
// ---- loop ----
function stepAll() { const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  G.players.forEach((p, i) => { if (i >= humans.length) { const k = C.aiAct(p, cfg.lv); if (k) C.input(p, k); } else readPad(pads, i); });
  const sentBefore = G.players.map(p => p.sent); C.step(G);
  G.players.forEach((p, i) => { const b = boards[i]; for (const ev of p.events) {
    if (ev.type === 'match') { b.mood = 1; b.moodT = 45; burst(b, ev.cells, PAL[Math.floor(Math.random() * 5)]); if (ev.chain > 1 || ev.n > 3) { const t = C.target(G, i); if (t >= 0) spell(i, t, Math.min(3, ev.chain > 1 ? ev.chain : 1)); label(b, ev.chain > 1 ? 'CHAIN x' + ev.chain : ev.n + ' COMBO'); } }
    if (ev.type === 'garbageBreak') b.shake = 6; } });
  if (G.over && !over) { over = { w: G.winner }; $('over').hidden = false; $('overt').textContent = G.winner < 0 ? 'DRAW' : (G.winner < humans.length ? 'PLAYER ' + (G.winner + 1) : 'RIVAL ' + (G.winner + 1)) + ' WINS'; $('menubtn').style.display = 'none'; } }
function label(b, txt) { const el = document.createElement('div'); el.className = 'pop'; el.textContent = txt; const v = b.root.position.clone().add(new T.Vector3(0, 8, 1)).project(cam); el.style.left = (v.x * .5 + .5) * innerWidth + 'px'; el.style.top = (-v.y * .5 + .5) * innerHeight + 'px'; document.body.appendChild(el); setTimeout(() => el.remove(), 900); }
function frame(now) { requestAnimationFrame(frame); if (G) { if (!paused && !over) { acc += Math.min(100, now - (last || now)); while (acc >= 16.67) { acc -= 16.67; stepAll(); } } last = now; boards.forEach(sync); stepVfx(); layout(); if (camShake > 0) { cam.position.x += (Math.random() - .5) * camShake * .05; camShake -= .3; } $('flash').style.opacity = flash; flash = Math.max(0, flash - .03); } ren.render(scene, cam); }
$('phones').onclick = async () => { try { if (!phones) { const { PhonePad } = await import(RELAY + '/phonepad-host.js'); phones = await PhonePad.start({ relay: RELAY, layout: 'pad', seats: 4, labels: { b0: 'Swap', b1: 'Raise' } }); } phones.drawQR($('qr'), 5); $('qrbox').hidden = false; $('qrcode').textContent = phones.code; cfg.hu = Math.max(cfg.hu, 2); build(); } catch (e) { $('phones').textContent = 'PHONES OFFLINE'; } };
addEventListener('resize', () => G && layout()); build(); requestAnimationFrame(frame);
window.__pop = { start, cfg, get G() { return G; } };
