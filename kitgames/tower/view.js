// Wobble Tower view, built from kit blocks: backdrop (3 depth layers + stars), materials (4 crate types), juice (dust, shake, pops), character (the crane worker).
import { W, HOLD_Y, topX, stable } from './rules.js';
import { makeBackdrop } from '../../kit/backdrop.js'; import { materialCanvas, materialKinds } from '../../kit/material.js'; import { createJuice, spring } from '../../kit/juice.js'; import { createCharacter } from '../../kit/character.js';
const bd = makeBackdrop({ seed: 11, sky: { low: [[0, '#2a3b6e'], [0.5, '#e08a5a'], [1, '#f4c98a']], high: [[0, '#050a1c'], [0.5, '#1d2b5a'], [1, '#4a3a7a']], over: 45 }, stars: { from: 0.35 },
  layers: [{ kind: 'clouds', depth: 0.18, y: 0.4, color: '#ffe9cf', mid: '#f6c9a0', shade: '#c98aa0', alpha: 0.75, soft: true, size: 1.2 }, { kind: 'skyline', depth: 0.1, y: 0.86, color: '#6a5a8a', high: '#1d1f3f', tall: 1.5 }, { kind: 'clouds', depth: 0.45, y: 0.7, color: '#fff0d8', mid: '#f2b88a', shade: '#b8728a', alpha: 0.95, size: 0.8 }, { kind: 'skyline', depth: 0.25, y: 0.93, color: '#3e3358', high: '#10102a', windows: '#ffd27a' }],
  extras: [{ kind: 'birds', from: 10, y: 0.3 }, { kind: 'moon', from: 14, x: 0.78, y: 0.2 }, { kind: 'plane', from: 16, y: 0.16 }] });
