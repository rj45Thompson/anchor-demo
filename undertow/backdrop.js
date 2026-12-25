// The drowned city under the arena: one dark painted picture that slides slower than the ship, and a whale that crosses
// in front of the lights. Violet, and a colour of its own in each zone (TINT), laid over the picture once when a zone comes near. Picture only.
// index.html calls Deep.draw() before the grid. On by default since round 4 (graded 4.35 against 4.2 for the sheet); ?bg=sheet shows the old dark sheet. Our own render (art/deep-SOURCES.txt); it loads beside
// the game and fades in. The title screen shows the same place at full light (deep-title.webp) and fades to the dark one when a run starts. In play two drawImage calls a frame at most (one more while a zone fades in); it takes the place of the sheet.
window.Deep = (() => {
  const D = {on: new URLSearchParams(location.search).get('bg') === null || new URLSearchParams(location.search).get('bg') === 'city', full: false};
  if (!D.on) return D;
  const CITY = {src: 'art/deep-city.webp', w: 1480, h: 1300, slide: .8}, WHALE = {src: 'art/deep-whale.webp'}, TITLE = {src: 'art/deep-title.webp'}, LINES = {src: 'art/deep-lines.webp'};
  let fade = 0, last = 0, dimmed = false, lit = 0;   // lit: how much of the title's full light shows
  const cover = document.querySelector('#cover'), veil = 'radial-gradient(ellipse 58% 62% at 50% 50%,#02030ad0 0%,#02030ac4 60%,#02030a00 100%)';   // on the title it is dark only behind the words
  // Fetched beside the game's own files at low priority; a failed load is tried again (after .5, 1, 2, 4, then every 8 seconds) until it is there.
  const load = (l, n = 0) => { const im = new Image(); im.fetchPriority = 'low'; im.src = l.src + (n ? '?again=' + n : ''); im.decode().then(() => window.createImageBitmap ? createImageBitmap(im) : im).then((b) => { l.im = b; }).catch(() => setTimeout(load, Math.min(8000, 500 * 2 ** n), l, n + 1)); };
  load(TITLE); load(CITY); load(WHALE); load(LINES);
  const TINT = [null, ['#3a62ff', .72, .23], ['#b03a86', .55, 0], ['#7f9fa8', .7, .15]];   // violet, deep blue, plum, moonlight: colour, strength, and how much darker (blue and grey light hide the enemies more)
  const wash = (src, [col, k, dark], lines) => {
    const im = document.createElement('canvas'), x = im.getContext('2d'), fill = (op, a, c) => { x.globalCompositeOperation = op; x.globalAlpha = a; x.fillStyle = c; x.fillRect(0, 0, im.width, im.height); };
    im.width = src.width; im.height = src.height; fill('source-over', 1, '#000'); x.drawImage(src, 0, 0); if (k) fill('color', k, col); if (dark) fill('source-over', dark, '#000');
    if (lines) { x.globalCompositeOperation = 'source-over'; x.globalAlpha = .2; x.drawImage(lines, 0, 0, im.width, im.height); }   // the lines of bridge and wheel a fifth darker, their bulbs not
    x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(src, 0, 0); return im;   // the whale keeps its outline
  };
  const PLAIN = ['#000', 0, 0], side = () => W > H;   // sideways bridge and wheel stand in the middle of the play
  const whole = () => !!WHALE.im && (!side() || !!LINES.im);   // is all there that the picture is made of?
  const bake = (z) => ({z, land: side(), done: whole(), im: TINT[z] || side() ? wash(CITY.im, TINT[z] || PLAIN, side() && LINES.im) : CITY.im, whale: TINT[z] && WHALE.im ? wash(WHALE.im, TINT[z]) : null});
  let cur = null, old = null, mix = 1, calm = 0, asked = false;
  let ready = [], turned = false; const warm = [];   // the picture of each zone, and pictures the graphics card has not seen yet
  const need = (z) => { if (turned !== side()) { turned = side(); ready = []; } if (ready[z]) return ready[z]; const q = bake(z); if (q.done) ready[z] = q; return q; };
  // Made behind the title, one zone per idle moment
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, {timeout: 1500}) : (f) => setTimeout(f, 150);
  const ahead = () => { if (state !== 'menu') { asked = false; return; } const z = [0, 1, 2, 3].find((k) => !ready[k]); if (z === undefined) return; const q = need(z); warm.push(q.im); if (q.whale || !z) warm.push(q.whale || WHALE.im); idle(ahead); };
  const pick = (step) => {   // the picture of this zone, the one before it fading out; if PLAY came too soon the next one is made 3 seconds into the zone
    const z = zone % 4;
    if (!cur || cur.land !== side() || (!cur.done && whole()) || (cur.z !== z && state === 'menu')) { cur = need(z); old = null; mix = 1; } else if (cur.z !== z) { old = cur; cur = need(z); mix = calm = 0; }
    mix = Math.min(1, mix + step / 1200); if (mix >= 1) old = null;
    if (state === 'play' && calm < 3000 && (calm += step) >= 3000) need((z + 1) % 4);
  };
  // called inside the arena's own transform (world units, camera at cx, cy); W, H, S as in index.html
  D.draw = (g, cx, cy, W, H, S, now) => {
    let hid = false; const menu = state === 'menu', step = last ? Math.min(60, now - last) : 0;
    if (!CITY.im && !(menu && TITLE.im)) { D.full = false; return; }   // the sheet stands in
    if (menu !== !!cover.style.background) cover.style.background = menu ? veil : '';
    lit = !TITLE.im ? 0 : menu ? Math.min(1, lit + step / 700) : Math.max(0, lit - step / 900);
    if (!menu && !lit) TITLE.im = null;   // the title comes only once
    if (!dimmed && fade > 0) { dimmed = true; for (const z of ZONES) z.grid = z.grid.slice(0, 7) + '33'; }   // the grid a little fainter once there is something to see under it
    if (!last) last = now; if (CITY.im) fade = Math.min(1, fade + step / 700); last = now; D.full = fade >= 1 || lit >= 1;
    const t = now / 1000, x = cx * CITY.slide + Math.sin(t * .11) * (5 + 7 * lit) - 20 * lit, y = cy * CITY.slide + Math.cos(t * .083) * 5; gx = x; gy = y;
    if (CITY.im && lit < 1) { pick(step); for (const [q, k] of old ? [[old, 1], [cur, mix]] : [[cur, 1]]) { g.globalAlpha = fade * k; g.drawImage(q.im, x - CITY.w / 2, y - CITY.h / 2, CITY.w, CITY.h); } }
    if (menu && lit >= 1 && CITY.im && WHALE.im && LINES.im) {
      if (!asked) { asked = true; idle(ahead); }
      // Whatever is drawn for the very first time holds up a slow phone, .4 to .7 s in all when it comes at PLAY. So all of it is drawn once here, one thing a frame, and the title covers it.
      if (warm.length) { hid = true; g.globalAlpha = 1; g.drawImage(warm.shift(), x - CITY.w / 2, y - CITY.h / 2, CITY.w, CITY.h); } else if (ready.length > 3) hid = !!window.Hud?.warm(g, now);
    }
    if (lit) { g.globalAlpha = hid ? .998 : lit * lit * (3 - 2 * lit);   // not quite 1: a full cover would let the browser skip what lies under it
      g.drawImage(TITLE.im, x - CITY.w / 2, y - CITY.h / 2, CITY.w, CITY.h); }
    g.globalAlpha = fade * .94;
    const T = 46, n = Math.floor(t / T + .35), u = (t / T + .35 - n) * 2 - 1, d = n % 2 ? 1 : -1, a = (n * 1.7 % 1 - .5) * .7, wx = cx * .66 + d * u * 1250;
    if (WHALE.im && Math.abs(wx - cx) < W / S / 2 + 260) { const c = d * Math.cos(a), s = d * Math.sin(a), k = 1 + .025 * Math.sin(t * 1.1); g.save(); g.transform(c, s, -s, c, wx, cy * .66 + (n * 97 % 5 - 2) * 90 + d * u * 1250 * Math.tan(a)); for (const [q, m] of old ? [[old, 1], [cur, mix]] : [[cur, 1]]) { g.globalAlpha = fade * .94 * m; g.drawImage(q?.whale || WHALE.im, -230 * k, -112 / k, 460 * k, 224 / k); } g.restore(); }
    g.globalAlpha = 1;
  };
  D.glow = 2.5;
  // the grid is weaker over the bright outer parts of the city (gx, gy: the middle of the picture)
  let gx = 0, gy = 0;
  // cyan and green lines look far brighter than magenta ones of the same strength: even them out
  const known = {}, even = (col) => known[col] ??= (() => { const [r, h, b] = [1, 3, 5].map((i) => (parseInt(col.slice(i, i + 2), 16) / 255) ** 2.2); return Math.min(1, Math.sqrt(.25 / (.2126 * r + .7152 * h + .0722 * b))); })();
  D.rim = () => side() ? [1, .68, 1, .85][zone % 4] : 1;   // sideways the bright cyan or green frame of the arena is what an enemy at its edge is hardest to see against
  D.grid = (g, col) => { if (!CITY.im) return col; const a = parseInt(col.slice(7), 16) * (1 - .6 * lit) * even(col), h = (k) => col.slice(0, 7) + Math.round(a * k).toString(16).padStart(2, '0'), r = g.createRadialGradient(gx, gy, 280, gx, gy, 640); r.addColorStop(0, h(1)); r.addColorStop(1, h(.55)); return r; };
  // the lit part of the grid round the ship fades out evenly instead of ending in a ragged square, and is weaker over those same bright parts
  D.halo = (g, me, col) => { const k = even(col) * (1 - .4 * Math.min(1, Math.max(0, (Math.hypot(me.x - gx, me.y - gy) - 280) / 360))), h = (v) => col + Math.round(255 * v * k).toString(16).padStart(2, '0'), r = g.createRadialGradient(me.x, me.y, 30, me.x, me.y, 292); r.addColorStop(0, h(1)); r.addColorStop(.45, h(.5)); r.addColorStop(1, h(0)); return r; };
  return D;
})();
