// the CAMERA DECK and the PUZZLE GARDEN (lobby redo phase 2, RJ 12-29): two small areas south of the beach terrace, the same bright open air (terrace.js).
// ONE star object each: a big screen on a small stage showing the camera games (Camera Deck), a tree with big gems from Gem Brawl (Puzzle Garden). The machines are machines.js (the original
// cabinets, only their dark pixels recoloured); what is drawn here is flat: planks, lawn, hedge, path, footprints, the screen and its frame. Models are ours: bomber/models/tree.glb and
// puzzle/shared/models/gem-*.glb, shrunk to a few thousand triangles (arcade/decor/garden). Also: sand to the edge of every view, and a light front on the hall's outside wall.
// Loaded when you walk south of the pool (hall.js loadSouth), hidden again when you are far away.
import {DECK, GARDEN, GEMS, SOUTH_IDS} from './south-map.js';
import {PLACED, HALL} from './places.js';

const M = (p) => new URL('../' + p, import.meta.url).href;

export async function dressSouth({T, V, group, loadOnce, stand, high, canvas}) {
  const live = new T.Group(); live.name = 'south'; group.add(live);
  const tl = new T.TextureLoader();
  const tex = (u, rep) => new Promise((ok) => tl.load(u, (t) => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = high ? 8 : 2; if (rep) t.repeat.set(...rep); ok(t); }, undefined, () => ok(null)));
  const paint = (w, h, draw, rep) => { const t = new T.CanvasTexture(canvas(w, h, draw)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = high ? 8 : 2; if (rep) t.repeat.set(...rep); return t; };
  const lam = (o) => { const m = new T.MeshLambertMaterial({fog: false, ...o}); if (o.map) { m.emissive = new T.Color(0xffffff); m.emissiveMap = o.map; m.emissiveIntensity = o.glow ?? 0.5; } return m; };
  const basic = (o) => new T.MeshBasicMaterial({transparent: true, depthWrite: false, fog: false, ...o});
  const flat = (w, d, x, y, z, mat, ro = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = ro; live.add(m); return m; };
  const wall = (w, h, x, y, z, mat) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); live.add(m); return m; };   // a flat plane standing up, facing +z
  const off = (n) => ({polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n});
  const rep = (t, a, b) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(a, b); return c; };

  /* sand to the edge of every view south of the hall, and a light front on the hall's own wall (seen from outside it was a flat dark wall) */
  const jobs0 = [];
  const sand = await tex(M('volley/art/sand.webp'));
  if (sand) { const s2 = rep(sand, 1 / 5, 1 / 5); flat(170, 80, 55, -0.03, HALL.front + 40, lam({map: s2, color: 0xfff2d2, glow: 0.62})); }
  const planks = paint(256, 256, (c, w, h) => { const cols = ['#c79a63', '#b98a55', '#d2a56c', '#bf9059']; for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(0, i * 32, w, 30); c.fillStyle = '#7a5530'; c.fillRect(0, i * 32 + 30, w, 2); for (let k = 0; k < 3; k++) { c.fillStyle = '#00000014'; c.fillRect(((i * 97 + k * 83) % 240), i * 32 + 3, 2, 24); } } });
  const front = paint(512, 256, (c, w, h) => { c.fillStyle = '#f6e7c4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#efd9ac' : '#f9edcf'; c.fillRect(0, i * 28, w, 26); }
    c.fillStyle = '#3cc4c0'; c.fillRect(0, 0, w, 22); c.fillStyle = '#f2786a'; c.fillRect(0, h - 34, w, 34); c.fillStyle = '#fff6e0'; c.fillRect(0, h - 40, w, 6);
    c.strokeStyle = '#3cc4c0'; c.lineWidth = 9; for (let r = 0; r < 3; r++) { c.beginPath(); for (let x = 0; x <= w; x += 8) { const y = 96 + r * 34 + Math.sin(x / 40 + r) * 12; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(430, 56, 26, 0, 7); c.fill(); });
  const FW = 51, FX = HALL.x - FW / 2 + 0.0;   // along the hall's south wall, from the beach corner westwards
  const fm = lam({map: rep(front, FW / 8, 1), glow: 0.55, side: T.DoubleSide}); for (const [a, b] of [[-12, 5], [15, 39]]) wall(b - a, 9, (a + b) / 2, 4.5, HALL.front + 0.06, fm);   // (a gap x 5..15: the Garage's roller door, west.js)
  { const e = new T.Mesh(new T.PlaneGeometry(HALL.front - 6.5, 9), fm); e.rotation.y = Math.PI / 2; e.position.set(39.06, 4.5, (HALL.front + 6.5) / 2); live.add(e); }   // the hall's east wall seen from the beach side (the opening of the terrace stays open)
  const boardT = paint(1024, 256, (c, w, h) => { c.fillStyle = '#d9b27a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#cfa56c' : '#e0bb86'; c.fillRect(0, i * h / 6, w, h / 6 - 3); } c.strokeStyle = '#6a4524'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14);
    c.fillStyle = '#3a2410'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 170px "Space Grotesk", system-ui, sans-serif'; c.fillText('ARCADE', w / 2, h / 2 + 6, w - 90); });
  for (const x of [22, 34.5]) wall(x > 30 ? 6 : 8, x > 30 ? 1.5 : 2, x, x > 30 ? 4.2 : 5.6, HALL.front + 0.1, new T.MeshBasicMaterial({map: boardT, fog: false}));

  /* the Camera Deck: a plank pier, a small stage with two steps, the big screen on it, a lit MOVE! floor in front */
  const P = DECK.pier, pw = P.x1 - P.x0, pd = P.z1 - P.z0, S = DECK.stage, plank = (a, b) => { const m = lam({map: rep(planks, a, b), glow: 0.5, side: T.DoubleSide, ...off(2)}); return m; };
  flat(pw, pd, (P.x0 + P.x1) / 2, 0.045, (P.z0 + P.z1) / 2, plank(pw / 6, pd / 6));
  const edgeT = paint(256, 32, (c, w, h) => { c.fillStyle = '#6b4a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8b25a'; c.fillRect(0, 10, w, 12); c.fillStyle = '#f3dd8e'; c.fillRect(0, 13, w, 3); });
  for (const [w, d, x, z] of [[0.4, pd + 0.4, P.x0 - 0.2, (P.z0 + P.z1) / 2], [0.4, pd + 0.4, P.x1 + 0.2, (P.z0 + P.z1) / 2], [pw, 0.4, (P.x0 + P.x1) / 2, P.z1 + 0.2]]) flat(w, d, x, 0.06, z, lam({map: edgeT, glow: 0.5, ...off(5)}));
  const sw = S.x1 - S.x0, sd = S.z1 - S.z0, cxs = (S.x0 + S.x1) / 2;
  flat(sw, sd, cxs, S.h, (S.z0 + S.z1) / 2, plank(sw / 5, sd / 5));                                   // the stage floor
  const riser = lam({map: rep(planks, sw / 5, 0.5), color: 0xb08a5a, glow: 0.4, side: T.DoubleSide}); wall(sw, S.h, cxs, S.h / 2, S.z1, riser);   // its front
  for (const [i, k] of [[0, 1], [1, 2]]) { const zz = S.z1 + 0.62 * (i + 1), hh = S.h * (1 - (i + 1) / 3); const w = 3.4 + (1 - i) * 0.3;
    flat(w, 0.62, cxs, hh, zz - 0.31, plank(w / 5, 0.15)); wall(w, hh, cxs, hh / 2, zz, lam({map: rep(planks, w / 5, 0.1), color: 0xb08a5a, glow: 0.4, side: T.DoubleSide})); }   // two steps
  // the screen: the camera games' own pictures, one after the other (arcade/ui/cam-*.webp), in a wooden frame with a rope round it, on two plank posts
  const ids = DECK.ids, imgs = ids.map((id) => Object.assign(new Image(), {src: new URL('./ui/scr-' + id + '.webp', import.meta.url).href}));
  const W = DECK.star.w, Hh = DECK.star.h, cw = 1024, ch = Math.round(cw * Hh / W), scr = new T.CanvasTexture(canvas(cw, ch, () => {})); scr.colorSpace = T.SRGBColorSpace; scr.anisotropy = high ? 8 : 4; const sg = scr.image.getContext('2d');
  const drawScreen = (k) => { sg.fillStyle = '#07040f'; sg.fillRect(0, 0, cw, ch); const im = imgs[k]; if (im && im.complete && im.naturalWidth) { const q = Math.max(cw / im.naturalWidth, ch / im.naturalHeight), w = im.naturalWidth * q, h = im.naturalHeight * q; sg.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h); } scr.needsUpdate = true; };
  const frameT = paint(256, 256, (c, w, h) => { c.fillStyle = '#7d5a35'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#6b4a2a' : '#8a6540'; c.fillRect(0, i * 32, w, 28); } });
  const ropeT = paint(256, 64, (c, w, h) => { c.fillStyle = '#e9d7a8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a98a54'; c.lineWidth = 7; for (let x = -64; x < w + 64; x += 26) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 52, 0); c.stroke(); } c.fillStyle = '#00000022'; c.fillRect(0, h - 10, w, 10); }, [8, 1]);
  const fy = S.h + 0.7 + Hh / 2, fz = DECK.star.z;
  wall(W + 0.9, Hh + 0.9, DECK.star.x, fy, fz - 0.02, new T.MeshBasicMaterial({map: frameT, fog: false}));
  for (const [w, h, x, y] of [[W + 0.9, 0.2, 0, Hh / 2 + 0.55], [W + 0.9, 0.2, 0, -Hh / 2 - 0.55], [0.2, Hh + 0.9, -W / 2 - 0.55, 0], [0.2, Hh + 0.9, W / 2 + 0.55, 0]]) { const r = wall(w, h, DECK.star.x + x, fy + y, fz + 0.0, new T.MeshBasicMaterial({map: ropeT.clone(), fog: false})); r.material.map.repeat.set(Math.max(w, h) * 2, 1); if (w < h) r.material.map.rotation = 0; }
  wall(W, Hh, DECK.star.x, fy, fz + 0.03, new T.MeshBasicMaterial({map: scr, fog: false, toneMapped: false}));
  for (const k of [-1, 1]) wall(0.4, 0.7 + 0.6, DECK.star.x + k * (W / 2 - 0.2), S.h + 0.3, fz - 0.01, new T.MeshBasicMaterial({map: frameT, fog: false}));
  // the lit MOVE! floor in front of the stage
  const moveT = paint(512, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const r = c.createRadialGradient(256, 128, 20, 256, 128, 250); r.addColorStop(0, 'rgba(255,236,150,0.85)'); r.addColorStop(0.6, 'rgba(255,200,90,0.4)'); r.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h);
    c.font = '900 120px "Space Grotesk", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.strokeStyle = '#e8503a'; c.strokeText('MOVE!', 256, 128); c.fillStyle = '#fff6c8'; c.fillText('MOVE!', 256, 128); });
  flat(7.4, 3.7, DECK.cx, 0.07, S.z1 + 2.9, basic({map: moveT, ...off(6)}), 4);   // the word; the start spot is the pair of footprints below it, not on it

  /* the standing spots: two big footprints on the floor in front of every machine of the two areas (coral left, turquoise right), pointing at the machine */
  const footT = (col) => paint(256, 256, (c) => { c.clearRect(0, 0, 256, 256); const r = c.createRadialGradient(128, 128, 20, 128, 128, 124); r.addColorStop(0, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 256, 256);
    for (const dx of [-34, 34]) { c.save(); c.translate(128 + dx, 132); c.fillStyle = col; c.strokeStyle = '#fff6c8'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 24, 22, 40, 0, 0, 7); c.fill(); c.stroke(); for (let t = 0; t < 4; t++) { c.beginPath(); c.ellipse(-24 + t * 16, -42 + (t === 0 ? 0 : -t * 2) + (t > 1 ? 4 : 0), 8, 10, 0, 0, 7); c.fill(); c.stroke(); } c.restore(); } });
  const feet = [footT('#f2786a'), footT('#3cc4c0')];
  { const sp = flat(3.0, 3.0, DECK.cx, 0.08, S.z1 + 6.0, basic({map: feet[1], ...off(7)}), 5); const sp2 = flat(3.0, 3.0, DECK.cx, 0.081, S.z1 + 6.0, basic({map: feet[0], opacity: 0.0, ...off(7)}), 5); sp2.visible = false; }
  PLACED.filter((s) => SOUTH_IDS.includes(s.cab.id) && s.z > 26).forEach((s, i) => { const m = flat(2.6, 2.6, s.front.x, 0.075, s.front.z, basic({map: feet[s.x < (s.x < 58 ? 49 : 72) ? 0 : 1], ...off(7)}), 5); m.rotation.z = s.yaw; });

  /* the Puzzle Garden: lawn (a soft grass picture over plain green), a low hedge with flowers round it, a path to the pool deck, a paved ring round the tree */
  const grass = await tex(M('ogtd/assets/art/grass-ground.webp')), L = GARDEN.lawn, lw = L.x1 - L.x0, ld = L.z1 - L.z0;
  flat(lw, ld, (L.x0 + L.x1) / 2, 0.04, (L.z0 + L.z1) / 2, lam({color: 0x9edb74, glow: 0, emissive: 0x79b858, ...off(2)}));
  if (grass) { const g2 = rep(grass, lw / 2.2, ld / 2.2); flat(lw, ld, (L.x0 + L.x1) / 2, 0.045, (L.z0 + L.z1) / 2, basic({map: g2, color: 0xe4ffc8, opacity: 0.4, ...off(3)}), 1); }
  const hedgeT = paint(256, 64, (c, w, h) => { c.fillStyle = '#4fa84a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = ['#63bb55', '#3f9a42', '#74c862'][i % 3]; c.beginPath(); c.arc((i * 53) % w, (i * 29) % h, 10 + (i % 4) * 2, 0, 7); c.fill(); } const fl = ['#ff9bd6', '#fff6c8', '#ffd23a', '#c9a4ff']; for (let i = 0; i < 16; i++) { c.fillStyle = fl[i % 4]; c.beginPath(); c.arc((i * 71 + 13) % w, (i * 37 + 9) % h, 5, 0, 7); c.fill(); c.fillStyle = '#ffcf40'; c.beginPath(); c.arc((i * 71 + 13) % w, (i * 37 + 9) % h, 1.8, 0, 7); c.fill(); } c.fillStyle = '#00000026'; c.fillRect(0, h - 8, w, 8); });
  const hed = (w, d, x, z) => flat(w, d, x, 0.07, z, lam({map: rep(hedgeT, Math.max(w, d) / 4, 1), glow: 0.5, ...off(5)}));
  hed(lw + 2.8, 1.4, (L.x0 + L.x1) / 2, L.z0 - 0.7); hed(lw + 2.8, 1.4, (L.x0 + L.x1) / 2, L.z1 + 0.7); hed(1.4, ld, L.x0 - 0.7, (L.z0 + L.z1) / 2); hed(1.4, ld, L.x1 + 0.7, (L.z0 + L.z1) / 2);
  const bedT = paint(256, 128, (c, w, h) => { c.fillStyle = '#6b4a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a8f3f'; c.fillRect(8, 8, w - 16, h - 16); const fl = ['#ff7eb6', '#fff6c8', '#ffd23a', '#c9a4ff', '#ff9a5a', '#7fdcff']; for (let i = 0; i < 70; i++) { const x = 14 + (i * 53) % (w - 28), y = 14 + (i * 31) % (h - 28); c.fillStyle = '#2f7a35'; c.beginPath(); c.arc(x, y + 5, 7, 0, 7); c.fill(); c.fillStyle = fl[i % 6]; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = '#ffcf40'; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } });
  for (const [x, z, w, d] of GARDEN.beds) flat(w, d, x, 0.08, z, lam({map: bedT, glow: 0.55, ...off(6)}));
  for (const [x, z, ry] of GARDEN.benches) jobs0.push(loadOnce(M('volley/models/bleachers.glb')).then((got) => { live.add(stand(got.scene, 1.1, x, z, ry + Math.PI)); }));
  const pth = paint(128, 256, (c, w, h) => { c.fillStyle = '#e9d9b4'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 3; x++) { c.fillStyle = (x + y) % 2 ? '#f4e8c8' : '#dfcb9c'; c.fillRect(x * 42 + 2 + (y % 2) * 8, y * 32 + 2, 38, 28); } });
  flat(2.4, GARDEN.path.z1 - GARDEN.path.z0 + 0.8, GARDEN.path.x, 0.06, (GARDEN.path.z0 + GARDEN.path.z1) / 2, lam({map: rep(pth, 1, (GARDEN.path.z1 - GARDEN.path.z0) / 4), glow: 0.5, ...off(4)}));
  const paveT = paint(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const r = c.createRadialGradient(128, 128, 30, 128, 128, 126); r.addColorStop(0, '#fff3d6'); r.addColorStop(0.8, '#f3e2b8'); r.addColorStop(1, 'rgba(243,226,184,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9c28f'; c.lineWidth = 3; for (let i = 1; i < 6; i++) { c.beginPath(); c.arc(128, 128, i * 20, 0, 7); c.stroke(); } });
  flat(8, 8, GARDEN.star.x, 0.075, GARDEN.star.z + 1.6, basic({map: paveT, ...off(6)}), 3);
  const jobs = [...jobs0], gems = [];
  jobs.push(loadOnce(M('arcade/decor/garden/tree.glb')).then((got) => { live.add(stand(got.scene, GARDEN.tree.h, GARDEN.star.x, GARDEN.star.z, 0)); }));
  for (const [f, h, dx, dz, ry] of GEMS) jobs.push(loadOnce(M('arcade/decor/garden/' + f + '.glb')).then((got) => { const o = stand(got.scene, h, GARDEN.star.x + dx, GARDEN.star.z + dz, ry); o.traverse((n) => { if (n.isMesh && n.material && n.material.map && !n.material.emissiveMap) { n.material = n.material.clone(); n.material.emissiveMap = n.material.map; n.material.emissive.set(0xffffff); n.material.emissiveIntensity = 0.3; } }); o.userData = {y: o.position.y, k: gems.length, ry}; live.add(o); gems.push(o); }));
  await Promise.all(jobs.map((j) => j.catch((e) => console.error('south piece:', e))));
  let shown = -1;
  return {
    live,
    setNear(on) { live.visible = on; },
    tick(t) {
      const k = Math.floor((+t || 0) / 4) % ids.length; if (k !== shown || (shown < 0 && imgs[k] && imgs[k].complete)) { shown = k; drawScreen(k); }
      gems.forEach((o) => { o.position.y = o.userData.y + 0.04 + Math.sin(t * 1.3 + o.userData.k * 1.7) * 0.05; o.rotation.y = o.userData.ry + t * 0.35; });
    },
  };
}
