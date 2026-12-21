import { CamSetup, FakeSource, plate } from '../gameui/camsetup.js';
import { Lane, Roller, RINGS, BALLS } from './core.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), cv = $('c'), g = cv.getContext('2d');
for (const [k, v] of [['--plate', plate('#e8dcc0', '#14100c', '#8a7d63')], ['--platedn', plate('#cdbf9d', '#14100c', '#8a7d63')], ['--plateq', plate('#3a3026', '#e8dcc0', '#b3441f')]]) document.documentElement.style.setProperty(k, v);
let W = 0, H = 0, mode = 'menu', n = 1, touchN = 1, lanes = [], hub = null, lock = null, cells = [], rl = [], drags = new Map(), fx = [];
const best = +localStorage.getItem('ringroll-best') || 0; $('best').textContent = best ? `BEST: ${best}` : '';
function layout() {
  const cols = n === 1 ? 1 : n === 2 ? (W > H ? 2 : 1) : n === 3 ? (W > H ? 3 : 2) : (W > H ? 4 : 2), rows = Math.ceil(n / cols), cw = W / cols, ch = (H - 40) / rows; cells = [];
  for (let i = 0; i < n; i++) cells.push({ x: (i % cols) * cw, y: 40 + Math.floor(i / cols) * ch, w: cw, h: ch });
}
function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); layout(); }
addEventListener('resize', size); size();
function start(players, h, l) { n = players; hub = h; lock = l; mode = 'play'; lanes = Array.from({ length: n }, () => new Lane()); rl = Array.from({ length: n }, () => ({ l: new Roller(), r: new Roller() })); layout(); $('menu').hidden = true; $('pause').hidden = false; window.__ring = { lanes, mode: () => mode, shoot: (i, p, a) => lanes[i]?.shoot(p, a) }; }
const setup = new CamSetup({ players: 4, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'USE TOUCH', onReady: (h, l) => start(Math.max(1, l.n), h, l), onCancel: () => { $('menu').hidden = false; } });
window.__setup = setup;
$('cam').onclick = () => { $('menu').hidden = true; setup.open(); };
$('touch').onclick = () => { touchN = touchN % 4 + 1; $('touch').textContent = `TOUCH, ${touchN} PLAYER${touchN > 1 ? 'S' : ''}`; clearTimeout(window.__tt); window.__tt = setTimeout(() => { if (mode === 'menu') start(touchN, null, null); }, 900); };
$('pause').onclick = () => { mode = 'menu'; $('pause').hidden = true; if (hub) { setup.recalibrate(); setup.o.onReady = (h, l) => { hub = h; lock = l; mode = 'play'; $('pause').hidden = false; }; } else $('menu').hidden = false; };
addEventListener('pointerdown', (e) => { if (mode !== 'play' || hub) return; const i = cells.findIndex((c) => e.clientX >= c.x && e.clientX < c.x + c.w && e.clientY >= c.y && e.clientY < c.y + c.h); if (i >= 0) drags.set(e.pointerId, { i, x: e.clientX, y: e.clientY }); });
const lift = (e) => { const d = drags.get(e.pointerId); if (!d) return; drags.delete(e.pointerId); const dy = d.y - e.clientY; if (e.type === 'pointerup' && dy > 20) lanes[d.i].shoot(dy / (cells[d.i].h * 0.3) * 0.75 / 0.75, (e.clientX - d.x) / dy); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
const P = ['#d9a82b', '#5aa0c8', '#c8506a', '#8fbf6a'];
let last = performance.now(); window.__ft = [];
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; const t0 = performance.now();
  if (mode === 'play') {
    if (hub) { const ps = hub.poll(now); for (let i = 0; i < n; i++) { const p = ps[i]; if (!p) continue; const asp = p.asp, sp = lock.span[i];
      for (const [s, h, sh] of [['l', p.lh, p.ls], ['r', p.rh, p.rs]]) { const t = rl[i][s].feed(h.y, h.x * asp, sh.x * asp, lock.shoulderY[i], sp, dt); if (t) { lanes[i].shoot(t.p, t.a); navigator.vibrate?.(10); } } } }
    lanes.forEach((L, i) => L.update(dt, { land: (s) => { fx.push({ i, t: 0, pts: s.pts, kind: s.kind }); navigator.vibrate?.(s.pts >= 50 ? 60 : 20); } }));
    if (lanes.every((L) => L.over)) { mode = 'over'; const sc = lanes.map((L) => L.score), b = Math.max(...sc); if (b > best) localStorage.setItem('ringroll-best', b); $('menu').hidden = false; $('menu').querySelector('h1').textContent = n > 1 ? `PLAYER ${sc.indexOf(b) + 1} WINS` : `${b} POINTS`; $('best').textContent = sc.map((s, i) => `P${i + 1}: ${s}`).join('   '); $('pause').hidden = true; }
  }
  draw(dt, now); window.__ft.push(performance.now() - t0); if (window.__ft.length > 300) window.__ft.shift();
}
requestAnimationFrame(frame);
function draw(dt, now) {
  g.fillStyle = '#14100c'; g.fillRect(0, 0, W, H); if (mode === 'menu' || !cells.length) return;
  fx = fx.filter((f) => (f.t += dt) < 1);
  cells.forEach((c, i) => { const L = lanes[i]; if (L) lane(c, L, i, now); });
}
function lane(c, L, i, now) {
  const cx = c.x + c.w / 2, top = c.y + 52, bw = Math.min(c.w * 0.3, c.h * 0.26), by = top + bw * 1.1;   // board centre
  g.save(); g.beginPath(); g.rect(c.x + 3, c.y + 3, c.w - 6, c.h - 6); g.clip();
  g.fillStyle = '#241b13'; g.fillRect(c.x, c.y, c.w, c.h);
  // the lane: a wooden ramp in perspective, from the player's feet up to the board
  const ly0 = c.y + c.h - 8, ly1 = by + bw * 1.5, w0 = c.w * 0.5, w1 = c.w * 0.16;
  g.fillStyle = '#7d5a34'; g.beginPath(); g.moveTo(cx - w0, ly0); g.lineTo(cx - w1, ly1); g.lineTo(cx + w1, ly1); g.lineTo(cx + w0, ly0); g.fill();
  g.strokeStyle = '#4a3320'; g.lineWidth = 2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(cx + k * w0 / 3, ly0); g.lineTo(cx + k * w1 / 3, ly1); g.stroke(); }
  // the board: rings, biggest first, each with its number
  const ring = (rr) => bw * rr / 1.6 * 1.25;
  [...RINGS].reverse().forEach(([rr, v], k) => { g.fillStyle = ['#b3441f', '#d9a82b', '#e8dcc0', '#5aa0c8', '#8a7d63', '#3a3026'][5 - RINGS.findIndex((x) => x[1] === v)]; g.beginPath(); g.ellipse(cx, by, ring(rr), ring(rr) * 0.8, 0, 0, 7); g.fill(); g.strokeStyle = '#14100c'; g.lineWidth = 3; g.stroke(); });
  g.fillStyle = '#14100c'; g.font = '700 13px Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; RINGS.forEach(([rr, v], k) => { const r0 = k ? ring(RINGS[k - 1][0]) : 0; g.fillText(v, cx, by - ((r0 + ring(rr)) / 2) * 0.8 * (k ? 1 : 0)); });
  // the ball: waits at the foot of the lane, or runs up and hops onto the board
  const s = L.shot; let bx = cx, byy = ly0 - 34, r = bw * 0.2;
  if (s) { const u = Math.min(1, s.t / 1.5), up = Math.min(1, u / 0.45); if (u < 0.45) { byy = ly0 - 34 + (ly1 - ly0 + 34) * up; bx = cx + s.lx * w1 * 0.4 * up; r *= 1 - 0.6 * up; } else { const v = (u - 0.45) / 0.55, tx = cx + s.lx * ring(1) / 1.1 * 0.9, ty = by + s.ly * ring(1) / 1.1 * 0.7; bx = cx + (tx - cx) * v; byy = ly1 + (ty - ly1) * v - Math.sin(v * Math.PI) * bw * 0.9; r = bw * 0.08 * (1 - 0.3 * v); } }
  if (!(L.left === 0 && !s && L.over)) { g.fillStyle = '#e8dcc0'; g.beginPath(); g.arc(bx, byy, Math.max(3, r), 0, 7); g.fill(); g.strokeStyle = '#14100c'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#8a7d63'; g.beginPath(); g.arc(bx - r * 0.3, byy - r * 0.3, Math.max(1, r * 0.3), 0, 7); g.fill(); }
  g.restore();
  g.strokeStyle = P[i]; g.lineWidth = 4; g.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
  g.fillStyle = P[i]; g.textAlign = 'left'; g.font = '700 26px Impact,sans-serif'; g.fillText(`P${i + 1}  ${L.score}`, c.x + 12, c.y + 24);
  for (let k = 0; k < BALLS; k++) { g.fillStyle = k < L.left ? P[i] : '#3a3026'; g.beginPath(); g.arc(c.x + 18 + k * 15, c.y + 46, 5, 0, 7); g.fill(); }
  if (!L.over && L.left === BALLS && !s) { g.textAlign = 'center'; g.font = '700 20px Impact,sans-serif'; g.fillStyle = '#e8dcc0'; g.fillText(hub ? 'ROLL IT UNDERHAND' : 'DRAG UP, LET GO', cx, c.y + c.h - 18); }
  if (L.over) { g.textAlign = 'center'; g.font = '700 34px Impact,sans-serif'; g.fillStyle = P[i]; g.fillText('DONE', cx, c.y + c.h * 0.6); }
  for (const f of fx) if (f.i === i) { g.globalAlpha = 1 - f.t; g.textAlign = 'center'; g.font = `700 ${f.pts ? 46 : 28}px Impact,sans-serif`; g.fillStyle = f.pts >= 50 ? '#fff2a0' : '#e8dcc0'; g.fillText(f.pts ? `+${f.pts}` : f.kind === 'long' ? 'TOO HARD' : f.kind === 'short' ? 'TOO SOFT' : 'MISS', cx, c.y + c.h * 0.55 - f.t * 40); g.globalAlpha = 1; }
}