const j = createJuice(), crew = createCharacter({ suit: '#3a8fb8', hat: '#f2c230' }), sq = [], KIND = (i) => materialKinds[i % 4], SEAT = ['#e8553a', '#3aa8e8', '#e8c53a', '#6bd45a'];
let last = null, camY = 0, res = 0, L = { K: 30, c: { w: 390, h: 780 }, camY: 0, gf: 0.86 }, t = 0;
const X = (x) => L.c.w * (0.5 + (L.c.shift || 0)) + x * L.K, Y = (y) => L.c.h * L.gf - (y - L.camY) * L.K;
let bodies = [], slides = [], slowT = 0, perfectLabel = null;
const weakest = (xs) => { let b = 1, m = -1; for (let i = 1; i < xs.length; i++) { let c = 0; for (let k = i; k < xs.length; k++) c += xs[k]; const v = Math.abs(c / (xs.length - i) - xs[i - 1]); if (v > m) { m = v; b = i; } } return Math.max(1, Math.min(b, xs.length - 1)); };
export const event = (ev, s) => {
  const K = L.K;
  if (ev.type === 'drop') crew.pull(1);
  if (ev.type === 'slip') { slides.push({ x: ev.x, y: ev.y, vx: ev.dir * 2.6, vy: 2.5, a: 0, w: ev.dir * 5, kind: KIND(s.xs.length) }); j.shake(9); j.burst(X(ev.x + ev.dir * 1), Y(ev.y), { n: 8, speed: 120, dir: ev.dir > 0 ? -0.4 : Math.PI + 0.4, spread: 1, color: '#6a4420', grav: 400, life: 0.7, size: K * 0.07, round: false }); j.burst(X(ev.x), Y(ev.y), { n: 22, speed: 190, color: '#e6d4b0', grav: 220, life: 1, size: K * 0.13 }); crew.react('shock', 1.1); j.pop(ev.helmets > 0 ? 'HELMET LOST' : 'LAST HELMET!', X(0), Y(s.xs.length + 3), { size: K * 0.8, color: '#ff8a6a' }); }
  if (ev.type === 'land') { const i = s.xs.length - 1; (sq[i] ||= spring(260, 12)).kick(-9 - 6 * ev.power); j.shake(ev.perfect ? 3 : 5 + 9 * ev.power);
    for (const d of [-1, 1]) j.burst(X(ev.x + d), Y(ev.y - 0.5), { n: 8, speed: 90 + 70 * ev.power, dir: d > 0 ? -0.25 : Math.PI + 0.25, spread: 0.7, color: '#e6d4b0', grav: 130, life: 0.65, size: K * 0.11 });
    if (ev.perfect) { j.flash(0.3); j.shake(9); const r = K * (1.6 + 0.25 * Math.min(4, ev.combo)); j.ring(X(ev.x), Y(ev.y), { r, color: '#fff2a0', width: 8, life: 0.55 }); j.ring(X(ev.x), Y(ev.y), { r: r * 0.6, color: '#ffffff', width: 4, life: 0.4 }); j.burst(X(ev.x), Y(ev.y), { n: 16, speed: 170, color: '#ffe27a', life: 0.6, size: K * 0.08 }); perfectLabel = { t: 0, combo: ev.combo, x: ev.x, y: ev.y }; crew.react('cheer', 0.9); }
    else { const side = Math.sign(ev.dx) || 1; if (Math.abs(ev.dx) > 0.35) { j.burst(X(ev.x + side * 1.0), Y(ev.y - 0.4), { n: 7, speed: 130, dir: side > 0 ? -0.5 : Math.PI + 0.5, spread: 1, color: '#6a4420', grav: 420, life: 0.7, size: K * 0.07, round: false }); crew.react('nervous', 0.8); } else if (s.xs.length > 9) crew.react('nervous', 1.2); } }
  if (ev.type === 'topple') { j.shake(26); crew.react('cover', 4); slowT = 0; const n = s.xs.length; let bad = n; for (let i = 1; i < n; i++) if (!stable(s.xs.slice(0, i + 1))) { bad = i; break; } if (bad >= n) bad = Math.max(1, Math.min(weakest(s.xs), n >> 2));
    const sw = (i) => (i === 0 ? 0 : topX(s) - s.xs[n - 1]) * Math.pow(i / Math.max(1, n), 1.5), dir = Math.sign(s.xs[n - 1] - s.xs[Math.max(0, bad - 1)]) || 1;
    bodies = []; for (let i = bad; i < n; i++) bodies.push({ i, x: s.xs[i] + sw(i), y: i + 0.5, a: 0, vx: dir * (1.2 + Math.random() * 2.5 + (i - bad) * 0.3), vy: 1 + Math.random() * 3, w: dir * (1.5 + Math.random() * 3), r: 0 });
    for (let k = 0; k < 3; k++) j.burst(X(ev.x), Y(ev.y), { n: 14, speed: 200, color: '#e6d4b0', grav: 200, life: 0.9, size: K * 0.14 }); }
};
const vr = (i, k) => (((i + 1) * 2654435761 + k * 40503) >>> 0) / 4294967296;
export function draw(g, s, c) {
  if (s !== last) { last = s; camY = 0; sq.length = 0; bodies = []; slides = []; } const dt = Math.min(0.05, c.dt || 0.016); t += dt; const n = s.xs.length;
  const land = c.w > c.h * 1.3; res += (((c.phase === 'results' || c.phase === 'menu') ? 1 : 0) - res) * Math.min(1, dt * 4); const K0 = Math.min(c.w / 9.2, c.h / 14.5), K = K0 + (Math.min(K0, c.h * (c.phase === 'menu' ? (land ? 0.74 : 0.3) : 0.32) / (n + (land && c.phase === 'menu' ? 2.5 : 1.5))) - K0) * res, tgt = s.topple ? Math.max(0, n * 0.5 - 4) : Math.max(0, n - 4); camY += (tgt - camY) * Math.min(1, dt * (s.topple ? 1.2 : 3)); L = { K, c, camY: camY * (1 - res), gf: c.phase === 'menu' && land ? 0.9 : 0.86 - 0.36 * res }; j.update(dt); crew.update(dt); sq.forEach((q) => q?.update(dt));
  j.begin(g); bd.draw(g, c, { climb: L.camY, t, dy: (L.gf - 0.86) * c.h });
  // street with a lamp (warm glow, left)
  const gy = Y(0); g.fillStyle = '#2b2233'; g.fillRect(-20, gy, c.w + 40, c.h); g.fillStyle = '#4a3a55'; g.fillRect(-20, gy, c.w + 40, Math.max(5, K * 0.18)); for (let r = 0; r < Math.ceil((c.h - gy) / (K * 0.3)) + 1; r++) for (let x = -20 - (r % 2) * K * 0.55; x < c.w + 20; x += K * 1.1) { const v = vr(r * 31 + ((x / K) | 0), 5); g.fillStyle = `rgb(${52 + v * 26 | 0},${40 + v * 20 | 0},${64 + v * 26 | 0})`; g.fillRect(x, gy + K * (0.35 + 0.3 * r), K * 1.04, K * 0.26); }
  g.fillStyle = 'rgba(255,214,130,.16)'; g.beginPath(); g.ellipse(X(3.2), gy + K * 0.9, K * 1.6, K * 0.22, 0, 0, 6.283); g.fill(); g.fillStyle = 'rgba(160,190,255,.14)'; g.beginPath(); g.ellipse(X(-1.5), gy + K * 1.5, K * 1.2, K * 0.16, 0, 0, 6.283); g.fill();
  { const lx = X(-4.6), top = gy - K * 4.2, gl = g.createRadialGradient(lx, top, 2, lx, top, K * 3); gl.addColorStop(0, 'rgba(255,214,130,.55)'); gl.addColorStop(1, 'rgba(255,214,130,0)'); g.fillStyle = gl; g.fillRect(lx - K * 3, top - K * 3, K * 6, K * 6); g.fillStyle = '#14100c'; g.fillRect(lx - 2, top, 4, gy - top); g.fillRect(lx - K * 0.3, top - 3, K * 0.6, 6); g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(lx, top - 2, K * 0.16, 0, 6.283); g.fill(); }
  const lean = s.topple ? 0 : topX(s) - s.xs[n - 1], sw = (i) => (i === 0 ? 0 : lean) * Math.pow(i / Math.max(1, n), 1.5);
  const crate = (x, y, a, kind, sy, tint, i, shadow) => { const w = W * K * (0.97 + 0.06 * vr(i, 1)), h = K * (0.98 + 0.04 * vr(i, 2)); g.save(); g.translate(X(x), Y(y) + K / 2); g.rotate(a + (vr(i, 3) - 0.5) * 0.026);
    if (shadow) { const sg = g.createLinearGradient(0, 0, 0, K * 0.3); sg.addColorStop(0, 'rgba(8,4,20,.45)'); sg.addColorStop(1, 'rgba(8,4,20,0)'); g.fillStyle = sg; g.fillRect(-w / 2, 0, w, K * 0.3); }
    g.scale(1 + (1 - sy) * 0.5, sy); g.drawImage(materialCanvas(kind, Math.round(W * K), Math.round(K)), -w / 2, -h, w, h); g.fillStyle = 'rgba(20,8,40,.2)'; g.fillRect(w * 0.36, -h, w * 0.14, h); if (tint) { g.fillStyle = tint; g.fillRect(-w / 2 + 3, -h + 2, w - 6, h * 0.07); } g.restore(); };
  g.save(); g.translate(X(0), gy); g.rotate(s.topple ? 0 : lean / Math.max(3, n) * 0.55); g.translate(-X(0), -gy);   // the whole tower leans with the sway
  for (let i = 0; i < n; i++) { if (s.topple && bodies.some((b) => b.i === i)) continue; const slope = (sw(Math.min(n, i + 1)) - sw(i)); const a = slope * 0.2 + Math.sin(t * 5 + i * 0.7) * 0.004 * Math.min(1, n / 8);
    if (Y(i + 0.5) < -K * 2) continue; crate(s.xs[i] + sw(i), i + 0.5, a, KIND(i), 1 + (sq[i]?.x || 0) * 0.02, i ? SEAT[(s.start + i - 1) % s.n] : null, i, i > 0); }
  g.restore();
  if (s.topple) { const k = slowT < 1.6 ? 0.45 : 1; slowT += dt; const d = dt * k;   // slow motion tumble with real spin
    for (const b of bodies) { b.vy -= 22 * d; b.x += b.vx * d; b.y += b.vy * d; b.a += b.w * d; if (b.y < 0.5) { b.y = 0.5; if (b.vy < -2) j.burst(X(b.x), Y(0), { n: 6, speed: 90, dir: -Math.PI / 2, spread: 2.4, color: '#e6d4b0', grav: 100, life: 0.5, size: K * 0.1 }); b.vy *= -0.32; b.vx *= 0.72; b.w *= 0.6; } }
    for (const b of bodies) crate(b.x, b.y, b.a, KIND(b.i), 1, null, b.i, false); }
  for (const b of slides) { b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; crate(b.x, b.y, b.a, b.kind, 1, null, 7, false); } slides = slides.filter((b) => Y(b.y) < c.h + K * 2);
  if (!s.end) { const h = s.hand, ay = n + HOLD_Y + 2.4, sx = X(h.x), S = K * 1.75, ry = Y(ay), wob = Math.abs(lean), look = Math.max(-1, Math.min(1, (topX(s) - h.x)));
    g.fillStyle = '#2a2630'; g.fillRect(-20, ry - 6, c.w + 40, 12); g.fillStyle = '#4a4552'; g.fillRect(-20, ry - 6, c.w + 40, 3);
    const cw = S * 1.7, ch = S * 1.25; g.fillStyle = '#d6a02a'; g.fillRect(sx - cw / 2, ry - ch * 0.5, cw, ch); g.fillStyle = '#5a6a88'; g.fillRect(sx - cw * 0.4, ry - ch * 0.4, cw * 0.8, ch * 0.6); g.strokeStyle = '#14100c'; g.lineWidth = 3; g.strokeRect(sx - cw / 2, ry - ch * 0.5, cw, ch);
    if (crew.mood === 'calm' && (wob > 0.5 || n > 12)) crew.react('nervous', 0.3);
    crew.draw(g, sx, ry - S * 0.2, S * 0.9, t, look, 0.8, { lean: Math.max(-1, Math.min(1, look * 0.8)) });
    g.fillStyle = '#c28a1a'; g.fillRect(sx - cw / 2, ry + ch * 0.3, cw, ch * 0.2); g.strokeRect(sx - cw / 2, ry + ch * 0.3, cw, ch * 0.2);
    if (!s.topple) { if (!h.fall) { g.strokeStyle = '#14100c'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx, ry + ch * 0.5); g.lineTo(sx, Y(h.y + 0.5)); g.stroke(); }
      crate(h.x, h.y, h.fall ? 0 : Math.sin(t * 3) * 0.03, KIND(n), 1, SEAT[s.turn % 4], n, false); } }
  if (c.phase === 'menu') { j.end(g); return; }
  g.fillStyle = '#fff2a0'; g.strokeStyle = '#14100c'; g.lineWidth = 7; g.textAlign = 'left'; g.font = `${Math.round(K * 1.9)}px Impact,sans-serif`; g.textBaseline = 'alphabetic';
  const tot = s.score.reduce((a, b) => a + b, 0), txt = s.n > 1 ? 'P' + (s.turn + 1) + '  ' + s.score[s.turn] : String(tot); g.strokeText(txt, 14, K * 2.2); g.fillText(txt, 14, K * 2.2);
  for (let k = 0; k < 3; k++) { const hx = 14 + K * 0.85 + k * K * 1.9, hy = K * 3.5, r = K * 0.78, on = k < s.helmets; g.fillStyle = on ? '#f2c230' : 'rgba(20,16,12,.55)'; g.strokeStyle = '#14100c'; g.lineWidth = 3; g.beginPath(); g.arc(hx, hy, r, Math.PI, 0); g.fill(); g.stroke(); g.fillRect(hx - r * 1.15, hy - 1, r * 2.3, r * 0.28); g.strokeRect(hx - r * 1.15, hy - 1, r * 2.3, r * 0.28); if (on) { g.fillStyle = '#fff8'; g.beginPath(); g.ellipse(hx - r * 0.35, hy - r * 0.55, r * 0.3, r * 0.14, -0.5, 0, 6.283); g.fill(); } }
  if (s.topple > 1.3 && !s.end0) { const u = Math.min(1, (s.topple - 1.3) / 0.35); g.save(); g.globalAlpha = u; g.textAlign = 'center'; g.font = `${Math.round(K * (1.5 + 0.5 * (1 - u)))}px Impact,sans-serif`; g.lineWidth = 8; g.strokeStyle = '#14100c'; g.fillStyle = '#ff8a6a'; const tx = 'FELL AT ' + (s.xs.length - 1); g.strokeText(tx, c.w / 2, c.h * 0.3); g.fillText(tx, c.w / 2, c.h * 0.3); g.restore(); }
  if (perfectLabel) { const q = perfectLabel; q.t += dt; if (q.t > 1.1) perfectLabel = null; else { const u = q.t / 1.1, sz = K * (0.75 + 0.14 * Math.min(q.combo, 8)) * (1 + Math.max(0, 0.25 - q.t) * 2), side = X(q.x) > c.w * 0.5 ? -1 : 1, tx = Math.max(sz * 2, Math.min(c.w - sz * 2, X(q.x) + side * (K * 3.4 + sz))), ty = Y(q.y + 0.8) - u * K * 1.5;
      g.save(); g.globalAlpha = Math.min(1, (1 - u) * 2.2); g.textAlign = 'center'; g.font = `${sz}px Impact,sans-serif`; g.lineWidth = 6; g.strokeStyle = '#14100c'; g.fillStyle = q.combo > 2 ? '#ffd23a' : '#fff2a0'; const tx1 = q.combo > 1 ? 'x' + q.combo : 'PERFECT'; g.strokeText(tx1, tx, ty); g.fillText(tx1, tx, ty); if (q.combo > 1) { g.font = `${sz * 0.45}px Impact,sans-serif`; g.strokeText('PERFECT', tx, ty - sz * 0.85); g.fillText('PERFECT', tx, ty - sz * 0.85); } g.restore(); } }
  j.end(g);
}
