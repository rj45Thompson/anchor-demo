const C = PanelCore, cv = document.getElementById('c'), g = cv.getContext('2d'), $ = (i) => document.getElementById(i);
const RELAY = 'https://phonepad-relay.tami-play.workers.dev';
let G = null, cfg = { hu: 1, ai: 1, lv: 2 }, humans = [], fx = [], pops = [], mood = [], moodT = [], shake = [], over = null, phones = null, W = 0, H = 0, DPR = 1, paused = false;
const KEYMAP = [{ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyZ: 'swap', Space: 'swap', KeyX: 'raise' }, { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyF: 'swap', KeyG: 'raise' }];
function seg(id, vals, key) { const el = $(id); el.innerHTML = ''; vals.forEach(v => { const b = document.createElement('button'); b.className = 'opt' + (cfg[key] === v ? ' on' : ''); b.textContent = v; b.onclick = () => { cfg[key] = v; if (key !== 'lv' && cfg.hu + cfg.ai > 4) { if (key === 'hu') cfg.ai = 4 - cfg.hu; else cfg.hu = 4 - cfg.ai; } if (cfg.hu + cfg.ai < 2) cfg.ai = 1; build(); }; el.appendChild(b); }); }
function build() { seg('hu', [1, 2, 3, 4], 'hu'); seg('ai', [0, 1, 2, 3], 'ai'); seg('lv', [1, 2, 3, 4, 5], 'lv'); }
function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; }
addEventListener('resize', resize);
function start() {
  const n = cfg.hu + cfg.ai; G = C.newGame(n, (Date.now() & 0xffff) || 7); humans = []; for (let i = 0; i < cfg.hu; i++) humans.push(i);
  fx = []; pops = []; mood = G.players.map(() => 'idle'); moodT = G.players.map(() => 0); shake = G.players.map(() => 0); over = null; paused = false;
  $('menu').hidden = true; $('menubtn').style.display = 'block'; $('raise').style.display = matchMedia('(pointer:coarse)').matches ? 'block' : 'none';
}
$('start').onclick = start;
$('menubtn').onclick = () => { $('menu').hidden = false; paused = true; };
$('raise').onpointerdown = () => { if (G) C.input(G.players[0], 'raise'); };
addEventListener('keydown', (e) => { if (!G) return; const e2 = e.code; for (let i = 0; i < 2; i++) { const k = KEYMAP[i][e2]; if (k && humans.includes(i) && (cfg.hu > 1 || i === 0 || true)) { if (cfg.hu === 1 && i === 1) { C.input(G.players[0], k); } else if (humans.includes(i)) C.input(G.players[i], k); e.preventDefault(); } }
  if (e.code === 'Enter' && over) start(); });
// touch: tap moves the cursor, a sideways drag swaps
let drag = null;
function boardRect(i) { return L[i]; }
let L = [];
cv.addEventListener('pointerdown', (e) => { if (!G || over) { if (over) start(); return; } const c = cellAt(0, e.clientX, e.clientY); if (c) { drag = { x: e.clientX, c, done: false }; G.players[0].cur.x = Math.min(C.COLS - 2, c.x); G.players[0].cur.y = Math.max(1, c.y); } });
cv.addEventListener('pointermove', (e) => { if (!drag || drag.done) return; const r = L[0], dx = e.clientX - drag.x; if (Math.abs(dx) > r.s * .55) { const p = G.players[0], x = dx > 0 ? drag.c.x : drag.c.x - 1; p.cur.x = Math.max(0, Math.min(C.COLS - 2, x)); p.cur.y = Math.max(1, drag.c.y); C.swap(p); drag.done = true; } });
addEventListener('pointerup', () => { drag = null; });
function cellAt(i, px, py) { const r = L[i]; if (!r) return null; const x = Math.floor((px - r.x) / r.s), y = Math.floor((r.y + r.h - py) / r.s + (G.players[i].scroll) - 0); if (x < 0 || x >= C.COLS || y < 0 || y >= C.ROWS) return null; return { x, y: y + 1 > C.ROWS - 1 ? C.ROWS - 1 : y + 1 }; }
// layout: boards in one row, or 2x2 on portrait with 3-4 boards
function layout() { const n = G.players.length, port = H > W, cols = n <= 2 && !(port && n === 2 && false) ? n : (port ? 2 : n), rows = Math.ceil(n / cols);
  const top = H > 500 ? 70 : 52; const cw = W / cols, ch = (H - 8) / rows; L = [];
  for (let i = 0; i < n; i++) { const hdr = Math.min(ch * .22, 60); const s = Math.max(8, Math.min((cw - 14) / C.COLS, (ch - hdr - 6) / (C.ROWS - 1)));
    const bw = s * C.COLS, bh = s * (C.ROWS - 1), cx = (i % cols) * cw + cw / 2, cy0 = Math.floor(i / cols) * ch;
    const hh = Math.min(ch - bh - 8, s * 6), top0 = cy0 + (ch - bh - hh) / 2;
    L.push({ x: cx - bw / 2, y: top0 + hh, w: bw, h: bh, s, hdr: top0, hh }); } }
