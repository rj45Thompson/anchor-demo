// The rink of Chunky Puck: ice with pixel lines and scratches, boards with our own silly adverts, glass, goals, stands full of block people, the resurfacer.
// It gets THREE from the caller and draws nothing by itself. +x is the right end, +z is the side nearest to a sideways screen.
import { Vox } from '../kit/voxel.js';
import { RINK, SPOTS } from './rules.js';
import { toGeometry } from './people.js';
const PX = 20, rnd = (() => { let s = 77; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pixelTex = (THREE, c) => { const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; };

function ring(g, cx, cy, r, w, col, a0 = 0, a1 = 7) { g.fillStyle = col; for (let y = -r - w; y <= r + w; y += 2) for (let x = -r - w; x <= r + w; x += 2) { const d = Math.hypot(x, y); if (d >= r - w / 2 && d <= r + w / 2) { let a = Math.atan2(y, x); if (a < 0) a += 6.2832; if (a >= a0 && a <= a1) g.fillRect(Math.round((cx + x) / 2) * 2, Math.round((cy + y) / 2) * 2, 2, 2); } } }
function disc(g, cx, cy, r, col, test = () => true) { g.fillStyle = col; for (let y = -r; y <= r; y += 2) for (let x = -r; x <= r; x += 2) if (Math.hypot(x, y) <= r && test(x, y)) g.fillRect(Math.round((cx + x) / 2) * 2, Math.round((cy + y) / 2) * 2, 2, 2); }
function paintIce() {
  const W = RINK.L * 2 * PX, H = RINK.W * 2 * PX, c = canvas(W, H), g = c.getContext('2d'), X = (x) => (x + RINK.L) * PX, Z = (z) => (z + RINK.W) * PX, red = '#d8323c', blue = '#2f63d6';
  g.fillStyle = '#e6f4fb'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? '#dceef8' : '#f1fafe'; g.fillRect(Math.floor(rnd() * W / 4) * 4, Math.floor(rnd() * H / 4) * 4, 4 + Math.floor(rnd() * 4) * 4, 4); }
  for (const s of [-1, 1]) { g.fillStyle = '#cfe6f6'; for (let x = 0; x < W; x += 4) for (let y = 0; y < H; y += 4) if (((x + y) / 4) % 4 === 0 && (x / PX - RINK.L) * s > RINK.zone) g.fillRect(x, y, 4, 4); }
  // the middle: a grinning puck, our own mark
  disc(g, X(0), Z(0), 46, '#ffd34a'); disc(g, X(0), Z(0), 40, '#24223a'); disc(g, X(0) - 14, Z(0) - 10, 9, '#fff'); disc(g, X(0) + 14, Z(0) - 10, 9, '#fff'); g.fillStyle = '#24223a'; g.fillRect(X(0) - 14, Z(0) - 12, 6, 8); g.fillRect(X(0) + 14, Z(0) - 12, 6, 8); g.fillStyle = '#fff'; g.fillRect(X(0) - 20, Z(0) + 10, 40, 10); g.fillStyle = '#24223a'; for (const k of [-12, -2, 8]) g.fillRect(X(0) + k, Z(0) + 10, 2, 10);
  g.fillStyle = red; g.fillRect(X(0) - 5, 0, 10, H); g.fillStyle = '#fff'; for (let y = 6; y < H; y += 24) g.fillRect(X(0) - 1, y, 2, 10); disc(g, X(0), Z(0), 6, blue);
  for (const s of [-1, 1]) { g.fillStyle = blue; g.fillRect(X(s * RINK.zone) - 7, 0, 14, H); g.fillStyle = red; g.fillRect(X(s * RINK.goalX) - 2, 0, 4, H); disc(g, X(s * RINK.goalX), Z(0), 52, '#8fd0f5', (x) => x * s <= 0); if (s > 0) ring(g, X(RINK.goalX), Z(0), 52, 5, red, Math.PI / 2, Math.PI * 1.5); else { ring(g, X(-RINK.goalX), Z(0), 52, 5, red, 0, Math.PI / 2); ring(g, X(-RINK.goalX), Z(0), 52, 5, red, Math.PI * 1.5, 7); } }
  ring(g, X(0), Z(0), 62, 6, blue);
  SPOTS.slice(1).forEach(([x, z]) => { ring(g, X(x), Z(z), 58, 5, red); disc(g, X(x), Z(z), 9, red); g.fillStyle = red; for (const a of [-1, 1]) for (const b of [-1, 1]) { g.fillRect(X(x) + a * 20 - 7, Z(z) + b * 12 - 1, 14, 3); } });
  return c;
}

export function makeArena(THREE, kits) {
  const root = new THREE.Group(), lam = (o) => new THREE.MeshLambertMaterial(o), L = RINK.L, W = RINK.W, R = RINK.R;
  // ---- ice
  const base = paintIce(), ice = canvas(base.width, base.height), ig = ice.getContext('2d'); ig.drawImage(base, 0, 0);
  const tex = pixelTex(THREE, ice), sh = new THREE.Shape(), q = (x, z) => [x, -z];
  sh.moveTo(...q(-L + R, W)); sh.lineTo(...q(L - R, W)); sh.absarc(L - R, -(W - R), R, -Math.PI / 2, 0, false); sh.lineTo(...q(L, -(W - R))); sh.absarc(L - R, W - R, R, 0, Math.PI / 2, false); sh.lineTo(...q(-L + R, -W)); sh.absarc(-L + R, W - R, R, Math.PI / 2, Math.PI, false); sh.lineTo(...q(-L, W - R)); sh.absarc(-L + R, -(W - R), R, Math.PI, Math.PI * 1.5, false);
  const ig2 = new THREE.ShapeGeometry(sh, 10), uv = ig2.attributes.uv, ps = ig2.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) + L) / (2 * L), (ps.getY(i) + W) / (2 * W));
  const iceMesh = new THREE.Mesh(ig2, new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: 0.87 })); iceMesh.rotation.x = -Math.PI / 2; iceMesh.receiveShadow = true; iceMesh.renderOrder = 1; root.add(iceMesh);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(2 * L, 2 * W), new THREE.MeshBasicMaterial({ color: 0xbfe0f2 })); under.rotation.x = -Math.PI / 2; under.position.y = -4; root.add(under);
  { const o = new THREE.Shape([[-L - 1, -W - 1], [L + 1, -W - 1], [L + 1, W + 1], [-L - 1, W + 1]].map((v) => new THREE.Vector2(...v))); o.holes.push(new THREE.Path(sh.getPoints(10))); const c = new THREE.Mesh(new THREE.ShapeGeometry(o), lam({ color: 0x272d4e })); c.rotation.x = -Math.PI / 2; c.position.y = -0.03; root.add(c); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), lam({ color: 0x23283f })); floor.rotation.x = -Math.PI / 2; floor.position.y = -4.05; root.add(floor);
  for (const [w, d, x, z] of [[2 * L + 30, 14, 0, W + 7.35], [14, 2 * W + 30, -L - 7.35, 0], [14, 2 * W + 30, L + 7.35, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), lam({ color: 0x272d4e })); m.position.set(x, -1.52, z); root.add(m); }
  // ---- boards: short straight blocks along the edge, in four parts so the one before the camera can be made thin
  const parts = { far: [], near: [], left: [], right: [] }, path = [], arc = (cx, cz, a0) => { for (let i = 0; i <= 8; i++) { const a = a0 + (i / 8) * (Math.PI / 2); path.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); } };
  arc(L - R, W - R, 0); arc(-L + R, W - R, Math.PI / 2); arc(-L + R, -W + R, Math.PI); arc(L - R, -W + R, Math.PI * 1.5); path.push(path[0]);
  const boxes = (list) => { const P = [], N = [], C = [], I = []; for (const { x, y, z, w, h, d, ry, c } of list) { const g = new THREE.BoxGeometry(w, h, d), co = new THREE.Color(c), b = P.length / 3, cs = Math.cos(ry), sn = Math.sin(ry), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), nx = n.getX(i), nz = n.getZ(i); P.push(px * cs + pz * sn + x, p.getY(i) + y, -px * sn + pz * cs + z); N.push(nx * cs + nz * sn, n.getY(i), -nx * sn + nz * cs); const k = n.getY(i) > 0.5 ? 1 : 0.92; C.push(co.r * k, co.g * k, co.b * k); } for (const i of g.index.array) I.push(i + b); g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
  const glassL = { far: [], left: [], right: [], near: [] };
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], len = Math.hypot(bx - ax, bz - az), n = len > 3 ? Math.round(len / 2) : 1, ry = -Math.atan2(bz - az, bx - ax), nx = (bz - az) / len, nz = -(bx - ax) / len;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = ax + (bx - ax) * t + nx * 0.2, z = az + (bz - az) * t + nz * 0.2, w = len / n + 0.06, key = Math.abs(x) > L - R + 0.6 ? (x < 0 ? 'left' : 'right') : z > 0 ? 'near' : 'far', o = { x, z, ry };
      parts[key].push({ ...o, y: 0.14, w, h: 0.28, d: 0.42, c: 0xf2c230 }, { ...o, y: 0.62, w, h: 0.72, d: 0.38, c: 0xf4f6f8 }, { ...o, y: 1.03, w, h: 0.12, d: 0.5, c: x < 0 ? kits[0].main : kits[1].main });
      glassL[key].push({ ...o, y: 1.95, w: w - 0.1, h: 1.7, d: 0.06, c: 0xd8f1ff }); if (k % 2 === 0) parts[key].push({ x: x - Math.cos(ry) * w * 0.5, z: z + Math.sin(ry) * w * 0.5, ry, y: 1.9, w: 0.12, h: 1.8, d: 0.14, c: 0xc8d4e2, post: true });
    }
  }
  const boardMesh = {}; for (const k of Object.keys(parts)) { const m = lam({ vertexColors: true, transparent: true, opacity: 1 }), low = parts[k].filter((b) => !b.post), full = new THREE.Mesh(boxes(parts[k]), m), thin = new THREE.Mesh(boxes(low), lam({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false })), gl = new THREE.Mesh(boxes(glassL[k]), lam({ vertexColors: true, transparent: true, opacity: 0.17, depthWrite: false })); m.transparent = false; full.receiveShadow = true; full.castShadow = true; thin.renderOrder = 6; gl.renderOrder = 5; root.add(full, thin, gl); boardMesh[k] = { full, thin, gl }; }
  // ---- adverts on the far boards (and on both ends): made-up brands
  const ads = [['FROSTY FEET SOCKS', '#e8503f', '#fff'], ['MOOSE JUICE', '#2f8f6b', '#ffe9a8'], ['GUMSHIELD GUM', '#ec82a4', '#40203a'], ['SLIPPY WAX', '#f5bd3a', '#33304a'], ['NANA KNITS', '#6a4bb5', '#ffe1f0'], ['BIG AL PLUMBING', '#2f63d6', '#fff'], ['HOT SOUP HUT', '#c43c2c', '#ffe08a']], adG = [];
  const adPlane = (i, x, z, ry, w = 4.2) => { const [t, bg, fg] = ads[i % ads.length], c = canvas(126, 18), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 126, 18); g.fillStyle = fg; g.fillRect(0, 0, 126, 1); g.fillRect(0, 17, 126, 1); g.font = '16px "Pixel Operator"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 63, 9, 118); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.6), lam({ map: pixelTex(THREE, c) })); m.position.set(x, 0.64, z); m.rotation.y = ry; root.add(m); adG.push(m); };
  for (let i = 0; i < 8; i++) adPlane(i, -15.75 + i * 4.5, -W + 0.02, 0); adPlane(3, L - 0.02, 0, -Math.PI / 2); adPlane(5, -L + 0.02, 0, Math.PI / 2);
  // ---- goals
  const netTex = (() => { const c = canvas(32, 32), g = c.getContext('2d'); g.clearRect(0, 0, 32, 32); g.fillStyle = '#ffffff'; for (let i = 0; i < 32; i += 8) { g.fillRect(i, 0, 2, 32); g.fillRect(0, i, 32, 2); } const t = pixelTex(THREE, c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })(), lamps = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(), gw = RINK.goalW, gh = RINK.goalH, gd = RINK.goalD, red = 0xe0343c, list = []; for (const k of [-1, 1]) { list.push({ x: 0, y: gh / 2, z: k * (gw + 0.09), w: 0.2, h: gh + 0.2, d: 0.2, ry: 0, c: red }, { x: gd / 2, y: 0.08, z: k * (gw + 0.09), w: gd, h: 0.16, d: 0.16, ry: 0, c: red }); } list.push({ x: 0, y: gh + 0.1, z: 0, w: 0.2, h: 0.2, d: gw * 2 + 0.38, ry: 0, c: red }, { x: gd, y: 0.08, z: 0, w: 0.16, h: 0.16, d: gw * 2 + 0.3, ry: 0, c: red }, { x: gd * 0.55, y: gh - 0.02, z: 0, w: 0.1, h: 0.1, d: gw * 2 + 0.2, ry: 0, c: 0xf4f6f8 });
    const fr = new THREE.Mesh(boxes(list), lam({ vertexColors: true })); fr.castShadow = true; g.add(fr);
    const net = (w, h, u, v) => { const geo = new THREE.PlaneGeometry(w, h), a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: netTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })); m.renderOrder = 4; g.add(m); return m; };
    const b = net(gw * 2 + 0.2, 1.56, 4, 1.7); b.rotation.set(0, Math.PI / 2, 0); b.rotation.order = 'YXZ'; b.position.set(gd * 0.78, gh / 2, 0); b.rotation.x = 0.44; const top = net(gw * 2 + 0.2, gd * 0.55, 4, 0.8); top.rotation.set(-Math.PI / 2, 0, Math.PI / 2); top.position.set(gd * 0.28, gh + 0.02, 0);
    for (const k of [-1, 1]) { const sd = net(gd, gh, 1.4, 1.6); sd.position.set(gd / 2, gh / 2, k * (gw + 0.09)); } g.position.x = s * RINK.goalX; if (s < 0) g.rotation.y = Math.PI; root.add(g);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.6), new THREE.MeshBasicMaterial({ color: 0x5a1016 })), glow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ color: 0xff3040, map: (() => { const c = canvas(32, 32), k = c.getContext('2d'); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 15.5, y - 15.5) / 16; if (d < 1) { k.fillStyle = `rgba(255,255,255,${((1 - d) ** 2).toFixed(3)})`; k.fillRect(x, y, 1, 1); } } return pixelTex(THREE, c); })(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); lamp.position.set(s * (L + 0.5), 3.3, 0); glow.position.copy(lamp.position); glow.renderOrder = 9; root.add(lamp, glow); lamps.push({ lamp, glow });
  }
  // ---- stands and people. Ten kinds of block people, each kind one instanced draw; they hop in the shader
  const stands = {}, uni = { uT: { value: 0 }, uHop: { value: 0 } }, seatsAt = { far: [], near: [], left: [], right: [] }, steps = { far: [], near: [], left: [], right: [] };
  for (let r = 0; r < 7; r++) { const y = 0.7 + r * 0.95, o = 2.0 + r * 1.45; for (const [k, s] of [['far', -1], ['near', 1]]) { steps[k].push({ x: 0, y: y - 2.2, z: s * (W + o), w: 2 * L + 16, h: 4.4, d: 1.46, ry: 0, c: r % 2 ? 0x39406a : 0x323960 }); for (let i = 0; i < 38; i++) if (rnd() < 0.93) seatsAt[k].push([-27.5 + i * 1.5 + (r % 2) * 0.7 + (rnd() - 0.5) * 0.3, y, s * (W + o), s < 0 ? 0 : Math.PI]); }
    if (r < 6) for (const [k, s] of [['left', -1], ['right', 1]]) { steps[k].push({ x: s * (L + o), y: y - 2.2, z: 0, w: 1.46, h: 4.4, d: 2 * W + 3, ry: 0, c: r % 2 ? 0x39406a : 0x323960 }); for (let i = 0; i < 15; i++) if (rnd() < 0.93) seatsAt[k].push([s * (L + o), y, -10.6 + i * 1.5 + (r % 2) * 0.7, s < 0 ? Math.PI / 2 : -Math.PI / 2]); } }
  const fan = (shirt, skin, hair, extra) => { const v = new Vox(); v.box(1, 0, 0, 2, 1, 1, 0x3a3f5c); v.box(4, 0, 0, 5, 1, 1, 0x3a3f5c); v.box(1, 2, 0, 5, 4, 2, shirt); v.box(0, 2, 0, 0, 4, 1, shirt); v.box(6, 2, 0, 6, 4, 1, shirt); v.box(2, 5, 0, 4, 7, 2, skin); v.box(2, 7, 0, 4, 8, 2, hair); v.box(2, 5, 0, 4, 7, 0, hair); v.set(2, 6, 2, 0x222230); v.set(4, 6, 2, 0x222230); if (extra === 1) { v.box(1, 5, 0, 5, 5, 2, 0xf4f0e0); } if (extra === 2) { v.box(6, 5, 1, 6, 9, 1, 0xffd34a); v.box(5, 7, 1, 7, 8, 1, 0xffd34a); } if (extra === 3) v.box(3, 9, 1, 3, 9, 1, 0xffffff); return toGeometry(THREE, v, 0.15, false); };
  const skins = [0xf3c7a2, 0x8a5a3a, 0xd9986e, 0xf0b795, 0xb57a4c], hairs = [0x4a2d1c, 0x1f1a1c, 0xd8a044, 0xa83f2a, 0x8d8a96], kinds = []; for (let i = 0; i < 10; i++) { const kit = kits[i & 1]; kinds.push([i < 8 ? [kit.main, kit.trim, kit.main, 0xf4f0e0][i >> 1] : i === 8 ? 0x5aa7d8 : 0xe0b050, skins[(i * 3) % 5], i % 3 === 0 ? kit.trim : hairs[(i * 2) % 5], i % 4]); }
  const fanMat = lam({ vertexColors: true, color: 0xb9bfe0 }); fanMat.onBeforeCompile = (s) => { Object.assign(s.uniforms, uni); s.vertexShader = 'uniform float uT, uHop;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3; transformed.y += max(0.0, sin(uT * (6.0 + 2.0 * fract(ph)) + ph)) * uHop * 0.5 + sin(uT * 1.3 + ph) * 0.02; transformed.x += sin(uT * 0.9 + ph) * 0.03 * transformed.y;'); };
  const geos = kinds.map((k) => fan(...k)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  for (const k of Object.keys(seatsAt)) { const g = stands[k] = new THREE.Group(); g.add(new THREE.Mesh(boxes(steps[k]), lam({ vertexColors: true }))); const by = kinds.map(() => []); for (const s of seatsAt[k]) { const home = s[0] < 0; let i = Math.floor(rnd() * 5) * 2 + (rnd() < 0.8 ? (home ? 0 : 1) : home ? 1 : 0); by[i].push(s); } by.forEach((list, i) => { if (!list.length) return; const im = new THREE.InstancedMesh(geos[i], fanMat, list.length); list.forEach(([x, y, z, ry], n) => { const sc = 0.95 + rnd() * 0.25; M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(UP, ry), new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(n, M); }); im.frustumCulled = false; g.add(im); }); root.add(g); }
  // team banners over the last row, bench of the penalty box
  for (let i = 0; i < 9; i++) { const kit = kits[i & 1], c = canvas(28, 20), g = c.getContext('2d'); g.fillStyle = hex(kit.main); g.fillRect(0, 0, 28, 20); g.fillStyle = hex(kit.trim); g.fillRect(0, 14, 28, 3); g.font = '16px "Pixel Operator"'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(kit.short, 14, 11); const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3), lam({ map: pixelTex(THREE, c) })); m.position.set(-24 + i * 6, 9.6, -W - 11.6); root.add(m); }
  const wallM = new THREE.Mesh(new THREE.PlaneGeometry(90, 24), lam({ color: 0x1d2240 })); wallM.position.set(0, 4, -W - 12.6); root.add(wallM);
  const bench = new THREE.Mesh(boxes([{ x: -3.5, y: 0.35, z: -W - 0.95, w: 3, h: 0.25, d: 0.7, ry: 0, c: 0xa8683a }, { x: 3.5, y: 0.35, z: -W - 0.95, w: 3, h: 0.25, d: 0.7, ry: 0, c: 0xa8683a }]), lam({ vertexColors: true })); root.add(bench);
  // ---- the resurfacer
  const z = new Vox(); z.box(0, 2, 0, 21, 5, 11, 0xe8503f); z.box(0, 2, 0, 21, 2, 11, 0xf4f0e0); z.box(1, 6, 1, 12, 11, 10, 0xf6f4ea); z.box(1, 9, 1, 12, 9, 10, 0x2f63d6); z.box(0, 6, 1, 0, 9, 10, 0xd8c23a); z.box(18, 6, 1, 21, 7, 10, 0xe8503f); z.box(13, 6, 3, 14, 10, 8, 0x3a3f5c); z.box(18, 8, 5, 18, 10, 6, 0x3a3f5c); z.box(22, 3, 1, 22, 4, 2, 0xffe9a8); z.box(22, 3, 9, 22, 4, 10, 0xffe9a8); for (const wx of [3, 16]) for (const wz of [-1, 12]) { z.box(wx, 0, wz, wx + 3, 3, wz, 0x20202c); z.set(wx + 1, 1, wz, 0xb9c6d6); z.set(wx + 2, 2, wz, 0xb9c6d6); } z.box(-3, 0, 0, -1, 2, 11, 0x5a6484);
  z.box(14, 8, 4, 16, 12, 7, 0x2f8f6b); z.box(14, 13, 4, 16, 15, 7, 0xf0b795); z.box(13, 16, 3, 17, 16, 8, 0x2f8f6b); z.box(14, 17, 4, 16, 17, 7, 0x2f8f6b); z.set(17, 14, 4, 0x222230); z.set(17, 14, 7, 0x222230); z.box(17, 13, 4, 17, 13, 7, 0x8a5a34);
  const machine = new THREE.Mesh(toGeometry(THREE, z, 0.2, false), lam({ vertexColors: true })); machine.castShadow = true; machine.visible = false; root.add(machine);

  let dirty = false, tickN = 0, hop = 0, flash = [0, 0];
  const X = (x) => (x + L) * PX, Z = (v) => (v + W) * PX;
  return {
    root, machine, boardMesh, tex,
    /** the line a blade leaves */
    scratch(x0, z0, x1, z1, hard) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * PX / 2); ig.fillStyle = hard ? 'rgba(255,255,255,.55)' : 'rgba(120,165,200,.17)'; for (let i = 0; i <= n; i++) { const t = i / Math.max(1, n); ig.fillRect(Math.round(X(x0 + (x1 - x0) * t) / 2) * 2, Math.round(Z(z0 + (z1 - z0) * t) / 2) * 2, 2, 2); } dirty = true; },
    /** clean a patch: what the resurfacer leaves behind */
    wipe(x, z0, r) { const a = Math.max(0, X(x - 1)), b = Math.max(0, Z(z0 - r)), w = 2 * PX, h = Math.min(ice.height - b, 2 * r * PX); if (h > 0 && a + w <= ice.width) ig.drawImage(base, a, b, w, h, a, b, w, h); dirty = true; },
    wipeAll() { ig.drawImage(base, 0, 0); dirty = true; },
    light(end) { flash[end] = 3.2; },
    /** near: which side stands between the camera and the ice */
    face(near) { for (const k of Object.keys(boardMesh)) { const n = k === near; boardMesh[k].full.visible = !n; boardMesh[k].gl.visible = !n; boardMesh[k].thin.visible = n; stands[k].visible = !n; } lamps[0].lamp.visible = near !== 'left'; },
    tick(dt, t, cheer) {
      uni.uT.value = t; hop += (cheer - hop) * Math.min(1, dt * 5); uni.uHop.value = hop; if (dirty && ++tickN % 8 === 0) { tex.needsUpdate = true; dirty = false; }
      lamps.forEach((l, i) => { flash[i] = Math.max(0, flash[i] - dt); const on = flash[i] > 0 && Math.sin(flash[i] * 16) > -0.2; l.lamp.material.color.setHex(on ? 0xff4a50 : 0x5a1016); l.glow.material.opacity = on ? 0.85 : 0; });
    },
    aim(camera) { for (const l of lamps) l.glow.quaternion.copy(camera.quaternion); },
  };
}
