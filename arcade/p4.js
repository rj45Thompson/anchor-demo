// the LAB, the STAGE and the RETRO CORNER (lobby redo phase 4, RJ 12-30), drawn the way west.js draws the Dark Alley and the Garage: flat floors, walls, decals, light cones; the models are ours
// (minebot/models: the mining drone is the Lab's star; arcade/models: lab bench, flasks, tesla coil, pinball; arcade/decor: shelves, vending, couch; jukebox/models: the venue's drum kit and amps).
// Loaded when the walk goes there (hall.js loadP4), hidden again when far away. Everything is drawn to the edge of every view: ground and walls, no void.
import {LAB, STAGE, RETRO} from './p4-map.js';
const M = (p) => new URL('../' + p, import.meta.url).href;

export async function dressP4({T, V, group, loadOnce, stand, high, canvas}) {
  const live = new T.Group(); live.name = 'p4'; group.add(live);
  const paint = (w, h, draw, rep) => { const t = new T.CanvasTexture(canvas(w, h, draw)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = high ? 8 : 2; if (rep) t.repeat.set(...rep); return t; };
  const rep = (t, a, b) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(a, b); return c; };
  const lam = (o) => { const m = new T.MeshLambertMaterial({fog: false, side: T.DoubleSide, ...o}); if (o.map) { m.emissive = new T.Color(0xffffff); m.emissiveMap = o.map; m.emissiveIntensity = o.glow ?? 0.5; } return m; };
  const basic = (o) => new T.MeshBasicMaterial({transparent: true, depthWrite: false, fog: false, ...o});
  const off = (n) => ({polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n});
  const flat = (w, d, x, y, z, mat, ro = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = ro; live.add(m); return m; };
  const wall = (w, h, x, y, z, mat, ry = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; live.add(m); return m; };
  const FONT = '900 {n}px "Space Grotesk", system-ui, sans-serif';
  const glowT = (col, a = 0.8) => paint(256, 256, (c) => { const r = c.createRadialGradient(128, 128, 4, 128, 128, 126); r.addColorStop(0, col.replace('A', a)); r.addColorStop(1, col.replace('A', 0)); c.fillStyle = r; c.fillRect(0, 0, 256, 256); });
  const neon = (txt, col, w, h, fs, bg = '#0a0812') => paint(512, Math.round(512 * h / w), (c, cw, ch) => { c.fillStyle = bg; c.fillRect(0, 0, cw, ch); c.strokeStyle = col; c.lineWidth = 10; c.shadowColor = col; c.shadowBlur = 24; c.strokeRect(14, 14, cw - 28, ch - 28); c.fillStyle = col; c.font = FONT.replace('{n}', fs); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, cw / 2, ch / 2 + 4, cw - 60); });
  const sign = (txt, col, w, h, fs, x, y, z, ry, bg) => wall(w, h, x, y, z, new T.MeshBasicMaterial({map: neon(txt, col, w, h, fs, bg), fog: false}), ry);
  const ringT = paint(256, 256, (c) => { const r = c.createRadialGradient(128, 128, 6, 128, 128, 110); r.addColorStop(0, 'rgba(63,240,255,0.2)'); r.addColorStop(0.7, 'rgba(63,240,255,0.1)'); r.addColorStop(1, 'rgba(63,240,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 256, 256); });
  const jobs = [], lit = (o) => o.traverse((n) => { if (n.isMesh && n.material && n.material.map) { n.material = n.material.clone(); n.material.emissiveMap = n.material.map; n.material.emissive = new T.Color(0xffffff); n.material.emissiveIntensity = 0.5; } });
  const put = (url, h, x, y, z, yaw, into = live) => jobs.push(loadOnce(M(url)).then((got) => { const o = stand(got.scene, h, x, z, yaw); o.position.y = y; lit(o); into.add(o); return o; }));

  /* ======== THE LAB: white tile, teal and amber, glass tubes on the walls ======== */
  let traces = null;
  const L = LAB, lx0 = L.w0x, lx1 = L.w1x, lz0 = L.wallZ, lz1 = 46, lH = 9, lw = lx1 - lx0, lcx = (lx0 + lx1) / 2;
  const tile = paint(256, 256, (c, w, h) => { c.fillStyle = '#f1e2c4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#e2bd7e' : '#f7ecd2'; c.fillRect(i * 128, j * 128, 128, 128); } c.strokeStyle = '#b08a4a'; c.lineWidth = 3; c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(128, 0); c.lineTo(128, h); c.moveTo(0, 128); c.lineTo(w, 128); c.stroke(); });
  flat(lw + 1.6, lz1 - lz0, lcx, 0.015, (lz0 + lz1) / 2, lam({map: rep(tile, (lw + 1.6) / 2, (lz1 - lz0) / 2), glow: 0.75}));
  const labWall = paint(512, 512, (c, w, h) => { c.fillStyle = '#f0dcb4'; c.fillRect(0, 0, w, h); c.fillStyle = '#c4682a'; c.fillRect(0, h - 150, w, 150); c.fillStyle = '#e8a860'; for (let x = 0; x < w; x += 64) c.fillRect(x + 2, h - 148, 60, 70); c.fillStyle = '#f2a33a'; c.fillRect(0, h - 156, w, 8);
    c.strokeStyle = '#d4b078'; c.lineWidth = 2; for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h - 156); c.stroke(); } for (let y = 0; y < h - 156; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  const lwM = (len) => lam({map: rep(labWall, len / 8, lH / 8), glow: 0.8});
  for (const [a, b] of [[lx0, L.door.x0], [L.door.x1, lx1]]) wall(b - a, lH, (a + b) / 2, lH / 2, lz0, lwM(b - a));
  wall(lz1 - lz0, lH, lx0, lH / 2, (lz0 + lz1) / 2, lwM(lz1 - lz0), Math.PI / 2); wall(lz1 - lz0, lH, lx1, lH / 2, (lz0 + lz1) / 2, lwM(lz1 - lz0), -Math.PI / 2);
  // glass tubes on the walls: tall panels of coloured liquid with bubbles, painted (decals); big ones either side of the door, a row along both side walls
  const tubes = (n, w, h) => paint(256 * n, 512, (c, cw, ch) => { c.fillStyle = '#1b3a44'; c.fillRect(0, 0, cw, ch); for (let i = 0; i < n; i++) { const x = i * 256 + 128, col = ['#3ff0b0', '#ff5fb0', '#ffc24a', '#5fa8ff', '#b07aff'][(i * 2 + n) % 5];
      c.fillStyle = '#0d2128'; c.fillRect(x - 56, 30, 112, 452); c.fillStyle = col + 'cc'; c.fillRect(x - 46, 150 + (i % 3) * 30, 92, 322 - (i % 3) * 30); c.fillStyle = '#ffffff55'; c.fillRect(x - 40, 40, 14, 430);
      c.fillStyle = '#ffffffaa'; for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(x - 28 + (k * 37) % 56, 170 + ((k * 61 + i * 40) % 290), 4 + k % 3 * 2, 0, 7); c.fill(); } c.fillStyle = '#9fb7bd'; c.fillRect(x - 62, 22, 124, 16); c.fillRect(x - 62, 474, 124, 16); } });
  wall(5.6, 4.4, L.door.x0 - 3.4, 4.0, lz0 + 0.08, new T.MeshBasicMaterial({map: tubes(3), fog: false})); wall(5.6, 4.4, L.door.x1 + 3.4, 4.0, lz0 + 0.08, new T.MeshBasicMaterial({map: tubes(3), fog: false}));
  for (const [x, ry] of [[lx0 + 0.1, Math.PI / 2], [lx1 - 0.1, -Math.PI / 2]]) for (const z of [28.5, 35.5]) wall(5, 3.4, x, 3.6, z, new T.MeshBasicMaterial({map: tubes(2), fog: false}), ry);
  { const cw = paint(768, 640, (c, w, h) => { c.fillStyle = '#2a1a10'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a2c18'; c.fillRect(10, 10, w - 20, h - 10);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 40 + i * 232, y = 40 + j * 200; c.fillStyle = '#0c1418'; c.fillRect(x, y, 212, 170); const g = c.createLinearGradient(x, y, x + 212, y + 170); g.addColorStop(0, ['#3fe8c8', '#ffb02e', '#ff7a5a'][(i + j) % 3]); g.addColorStop(1, '#10303a'); c.fillStyle = g; c.fillRect(x + 8, y + 8, 196, 154); c.fillStyle = '#06151a'; c.fillRect(x + 8, y + 8, 196, 154); c.strokeStyle = ['#3fe8c8', '#ffb02e', '#ff7a5a'][(i + j) % 3] + '38'; c.lineWidth = 1.5; c.beginPath(); for (let k = 1; k < 7; k++) { c.moveTo(x + 8 + k * 28, y + 8); c.lineTo(x + 8 + k * 28, y + 162); } for (let k = 1; k < 6; k++) { c.moveTo(x + 8, y + 8 + k * 25.67); c.lineTo(x + 204, y + 8 + k * 25.67); } c.stroke(); }
      c.fillStyle = '#ffb02e'; for (let k = 0; k < 14; k++) c.fillRect(40 + k * 50, 460, 36, 14); c.fillStyle = '#0c1418'; c.fillRect(w / 2 - 70, 500, 140, 140); c.fillStyle = '#ffd9a0'; c.fillRect(w / 2 - 60, 510, 120, 130); });
    wall(L.door.x1 - L.door.x0 + 0.2, 5.4, (L.door.x0 + L.door.x1) / 2, 2.7, lz0 + 0.06, new T.MeshBasicMaterial({map: cw, fog: false}));   // a control wall of screens in the doorway (the walk goes through it): never the hall's empty night behind
    // the traces: one strip that repeats sideways, six pieces of it in one mesh, so one draw call moves them all
    const wave = paint(512, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.lineJoin = 'round'; for (const [wd, col] of [[16, 'rgba(140,255,230,0.14)'], [8, 'rgba(140,255,230,0.32)'], [3, '#eafffa']]) { c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); for (let x = -8; x <= w + 8; x += 4) { const a = x / w * Math.PI * 2; c.lineTo(x, h / 2 + Math.sin(a * 2) * 46 + Math.sin(a * 5 + 1) * 17); } c.stroke(); } });
    wave.wrapS = T.RepeatWrapping; const pw = L.door.x1 - L.door.x0 + 0.2, pos = [], uv = [], at = (px, py) => [(px / 768 - 0.5) * pw, (0.5 - py / 640) * 5.4];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 48 + i * 232, y = 48 + j * 200, [ax, ay] = at(x, y), [bx, by] = at(x + 196, y + 154), u = i * 0.31 + j * 0.57;
      for (const [vx, vy, s, t] of [[ax, by, 0, 0], [bx, by, 1, 0], [bx, ay, 1, 1], [ax, by, 0, 0], [bx, ay, 1, 1], [ax, ay, 0, 1]]) { pos.push(vx, vy, 0); uv.push(u + s * 0.75, t); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({map: wave, transparent: true, depthWrite: false, fog: false})); m.position.set((L.door.x0 + L.door.x1) / 2, 2.7, lz0 + 0.075); live.add(m); traces = wave; }
  sign('THE LAB', '#ffb02e', 4.4, 1.3, 120, (L.door.x0 + L.door.x1) / 2, 6.3, lz0 + 0.12, 0, '#10242a');
  sign('MAD SCIENTISTS WELCOME', '#3fe8c8', 6.4, 0.9, 64, lcx + 7.6, 7.2, lz0 + 0.12, 0, '#10242a');
  const doorW = L.door.x1 - L.door.x0; flat(doorW + 1, 3.2, (L.door.x0 + L.door.x1) / 2, 0.03, lz0 + 1.6, basic({map: glowT('rgba(255,255,255,A)', 0.5), ...off(3)}), 3);
  // the star: the big Minebot drone on a round pad, a ring of light on the floor
  const S = L.star; flat(S.r * 2.3, S.r * 2.3, S.x, 0.035, S.z, basic({map: glowT('rgba(255,190,80,A)', 0.7), ...off(4)}), 3);
  const padT = paint(512, 512, (c) => { c.clearRect(0, 0, 512, 512); c.fillStyle = '#2a3a40'; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); c.fillStyle = '#e8f1f3'; c.beginPath(); c.arc(256, 256, 226, 0, 7); c.fill(); c.strokeStyle = '#f2a33a'; c.lineWidth = 12; c.setLineDash([30, 20]); c.beginPath(); c.arc(256, 256, 206, 0, 7); c.stroke(); c.setLineDash([]); c.strokeStyle = '#2aa9b0'; c.lineWidth = 6; c.beginPath(); c.arc(256, 256, 150, 0, 7); c.stroke(); });
  flat(S.r * 2, S.r * 2, S.x, 0.045, S.z, lam({map: padT, transparent: true, glow: 0.8, ...off(5)}), 4);
  const drone = new T.Group(); drone.position.set(S.x, 4.7, S.z); live.add(drone);
  flat(S.r * 2.6, S.r * 2.6, S.x, 0.05, S.z + 0.6, basic({map: glowT('rgba(255,170,60,A)', 0.9), blending: T.AdditiveBlending, ...off(6)}), 5);
  { const lt = new T.Mesh(new T.PlaneGeometry(2.4, 2.7), new T.MeshBasicMaterial({map: glowT('rgba(255,200,120,A)', 0.8), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide})); lt.position.set(S.x, 1.4, S.z + 0.6); live.add(lt); }
  jobs.push(loadOnce(M('minebot/models/mining-drone-you.glb')).then((got) => { const o = stand(got.scene, 2.0, 0, 0, 0.3); lit(o); drone.add(o); }));
  const bench = (x, z, yaw) => { put('arcade/models/low/lab-bench.glb', 1.5, x, 0, z, yaw); put('arcade/models/low/flask-set.glb', 0.8, x, 1.08, z, yaw); };
  bench(lx0 + 2.4, 24.2, 0.3); bench(lx1 - 2.4, 24.2, -0.3);
  put('arcade/models/low/tesla-coil.glb', 3.0, S.x - 4.9, 0, S.z + 1.0, 0.5); put('arcade/models/low/tesla-coil.glb', 3.0, S.x + 4.9, 0, S.z + 1.0, -0.5);
  PLACEDRINGS(L.machines);

  /* ======== THE STAGE: dark wood, black curtains, a deck with drums and amps, beams of light ======== */
  const G = STAGE, gx0 = G.w0x, gx1 = G.w1x, gz0 = G.wallZ, gz1 = 48, gzW = 44, gH = 9.4, gw = gx1 - gx0, gcx = (gx0 + gx1) / 2, D = G.deck;
  const planks = paint(512, 512, (c, w, h) => { c.fillStyle = '#3a2418'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = ['#4a2e1e', '#53341f', '#42281a', '#5a3822'][i % 4]; c.fillRect(0, i * 64 + 2, w, 60); c.fillStyle = '#20120a'; c.fillRect((i * 173) % w, i * 64, 3, 64); } });
  flat(gw + 1.6, gz1 - gz0, gcx, 0.015, (gz0 + gz1) / 2, lam({map: rep(planks, gw / 4, (gz1 - gz0) / 4), glow: 0.55}));
  const curtain = paint(512, 512, (c, w, h) => { for (let i = 0; i < 16; i++) { const g = c.createLinearGradient(i * 32, 0, i * 32 + 32, 0); g.addColorStop(0, '#2a0838'); g.addColorStop(0.5, '#7a1f6a'); g.addColorStop(1, '#2a0838'); c.fillStyle = g; c.fillRect(i * 32, 0, 32, h); } const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#00000000'); v.addColorStop(1, '#00000066'); c.fillStyle = v; c.fillRect(0, 0, w, h); });
  const cuM = (len) => lam({map: rep(curtain, len / 4, gH / 8), glow: 0.7});
  for (const [a, b] of [[gx0, G.door.x0], [G.door.x1, gx1]]) wall(b - a, gH, (a + b) / 2, gH / 2, gz0, cuM(b - a));
  wall(gzW - gz0, gH, gx0, gH / 2, (gz0 + gzW) / 2, cuM(gzW - gz0), Math.PI / 2); wall(gzW - gz0, gH, gx1, gH / 2, (gz0 + gzW) / 2, cuM(gzW - gz0), -Math.PI / 2);
  wall(G.door.x1 - G.door.x0 + 0.2, gH, (G.door.x0 + G.door.x1) / 2, gH / 2, gz0 + 0.05, cuM(3.4));   // the doorway is curtain too: nothing of the hall or the beach shows behind the stage
  sign('STAGE', '#ff56c0', 3.6, 1.2, 110, (G.door.x0 + G.door.x1) / 2, 5.8, gz0 + 0.12, 0, '#10061a'); sign('LIVE TONIGHT', '#3ff0ff', 5, 0.9, 64, 34.4, 7.4, gz0 + 0.12, 0, '#10061a');
  // a string of lights along the dark left wall (RJ 12-30): one painted plane, three swags of warm bulbs
  { const L = gzW - gz0 - 3, lights = paint(1024, 128, (c, w, h) => { const colors = ['#ffd27a', '#ff8fc0', '#7ae8ff', '#ffe9a8']; for (let sw = 0; sw < 3; sw++) { const x0 = sw * w / 3, x1 = x0 + w / 3; c.strokeStyle = '#1a1020'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, x = x0 + (x1 - x0) * t, y = 30 + Math.sin(t * Math.PI) * 60; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      for (let i = 1; i < 11; i++) { const t = i / 11, x = x0 + (x1 - x0) * t, y = 34 + Math.sin(t * Math.PI) * 60 , col = colors[(i + sw) % 4], g = c.createRadialGradient(x, y, 1, x, y, 20); g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 20, 0, 6.3); c.fill(); } } });
    wall(L, L / 8, gx0 + 0.06, 6.2, (gz0 + gzW) / 2 + 0.2, basic({map: lights, blending: T.AdditiveBlending, ...off(2)}), Math.PI / 2); }
  // the deck: a raised wooden platform (flat top, three flat faces), the drum kit and the amps on it
  const dh = 0.5, dw = D.x1 - D.x0, dd = D.z1 - D.z0, dcx = (D.x0 + D.x1) / 2, dcz = (D.z0 + D.z1) / 2;
  const deckM = lam({map: rep(planks, dw / 3, dd / 3), glow: 0.9}), faceM = lam({color: 0x2a1a12, glow: 0.4});
  flat(dw, dd, dcx, dh, dcz, deckM, 1); wall(dw, dh, dcx, dh / 2, D.z1, faceM); wall(dd, dh, D.x0, dh / 2, dcz, faceM, Math.PI / 2); wall(dd, dh, D.x1, dh / 2, dcz, faceM, Math.PI / 2);
  put('arcade/decor/p4/drumkit.glb', 2.1, dcx, dh, D.z0 + 1.9, 0.0); put('jukebox/models/venue_amp.glb', 1.7, D.x0 + 0.9, dh, D.z0 + 0.9, 0.3); put('jukebox/models/venue_amp.glb', 1.7, D.x1 - 0.9, dh, D.z0 + 0.9, -0.3);
  // beams of light: tall additive cones from the roof onto the deck, and the floor's pools of colour
  const beamT = paint(128, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(w / 2 - 6, 0); c.lineTo(w / 2 + 6, 0); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill(); });
  const beams = [];
  [[0xff56c0, D.x0 + 1.4], [0x3ff0ff, dcx], [0xffc24a, D.x1 - 1.4]].forEach(([col, x], i) => { const b = new T.Mesh(new T.PlaneGeometry(2.6, 8.6), new T.MeshBasicMaterial({map: beamT, color: col, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide})); b.position.set(x + (i - 1) * 0.5, 4.5, dcz - 0.4); b.rotation.z = (i - 1) * 0.12; live.add(b); beams.push(b);
    flat(4.2, 3.4, x, dh + 0.03, dcz, basic({map: glowT('rgba(255,255,255,A)', 0.7), color: col, blending: T.AdditiveBlending, ...off(3)}), 4); });
  // the crowd: ONE flat picture of people with their hands up, on the floor between the two machines
  const crowd = paint(1024, 320, (c, w, h) => { c.clearRect(0, 0, w, h); for (let k = 0; k < 2; k++) for (let i = 0; i < 17; i++) { const x = 30 + i * 60 + (k ? 30 : 0) + ((i * 37) % 17), y = 150 + k * 60 + (i * 53) % 20, hue = (i * 47 + k * 90) % 360; c.fillStyle = `hsl(${hue},35%,${k ? 14 : 20}%)`; c.beginPath(); c.arc(x, y, 30, 0, 7); c.fill(); c.fillRect(x - 36, y + 24, 72, h);
      c.strokeStyle = c.fillStyle; c.lineWidth = 12; c.lineCap = 'round'; for (const s of [-1, 1]) { if ((i + k) % 3 === 0 && s > 0) continue; c.beginPath(); c.moveTo(x + s * 26, y + 40); c.lineTo(x + s * 50, y - 30 - ((i * 19 + k * 7) % 30)); c.stroke(); } } });
  wall(8.4, 2.6, 33.3, 1.3, 34.2, new T.MeshBasicMaterial({map: crowd, transparent: true, alphaTest: 0.05, fog: false}));
  flat(8.4, 1.0, 33.3, 0.03, 34.15, basic({color: 0x000000, opacity: 0.35, ...off(2)}), 2);
  flat(doorW + 1, 3, (G.door.x0 + G.door.x1) / 2, 0.03, gz0 + 1.6, basic({map: glowT('rgba(255,122,208,A)', 0.5), ...off(3)}), 3);
  { const sp = (a, b, t1, t2) => paint(256, 384, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff6e0'; c.font = FONT.replace('{n}', 44); c.textAlign = 'center'; c.fillText(t1, w / 2, 90, w - 30); c.font = FONT.replace('{n}', 30); c.fillText(t2, w / 2, 340, w - 30); c.strokeStyle = '#fff6e0'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20); });
    for (const [x, ry, z, a, b, t1, t2] of [[gx1 - 0.12, -Math.PI / 2, 36.5, '#ff56c0', '#3a0a4a', 'JUKE BOX', 'LEGEND'], [gx1 - 0.12, -Math.PI / 2, 41, '#3ff0ff', '#0a2a5a', 'CHORD', 'TRAINER']]) wall(1.7, 2.55, x, 3.2, z, new T.MeshBasicMaterial({map: sp(a, b, t1, t2), fog: false}), ry); }
  PLACEDRINGS(G.machines);

  /* ======== THE RETRO CORNER: warm wood panelling, carpet, an old TV, the old classics ======== */
  const R = RETRO, rx0 = -74.6, rx1 = -38.4, rz0 = -8.2, rz1 = 8.45;
  const carpet = paint(512, 512, (c, w, h) => { c.fillStyle = '#5a1f2b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#6e2735' : '#4a1822'; c.fillRect(i * 64, j * 64, 64, 64); c.strokeStyle = '#d9a23a'; c.lineWidth = 3; c.beginPath(); c.moveTo(i * 64 + 32, j * 64 + 12); c.lineTo(i * 64 + 52, j * 64 + 32); c.lineTo(i * 64 + 32, j * 64 + 52); c.lineTo(i * 64 + 12, j * 64 + 32); c.closePath(); c.stroke(); } });
  flat(rx1 - rx0, rz1 - rz0, (rx0 + rx1) / 2, 0.015, (rz0 + rz1) / 2, lam({map: rep(carpet, (rx1 - rx0) / 4, (rz1 - rz0) / 4), glow: 0.6}));
  const wood = paint(512, 512, (c, w, h) => { c.fillStyle = '#6b4226'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = ['#7a4c2c', '#6b4226', '#82532f', '#5f3a21'][i % 4]; c.fillRect(i * 64 + 2, 0, 60, h); c.fillStyle = '#3a2112'; c.fillRect(i * 64, 0, 3, h); } c.fillStyle = '#3a2112'; c.fillRect(0, h * 0.62, w, 10); c.fillRect(0, h - 70, w, 70); c.fillStyle = '#c9923a'; c.fillRect(0, h * 0.62 - 6, w, 4); });
  const wdM = (len) => lam({map: rep(wood, len / 5, 9 / 5), glow: 0.75});
  wall(rx1 - rx0, 9, (rx0 + rx1) / 2, 4.5, rz0, wdM(rx1 - rx0)); wall(rz1 - rz0, 9, rx0, 4.5, (rz0 + rz1) / 2, wdM(rz1 - rz0), Math.PI / 2);
  sign('RETRO CORNER', '#ffb02e', 6.2, 1.5, 110, -60, 6.6, rz0 + 0.12, 0, '#1c0e06'); sign('INSERT COIN', '#ff5a3a', 3.6, 0.9, 80, -68.5, 5.4, rz0 + 0.12, 0, '#1c0e06'); sign('HIGH SCORES', '#3fe8c8', 3.6, 0.9, 70, -51.5, 5.4, rz0 + 0.12, 0, '#1c0e06');
  // an old TV on the west wall (a painted picture: a set with a wooden case, a round screen, a dial), with its blue glow on the carpet
  const tv = paint(512, 448, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#4a2c18'; c.fillRect(20, 20, w - 40, h - 70); c.fillStyle = '#6a4024'; c.fillRect(30, 30, w - 60, h - 90); c.fillStyle = '#10151c'; c.beginPath(); c.roundRect(48, 50, 300, h - 130, 40); c.fill();
    const g = c.createLinearGradient(60, 60, 340, h - 90); g.addColorStop(0, '#6fd0ff'); g.addColorStop(1, '#1b4f8c'); c.fillStyle = g; c.beginPath(); c.roundRect(60, 62, 276, h - 154, 34); c.fill(); c.fillStyle = '#ffffff33'; c.fillRect(70, 80, 250, 10); c.fillStyle = '#e8c44a'; c.fillRect(100, 150, 60, 90); c.fillStyle = '#e8503a'; c.fillRect(170, 190, 60, 50); c.fillStyle = '#3fe8c8'; c.fillRect(240, 130, 60, 110);
    c.fillStyle = '#2a170b'; c.beginPath(); c.arc(420, 130, 32, 0, 7); c.arc(420, 230, 32, 0, 7); c.fill(); c.fillStyle = '#c9923a'; c.fillRect(414, 110, 12, 24); c.fillRect(414, 210, 12, 24); c.fillStyle = '#2a170b'; c.fillRect(70, h - 50, 20, 30); c.fillRect(w - 90, h - 50, 20, 30); });
  wall(2.9, 2.5, rx0 + 0.15, 1.35, -1.4, new T.MeshBasicMaterial({map: tv, transparent: true, fog: false}), Math.PI / 2); flat(4.4, 4.4, rx0 + 2.2, 0.03, -1.4, basic({map: glowT('rgba(110,190,255,A)', 0.5), ...off(3)}), 3);
  // framed posters (our own: no real titles) on the north wall
  const poster = (a, b, t1, t2) => paint(256, 384, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff6e0'; c.font = FONT.replace('{n}', 44); c.textAlign = 'center'; c.fillText(t1, w / 2, 70, w - 30); c.font = FONT.replace('{n}', 30); c.fillText(t2, w / 2, h - 40, w - 30); c.fillStyle = '#00000055'; c.beginPath(); c.arc(w / 2, h / 2, 62, 0, 7); c.fill(); c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(w / 2 - 20, h / 2 - 34); c.lineTo(w / 2 + 40, h / 2); c.lineTo(w / 2 - 20, h / 2 + 34); c.fill(); c.strokeStyle = '#3a2112'; c.lineWidth = 14; c.strokeRect(0, 0, w, h); });
  [[-71.4, '#ff8a1c', '#8a0e0a', 'ROBOT', 'FIGHT'], [-48.6, '#3fc0ff', '#10306a', 'SPACE', 'ACE']].forEach(([x, a, b, t1, t2]) => wall(1.7, 2.55, x, 3.0, rz0 + 0.1, new T.MeshBasicMaterial({map: poster(a, b, t1, t2), fog: false})));
  put('arcade/models/low/pinball.glb', 2.7, R.star.x, 0, R.star.z, Math.PI * 0.75);
  flat(6, 5, -52.5, 0.034, 3.4, basic({map: glowT('rgba(255,150,70,A)', 0.5), ...off(4)}), 3); { const lamp = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({map: glowT('rgba(255,210,140,A)', 0.8), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide})); lamp.position.set(-52.5, 6.4, rz0 + 0.4); live.add(lamp); lamp.scale.set(2, 2, 1); }
  put('arcade/decor/low/classics-shelf.glb', 2.7, -72.9, 0, 3.6, Math.PI / 2); put('arcade/decor/low/vending-duo.glb', 2.3, -72.9, 0, 6.0, Math.PI / 2); put('arcade/decor/low/lounge-couch-set.glb', 1.5, -43.6, 0, -6.0, -0.3);
  flat(5, 5, R.star.x, 0.035, R.star.z, basic({map: glowT('rgba(255,200,120,A)', 0.55), ...off(4)}), 3);
  PLACEDRINGS(R.machines);

  function PLACEDRINGS(list) { import('./places.js').then(({PLACED}) => PLACED.filter((s) => s.lazy && list.some((q) => q.id === s.cab.id)).forEach((s) => flat(2.4, 2.4, s.front.x, 0.05, s.front.z, basic({map: ringT, ...off(7)}), 5))); }
  await Promise.all(jobs.map((j) => j.catch((e) => console.error('p4 piece:', e))));
  return {
    live, setNear(on) { live.visible = on; },
    tick(t) { if (traces) traces.offset.x = (t * 0.06) % 1; drone.rotation.y = t * 0.4; drone.position.y = 4.7 + Math.sin(t * 1.2) * 0.12; beams.forEach((b, i) => { b.material.opacity = 0.38 + 0.14 * Math.sin(t * 1.3 + i * 2.1); b.rotation.z = (i - 1) * 0.12 + Math.sin(t * 0.7 + i) * 0.05; }); },
  };
}