function frame(t) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = '#2b2140'; g.fillRect(0, 0, W, H);
  if (G) { layout(); if (!paused && !over) tickGame(); draw(t); }
  requestAnimationFrame(frame);
}
let acc = 0, last = 0; function tickGame() { const now = performance.now(); acc += Math.min(100, now - (last || now)); last = now; while (acc >= 16.67) { acc -= 16.67; stepAll(); } }
function stepAll() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  G.players.forEach((p, i) => { if (i >= humans.length) { const k = C.aiAct(p, cfg.lv); if (k) C.input(p, k); } else readPad(pads, i); });
  C.step(G);
  G.players.forEach((p, i) => { for (const ev of p.events) {
    if (ev.type === 'match') { mood[i] = 'cheer'; moodT[i] = 40; const r = L[i]; if (r) for (const k of ev.cells) burst(r.x + (k % 10 + .5) * r.s, r.y + r.h - (Math.floor(k / 10) - p.scroll) * r.s, r.s); if (ev.chain > 1) pops.push({ i, txt: 'x' + ev.chain + ' CHAIN', t: 60 }); else if (ev.n > 3) pops.push({ i, txt: ev.n + ' COMBO', t: 50 }); }
    if (ev.type === 'garbageBreak') { shake[i] = 8; }
    if (ev.type === 'dead') { mood[i] = 'dead'; moodT[i] = 99999; } }
    if (moodT[i] > 0 && --moodT[i] === 0) mood[i] = 'idle'; if (shake[i] > 0) shake[i]--;
    if (p.incoming.length && mood[i] === 'idle' && Math.random() < .002) { mood[i] = 'hurt'; moodT[i] = 30; } });
  if (G.over && !over) { over = { w: G.winner }; $('menubtn').style.display = 'none'; }
}
const edge = {};
function readPad(pads, i) { const gp = pads.find(q => q.seat === i); if (!gp) return; const b = n => !!gp.buttons[n]?.pressed, m = { left: b(14), right: b(15), up: b(12), down: b(13), swap: b(0), raise: b(1) };
  for (const k in m) { const key = i + k; if (m[k] && !edge[key]) C.input(G.players[i], k); edge[key] = m[k]; } }
