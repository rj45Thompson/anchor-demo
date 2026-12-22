import { PHONEPAD_RELAY } from '../../gameui/relay-url.js';
import * as T from 'three';
import { propFit, createStage, layoutBoards, preloadModels, gemClone, upgradeFighter, models, fighter as stageFighter, poseFighter, FIGHTERS } from '../shared/stage.js';
import { initUI, buildMenu, Sfx, bindUnlock } from '../shared/ui.js';
initUI(); bindUnlock();
const C = PanelCore, $ = (i) => document.getElementById(i);
const RELAY = PHONEPAD_RELAY;
const PAL = [0xff7a8a, 0x5fd8a8, 0x66b6ff, 0xffd166, 0xb892ff];
let cfg = { hu: 1, ai: 1, lv: 2 }, G = null, humans = [], over = null, paused = false, phones = null, acc = 0, last = 0, flash = 0, camShake = 0;
const KEYMAP = [{ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyZ: 'swap', Space: 'swap', KeyX: 'raise' }, { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyF: 'swap', KeyG: 'raise' }];
// ---- renderer / scene ----
const st = createStage($('c')), { ren, scene, cam } = st;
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
const fighter = (k) => stageFighter(k, faceMats);
// ---- boards ----
let boards = [];
function clear() { st.backdrop(Math.floor(Math.random() * 4)); $('hud').innerHTML = ''; for (const b of boards) scene.remove(b.root); st.reset(); boards = []; }
function makeBoard(i) { const root = new T.Group(), p = G.players[i];
  const back = box(6.5, 12.6, .6, 0x1c1640, .3); back.position.set(0, 6.0, -.7); back.receiveShadow = true; root.add(back);
  { const gc = document.createElement('canvas'); gc.width = gc.height = 64; const g2 = gc.getContext('2d'), gg = g2.createLinearGradient(0, 0, 0, 64); gg.addColorStop(0, '#3a2f7a'); gg.addColorStop(1, '#171236'); g2.fillStyle = gg; g2.fillRect(0, 0, 64, 64); g2.strokeStyle = 'rgba(160,140,255,.22)'; g2.lineWidth = 1; g2.strokeRect(.5, .5, 63, 63); const gt = new T.CanvasTexture(gc); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(6, 12); gt.colorSpace = T.SRGBColorSpace; const gp = new T.Mesh(new T.PlaneGeometry(6.3, 12.4), new T.MeshBasicMaterial({ map: gt })); gp.position.set(0, 6.2, -.39); root.add(gp); const edge = new T.Mesh(new T.PlaneGeometry(.08, 12.4), new T.MeshBasicMaterial({ color: 0xcfc6ff, transparent: true, opacity: .5 })); for (const sx of [-3.12, 3.12]) { const e = edge.clone(); e.position.set(sx, 6.2, .62); root.add(e); } }
  const frame = box(7.1, 13.2, .5, 0xe9a9b8, .4); frame.position.set(0, 6.0, -1.05); frame.castShadow = true; root.add(frame);
  const ledge = box(7.3, .7, 1.4, 0xd9a073, .3); ledge.position.set(0, -.55, .1); ledge.castShadow = true; root.add(ledge);
  const clipB = new T.Plane(new T.Vector3(0, 1, 0), 0), clipT = new T.Plane(new T.Vector3(0, -1, 0), 12);
  { const glass = new T.Mesh(new T.PlaneGeometry(6.3, 12.4), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .06, depthWrite: false })); glass.position.set(0, 6.2, .6); root.add(glass); for (const sx of [-3.3, 3.3]) { const pl = box(.45, 12.9, 1.3, 0xe9a9b8, .2); pl.position.set(sx, 6.2, .1); pl.castShadow = true; root.add(pl); } const floor = box(7.6, .5, 2.6, 0xc98f63, .22); floor.position.set(0, -.85, .2); floor.receiveShadow = true; root.add(floor); }
  const ch = fighter(i); ch.position.set(-1.4, 12.9, -.3); ch.scale.setScalar(.85); root.add(ch); upgradeFighter(ch, i);
  const garbRoot = new T.Group(); root.add(garbRoot); scene.add(root);
  const tag = document.createElement('div'); tag.className = 'tag'; $('hud').appendChild(tag); boards.push({ tag, root, ch, clipB, clipT, cells: new Map(), rocks: new Map(), mood: 0, moodT: 0, shake: 0, p, i }); }
