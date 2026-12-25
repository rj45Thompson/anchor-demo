// The drowned city under the arena: two painted layers that slide slower than the ship, tube signs that flicker, boats' lamps on the
// avenues, fish, a whale, slow light from the surface. Picture only. index.html calls Deep.draw() before the grid. ?bg=old keeps the dark sheet.
// The layers are our own Blender renders (art/deep-SOURCES.txt); they load after the first frame and fade in.
window.Deep = (() => {
  const D = {on: new URLSearchParams(location.search).get('bg') !== 'old', full: false};
  if (!D.on) return D;
  const FAR = {src: 'art/deep-far.webp', w: 1560, h: 1355, px: 1520, slide: .80}, NEAR = {src: 'art/deep-near.webp', w: 1800, h: 1528, px: 1720, slide: .48};
  const COL = {nC: '#38e6ff', nM: '#ff3fd0', nV: '#8a5bff', nA: '#ffa040'};
  let fade = 0, last = 0, dimmed = false;
  const sprite = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')); return c; };
  const halo = (col) => sprite(64, 64, (x) => { const r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, col + 'cc'); r.addColorStop(.25, col + '55'); r.addColorStop(1, col + '00'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); });
  const lamp = {}; for (const k in COL) lamp[k] = halo(COL[k]);
  // one shaft of light: bright at the top, soft at both sides, gone at the bottom
  const shaft = sprite(64, 256, (x) => { const a = x.createLinearGradient(0, 0, 64, 0); a.addColorStop(0, '#7fd8ff00'); a.addColorStop(.5, '#7fd8ff'); a.addColorStop(1, '#7fd8ff00'); x.fillStyle = a; x.fillRect(0, 0, 64, 256); x.globalCompositeOperation = 'destination-in'; const b = x.createLinearGradient(0, 0, 0, 256); b.addColorStop(0, '#000a'); b.addColorStop(1, '#0000'); x.fillStyle = b; x.fillRect(0, 0, 64, 256); });
  // signs in the pictures, px from the middle: [x, y, tube colour, how it flickers]
  const SIGNS = {far: [[-69, -515, 'nV'], [356, 570, 'nM'], [-522, 200, 'nM'], [340, 221, 'nM'], [8, 27, 'nM'], [-547, 28, 'nM'], [359, -624, 'nM'], [508, -361, 'nM'], [634, -18, 'nM'], [-702, 112, 'nM'], [41, -206, 'nC'], [637, 130, 'nC'], [222, -124, 'nV'], [590, 342, 'nM']], near: [[-812, -542, 'nM']]};
  const load = (l) => { const im = new Image(); im.src = l.src; return im.decode().then(() => window.createImageBitmap ? createImageBitmap(im) : im).then((b) => { l.im = b; }); };
  const go = () => Promise.all([load(FAR), load(NEAR), load(WHALE)]).catch((e) => console.warn('backdrop', e));
  if (document.readyState === 'complete') setTimeout(go, 60); else addEventListener('load', () => setTimeout(go, 60));
  const boats = Array.from({length: 10}, (_, i) => ({ave: i % 2, side: i % 4 < 2 ? 1 : -1, at: (i * 137.5) % 1500, v: 16 + (i * 7) % 15}));
  const fish = Array.from({length: 22}, (_, i) => ({s: i % 2, a: i * 2.4, r: 10 + (i * 29) % 74, k: .8 + (i % 5) * .14}));
  const WHALE = {src: 'art/deep-whale.webp'};
  const flicker = (t, i, kind) => kind ? (Math.sin(t * 1.1 + i * 2.1) > -.2 ? .7 + .3 * Math.sin(t * 23 + i * 9) * (Math.sin(t * 2.3 + i) > .6) : .12) : .62 + .38 * Math.sin(t * .8 + i * 1.7);
  function layer(g, l, cx, cy, t, k, signs, hw, hh) {
    const x = cx * l.slide + Math.sin(t * .11 + k) * 7, y = cy * l.slide + Math.cos(t * .083 + k) * 6, q = l.w / l.px;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(l.im, x - l.w / 2, y - l.h / 2, l.w, l.h);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < signs.length; i++) { const s = signs[i], r = l === NEAR ? 46 : 30; if (Math.abs(x + s[0] * q - cx) > hw + r || Math.abs(y + s[1] * q - cy) > hh + r) continue; g.globalAlpha = .34 * Math.max(0, flicker(t, i, i % 3 === 0)); g.drawImage(lamp[s[2]], x + s[0] * q - r, y + s[1] * q - r, r * 2, r * 2); }
    return [x, y, q];
  }
  // Called inside the arena's own transform (world units, camera at cx, cy); W, H, S as in index.html. The city is slow and soft, so it
  // is painted into a smaller canvas every fourth frame; in between that one picture slides along with the camera.
  const EVERY = 4, RES = .5, EDGE = 20, buf = document.createElement('canvas'), bg = buf.getContext('2d');
  let turn = 0, bx = 0, by = 0;
  D.draw = (g, cx, cy, W, H, S, now) => {
    if (!FAR.im || !NEAR.im || !WHALE.im) return;
    if (!dimmed && fade > 0) { dimmed = true; for (const z of ZONES) z.grid = z.grid.slice(0, 7) + '3a'; }   // the grid a little fainter once there is something to see under it
    if (!last) last = now; fade = Math.min(1, fade + Math.min(60, now - last) / 1400); last = now; D.full = fade >= 1;
    const k = S * RES, bw = Math.ceil((W / S + EDGE * 2) * k), bh = Math.ceil((H / S + EDGE * 2) * k), fresh = buf.width !== bw || buf.height !== bh;
    if (fresh) { buf.width = bw; buf.height = bh; }
    if (fresh || turn++ % EVERY === 0 || Math.abs(cx - bx) + Math.abs(cy - by) > EDGE * 2) { bx = cx; by = cy; bg.setTransform(k, 0, 0, k, bw / 2 - cx * k, bh / 2 - cy * k); paint(bg, cx, cy, W / S / 2 + EDGE, H / S / 2 + EDGE, now / 1000); }
    const x = bx + (cx - bx) * .64, y = by + (cy - by) * .64;
    g.globalAlpha = fade; g.drawImage(buf, x - bw / k / 2, y - bh / k / 2, bw / k, bh / k); g.globalAlpha = 1;
  };
  function paint(g, cx, cy, hw, hh, t) {
    g.save();
    const [x, y, q] = layer(g, FAR, cx, cy, t, 0, SIGNS.far, hw, hh);
    // lamps of small boats going up and down the two avenues
    const c = Math.cos(.32), s = Math.sin(.32), P = 85.4 * q;
    for (const b of boats) { const u = ((b.at + t * b.v * b.side) % 1500 + 1500) % 1500 / 85.4 - 8.8, o = b.side * .13, a = b.ave ? u : -1.75 + o, d = b.ave ? 3.5 + o : u, r = 9; g.globalAlpha = .4; g.drawImage(lamp[b.side > 0 ? 'nC' : 'nA'], x + (a * c - d * s) * P - r, y - (a * s + d * c) * P - r, r * 2, r * 2); }
    // the whale crosses over the roofs now and then
    g.globalCompositeOperation = 'source-over';
    { const T = 46, n = Math.floor(t / T + .35), u = (t / T + .35 - n) * 2 - 1, d = n % 2 ? 1 : -1, a = (n * 1.7 % 1 - .5) * .7; g.save(); g.translate(cx * .66 + d * u * 1250, cy * .66 + (n * 97 % 5 - 2) * 90 + d * u * 1250 * Math.tan(a)); g.rotate((d > 0 ? 0 : Math.PI) + a); g.globalAlpha = .88; const sw = 1 + .025 * Math.sin(t * 1.1); g.drawImage(WHALE.im, -270 * sw, -131 / sw, 540 * sw, 262 / sw); g.restore(); }
    // two schools of fish
    g.globalAlpha = .6; g.fillStyle = '#2f7f96'; g.beginPath();
    for (const f of fish) {
      const w = f.s ? 1 : -1, tt = t * .055 + f.s * 3, mx = cx * .62 + Math.sin(tt * w) * 520, my = cy * .62 + Math.cos(tt * 1.37) * 300, ang = Math.atan2(-Math.sin(tt * 1.37) * 1.37 * 300, w * Math.cos(tt * w) * 520) + Math.sin(t * 1.4 + f.a) * .18;
      const px = mx + Math.cos(f.a + t * .12) * f.r * 1.5, py = my + Math.sin(f.a + t * .12) * f.r, L = 8 * f.k, c1 = Math.cos(ang), s1 = Math.sin(ang), b = 4 * f.k, tl = Math.sin(t * 7 + f.a) * 2;
      const mxx = px + c1 * L * .3, myy = py + s1 * L * .3, ex = px - c1 * L, ey = py - s1 * L, fx = px - c1 * L * 1.6 - s1 * tl, fy = py - s1 * L * 1.6 + c1 * tl;
      g.moveTo(px + c1 * L, py + s1 * L); g.quadraticCurveTo(mxx - s1 * b, myy + c1 * b, ex, ey); g.lineTo(fx - s1 * 2.8, fy + c1 * 2.8); g.lineTo(fx + s1 * 2.8, fy - c1 * 2.8); g.lineTo(ex, ey); g.quadraticCurveTo(mxx + s1 * b, myy - c1 * b, px + c1 * L, py + s1 * L);
    }
    g.fill();
    layer(g, NEAR, cx, cy, t, 2, SIGNS.near, hw, hh);
    // light from the surface, above everything down there
    for (let i = 0; i < 3; i++) { const sx = cx - hw * .85 + hw * .8 * i + Math.sin(t * .07 + i * 1.9) * 90 - cx * .12, w = 120 + 70 * (i % 2); g.save(); g.translate(sx, cy - hh - 40); g.rotate(-.42); g.globalAlpha = (.17 + .10 * Math.sin(t * .23 + i * 2.3)); g.drawImage(shaft, -w / 2, -60, w, hh * 2 + 160); g.restore(); }
    g.restore();
  }
  // the lit part of the grid round the ship fades out evenly instead of ending in a ragged square
  D.halo = (g, me, col) => { const r = g.createRadialGradient(me.x, me.y, 30, me.x, me.y, 292); r.addColorStop(0, col); r.addColorStop(.45, col + '88'); r.addColorStop(1, col + '00'); return r; };
  return D;
})();
