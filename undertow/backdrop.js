// The drowned city under the arena: one dark painted picture that slides slower than the ship, and a whale that crosses
// in front of the lights. Violet, magenta and amber only: cyan belongs to the ship and the enemies. Picture only.
// index.html calls Deep.draw() before the grid. Off for now: the old dark sheet reads clearer. ?bg=city shows it. Our own render (art/deep-SOURCES.txt); it loads after
// the first frame and fades in. Two drawImage calls a frame at most; it takes the place of the sheet.
window.Deep = (() => {
  const D = {on: new URLSearchParams(location.search).get('bg') === 'city', full: false};
  if (!D.on) return D;
  const CITY = {src: 'art/deep-city.webp', w: 1480, h: 1300, slide: .8}, WHALE = {src: 'art/deep-whale.webp'};
  let fade = 0, last = 0, dimmed = false;
  const load = (l) => { const im = new Image(); im.src = l.src; return im.decode().then(() => window.createImageBitmap ? createImageBitmap(im) : im).then((b) => { l.im = b; }); };
  const go = () => Promise.all([load(CITY), load(WHALE)]).catch((e) => console.warn('backdrop', e));
  if (document.readyState === 'complete') setTimeout(go, 60); else addEventListener('load', () => setTimeout(go, 60));
  // called inside the arena's own transform (world units, camera at cx, cy); W, H, S as in index.html
  D.draw = (g, cx, cy, W, H, S, now) => {
    if (!CITY.im || !WHALE.im) return;
    if (!dimmed && fade > 0) { dimmed = true; for (const z of ZONES) z.grid = z.grid.slice(0, 7) + '33'; }   // the grid a little fainter once there is something to see under it
    if (!last) last = now; fade = Math.min(1, fade + Math.min(60, now - last) / 1400); last = now; D.full = fade >= 1;
    const t = now / 1000, x = cx * CITY.slide + Math.sin(t * .11) * 5, y = cy * CITY.slide + Math.cos(t * .083) * 5;
    g.globalAlpha = fade; g.drawImage(CITY.im, x - CITY.w / 2, y - CITY.h / 2, CITY.w, CITY.h);
    g.globalAlpha = fade * .94;
    const T = 46, n = Math.floor(t / T + .35), u = (t / T + .35 - n) * 2 - 1, d = n % 2 ? 1 : -1, a = (n * 1.7 % 1 - .5) * .7, wx = cx * .66 + d * u * 1250;
    if (Math.abs(wx - cx) < W / S / 2 + 260) { const c = d * Math.cos(a), s = d * Math.sin(a), k = 1 + .025 * Math.sin(t * 1.1); g.save(); g.transform(c, s, -s, c, wx, cy * .66 + (n * 97 % 5 - 2) * 90 + d * u * 1250 * Math.tan(a)); g.drawImage(WHALE.im, -230 * k, -112 / k, 460 * k, 224 / k); g.restore(); }
    g.globalAlpha = 1;
  };
  // the lit part of the grid round the ship fades out evenly instead of ending in a ragged square
  D.halo = (g, me, col) => { const r = g.createRadialGradient(me.x, me.y, 30, me.x, me.y, 292); r.addColorStop(0, col); r.addColorStop(.45, col + '88'); r.addColorStop(1, col + '00'); return r; };
  return D;
})();