function cellMesh(b, cell, r, c) { let m = b.cells.get(cell); if (!m) { const t = cell.t, gc = gemClone(t, [b.clipB, b.clipT]); const mat = mats[t].clone(); mat.clippingPlanes = [b.clipB, b.clipT]; const cube = new T.Mesh(BLOCK, mat); cube.castShadow = true; const face = new T.Mesh(PLANE, faceMats[0]); face.position.z = .48; const gr = new T.Group(); if (gc) { gr.add(gc); gr.userData = { cube: gc, face: { material: null, visible: false }, mat: { color: new T.Color(), emissiveIntensity: 0, model: gc } }; } else { gr.add(cube, face); gr.userData = { cube, face, mat }; } faceMats[0].clippingPlanes = faceMats[1].clippingPlanes = null; b.root.add(gr); gr.position.set(c - 2.5, r - 1 + .5 - 1, 0); m = gr; b.cells.set(cell, gr); } return m; }
function sync(b) { const p = b.p, seen = new Set(); b.root.updateMatrixWorld(true); { const n = new T.Vector3(0, 1, 0).transformDirection(b.root.matrixWorld); b.clipB.setFromNormalAndCoplanarPoint(n, b.root.localToWorld(new T.Vector3(0, .02, 0))); b.clipT.setFromNormalAndCoplanarPoint(n.clone().negate(), b.root.localToWorld(new T.Vector3(0, 12, 0))); }
  for (let r = 0; r < C.ROWS; r++) for (let c = 0; c < C.COLS; c++) { const k = p.grid[r][c]; if (!k || k.g) continue; seen.add(k); const m = cellMesh(b, k, r, c), tx = c - 2.5, ty = r - 1 + .5 + p.scroll;
      m.position.x += (tx - m.position.x) * .5; m.position.y += (ty - m.position.y) * (k.st === 2 ? .6 : .5);
      const clr = k.st === 3; const u = clr ? 1 - k.tm / C.CLEAR : 0; { const ud = m.userData; if (ud.pst === 2 && k.st === 0) ud.sq = 1; ud.pst = k.st; ud.sq = (ud.sq || 0) * .84; const mv = Math.min(.25, Math.abs(tx - m.position.x) * .25), fl = k.st === 2 ? .12 : 0; if (clr) m.scale.setScalar(Math.max(.05, 1 + Math.sin(u * 9) * .06 - u * .5)); else m.scale.set(1 + ud.sq * .16 + mv, 1 - ud.sq * .22 + fl, 1 + ud.sq * .1); } if (!m.userData.mat.model) { m.userData.mat.emissiveIntensity = clr ? .9 : (r === 0 ? 0 : .12); m.userData.mat.color.setHex(PAL[k.t]).multiplyScalar(r === 0 ? .55 : 1); } else m.userData.mat.model.visible = true;
      if (!m.userData.mat.model) { m.userData.face.material = faceMats[clr ? 1 : 0]; m.userData.face.visible = r > 0; } else if (r === 0) m.scale.setScalar(.8); }
  for (const [k, m] of b.cells) if (!seen.has(k)) { b.root.remove(m); b.cells.delete(k); }
  const rs = new Set(); for (const id in p.garb) { const q = p.garb[id]; rs.add(id); let m = b.rocks.get(id); if (!m || m.userData.h !== q.h) { if (m) b.root.remove(m); const mt = rockMat.clone(); mt.clippingPlanes = [b.clipB, b.clipT]; m = propFit('garbage-bar', q.w - .06, q.h - .06, .96, [b.clipB, b.clipT]) || new T.Mesh(ROCKG(q.w, q.h), mt); m.userData.h = q.h; m.castShadow = true; b.root.add(m); b.rocks.set(id, m);
      const cr = new T.Mesh(new T.PlaneGeometry(q.w * .8, .12), new T.MeshBasicMaterial({ color: 0x8a82a8 })); cr.position.z = .49; if (!models.props['garbage-bar']) m.add(cr); }
    m.position.set(q.x + q.w / 2 - 3, q.y - 1 + q.h / 2 + p.scroll, 0); }
  for (const [id, m] of b.rocks) if (!rs.has(id)) { b.root.remove(m); b.rocks.delete(id); }
  const tp = b.root.localToWorld(new T.Vector3(b.tagX === undefined ? 1.6 : b.tagX, 13.3, 0)).project(cam); b.tag.style.left = (tp.x * .5 + .5) * innerWidth + 'px'; b.tag.style.top = (-tp.y * .5 + .5) * innerHeight + 'px'; const inc = p.incoming.reduce((a, q) => a + q.w * q.h, 0);
  b.tag.innerHTML = (b.i < humans.length ? 'P' + (b.i + 1) : 'RIVAL') + '<b>' + p.score + '</b><div class="ch">' + (p.chain > 1 ? 'CHAIN x' + p.chain : '') + '</div><div class="rk">' + (inc ? 'ROCKS ' + inc : '') + '</div>';
  if (b.i === 0) { b.tag.style.display = 'none'; const sc = $('strip'); sc.innerHTML = '<div class="chip">SCORE <b>' + p.score + '</b></div><div class="chip">CHAIN <b>' + Math.max(1, p.chain) + '</b></div><div class="chip">ROCKS <b>' + inc + '</b></div>'; }
  // cursor
  if (!b.cur) { b.cur = new T.Group(); const mat = new T.MeshBasicMaterial({ color: 0xffffff }); for (const [w, h, x, y] of [[2.1, .1, 0, .52], [2.1, .1, 0, -.52], [.1, 1.1, -1.0, 0], [.1, 1.1, 1.0, 0]]) { const e = new T.Mesh(new T.BoxGeometry(w, h, .12), mat); e.position.set(x, y, .6); b.cur.add(e); } b.root.add(b.cur); }
  b.cur.visible = p.alive; b.cur.position.set(p.cur.x - 2 , p.cur.y - 1 + .5 + p.scroll, 0); b.cur.scale.setScalar(1 + Math.sin(performance.now() * .008) * .03);
  b.moodT > 0 && b.moodT--; if (!b.moodT) b.mood = 0; poseFighter(b.ch, !p.alive ? 3 : b.mood, performance.now(), b.i, faceMats, 12.9); if (b.shake > 0) { b.shake--; b.root.position.x = b.baseX + (Math.random() - .5) * .35; } else b.root.position.x = b.baseX; }
