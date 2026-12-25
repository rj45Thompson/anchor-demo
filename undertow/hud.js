// The pads and the score block step back while something is under them: to 35 % quickly, back in .3 seconds. They are drawn
// before shots and enemies (Hud.under), so nothing that can hurt you is ever hidden; the round buttons of the page (BOMB, SOUND, PAUSE)
// cannot be drawn under an enemy, so they fade the same way. Upright the score block is one row: score, ships, bombs.
// ?zone=2, 3 or 4 starts a run in that zone (for tests and stills); such a run saves no score.
window.Hud = (() => {
  const a = {l: 1, r: 1, score: 1}, LOW = .35, btn = {}, Z = +new URLSearchParams(location.search).get('zone');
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
    if (upright()) go('score', box(o, 8, 8, 168, 50), dt); else go('score', box(o, 8, 8, 190, 126), dt);
    if (now > look) { look = now + 500; rects = ['#bBomb', '#bSound', '#bPause'].map((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return [e, r.left, r.top, r.right, r.bottom, q]; }); }
    for (const [e, x0, y0, x1, y1, q] of rects) { const h = state === 'play' && x1 > x0 && box(o, x0, y0, x1, y1); if (h !== !!btn[q]) { btn[q] = h; e.style.transition = `opacity ${h ? .1 : .3}s`; e.style.opacity = h ? LOW : ''; } }
  }
  const ship = (g, x, y, s) => { if (art['player-ship']) g.drawImage(art['player-ship'], x, y, s, s); else { g.fillStyle = '#fff'; g.fillRect(x, y + 3, s * .7, s * .7); } };
  const dot = (g, x, y, r) => { g.fillStyle = '#ffb020'; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); };
  const shade = (g, w, h) => { const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, '#02030ac0'); r.addColorStop(.7, '#02030a99'); r.addColorStop(1, '#02030a00'); g.fillStyle = r; g.fillRect(0, 0, w, h); };   // a dark patch, so the lights of the city do not run through the numbers
  function block(g) {
    const sc = Math.round(score), txt = sc.toLocaleString('en-US'), x0 = 14, F = (w, px) => { g.font = `${w} ${px}px Chakra Petch,sans-serif`; };
    g.save(); if (upright()) shade(g, 170, 52); else shade(g, 215, 128); g.textAlign = 'left'; g.shadowColor = '#4df3ff'; g.shadowBlur = 10; g.fillStyle = '#eef';
    if (upright()) {   // one row, as high as the buttons beside it; the thin line under it is the multiplier
      F(800, 24); const w = g.measureText(txt).width, all = w + 74, k = Math.min(1, (W - 236) / all);
      g.translate(x0, 38); g.scale(k, k); g.fillText(txt, 0, 0); g.shadowBlur = 0; F(700, 16);
      ship(g, w + 8, -18, 21); g.fillText(lives, w + 30, -1); dot(g, w + 51, -7, 6); g.fillStyle = '#eef'; g.fillText(bombs, w + 61, -1);
      g.fillStyle = '#ffffff22'; g.fillRect(0, 7, all, 3); g.fillStyle = mult >= 4 ? '#ffe14d' : '#4df3ff'; g.fillRect(0, 7, all * (mult - 1) / 9, 3); g.restore(); return;
    }
    const ahead = tops.filter((r) => !r.me && r.s > sc), nxt = ahead.length ? Math.min(...ahead.map((r) => r.s)) : 0, top = 10, mw = 130;
    F(800, 30); g.fillText(txt, x0, top + 28); g.shadowBlur = 0; F(700, 13); g.fillStyle = '#9fe9ff';
    g.fillText(tops.length ? `RANK ${ahead.length + 1}${nxt ? ' · NEXT ' + nxt.toLocaleString('en-US') : ' · TOP RUN'}` : `BEST ${best.toLocaleString('en-US')}`, x0, top + 46);
    g.fillStyle = '#ffffff22'; g.fillRect(x0, top + 54, mw, 7); g.fillStyle = mult >= 4 ? '#ffe14d' : '#4df3ff'; g.fillRect(x0, top + 54, mw * (mult - 1) / 9, 7); g.fillStyle = '#eef'; g.fillText(`x${mult.toFixed(1)}`, x0 + mw + 8, top + 62);
    for (let i = 0; i < lives; i++) ship(g, x0 + i * 26, top + 70, 24);
    for (let i = 0; i < bombs; i++) dot(g, x0 + 8 + i * 20, top + 108, 7);
    g.restore();
  }
  // the block is a small picture, drawn again only when one of its values changes
  const pic = document.createElement('canvas'), pg = pic.getContext('2d'), PW = 240, PH = 140, was = [], val = [];
  function card(g, d) {
    val[0] = Math.round(score); val[1] = Math.round(mult * 20); val[2] = lives; val[3] = bombs; val[4] = W; val[5] = H; val[6] = d; val[7] = tops.length; val[8] = best; val[9] = !!art['player-ship']; val[10] = document.fonts?.status;
    let same = true; for (let i = 0; i < val.length; i++) if (val[i] !== was[i]) { same = false; was[i] = val[i]; }
    if (!same) { pic.width = PW * d; pic.height = PH * d; pg.setTransform(d, 0, 0, d, 0, 0); block(pg); }
    g.globalAlpha = a.score; g.drawImage(pic, 0, 0, PW, PH); g.globalAlpha = 1;
  }
  // called inside the arena's transform, before shots and enemies
  function under(g, dt, now) {
    if (state !== 'play' && state !== 'paused') return;
    tick(dt, now); const d = c.width / W; g.save(); g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    card(g, d); if (touch && state === 'play') drawSticks(); g.restore();
  }
  return {a, test: Z > 1 && Z < 5, from, under, bonus: () => zone !== z0};
})();
