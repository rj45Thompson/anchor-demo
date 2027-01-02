// the DARK ALLEY and the GARAGE (lobby redo phase 3, RJ 12-30), drawn the way south.js draws the Camera Deck and the Puzzle Garden: flat floors, walls and decals only; the models are ours
// (arcade/decor/west: the spitfire of dday, shrunk with the repo's gltf-transform recipe; chars/new show-host and show-hostess). The machines are machines.js.
// Loaded when the walk goes west or south of the hall (hall.js loadWest), hidden again when far away. Everything is drawn to the edge of every view: ground and walls, no void.
import {ALLEY, GARAGE, WEST_MACHINES} from './west-map.js';
import {PLACED} from './places.js';
import {CHARS, CHAR0, loadChar} from './chars.js';
const M = (p) => new URL('../' + p, import.meta.url).href;

export async function dressWest({T, V, group, loadOnce, stand, high, canvas}) {
  const live = new T.Group(); live.name = 'west'; group.add(live);
  const paint = (w, h, draw, rep) => { const t = new T.CanvasTexture(canvas(w, h, draw)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = high ? 8 : 2; if (rep) t.repeat.set(...rep); return t; };
  const rep = (t, a, b) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(a, b); return c; };
  const lam = (o) => { const m = new T.MeshLambertMaterial({fog: false, side: T.DoubleSide, ...o}); if (o.map) { m.emissive = new T.Color(0xffffff); m.emissiveMap = o.map; m.emissiveIntensity = o.glow ?? 0.5; } return m; };
  const basic = (o) => new T.MeshBasicMaterial({transparent: true, depthWrite: false, fog: false, ...o});
  const off = (n) => ({polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n});
  const flat = (w, d, x, y, z, mat, ro = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = ro; live.add(m); return m; };
  const nwall = [];   // the alley's north wall and what hangs on it: hidden while the walker is north of it (the Retro Corner's camera stands south of that wall)
  const wall = (w, h, x, y, z, mat, ry = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; live.add(m); if (ry === 0 && z > 8.5 && z < 9.1 && x < -40) nwall.push(m); return m; };
  const FONT = '900 {n}px "Space Grotesk", system-ui, sans-serif';
  const glowT = (col, a = 0.8) => paint(256, 256, (c) => { const r = c.createRadialGradient(128, 128, 4, 128, 128, 126); r.addColorStop(0, col.replace('A', a)); r.addColorStop(1, col.replace('A', 0)); c.fillStyle = r; c.fillRect(0, 0, 256, 256); });

  /* ======== the Dark Alley ======== */
  const A = ALLEY, ax0 = A.w0x, ax1 = A.w1x, aH = 9.5;
  const asphalt = paint(512, 512, (c, w, h) => { c.fillStyle = '#1b1826'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = i % 3 ? '#221f2f' : '#14121d'; c.fillRect((i * 97) % w, (i * 53) % h, 3 + i % 5, 2 + i % 4); }
    c.strokeStyle = '#0e0c15'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo((i * 211) % w, 0); for (let y = 0; y < h; y += 40) c.lineTo(((i * 211) % w) + Math.sin(y * 0.1 + i) * 14, y); c.stroke(); }
    const puddle = (x, y, rx, ry, col) => { c.fillStyle = '#10182c'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); c.fillStyle = col; c.globalAlpha = 0.28; c.beginPath(); c.ellipse(x + 6, y, rx * 0.55, ry * 0.5, 0, 0, 7); c.fill(); c.globalAlpha = 1; };
    puddle(120, 150, 90, 34, '#38e8ff'); puddle(390, 330, 80, 30, '#ff4fb0'); puddle(200, 440, 70, 24, '#ffc24a'); puddle(450, 80, 44, 16, '#8f6bff');
    for (const [x, col] of [[60, '#38e8ff'], [170, '#ff4fb0'], [290, '#ffc24a'], [400, '#8f6bff'], [470, '#38e8ff']]) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, col + '00'); g.addColorStop(0.5, col + '33'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(x - 7, 0, 14, h); } });
  const groundM = lam({map: rep(asphalt, 26, 22), glow: 0.5});
  flat(100, 130, -90, -0.03, 45, groundM);   // x -140..-40: the street and everything west of the hall
  flat(10.4, 90, -34.4, -0.03, 67, lam({map: rep(asphalt, 2, 22), glow: 0.7}));   // south of the hall's west end, up to the sand
  const brick = paint(512, 512, (c, w, h) => { c.fillStyle = '#12101a'; c.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const k = (x * 7 + y * 13) % 5; c.fillStyle = ['#2b2840', '#312d49', '#262338', '#2f2b44', '#363150'][k]; c.fillRect(x * 64 + (y % 2) * 32 - 32, y * 32 + 2, 60, 28); }
    c.fillStyle = '#00000050'; c.fillRect(0, 0, w, 28); const g = c.createLinearGradient(0, h * 0.5, 0, h); g.addColorStop(0, '#00000000'); g.addColorStop(1, '#0a2a4a66'); c.fillStyle = g; c.fillRect(0, h * 0.5, w, h * 0.5); });   // wet at the foot
  const brickM = (a, b) => lam({map: rep(brick, a, b), glow: 0.55});
  const nz = A.wallZ, z1 = 38;
  wall(-47.5 - ax0, aH, (ax0 - 47.5) / 2, aH / 2, nz, brickM((-47.5 - ax0) / 7, aH / 7));   // north wall (the gap at x -47.5..-41.8 is the way in)
  wall(z1 - nz, aH, ax0, aH / 2, (nz + z1) / 2, brickM((z1 - nz) / 7, aH / 7), Math.PI / 2);   // west wall
  wall(z1 - nz, aH, ax1, aH / 2, (nz + z1) / 2, brickM((z1 - nz) / 7, aH / 7), -Math.PI / 2);   // east wall
  // the stage door: a dark door in a steel frame, lit from above; the marquee over it is the star
  const D = A.door, doorT = paint(256, 384, (c, w, h) => { c.fillStyle = '#0d0b12'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2f3c'; c.fillRect(10, 10, w - 20, h - 10); c.fillStyle = '#3a4152'; for (let i = 0; i < 6; i++) c.fillRect(24, 30 + i * 52, w - 48, 40);
    c.fillStyle = '#ffe9a8'; c.fillRect(w / 2 - 30, 52, 60, 70); c.fillStyle = '#12101a'; c.fillRect(w / 2 - 3, 52, 6, 70); c.fillStyle = '#e8503a'; c.fillRect(w / 2 - 54, 290, 108, 36); c.fillStyle = '#fff6e0'; c.font = FONT.replace('{n}', 22); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('STAGE DOOR', w / 2, 309, 100); });
  wall(D.w + 0.5, D.h + 0.3, D.x, (D.h + 0.3) / 2, nz + 0.05, new T.MeshBasicMaterial({color: 0x59607a, fog: false}));
  wall(D.w, D.h, D.x, D.h / 2, nz + 0.1, new T.MeshBasicMaterial({map: doorT, fog: false}));
  flat(7, 6, D.x, 0.02, nz + 3.2, basic({map: glowT('rgba(255,190,110,A)', 0.55), ...off(2)}), 2);   // the light of the door on the wet ground
  flat(7.6, 4.2, D.x, 0.021, nz + 7.5, basic({map: glowT('rgba(255,70,50,A)', 0.4), ...off(2)}), 2);   // the marquee's red in the puddles
  const MQ = A.marquee, mq = paint(1024, 270, () => {}); const mg = mq.image.getContext('2d');
  const drawMarquee = (t) => { mg.clearRect(0, 0, 1024, 270); const g = mg.createLinearGradient(0, 0, 0, 270); g.addColorStop(0, '#ff8a1c'); g.addColorStop(0.45, '#e8281a'); g.addColorStop(1, '#8a0e0a'); mg.fillStyle = '#1a0606'; mg.fillRect(0, 0, 1024, 270); mg.fillStyle = g; mg.fillRect(14, 14, 996, 242);
    for (let i = 0; i < 40; i++) { const x = 30 + i * 24.6, on = (i + Math.floor(t * 5)) % 3 !== 0; for (const y of [26, 244]) { mg.fillStyle = on ? '#fff3b0' : '#7a5a1a'; mg.beginPath(); mg.arc(x, y, 6, 0, 7); mg.fill(); } }
    mg.font = FONT.replace('{n}', 150); mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.lineWidth = 14; mg.strokeStyle = '#3a0505'; mg.strokeText('SMASHED TV', 512, 140, 940); mg.fillStyle = '#fff6e0'; mg.fillText('SMASHED TV', 512, 140, 940);
    mg.globalCompositeOperation = 'source-atop'; const f = mg.createLinearGradient(0, 100, 0, 200); f.addColorStop(0, '#fff6e000'); f.addColorStop(1, '#ffb02088'); mg.fillStyle = f; mg.fillRect(0, 100, 1024, 100); mg.globalCompositeOperation = 'source-over'; mq.needsUpdate = true; };
  drawMarquee(0); { const pm = flat(MQ.w * 1.1, MQ.h * 1.1 * 2.2, MQ.x, 0.024, nz + 4.6, basic({map: mq, opacity: 0.3, ...off(3)}), 3); pm.rotation.z = Math.PI; }   // a puddle in front of the door that mirrors the marquee
  wall(MQ.w, MQ.h, MQ.x, MQ.y, nz + 0.14, new T.MeshBasicMaterial({map: mq, fog: false, toneMapped: false}));
  // neon signs and the way back (east wall: ARCADE with an arrow towards the hall's gate), pipes' steam
  const sign = (txt, col, w, h, fs) => paint(512, Math.round(512 * h / w), (c, cw, ch) => { c.fillStyle = '#0a0812'; c.fillRect(0, 0, cw, ch); c.strokeStyle = col; c.lineWidth = 10; c.shadowColor = col; c.shadowBlur = 24; c.strokeRect(14, 14, cw - 28, ch - 28); c.fillStyle = col; c.font = FONT.replace('{n}', fs); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, cw / 2, ch / 2 + 4, cw - 60); });
  wall(5.2, 1.5, ax1 - 0.1, 5.4, 12.4, new T.MeshBasicMaterial({map: sign('ARCADE  \u2192', '#3ff0ff', 5.2, 1.5, 120), fog: false}), -Math.PI / 2);
  wall(4.2, 1.3, ax0 + 0.1, 5.0, 17.5, new T.MeshBasicMaterial({map: sign('OPEN LATE', '#ff56c0', 4.2, 1.3, 100), fog: false}), Math.PI / 2);
  wall(3.4, 1.1, ax0 + 0.1, 4.6, 24.5, new T.MeshBasicMaterial({map: sign('NOODLES', '#ffc24a', 3.4, 1.1, 100), fog: false}), Math.PI / 2);
  const fire = paint(256, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#0b0a12'; c.fillStyle = '#0b0a12'; c.lineWidth = 7; for (let k = 0; k < 3; k++) { const y = 70 + k * 150; c.fillRect(10, y, w - 20, 10); c.lineWidth = 4; c.beginPath(); c.moveTo(10, y); c.lineTo(10, y - 52); c.lineTo(w - 10, y - 52); c.lineTo(w - 10, y); c.stroke(); for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(10 + i * 32, y); c.lineTo(10 + i * 32, y - 52); c.stroke(); } c.lineWidth = 8; c.beginPath(); c.moveTo(w - 20, y + 10); c.lineTo(30, y + 140); c.stroke(); } });
  wall(6, 11, ax1 - 0.06, 5.4, 20.2, new T.MeshBasicMaterial({map: fire, transparent: true, fog: false}), -Math.PI / 2);   // a fire escape on the east wall
  const steamT = glowT('rgba(210,225,255,A)', 0.55), steam = [];
  for (const [x, z] of [[-67.6, 12.5], [-44.4, 22.5], [-67.6, 22], [-62, 9.6]]) { const s = new T.Sprite(new T.SpriteMaterial({map: steamT, transparent: true, depthWrite: false, opacity: 0.4, fog: false})); s.scale.set(2.6, 2.6, 1); s.position.set(x, 1.2, z); s.userData = {x, z, k: steam.length}; live.add(s); steam.push(s); }
  const pipeT = paint(128, 128, (c, w, h) => { c.fillStyle = '#2b3140'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a5368'; c.fillRect(0, 20, w, 14); c.fillStyle = '#10131c'; for (let i = 0; i < 6; i++) c.fillRect(i * 22, 20, 3, 14); });
  for (const [x, z, ry] of [[-69.9, 12.5, Math.PI / 2], [-41.1, 22.5, -Math.PI / 2], [-69.9, 22, Math.PI / 2]]) wall(1.4, 0.45, x, 0.5, z, lam({map: pipeT, glow: 0.5}), ry);   // a grate on the wall's foot where the steam comes from
  // a ring on the ground at every machine's standing spot (cyan: stand here)
  const ringT = paint(256, 256, (c) => { const r = c.createRadialGradient(128, 128, 6, 128, 128, 110); r.addColorStop(0, 'rgba(63,240,255,0.2)'); r.addColorStop(0.7, 'rgba(63,240,255,0.1)'); r.addColorStop(1, 'rgba(63,240,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 256, 256); });
  PLACED.filter((s) => s.lazy).forEach((s) => flat(2.4, 2.4, s.front.x, 0.05, s.front.z, basic({map: ringT, ...off(7)}), 5));
  // two of the show's people stand by the door (cast-1 SHOW PEOPLE: show-host, show-hostess)
  const jobs = [], walkers = [];
  // two of the show's people (cast-1 SHOW PEOPLE) walk to and fro beside the door, the lobby's own idle and run clips (chars.js loadChar)
  for (const [f, x0, x1, z, ph] of [['show-host', -62, -58.6, 10.9, 0], ['show-hostess', -55.4, -52, 10.9, 2.2]]) jobs.push(loadChar(V, CHAR0 + CHARS.findIndex((c) => c.id === f)).then((h) => { h.group.position.set(x0, 0, z); live.add(h.group); walkers.push({h, x0, x1, z, ph, x: x0, face: 0, wait: 0}); }));

  /* ======== the Garage ======== */
  const G = GARAGE, gx0 = G.w0x, gx1 = G.w1x, gz0 = G.wallZ, gz1 = 41, gH = 9.8;
  const slab = paint(512, 512, (c, w, h) => { c.fillStyle = '#6a7079'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? '#737982' : '#60666e'; c.fillRect((i * 89) % w, (i * 47) % h, 2 + i % 6, 2 + i % 3); } c.strokeStyle = '#3d4249'; c.lineWidth = 3; c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
  const gw = gx1 - gx0, gd = gz1 - gz0, gcx = (gx0 + gx1) / 2;
  flat(gw, gd, gcx, 0.015, (gz0 + gz1) / 2, lam({map: rep(slab, gw / 4, gd / 4), glow: 0.55}));
  // painted lines: yellow bay boxes in front of the machines' side, a white ring round the turntable, hatched keep-clear, arrows to the door
  const lines = paint(1024, 1024, (c, w, h) => { c.clearRect(0, 0, w, h); const k = w / gw; const X = (x) => (x - gx0) * k, Z = (z) => (z - gz0) * (h / gd);
    c.strokeStyle = '#f4c82a'; c.lineWidth = 9; c.strokeRect(X(gx0 + 0.5), Z(gz0 + 0.4), (gw - 1) * k, (gd - 0.9) * (h / gd));
    c.strokeStyle = '#fff6e0'; c.lineWidth = 8; c.beginPath(); c.arc(X(G.star.x), Z(G.star.z), (G.star.r + 0.7) * k, 0, 7); c.stroke();
    c.fillStyle = '#f4c82a'; for (let i = -5; i <= 5; i++) { c.save(); c.translate(X(G.star.x + i * 0.9), Z(gz0 + 1.5)); c.rotate(-0.7); c.fillRect(-4, -40, 8, 80); c.restore(); }
    c.fillStyle = '#fff6e0'; for (const dx of [-3.4, 3.4]) { c.save(); c.translate(X(G.star.x + dx), Z(gz1 - 3.5)); c.beginPath(); c.moveTo(0, -48); c.lineTo(34, 8); c.lineTo(12, 8); c.lineTo(12, 48); c.lineTo(-12, 48); c.lineTo(-12, 8); c.lineTo(-34, 8); c.closePath(); c.fill(); c.restore(); } });
  flat(gw, gd, gcx, 0.03, (gz0 + gz1) / 2, basic({map: lines, opacity: 0.95, ...off(3)}), 2);
  const concrete = paint(512, 256, (c, w, h) => { c.fillStyle = '#5d7388'; c.fillRect(0, 0, w, h); for (let i = 0; i < 64; i++) { c.fillStyle = i % 2 ? '#6f869b' : '#4c6074'; c.fillRect(i * 8, 0, 6, h - 90); } for (let i = 0; i < 18; i++) { c.fillStyle = '#7a4a2e55'; c.fillRect((i * 97) % w, (i * 41) % 120, 26, 40); }
    for (let y = 0; y < 3; y++) for (let x = 0; x < 9; x++) { c.fillStyle = ['#8a4a36', '#7c4030', '#94533c'][(x + y) % 3]; c.fillRect(x * 58 + (y % 2) * 29 - 29, h - 90 + y * 30, 56, 28); } c.fillStyle = '#f4c82a'; c.fillRect(0, h - 96, w, 7); c.fillStyle = '#00000040'; c.fillRect(0, h - 90, w, 3); });
  const peg = paint(512, 256, (c, w, h) => { c.fillStyle = '#5a4a38'; c.fillRect(0, 0, w, h); c.fillStyle = '#00000044'; for (let y = 10; y < h; y += 20) for (let x = 10; x < w; x += 20) c.fillRect(x, y, 3, 3);
    c.strokeStyle = '#f4efe2'; c.lineWidth = 6; c.lineCap = 'round'; const tool = (x, y, k) => { c.save(); c.translate(x, y); if (k === 0) { c.beginPath(); c.moveTo(-6, -40); c.lineTo(-6, 40); c.moveTo(6, -40); c.lineTo(6, 40); c.moveTo(-14, -48); c.lineTo(14, -48); c.stroke(); } else if (k === 1) { c.beginPath(); c.moveTo(0, -42); c.lineTo(0, 42); c.stroke(); c.strokeRect(-18, -50, 36, 20); } else { c.beginPath(); c.arc(0, -26, 16, 0, 7); c.moveTo(0, -10); c.lineTo(0, 44); c.stroke(); } c.restore(); };
    for (let i = 0; i < 9; i++) tool(30 + i * 54, 90 + (i % 2) * 14, i % 3); c.fillStyle = '#e8503a'; c.fillRect(0, h - 30, w, 12); });
  const gm = lam({map: rep(concrete, 1, 1), glow: 0.6}), wallG = (w, h, x, y, z, ry, mat) => wall(w, h, x, y, z, mat, ry);
  for (const [a, b] of [[gx0, G.door.x0], [G.door.x1, gx1]]) { const w = b - a; wallG(w, gH, (a + b) / 2, gH / 2, gz0, 0, lam({map: rep(concrete, w / 7, 1), glow: 0.6})); wallG(w - 0.8, 2.2, (a + b) / 2, 2.6, gz0 + 0.05, 0, lam({map: peg, glow: 0.6})); }   // north wall with the tool wall on it
  wallG(gz1 - gz0, gH, gx0, gH / 2, (gz0 + gz1) / 2, Math.PI / 2, lam({map: rep(concrete, (gz1 - gz0) / 7, 1), glow: 0.6}));
  wallG(gz1 - gz0, gH, gx1, gH / 2, (gz0 + gz1) / 2, -Math.PI / 2, lam({map: rep(concrete, (gz1 - gz0) / 7, 1), glow: 0.6}));
  // the roller door, open: the hall's glow behind it, a rolled-up shutter above, hazard posts either side
  const hall = paint(512, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a0f4a'); g.addColorStop(1, '#b02a8c'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#ff7ad0'; c.font = FONT.replace('{n}', 70); c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ff7ad0'; c.shadowBlur = 20; c.fillText('ARCADE', w / 2, h * 0.38); c.strokeStyle = '#3ff0ff'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, h * 0.72); c.lineTo(w, h * 0.72); c.stroke(); });
  const dw = G.door.x1 - G.door.x0, dx = (G.door.x0 + G.door.x1) / 2;
  wallG(dw, 5.2, dx, 2.6, gz0 - 0.5, 0, new T.MeshBasicMaterial({map: hall, fog: false}));
  const slats = paint(256, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#9aa3ad' : '#b5bdc6'; c.fillRect(0, i * 16, w, 14); c.fillStyle = '#4a515a'; c.fillRect(0, i * 16 + 14, w, 2); } });
  wallG(dw + 0.8, 1.8, dx, 6.1, gz0 + 0.12, 0, lam({map: slats, glow: 0.55}));
  const hazard = paint(64, 256, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#1c1c20' : '#f4c82a'; c.fillRect(0, i * 32, w, 32); } });
  for (const s of [-1, 1]) wallG(0.5, 5.2, dx + s * (dw / 2 + 0.25), 2.6, gz0 + 0.1, 0, lam({map: hazard, glow: 0.6}));
  flat(dw, 3.2, dx, 0.035, gz0 + 1.7, basic({map: glowT('rgba(255,122,208,A)', 0.55), ...off(3)}), 3);   // the hall's pink light on the floor
  flat(G.star.r * 2.5, G.star.r * 2.5, G.star.x, 0.04, G.star.z, basic({map: glowT('rgba(255,244,214,A)', 0.7), ...off(4)}), 3);
  const GN = paint(512, 160, (c, w, h) => { c.fillStyle = '#0c0d12'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f4c82a'; c.lineWidth = 9; c.shadowColor = '#f4c82a'; c.shadowBlur = 20; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#f4c82a'; c.font = FONT.replace('{n}', 100); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GARAGE', w / 2, h / 2 + 4, w - 60); });
  wallG(4.6, 1.44, dx, 8.1 > gH ? 6.6 : 8.1, gz0 + 0.14, 0, new T.MeshBasicMaterial({map: GN, fog: false}));
  const PLANE = {x: G.door.x1 + 4.2, z: G.star.z - 1.2};   // east of the roller door: hung in front of it, it crossed the ARCADE sign
  // the turntable: a flat disc and ring on the slab (decals), the car and the plane on it
  const discT = paint(512, 512, (c) => { c.clearRect(0, 0, 512, 512); c.fillStyle = '#20242c'; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); c.fillStyle = '#343a46'; c.beginPath(); c.arc(256, 256, 226, 0, 7); c.fill(); c.strokeStyle = '#f4c82a'; c.lineWidth = 8; c.setLineDash([26, 18]); c.beginPath(); c.arc(256, 256, 238, 0, 7); c.stroke(); c.setLineDash([]); c.strokeStyle = '#4a5160'; c.lineWidth = 3; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(256, 256); c.lineTo(256 + Math.cos(i * Math.PI / 6) * 226, 256 + Math.sin(i * Math.PI / 6) * 226); c.stroke(); } });
  const disc = flat(G.star.r * 2, G.star.r * 2, 0, 0.0, 0, lam({map: discT, glow: 0.65, transparent: true, ...off(5)}), 4); live.remove(disc);
  const table = new T.Group(); table.position.set(G.star.x, 0.07, G.star.z); live.add(table); disc.position.set(0, 0, 0); table.add(disc);
  jobs.push(loadOnce(M('dragrace/models/car-hotrod-turq.glb')).then((got) => { const o = stand(got.scene, 2.2, 0, 0.5, 0.35); table.add(o); }));
  jobs.push(loadOnce(M('arcade/decor/west/plane.glb')).then((got) => { const o = stand(got.scene, 1.7, PLANE.x, PLANE.z, -0.5); o.position.y = 3.9; o.rotation.z = 0.12; o.traverse((n) => { if (n.isMesh && n.material && n.material.map) { n.material = n.material.clone(); n.material.emissiveMap = n.material.map; n.material.emissive = new T.Color(0xffffff); n.material.emissiveIntensity = 0.55; } }); live.add(o); }));
  // the plane hangs on two cables from the roof; workshop lamps, drums, tyres and a chequered flag strip
  { const cab = new T.MeshBasicMaterial({color: 0x15171d, fog: false}); for (const dx of [-1.3, 1.3]) wall(0.05, 4.2, PLANE.x + dx, 6.6, PLANE.z - 0.2, cab); }
  const lampT = paint(256, 256, (c) => { c.clearRect(0, 0, 256, 256); const r = c.createRadialGradient(128, 70, 6, 128, 70, 120); r.addColorStop(0, 'rgba(255,238,170,0.9)'); r.addColorStop(1, 'rgba(255,238,170,0)'); c.fillStyle = r; c.fillRect(0, 0, 256, 256); c.fillStyle = '#2a2d36'; c.beginPath(); c.moveTo(70, 70); c.lineTo(186, 70); c.lineTo(160, 36); c.lineTo(96, 36); c.closePath(); c.fill(); c.fillStyle = '#fff1b0'; c.fillRect(78, 68, 100, 8); c.fillStyle = '#15171d'; c.fillRect(124, 0, 8, 38); });
  for (const lx of [G.cx - 8.6, G.cx + 8.6]) { wall(3.2, 3.2, lx, 5.2, gz0 + 0.2, basic({map: lampT, ...off(1)})); flat(5, 4, lx, 0.037, gz0 + 3.2, basic({map: glowT('rgba(255,238,170,A)', 0.28), ...off(3)}), 3); }
  const tyres = paint(256, 320, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const y = h - 36 - i * 54; c.fillStyle = '#101216'; c.beginPath(); c.ellipse(128, y, 104, 40, 0, 0, 7); c.fill(); c.fillStyle = '#242830'; c.fillRect(24, y - 10, 208, 50); c.fillStyle = '#101216'; c.beginPath(); c.ellipse(128, y + 40, 104, 30, 0, 0, 7); c.fill(); c.fillStyle = '#3a404c'; c.beginPath(); c.ellipse(128, y, 54, 18, 0, 0, 7); c.fill(); } });
  const drum = paint(160, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#2f7fb0'; c.fillRect(14, 20, w - 28, h - 40); c.fillStyle = '#4aa0d2'; c.fillRect(14, 20, 22, h - 40); c.fillStyle = '#1d5a80'; for (const y of [70, 130, 190]) c.fillRect(14, y, w - 28, 8); c.fillStyle = '#9aa8b4'; c.beginPath(); c.ellipse(80, 22, 66, 16, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(80, h - 20, 66, 16, 0, 0, 7); c.fillStyle = '#1d5a80'; c.fill(); });
  const OB = (m, w, h, x, z) => { wall(w, h, x, h / 2, z, new T.MeshBasicMaterial({map: m, transparent: true, fog: false, alphaTest: 0.05})); flat(w * 1.2, 0.5, x, 0.03, z - 0.05, basic({color: 0x000000, opacity: 0.3, ...off(2)}), 2); };
  OB(tyres, 1.5, 1.9, G.cx - 8.4, 33.4); OB(drum, 0.8, 1.25, G.cx - 10.1, 32.2); OB(drum, 0.8, 1.25, G.cx - 9.3, 31.4);
  const flag = paint(512, 32, (c, w, h) => { for (let i = 0; i < 64; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#f6f6f6' : '#15171d'; c.fillRect(i * 8, j * 8, 8, 8); } });
  for (const [a, b] of [[gx0, G.door.x0], [G.door.x1, gx1]]) wall(b - a, 0.5, (a + b) / 2, 4.15, gz0 + 0.06, new T.MeshBasicMaterial({map: rep(flag, (b - a) / 4, 1), fog: false}));
  await Promise.all(jobs.map((j) => j.catch((e) => console.error('west piece:', e))));
  let mqT = -1;
  return {
    live,
    setNear(on) { live.visible = on; },
    north(on) { for (const m of nwall) m.visible = on; },
    tick(t) {
      table.rotation.y = t * 0.35;
      const q = Math.floor(t * 5); if (q !== mqT) { mqT = q; drawMarquee(t); }
      steam.forEach((s) => { const k = ((t * 0.18 + s.userData.k * 0.27) % 1); s.position.y = 0.6 + k * 4.6; s.material.opacity = 0.38 * Math.sin(k * Math.PI); s.scale.setScalar(1.8 + k * 3); });
      const dt = Math.min(0.1, t - (this.t0 ?? t)); this.t0 = t;
      for (const w of walkers) {
        if (w.h.styled) {   // with a walk of their own: to the other end at the pace of their feet, then a while standing, facing the street
          const S = w.h.styled, end = w.goal === undefined ? (w.goal = Math.abs(w.x - w.x0) > Math.abs(w.x - w.x1) ? w.x0 : w.x1) : w.goal, d = end - w.x, step = S.pace * dt, face = Math.atan2(d, 0.0001);
          let turn = 0, go = false; if (w.wait > 0) w.wait -= dt; else { turn = face; const off = Math.abs(w.h.group.rotation.y - face); go = off < 0.5; if (go) { if (Math.abs(d) <= step) { w.x = end; w.goal = end === w.x0 ? w.x1 : w.x0; w.wait = 4 + ((w.n = (w.n || 0) + 1) * 2.3 + w.ph) % 5; go = false; turn = 0; } else w.x += Math.sign(d) * step; } }
          w.h.group.position.x = w.x; w.h.group.rotation.y += (turn - w.h.group.rotation.y) * Math.min(1, dt * 5); w.h.update(dt, t, go, S.pace); continue;
        }
        const u = (Math.sin(t * 0.22 + w.ph) + 1) / 2, nx = w.x0 + (w.x1 - w.x0) * u, vx = nx - w.x; w.x = nx; const run = Math.abs(vx) > 0.004; if (run) w.face = Math.atan2(vx, 0.0001); w.h.group.position.x = nx; w.h.group.rotation.y += ((run ? w.face : 0) - w.h.group.rotation.y) * Math.min(1, dt * 6); w.h.update(dt, t, run); }
    },
  };
}