// ---- layout ----
function layout() { layoutBoards(ren, cam, boards, { bw: 7.3, bh: 17.4, miniY: 2.4, tilt: .44, duelH: 20.8, duelCy: -.5 }); }
// ---- input / menu ----
function fixCfg() { cfg.ai = Math.max(cfg.ai, 2 - cfg.hu); if (cfg.hu + cfg.ai > 4) cfg.ai = 4 - cfg.hu; }
function build() { fixCfg(); buildMenu($('menu'), { title: 'POP STACK', sub: 'Swap blocks. Chain them. Rocks fall on rivals.', cfg, onStart: start, fix: fixCfg, players: [1, 2, 3, 4], options: [{ label: 'RIVALS', key: 'ai', vals: [0, 1, 2, 3] }, { label: 'RIVAL SKILL', key: 'lv', vals: [1, 2, 3, 4, 5] }], hint: 'P1 arrows + Z swap, X raise. P2 WASD + F, G. Phone: drag a block sideways.' }); const ph = document.createElement('button'); ph.className = 'plate sm'; ph.textContent = 'PHONES AS PADS'; ph.onclick = openPhones; $('menu').firstChild.appendChild(ph); const q = document.createElement('canvas'); q.id = 'qr'; q.style.display = 'none'; $('menu').firstChild.appendChild(q); }
async function start() { if (!models.ready) await Promise.race([preloadModels(), new Promise(r => setTimeout(r, 7000))]); clear(); fixCfg(); const n = cfg.hu + cfg.ai; G = C.newGame(n, (Date.now() & 0xffff) || 7); humans = []; for (let i = 0; i < cfg.hu; i++) humans.push(i); for (let i = 0; i < n; i++) makeBoard(i); layout(); over = null; paused = false; flash = 0;
  $('menu').hidden = true; $('pause').style.display = 'block'; $('raise').style.display = matchMedia('(pointer:coarse)').matches ? 'block' : 'none'; $('over').hidden = true; }
