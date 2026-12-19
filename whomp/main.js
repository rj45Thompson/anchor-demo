import { CamSetup, CameraSource, FakeSource, cursor, plate } from '../gameui/camsetup.js';
import { Lane, ROUND, HOLES, KINDS, level } from './core.js';
const $ = (id) => document.getElementById(id), cv = $('c'), g = cv.getContext('2d');
const q = new URLSearchParams(location.search);
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
let W = 0, H = 0, DPR = 1;
function size() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); }
addEventListener('resize', size); size();

let mode = 'menu', n = 1, touchN = 1, lanes = [], t = 0, hub = null, lock = null, cur = [], fx = [], cells = [], over = null, paused = false;
const best = +localStorage.getItem('whomp-best') || 0; $('best').textContent = best ? `BEST LANE: ${best}` : '';

function layout() {
  const cols = n === 1 ? 1 : n === 2 ? (W > H ? 2 : 1) : n === 3 ? (W > H ? 3 : 2) : (W > H ? 4 : 2), rows = Math.ceil(n / cols);
  cells = []; const top = 44, cw = W / cols, ch = (H - top) / rows;
  for (let i = 0; i < n; i++) cells.push({ x: (i % cols) * cw, y: top + Math.floor(i / cols) * ch, w: cw, h: ch });
}
const holeXY = (c, i) => ({ x: c.x + c.w * (0.26 + 0.48 * (i % 2)), y: c.y + c.h * (0.32 + 0.25 * Math.floor(i / 2)), r: Math.min(c.w * 0.2, c.h * 0.12) });

function start(players, hubIn, lockIn) {
  n = players; hub = hubIn; lock = lockIn; mode = 'play'; t = 0; over = null; fx = []; paused = false;
  const seed = (Math.random() * 1e9) | 0; lanes = Array.from({ length: n }, () => new Lane(seed));
  cur = Array.from({ length: n }, () => ({ l: { x: .5, y: .5, px: .5, py: .5, v: 0 }, r: { x: .5, y: .5, px: .5, py: .5, v: 0 } }));
  $('menu').hidden = true; $('pause').hidden = false; layout();
  window.__whomp = { lanes, cells: () => cells, holeXY, get t() { return t; }, mode: () => mode, cur };
}
const setup = new CamSetup({
  players: 4, source: q.get('fake') ? window.__fakeSource || (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined,
  fallbackLabel: 'USE TOUCH', onReady: (h, l) => start(Math.max(1, l.n), h, l), onCancel: () => { $('menu').hidden = false; },
});
window.__setup = setup;
$('cam').onclick = () => { $('menu').hidden = true; setup.open(); };
$('touch').onclick = () => { if (touchN === 1 && $('touch').dataset.go) { start(+$('touch').dataset.go, null, null); return; } };
$('touch').onclick = () => { touchN = touchN % 4 + 1; $('touch').textContent = `TOUCH, ${touchN} PLAYER${touchN > 1 ? 'S' : ''}`; $('touch').dataset.go = touchN; clearTimeout(window.__tt); window.__tt = setTimeout(() => { if (mode === 'menu') start(touchN, null, null); }, 900); };
$('pause').onclick = () => { if (hub) { mode = 'menu'; $('pause').hidden = true; setup.recalibrate(); setup.o.onReady = (h, l) => { hub = h; lock = l; mode = 'play'; $('pause').hidden = false; }; } else { mode = 'menu'; $('pause').hidden = true; $('menu').hidden = false; } };

// pointer fallback: each pointer is a hand, a tap or a swipe strikes the hole under it
const ptr = new Map();
function pointer(e, down) {
  if (mode !== 'play' || hub) return;
  const i = cells.findIndex((c) => e.clientX >= c.x && e.clientX < c.x + c.w && e.clientY >= c.y && e.clientY < c.y + c.h); if (i < 0) return;
  if (down) for (let k = 0; k < HOLES; k++) { const h = holeXY(cells[i], k); if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < h.r * 1.6) strike(i, k, e.clientX, e.clientY); }
  cur[i].r.x = (e.clientX - cells[i].x) / cells[i].w; cur[i].r.y = (e.clientY - cells[i].y) / cells[i].h;
}
cv.addEventListener('pointerdown', (e) => pointer(e, true)); cv.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') pointer(e, true); });

