// The pads and the score block step back while something is under them: to 35 % quickly, back in .3 seconds. They are drawn
// before shots and enemies (Hud.under), so nothing that can hurt you is ever hidden; the round buttons of the page (BOMB, SOUND, PAUSE)
// cannot be drawn under an enemy, so they fade the same way. The score is one row at the top: score, ships, bombs; sideways also the multiplier and the rank.
// ?zone=2, 3 or 4 starts a run in that zone (for tests and stills); such a run saves no score.
window.Hud = (() => {
  const a = {l: 1, r: 1, score: 1, ships: 1, mult: 1, rank: 1}, LOW = .35, btn = {}, Z = +new URLSearchParams(location.search).get('zone');
  let z0 = 0, rects = [], look = 0;
  const upright = () => W < H;
  const from = () => { if (Z > 1 && Z < 5) { zone = Z - 1; t = zone * 40; } z0 = zone; zoneT = 2; };
  // things on the screen as circles; is one of them over a box or a pad?
  // (only those near the edges, where the pads, the score and the buttons are, unless a thumb is down: a pad stands where the thumb landed; one list, used again every frame)
  const list = []; let len = 0, still = true;
  const add = (x, y, r) => { const X = (x - cx) * S + W / 2, Y = (y - cy) * S + H / 2; if (still && Y > 190 && Y < H - 230 || X < -90 || Y < -90 || X > W + 90 || Y > H + 90) return; list[len++] = X; list[len++] = Y; list[len++] = r * S; };
  const things = () => { len = 0; still = !sticks.l && !sticks.r; for (const f of foes) add(f.x, f.y, foeSize(f) * .45); for (const s of shots) add(s.x, s.y, 4); for (const c of crys) add(c.x, c.y, c.r); for (const p of picks) add(p.x, p.y, 13); return list; };
  const box = (o, x0, y0, x1, y1) => { for (let i = 0; i < len; i += 3) if (o[i] > x0 - o[i + 2] && o[i] < x1 + o[i + 2] && o[i + 1] > y0 - o[i + 2] && o[i + 1] < y1 + o[i + 2]) return true; return false; };
  const disc = (o, x, y, r) => { for (let i = 0; i < len; i += 3) if ((o[i] - x) ** 2 + (o[i + 1] - y) ** 2 < (r + o[i + 2]) ** 2) return true; return false; };
  const go = (k, hit, dt) => { a[k] = hit ? Math.max(LOW, a[k] - dt * (1 - LOW) / .1) : Math.min(1, a[k] + dt * (1 - LOW) / .3); };
  function tick(dt, now) {
    const o = things(), pad = (k, x) => { const s = sticks[k]; go(k, disc(o, s ? s.x0 : x, s ? s.y0 : H - 104, 64), dt); };
    if (touch) { pad('l', 112); pad('r', W - 112); }
    for (const [n, l, r] of cut) go(n, box(o, Math.max(10, l), 14, n === 'score' ? Math.min(r, wide) : r, 48), dt);
    if (now > look) { look = now + 500; rects = ['#bBomb', '#bSound', '#bPause'].map((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return [e, r.left, r.top, r.right, r.bottom, q]; }); }
    for (const [e, x0, y0, x1, y1, q] of rects) { const h = state === 'play' && x1 > x0 && box(o, x0, y0, x1, y1); if (h !== !!btn[q]) { btn[q] = h; e.style.transition = `opacity ${h ? .1 : .3}s`; e.style.opacity = h ? LOW : ''; } }
  }
  const ship = (g, x, y, s) => { if (art['player-ship']) g.drawImage(art['player-ship'], x, y, s, s); else { g.fillStyle = '#fff'; g.fillRect(x, y + 3, s * .7, s * .7); } };
  const dot = (g, x, y, r) => { g.fillStyle = '#ffb020'; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); };
  const shade = (g, w, h) => { const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, '#02030ac0'); r.addColorStop(.7, '#02030a99'); r.addColorStop(1, '#02030a00'); g.fillStyle = r; g.fillRect(0, 0, w, h); };   // a dark patch, so the lights of the city do not run through the numbers
  // One row at the top left, as high as the buttons beside it: score, ships, bombs, multiplier; the thin line under it is the multiplier too.
  // Sideways there is room for the rank as well, and only the piece that something is under steps back, not the whole row.
  let cut = [], wide = 160;   // the pieces: name, left, right
  function block(g) {
    const sc = Math.round(score), txt = sc.toLocaleString('en-US'), up = upright(), F = (w, px) => { g.font = `${w} ${px}px Chakra Petch,sans-serif`; };
    g.save(); g.textAlign = 'left'; F(800, up ? 24 : 28); const w = g.measureText(txt).width, all = w + (up ? 74 : 122), k = Math.min(1, (W - 236) / all);
    wide = 14 + all * k; cut = up ? [['score', 0, PW]] : [['score', 0, 14 + (w + 5) * k], ['ships', 14 + (w + 5) * k, 14 + (w + 79) * k], ['mult', 14 + (w + 79) * k, wide + 14]]; shade(g, wide + 14, 52); g.save(); g.translate(14, 38); g.scale(k, k);
    g.shadowColor = '#4df3ff'; g.shadowBlur = 10; g.fillStyle = '#eef'; F(800, up ? 24 : 28); g.fillText(txt, 0, 0); g.shadowBlur = 0; F(700, 16);
    ship(g, w + 8, -18, 21); g.fillText(lives, w + 30, -1); dot(g, w + 51, -7, 6); g.fillStyle = '#eef'; g.fillText(bombs, w + 61, -1);
    if (!up) { g.fillStyle = mult >= 4 ? '#ffe14d' : '#9fe9ff'; g.fillText(`x${mult.toFixed(1)}`, w + 84, -1); }
    g.fillStyle = '#ffffff22'; g.fillRect(0, 7, all, 3); g.fillStyle = mult >= 4 ? '#ffe14d' : '#4df3ff'; g.fillRect(0, 7, all * (mult - 1) / 9, 3); g.restore();
    if (!up) {
      const ahead = tops.filter((r) => !r.me && r.s > sc), nxt = ahead.length ? Math.min(...ahead.map((r) => r.s)) : 0;
      const line = tops.length ? `RANK ${ahead.length + 1}${nxt ? ' · NEXT ' + nxt.toLocaleString('en-US') : ' · TOP RUN'}` : best ? `BEST ${best.toLocaleString('en-US')}` : '';
      F(700, 13); const lw = g.measureText(line).width, x = Math.ceil(wide) + 20;
      if (line && x + lw < Math.min(PW, W - 236)) { cut.push(['rank', wide + 14, x + lw + 5]); g.fillStyle = '#02030a99'; g.fillRect(x - 5, 21, lw + 10, 22); g.fillStyle = '#9fe9ff'; g.fillText(line, x, 37); }
    }
    g.restore();
  }
  // the row is a small picture, drawn again only when one of its values changes
  const pic = document.createElement('canvas'), pg = pic.getContext('2d'), PW = 520, PH = 52, was = [], val = [];
  function card(g, d) {
    val[0] = Math.round(score); val[1] = Math.round(mult * 20); val[2] = lives; val[3] = bombs; val[4] = W; val[5] = H; val[6] = d; val[7] = tops.length; val[8] = best; val[9] = !!art['player-ship']; val[10] = document.fonts?.status;
    let same = true; for (let i = 0; i < val.length; i++) if (val[i] !== was[i]) { same = false; was[i] = val[i]; }
    if (!same) { pic.width = PW * d; pic.height = PH * d; pg.setTransform(d, 0, 0, d, 0, 0); block(pg); }
    for (const [n, l, r] of cut) { g.globalAlpha = a[n]; g.drawImage(pic, l * d, 0, (r - l) * d, PH * d, l, 0, r - l, PH); } g.globalAlpha = 1;
  }
  // the first look of everything that PLAY brings, one thing a call, for the title to cover (see backdrop.js); false when all is done
  const firsts = [(g, d) => card(g, d), (g, d, now) => { const z = zoneT; zoneT = 2; drawHUD(now); zoneT = z; }, () => { if (touch) drawSticks(); },
    (g) => { let x = 60; for (const k in art) { const r = g.createRadialGradient(x, 200, 0, x, 200, 40); r.addColorStop(0, '#4df3ff55'); r.addColorStop(1, '#4df3ff00'); g.fillStyle = r; g.globalCompositeOperation = 'lighter'; g.fillRect(x - 40, 160, 80, 80); sprite(art[k], x, 200, 66, .5); x += 60; } }];
  function warm(g, now) {
    if (!firsts.length || Object.keys(art).length < 5 || document.fonts?.status === 'loading') return false;
    const d = c.width / W; g.save(); g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; firsts.shift()(g, d, now); g.restore(); return true;
  }
  // called inside the arena's transform, before shots and enemies
  function under(g, dt, now) {
    if (state !== 'play' && state !== 'paused') return;
    tick(dt, now); const d = c.width / W; g.save(); g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    card(g, d); if (touch && state === 'play') drawSticks(); g.restore();
  }
  return {a, test: Z > 1 && Z < 5, from, under, warm, bonus: () => zone !== z0};
})();