$('again').onclick = start; $('pause').onclick = () => { $('menu').hidden = false; paused = true; };
$('raise').onpointerdown = () => { if (G) C.input(G.players[0], 'raise'); };
addEventListener('keydown', (e) => { if (!G) return; for (let i = 0; i < 2; i++) { const k = KEYMAP[i][e.code]; if (k && humans.includes(cfg.hu === 1 ? 0 : i) && (cfg.hu > 1 || i < 2)) { C.input(G.players[cfg.hu === 1 ? 0 : i], k); k === 'swap' ? Sfx.swap() : Sfx.move(); e.preventDefault(); } } if (e.code === 'Enter' && over) start(); });
let drag = null; const rc = new T.Raycaster(), ndc = new T.Vector2();
function cellAt(px, py) { const b = boards[0]; if (!b) return null; b.root.updateMatrixWorld(true); ndc.set(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1); rc.setFromCamera(ndc, cam); const pl = new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0, 0, 1).transformDirection(b.root.matrixWorld), b.root.position), pt = new T.Vector3(); if (!rc.ray.intersectPlane(pl, pt)) return null; const l = b.root.worldToLocal(pt.clone()); const x = Math.floor(l.x + 3), y = Math.floor(l.y - G.players[0].scroll + 1); return { x: Math.max(0, Math.min(5, x)), y: Math.max(1, Math.min(12, y)), px }; }
ren.domElement.addEventListener('pointerdown', (e) => { if (over) return start(); if (!G || paused) return; const c = cellAt(e.clientX, e.clientY); if (c) { drag = { x: e.clientX, c, done: false }; const p = G.players[0]; p.cur.x = Math.min(4, c.x); p.cur.y = c.y; } });
ren.domElement.addEventListener('pointermove', (e) => { if (!drag || drag.done) return; const dx = e.clientX - drag.x, pxCell = innerWidth / (G.players.length > 2 && innerHeight > innerWidth ? 14 : 7 * G.players.length + 2); if (Math.abs(dx) > pxCell * .5) { const p = G.players[0]; p.cur.x = Math.max(0, Math.min(4, dx > 0 ? drag.c.x : drag.c.x - 1)); p.cur.y = drag.c.y; if (C.swap(p)) Sfx.swap(); drag.done = true; } });
addEventListener('pointerup', () => { drag = null; });
const edge = {}; function readPad(pads, i) { const gp = pads.find(q => q.seat === i); if (!gp) return; const b = n => !!gp.buttons[n]?.pressed, m = { left: b(14), right: b(15), up: b(12), down: b(13), swap: b(0), raise: b(1) }; for (const k in m) { const key = i + k; if (m[k] && !edge[key]) C.input(G.players[i], k); edge[key] = m[k]; } }
// ---- vfx ----
function burst(b, cells, col) { for (const k of cells) { const r = Math.floor(k / 10), c = k % 10; st.emit(new T.Vector3(b.root.position.x + c - 2.5, b.root.position.y + r - .5 + b.p.scroll, 1), col, 3, .25, 30, .5); } }
function spell(from, to, level) { const a = boards[from], z = boards[to], F = FIGHTERS[from % 4]; st.spell(a.root.position.clone().add(a.ch.position), z.root.position.clone().add(new T.Vector3(0, 7, 1)), F.kind, level, F.col, () => { z.shake = 8 + level * 6; z.mood = 2; z.moodT = 30; camShake = level * 3; flash = level >= 3 ? .22 : 0; Sfx.hit(); }); }
function stepVfx() { st.step(); }
// ---- loop ----
function stepAll() { const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  G.players.forEach((p, i) => { if (i >= humans.length) { const k = C.aiAct(p, cfg.lv); if (k) C.input(p, k); } else readPad(pads, i); });
  const sentBefore = G.players.map(p => p.sent); C.step(G);
  G.players.forEach((p, i) => { const b = boards[i]; for (const ev of p.events) {
    if (ev.type === 'match') { b.mood = 1; b.moodT = 45; if (i === 0 || humans.length === 1) { ev.chain > 1 ? Sfx.chain(ev.chain) : Sfx.clear(ev.n); } if (ev.chain >= 3) { camShake = 4 + ev.chain * 2; flash = .22; b.shake = 14; } burst(b, ev.cells, PAL[Math.floor(Math.random() * 5)]); if (ev.chain > 1 || ev.n > 3) { const t = C.target(G, i); if (t >= 0) spell(i, t, Math.min(3, ev.chain > 1 ? ev.chain : 1)); label(b, ev.chain > 1 ? 'CHAIN x' + ev.chain : ev.n + ' COMBO', ev.chain >= 3); Sfx.spell(Math.min(3, ev.chain)); } }
    if (ev.type === 'garbageBreak') { b.shake = 6; Sfx.hit(); } if (ev.type === 'dead') Sfx.rocks(); } });
  if (G.over && !over) { over = { w: G.winner }; $('over').hidden = false; $('overt').textContent = G.winner < 0 ? 'DRAW' : (G.winner < humans.length ? 'PLAYER ' + (G.winner + 1) : 'RIVAL ' + (G.winner + 1)) + ' WINS'; $('pause').style.display = 'none'; $('raise').style.display = 'none'; (G.winner === 0 ? Sfx.win : Sfx.lose)(); } }