function burst(x, y, s) { for (let n = 0; n < 5; n++) fx.push({ x, y, vx: (Math.random() - .5) * 4, vy: -Math.random() * 4 - 1, c: ['#ffd24a', '#fff', '#ff6b5b', '#4fd6a0'][n % 4], t: 28, s: s * .18 }); }
function draw(t) {
  const n = G.players.length;
  G.players.forEach((p, i) => { const r = L[i], s = r.s, sh = shake[i] ? (Math.random() - .5) * 4 : 0;
    g.save(); g.translate(sh, 0);
    g.fillStyle = '#1b1432'; g.fillRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8); g.fillStyle = '#251b40'; g.fillRect(r.x, r.y, r.w, r.h);
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    const base = r.y + r.h, off = p.scroll * s;
    for (let rr = 0; rr < C.ROWS; rr++) for (let c = 0; c < C.COLS; c++) { const k = p.grid[rr][c]; if (!k || k.g) continue;
      const x = r.x + c * s, y = base - (rr + (rr === 0 ? 0 : 0)) * s - s + off + (rr >= 0 ? 0 : 0) - 0;
      const yy = base - rr * s + off; // row rr occupies [yy-s, yy]
      drawBlock(g, x, yy - s, s, k.t, { dim: rr === 0, flash: k.st === 3 && Math.floor(t / 60) % 2 === 0, sq: k.st === 3 ? (1 - k.tm / C.CLEAR) : 0, mood: k.st === 3 ? 'happy' : '' }); }
    for (const id in p.garb) { const q = p.garb[id]; drawRock(g, r.x + q.x * s, base - (q.y + q.h) * s + off, q.w * s, q.h * s, s); }
    if (p.alive) { const cx = r.x + p.cur.x * s, cy = base - p.cur.y * s + off - s; g.strokeStyle = '#fff7e6'; g.lineWidth = Math.max(2, s * .1); g.strokeRect(cx + 1, cy + 1, s * 2 - 2, s - 2); g.strokeStyle = '#ffd24a'; g.lineWidth = Math.max(1, s * .05); g.strokeRect(cx + 4, cy + 4, s * 2 - 8, s - 8); }
    if (!p.alive) { g.fillStyle = 'rgba(20,16,42,.7)'; g.fillRect(r.x, r.y, r.w, r.h); }
    g.restore();
    // incoming rocks warning
    const inc = p.incoming.reduce((a, q) => a + q.w * q.h, 0); if (inc) { g.fillStyle = '#9a9ab0'; for (let k = 0; k < Math.min(6, Math.ceil(inc / 3)); k++) g.fillRect(r.x + k * s + 3, r.y - s * .5, s - 6, s * .3); }
    g.restore();
    // header: fighter + score
    const fs = Math.max(2, r.hh / 11); drawFighter(g, r.x + r.w * .22, r.hdr + r.hh - 4, fs, i, mood[i], t);
    g.fillStyle = '#fff7e6'; g.font = '800 ' + Math.max(11, Math.min(18, s * .7)) + 'px "Trebuchet MS",sans-serif'; g.textAlign = 'right';
    g.fillText((i < humans.length ? 'P' + (i + 1) : 'CPU') + ' ' + p.score, r.x + r.w, r.hdr + r.hh * .5); g.textAlign = 'left'; });
  for (const q of pops) { const r = L[q.i]; g.fillStyle = '#ffd24a'; g.strokeStyle = '#14102a'; g.lineWidth = 4; g.font = '800 ' + Math.max(14, r.s * .8) + 'px "Trebuchet MS",sans-serif'; g.textAlign = 'center'; const y = r.y + r.h * .4 - (60 - q.t) * .6; g.strokeText(q.txt, r.x + r.w / 2, y); g.fillText(q.txt, r.x + r.w / 2, y); g.textAlign = 'left'; q.t--; }
  pops = pops.filter(q => q.t > 0);
  for (const f of fx) { f.x += f.vx; f.y += f.vy; f.vy += .3; f.t--; g.fillStyle = f.c; g.fillRect(f.x, f.y, f.s, f.s); } fx = fx.filter(f => f.t > 0);
  if (over) { g.fillStyle = 'rgba(20,16,42,.7)'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd24a'; g.textAlign = 'center'; g.font = '800 ' + Math.min(44, W / 9) + 'px "Trebuchet MS",sans-serif';
    g.fillText(over.w < 0 ? 'DRAW' : (over.w < humans.length ? 'P' + (over.w + 1) : 'CPU') + ' WINS', W / 2, H / 2); g.font = '700 ' + Math.min(20, W / 20) + 'px sans-serif'; g.fillStyle = '#fff7e6'; g.fillText('tap or press Enter to play again', W / 2, H / 2 + 36); g.textAlign = 'left'; }
}
// phones as pads
$('phones').onclick = async () => { try { if (!phones) { const { PhonePad } = await import(RELAY + '/phonepad-host.js'); phones = await PhonePad.start({ relay: RELAY, layout: 'pad', seats: 4, labels: { b0: 'Swap', b1: 'Raise' } }); }
  phones.drawQR($('qr'), 5); $('qrbox').hidden = false; $('qrcode').textContent = phones.code; cfg.hu = Math.max(cfg.hu, 2); build(); } catch (e) { $('phones').textContent = 'PHONES OFFLINE'; } };
build(); resize(); requestAnimationFrame(frame);
window.__pop = { start, cfg, get G() { return G; } };
