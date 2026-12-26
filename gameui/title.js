// The title screen of the camera games (Ring Roll, Rim Riot, Whomp Hollow): the bright scene without a veil, the game's name on a real board hanging in it,
// one short line and a hand that shows the move, the buttons down at the thumb (sideways: in the left half, the move in the right half). Style: menu.css, "title".
//   const TT = title(scene, { face, edge, ink, shade, bulbs });
//   every frame first TT.off(); in the menu TT.on(cam, W, H, top, low, now) after the game has placed its camera, then TT.hand(point, swipe, down)
// The h1 of the page stays where it is, unseen: it keeps the place, and the board is fitted to its rectangle. top/low: two points of the scene that must stay between the board and the line.
import * as T from 'three';
export function title(scene, { face = '#a56a3a', edge = '#4e2a12', ink = '#ffe9b0', shade = '#4e2a12', bulbs = false, wood = false, root, h1, line, best: bestOf } = {}) {   // root, h1, line, best: for a page without the camera games' #menu (intro.js)
  const $ = (i) => document.getElementById?.(i), menu = root || $('menu'); h1 ||= menu.querySelector('h1'); line ||= menu.querySelector('p'); const name = h1.textContent.trim();
  const hand = document.createElement('img'); hand.id = 'thand'; hand.alt = ''; hand.src = new URL('../arcade/ui/finger.svg', import.meta.url).href; hand.hidden = true; menu.append(hand);
  const G = new T.Group(), swing = new T.Group(), D = 1.2, flat = (o) => new T.MeshBasicMaterial({ toneMapped: false, fog: false, ...o }), v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(); G.add(swing); G.visible = false; scene.add(G);
  let made = '', cam0 = null, drawn = 0, lamps = [];
  function build(asp, sub, px) {   // px: how high the board is on the screen
    swing.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); swing.clear(); lamps = [];
    const w = 1024, h = Math.round(w / asp), pic = (draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (g) draw(g); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }, pad = h * 0.12;
    const board = pic((g) => { g.fillStyle = edge; g.fillRect(0, 0, w, h); g.fillStyle = face; g.fillRect(pad * 0.62, pad * 0.62, w - pad * 1.24, h - pad * 1.24); if (wood) { g.strokeStyle = 'rgba(60,30,10,.4)'; g.lineWidth = 5; for (let k = 1; k < 4; k++) { const y = pad * 0.62 + (h - pad * 1.24) * k / 4; g.beginPath(); g.moveTo(pad * 0.62, y); g.lineTo(w - pad * 0.62, y + (k % 2 ? 4 : -4)); g.stroke(); } } });
    const words = pic((g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const F = (s) => `400 ${s}px Impact,"Haettenschweiler","Arial Narrow Bold",sans-serif`, foot = sub ? h * Math.max(0.13, 17 / px) : 0, bw = Math.min(w * 0.88, w - pad * 2.6), bh = h - pad * 1.9 - foot;
      const fit = (L) => { g.font = F(100); return Math.min(bw / Math.max(...L.map((t) => g.measureText(t).width || 1)) * 100, bh / L.length * 0.98); }, one = [name], two = name.split(' '), L = fit(two) > fit(one) ? two : one, s = fit(L); g.font = F(s);
      L.forEach((t, k) => { const y = pad * 0.95 + bh * (k + 0.5) / L.length + s * 0.04; g.lineWidth = s * 0.14; g.strokeStyle = shade; g.strokeText(t, w / 2 + s * 0.03, y + s * 0.05); g.fillStyle = ink; g.fillText(t, w / 2, y); });
      if (sub) { g.font = F(foot * 1.05); g.lineWidth = foot * 0.16; g.strokeStyle = shade; g.strokeText(sub, w / 2, h - pad - foot * 0.42); g.fillStyle = '#fff'; g.fillText(sub, w / 2, h - pad - foot * 0.42); } });
    const H = 1 / asp, box = new T.Mesh(new T.BoxGeometry(1, H, H * 0.16), flat({ color: new T.Color(edge).multiplyScalar(0.55) })); box.position.set(0, -H / 2, -H * 0.083); swing.add(box);
    for (const [t, z, o] of [[board, 0, {}], [words, H * 0.05, { transparent: true, depthWrite: false }]]) { const m = new T.Mesh(new T.PlaneGeometry(1, H), flat({ map: t, ...o })); m.position.set(0, -H / 2, z); swing.add(m); }
    for (const x of [-0.36, 0.36]) { const c = new T.Mesh(new T.BoxGeometry(0.012, 2, 0.012), flat({ color: wood ? 0xc9a66b : 0x3a3550 })); c.position.set(x, 1, -H * 0.05); swing.add(c); }
    if (bulbs) { const e = pad / w * 0.31, pts = [], nx = Math.max(6, Math.round(13 * Math.min(1, asp / 2.4))), ny = Math.max(3, Math.round(nx / asp)); for (let k = 0; k <= nx; k++) { const x = -0.5 + e + (1 - 2 * e) * k / nx; pts.push([x, -e], [x, -H + e]); } for (let k = 1; k < ny; k++) { const y = -e - (H - 2 * e) * k / ny; pts.push([-0.5 + e, y], [0.5 - e, y]); }
      const geo = new T.SphereGeometry(e * 0.72, 10, 8), mx = new T.Matrix4(); lamps = [0, 1].map((q) => { const P = pts.filter((_, k) => (k + (k >> 1)) % 2 === q), m = new T.InstancedMesh(geo, flat({ color: 0xffffff }), P.length); P.forEach(([x, y], k) => m.setMatrixAt(k, mx.makeTranslation(x, y, H * 0.03))); m.frustumCulled = false; swing.add(m); return m; }); }
  }
  // a point of the picture (0..1 from the left and the top), `d` in front of the camera
  const at = (cam, x, y, d, o) => { o.set(x * 2 - 1, 1 - y * 2, 0.5).applyMatrix4(cam.projectionMatrixInverse); return o.multiplyScalar(-d / o.z); };
  return {
    off() { G.visible = false; if (cam0) { cam0.clearViewOffset(); cam0 = null; } },
    on(cam, W, H, top, low, now, w = 1, base = 0) {   // w: 1 the title's view .. 0 the game's own, shifted by `base` px
      if (menu.hidden || menu.classList.contains('over')) { hand.hidden = true; return false; }
      const R = h1.getBoundingClientRect(), Q = [line, $('resume'), $('touch1'), $('cnt')].map((e) => e?.getBoundingClientRect()).filter((r) => r && r.height > 0), low1 = Q.length ? Math.min(...Q.map((r) => r.top)) : H * 0.6, room = menu.classList.contains('tmore') || !line.getBoundingClientRect().height ? 14 : 58, wide = W > H * 1.1; if (!(R.width > 0) || !(H > 0)) return false;
      cam.updateMatrixWorld(true); const y = (p) => (1 - v.copy(p).project(cam).y) / 2, t = y(top), l = y(low), x = (v.copy(top).project(cam).x + 1) / 2;   // the scene moves and shrinks so that top..low fits the room that is left
      const y0 = wide ? 0.12 : (R.bottom + 10) / H, y1 = wide ? 0.9 : (low1 - room) / H   /* the finger hangs below its point: it must not lie on the line */, z = Math.max(0.8, Math.min(3, (l - t) / Math.max(0.1, y1 - y0))), sy = 0.5 + ((t + l) / 2 - 0.5) / z - (y0 + y1) / 2, sx = 0.5 + (x - 0.5) / z - (wide ? 0.745 : 0.5);
      if (Number.isFinite(z + sx + sy)) { const k = 1 + (z - 1) * w; cam.setViewOffset(W, H, W * w * ((1 - z) / 2 + sx * z), H * w * ((1 - z) / 2 + sy * z) + base * (1 - w), W * k, H * k); cam0 = cam; }
      const said = (bestOf ? bestOf() : $('best')?.textContent || '').trim(), best = /[1-9]/.test(said) ? said : '', key = `${Math.round(R.width / R.height * 20)} ${Math.round(R.height / 8)} ${best}`; if (key !== made) { made = key; build(R.width / R.height, best, R.height); }
      const up = (1 - w) * 0.6; at(cam, R.left / W, R.top / H - up, D, a); at(cam, R.right / W, R.top / H - up, D, b); const s = b.x - a.x; a.add(b).multiplyScalar(0.5); G.position.copy(a.applyMatrix4(cam.matrixWorld)); G.quaternion.copy(cam.quaternion); G.scale.setScalar(s); G.visible = true;
      swing.rotation.set(Math.sin(now * 0.0011) * 0.05, Math.sin(now * 0.0008) * 0.16, Math.sin(now * 0.0013) * 0.012); lamps.forEach((m, k) => m.material.color.set((Math.floor(now / 420) + k) % 2 ? 0xfff6c8 : 0xc77a2a)); if (++drawn === 3) window.__early?.gone(); return true;
    },
    hide() { hand.hidden = true; },
    // the finger on a point of the scene; up: how far it has swiped (px), down: pressed 0..1, show: 0..1
    hand(cam, p, up = 0, down = 0, show = 1) { v.copy(p).project(cam); hand.hidden = false; hand.style.opacity = show; hand.style.transform = `translate(${(v.x + 1) / 2 * innerWidth - 25}px,${(1 - v.y) / 2 * innerHeight - up - 4 + 26 * (1 - down)}px) rotate(${-8 * down}deg) scale(${1 - 0.1 * down})`; },
  };
}