function label(b, txt, big) { const el = document.createElement('div'); el.className = 'pop' + (big ? ' big' : ''); el.textContent = txt; const v = b.root.localToWorld(new T.Vector3(0, 8, 1)).project(cam); el.style.left = (v.x * .5 + .5) * innerWidth + 'px'; el.style.top = (-v.y * .5 + .5) * innerHeight + 'px'; document.body.appendChild(el); setTimeout(() => el.remove(), 900); }
function frame(now) { requestAnimationFrame(frame); if (G) { if (!paused && !over) { acc += Math.min(100, now - (last || now)); while (acc >= 16.67) { acc -= 16.67; stepAll(); } } last = now; boards.forEach(sync); stepVfx(); layout(); if (camShake > 0) { cam.position.x += (Math.random() - .5) * camShake * .05; camShake -= .3; } $('flash').style.opacity = flash; flash = Math.max(0, flash - .03); } ren.render(scene, cam); }
async function openPhones() { try { if (!phones) { const { PhonePad } = await import(RELAY + '/phonepad-host.js'); phones = await PhonePad.start({ relay: RELAY, layout: 'pad', seats: 4, labels: { b0: 'Swap', b1: 'Raise' } }); } const q = $('qr'); q.style.display = 'block'; phones.drawQR(q, 5); cfg.hu = Math.max(cfg.hu, 2); build(); $('menu').firstChild.querySelector('canvas').style.display = 'block'; phones.drawQR($('qr'), 5); } catch (e) { alert('Phone pads are offline right now.'); } }
addEventListener('resize', () => G && layout()); build(); requestAnimationFrame(frame);
window.__pop = { start, cfg, get G() { return G; }, cellToScreen(row, col, bi = 0) { const b = boards[bi]; if (!b) return null; b.root.updateMatrixWorld(true); const v = b.root.localToWorld(new T.Vector3(col - 2.5, row - 1 + .5 + G.players[bi].scroll, 0)).project(cam); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; } };