function strike(i, k, x, y) {
  const r = lanes[i].strike(k, t); if (!r) return;
  fx.push({ x, y, t: 0, r, lane: i });
  navigator.vibrate?.(r === 'wrong' ? 80 : 12);
}
function hands(dt, now) {
  const ps = hub.poll(now);
  for (let i = 0; i < n; i++) {
    const p = ps[i]; if (!p) continue;
    const c = cursor(p, lock, i);
    for (const s of ['l', 'r']) {
      const h = cur[i][s], nx = c[s].x, ny = c[s].y;
      if (nx !== h.x || ny !== h.y) { h.v = Math.hypot(nx - h.px, ny - h.py) / Math.max(dt, 1 / 60); h.px = nx; h.py = ny; }
      h.x = nx; h.y = ny;
      if (h.v > 0.9) for (let k = 0; k < HOLES; k++) {
        const ho = holeXY(cells[i], k), cx = cells[i].x + h.x * cells[i].w, cy = cells[i].y + h.y * cells[i].h;
        if (Math.hypot(cx - ho.x, cy - ho.y) < ho.r * 1.5) strike(i, k, ho.x, ho.y);
      }
    }
  }
}
let last = performance.now(), ft = [];
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t0 = performance.now();
  if (mode === 'play') {
    t += dt;
    if (hub) hands(dt, now);
    for (const L of lanes) L.update(dt, t);
    if (t >= (+q.get('round') || ROUND)) { mode = 'over'; over = lanes.map((L) => L.score); const b = Math.max(...over); if (b > best) localStorage.setItem('whomp-best', b); $('menu').hidden = false; $('menu').querySelector('h1').textContent = lanes.length > 1 ? `PLAYER ${over.indexOf(b) + 1} WINS` : `${b} POINTS`; $('best').textContent = over.map((s, i) => `P${i + 1}: ${s}`).join('   '); $('pause').hidden = true; }
  }
  draw(dt);
  ft.push(performance.now() - t0); if (ft.length > 300) ft.shift(); window.__ft = ft;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- drawing: everything is drawn with paths, no images ----------
const P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'];
function mole(x, y, r, kind, rise, age) {
  g.save(); g.beginPath(); g.rect(x - r * 1.6, y - r * 3, r * 3.2, r * 3 + r * 0.35); g.clip();
  const by = y + r * (1 - rise) * 2.2;
  if (kind === 'decoy') {
    g.fillStyle = '#35502e'; for (let a = 0; a < 14; a++) { const an = a / 14 * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(an - .12) * r, by - r * 0.7 + Math.sin(an - .12) * r); g.lineTo(x + Math.cos(an) * r * 1.5, by - r * 0.7 + Math.sin(an) * r * 1.5); g.lineTo(x + Math.cos(an + .12) * r, by - r * 0.7 + Math.sin(an + .12) * r); g.fill(); }
    g.fillStyle = '#6a8a4a'; g.beginPath(); g.arc(x, by - r * 0.7, r, 0, 7); g.fill();
    g.fillStyle = '#e8dcc0'; g.fillRect(x - r * .55, by - r * 0.95, r * .4, r * .22); g.fillRect(x + r * .15, by - r * 0.95, r * .4, r * .22);
    g.fillStyle = '#14100c'; g.fillRect(x - r * .4, by - r * 0.9, r * .2, r * .16); g.fillRect(x + r * .3, by - r * 0.9, r * .2, r * .16); g.fillRect(x - r * .4, by - r * .35, r * .8, r * .1);
  } else {
    g.fillStyle = kind === 'gold' ? '#d9a82b' : '#7a5a3a'; g.beginPath(); g.ellipse(x, by - r * 0.5, r * 1.05, r * 1.35, 0, 0, 7); g.fill();
    g.fillStyle = kind === 'gold' ? '#8a6a14' : '#4a3520'; g.beginPath(); g.arc(x - r * .85, by - r * 1.5, r * .3, 0, 7); g.arc(x + r * .85, by - r * 1.5, r * .3, 0, 7); g.fill();
    g.fillStyle = '#e8b0a0'; g.beginPath(); g.ellipse(x, by - r * .35, r * .48, r * .36, 0, 0, 7); g.fill();
    g.fillStyle = '#14100c'; g.beginPath(); g.arc(x, by - r * .5, r * .12, 0, 7); g.arc(x - r * .4, by - r * .95, r * .13, 0, 7); g.arc(x + r * .4, by - r * .95, r * .13, 0, 7); g.fill();
    if (kind === 'gold') { g.fillStyle = '#fff2a0'; g.fillRect(x - r * .9, by - r * 1.7, r * .25, r * .25); }
  }
  g.restore();
}
function draw(dt) {
  g.fillStyle = '#14100c'; g.fillRect(0, 0, W, H);
  if (mode === 'menu' || !cells.length) return;
  g.font = '700 26px Impact,sans-serif'; g.textBaseline = 'middle';
  const rem = Math.max(0, (+q.get('round') || ROUND) - t); g.fillStyle = rem < 10 ? '#d9573a' : '#e8dcc0'; g.textAlign = 'center'; g.fillText(`${Math.ceil(rem)}`, W / 2, 22);
  const lv = level(t); g.font = '14px system-ui'; g.fillStyle = '#8a7d63'; g.textAlign = 'left'; g.fillText(`SPEED ${(1.45 / lv.up).toFixed(1)}x`, 10, 22);
  lanes.forEach((L, i) => {
    const c = cells[i];
    g.fillStyle = i % 2 ? '#2b3a22' : '#2f4025'; g.fillRect(c.x, c.y, c.w, c.h);
    g.strokeStyle = P[i]; g.lineWidth = 4; g.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
    for (let k = 0; k < HOLES; k++) {
      const h = holeXY(c, k); g.fillStyle = '#4a3a24'; g.beginPath(); g.ellipse(h.x, h.y + h.r * .1, h.r * 1.35, h.r * .55, 0, 0, 7); g.fill();
      g.fillStyle = '#0c0906'; g.beginPath(); g.ellipse(h.x, h.y, h.r * 1.1, h.r * .42, 0, 0, 7); g.fill();
      const m = L.holes[k]; if (m) { const rise = Math.min(1, m.age / 0.12, (m.life - m.age) / 0.12 + (m.hit ? 0 : 0)); mole(h.x, h.y, h.r * (m.kind === 'gold' ? .85 : 1), m.kind, Math.max(0, Math.min(1, rise)), m.age); if (m.hit) { g.fillStyle = m.kind === 'decoy' ? 'rgba(200,40,30,.4)' : 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(h.x, h.y - h.r, h.r * 1.3, 0, 7); g.fill(); } }
      g.fillStyle = '#2f4025'; g.beginPath(); g.ellipse(h.x, h.y + h.r * .45, h.r * 1.2, h.r * .3, 0, 0, 7); g.fill();
    }
    g.fillStyle = P[i]; g.textAlign = 'left'; g.font = '700 24px Impact,sans-serif'; g.fillText(`P${i + 1}  ${L.score}`, c.x + 12, c.y + 22);
    if (L.combo > 1) { g.font = '700 18px Impact,sans-serif'; g.fillText(`x${L.mult}  ${L.combo} IN A ROW`, c.x + 12, c.y + 46); }
    if (hub) for (const s of ['l', 'r']) { const h = cur[i][s]; g.strokeStyle = h.v > 0.9 ? '#fff' : P[i]; g.lineWidth = 4; g.beginPath(); g.arc(c.x + h.x * c.w, c.y + h.y * c.h, 16, 0, 7); g.stroke(); g.fillStyle = P[i]; g.fillRect(c.x + h.x * c.w - 3, c.y + h.y * c.h - 3, 6, 6); }
  });
  fx = fx.filter((f) => (f.t += dt) < 0.6);
  for (const f of fx) { g.globalAlpha = 1 - f.t / 0.6; g.font = '700 30px Impact,sans-serif'; g.textAlign = 'center'; g.fillStyle = f.r === 'wrong' ? '#e8553a' : '#fff2a0'; g.fillText(f.r === 'wrong' ? '-25' : f.r === 'gold' ? 'GOLD!' : 'WHOMP', f.x, f.y - 40 - f.t * 60); g.globalAlpha = 1; }
}
