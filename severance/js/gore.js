// Blood, chunks, splats, paperwork. All of it in world units (1000 tall); main.js sets the transform.
import { clipPoly, centroid, polyArea, segInPoly, HIT, SPRITE_W, SPRITE_H, H } from './core.js';
import { makeCanvas, drawLimb } from './art.js';
import { INNARDS } from './cast.js';

const TAU = Math.PI * 2;
const REDS = ['#c8060f', '#a3040b', '#e3141c', '#7d0006'];
const PAPER = ['#fdfaf0', '#e9dc6a', '#9fd28d', '#f2a2b4', '#9cc7e8'];
const pick = (a) => a[(Math.random() * a.length) | 0];

export class Gore {
  constructor() {
    this.blood = true;
    this.lite = false;
    this.drops = []; this.pieces = []; this.paper = []; this.lens = []; this.limbs = new Map();
    this.words = []; this.ghosts = []; this.pool = 0; this.t = 0;
    this.decal = null; this.dscale = 0.5; this.fadeT = 0;
    this.W = 1000;
  }

  resize(W) {
    this.W = W;
    const old = this.decal;
    this.decal = makeCanvas(Math.max(2, Math.round(W * this.dscale)), Math.round(H * this.dscale));
    if (old) this.decal.getContext('2d').drawImage(old, 0, 0, this.decal.width, this.decal.height);
  }

  clear() {
    this.drops.length = this.pieces.length = this.paper.length = this.lens.length = this.words.length = this.ghosts.length = 0;
    this.pool = 0;
    if (this.decal) this.decal.getContext('2d').clearRect(0, 0, this.decal.width, this.decal.height);
  }

  spray(x, y, dx, dy, n, power = 1) {
    if (!this.blood) { this.confetti(x, y, Math.ceil(n / 3), power); return; }
    if (this.lite) n = Math.ceil(n * 0.6);
    const a0 = Math.atan2(dy, dx);
    for (let i = 0; i < n && this.drops.length < 900; i++) {
      const a = a0 + (Math.random() - 0.5) * 1.5, v = (250 + Math.random() * 900) * power;
      this.drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 4 + Math.random() * 11 * power, c: pick(REDS), life: 0.5 + Math.random() * 0.9, stick: Math.random() < 0.4 });
    }
  }

  confetti(x, y, n, power = 1) {
    for (let i = 0; i < n && this.paper.length < 420; i++) {
      const a = Math.random() * TAU, v = (200 + Math.random() * 700) * power;
      this.paper.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 300, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, w: 16 + Math.random() * 26, c: this.blood ? pick(PAPER.slice(0, 2)) : pick(PAPER), life: 1.6 + Math.random() * 1.4, ph: Math.random() * TAU });
    }
  }

  splat(x, y, size) {
    if (!this.blood || !this.decal) return;
    const g = this.decal.getContext('2d'), s = this.dscale;
    g.save(); g.translate(x * s, y * s); g.scale(s, s);
    g.fillStyle = pick(REDS); g.globalAlpha = 0.78;
    g.beginPath();
    const n = 11, ph = Math.random() * TAU;
    for (let i = 0; i <= n; i++) {
      const a = ph + i / n * TAU, rr = size * (0.55 + Math.random() * 0.6);
      const am = a - TAU / n / 2, rm = size * (0.9 + Math.random() * 0.9);
      if (!i) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else g.quadraticCurveTo(Math.cos(am) * rm, Math.sin(am) * rm, Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.fill();
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * TAU, d = size * (1.1 + Math.random() * 1.6);
      g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, size * (0.07 + Math.random() * 0.17), 0, TAU); g.fill();
    }
    if (Math.random() < 0.7) {
      const dx = (Math.random() - 0.5) * size, len = size * (1.2 + Math.random() * 2.6), w = size * (0.12 + Math.random() * 0.12);
      g.fillRect(dx - w / 2, 0, w, len);
      g.beginPath(); g.arc(dx, len, w * 0.95, 0, TAU); g.fill();
    }
    g.restore();
  }

  lensHit(n = 1) {
    if (!this.blood) return;
    for (let i = 0; i < n && this.lens.length < 9; i++) {
      const blobs = [];
      for (let j = 0; j < 7; j++) blobs.push({ x: (Math.random() - 0.5) * 210, y: (Math.random() - 0.5) * 160, r: 22 + Math.random() * 62 });
      const drips = [];
      for (let j = 0; j < 3; j++) drips.push({ x: (Math.random() - 0.5) * 190, w: 14 + Math.random() * 22, v: 40 + Math.random() * 120, len: 0 });
      const edge = Math.random();
      this.lens.push({ x: this.W * (edge < 0.5 ? Math.random() * 0.3 : 0.7 + Math.random() * 0.3), y: H * (0.06 + Math.random() * 0.6), t: 0, life: 3.2 + Math.random() * 1.6, blobs, drips });
    }
  }

  // Cut a sprite along the line in `hit` (sprite pixels). e gives where it was and how fast it was going.
  split(e, sprite, hit, gen = 1) {
    const nx = -hit.dy, ny = hit.dx, k = -(nx * hit.x + ny * hit.y);
    const rect = [[0, 0], [SPRITE_W, 0], [SPRITE_W, SPRITE_H], [0, SPRITE_H]];
    const out = [];
    for (const side of [1, -1]) {
      const poly = clipPoly(e.poly || rect, nx * side, ny * side, k * side);
      if (poly.length < 3) continue;
      const c = makeCanvas(SPRITE_W, SPRITE_H), g = c.getContext('2d');
      g.save();
      g.beginPath();
      poly.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.closePath(); g.clip();
      g.drawImage(sprite, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.lineCap = 'round';
      const L = 520, x0 = hit.x - hit.dx * L, y0 = hit.y - hit.dy * L, x1 = hit.x + hit.dx * L, y1 = hit.y + hit.dy * L;
      const layers = this.blood
        ? [['#5c0004', 46], ['#c8060f', 32], ['#f0707a', 15]]
        : [['#8a8371', 26], ['#fdfaf0', 18]];
      for (const [col, w] of layers) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
      if (this.blood) {
        for (const d of [-34, 30]) {
          g.fillStyle = '#f6efe0'; g.strokeStyle = '#5c0004'; g.lineWidth = 3;
          g.beginPath(); g.arc(hit.x + hit.dx * d, hit.y + hit.dy * d, 11, 0, TAU); g.fill(); g.stroke();
        }
      }
      g.restore();
      const cen = centroid(poly);
      const s = e.scale, co = Math.cos(e.rot), si = Math.sin(e.rot);
      const lx = (cen[0] - HIT.cx) * s, ly = (cen[1] - HIT.cy) * s;
      const wnx = (nx * co - ny * si) * side, wny = (nx * si + ny * co) * side;
      const p = {
        kind: e.kind, c, poly, cen, gen, scale: s,
        x: e.x + lx * co - ly * si, y: e.y + lx * si + ly * co,
        vx: (e.vx || 0) * 0.6 + wnx * (230 + Math.random() * 170), vy: Math.min(e.vy || 0, 0) * 0.5 + wny * (230 + Math.random() * 170) - 260,
        rot: e.rot, vr: (Math.random() - 0.5) * 9, age: 0,
        cut: { x: hit.x + hit.dx * ((cen[0] - hit.x) * hit.dx + (cen[1] - hit.y) * hit.dy), y: hit.y + hit.dy * ((cen[0] - hit.x) * hit.dx + (cen[1] - hit.y) * hit.dy), nx: -nx * side, ny: -ny * side },
        gush: this.blood ? 1.25 : 0.3,
      };
      this.pieces.push(p);
      out.push(p);
    }
    if (this.pieces.length > 70) this.pieces.splice(0, this.pieces.length - 70);
    return out;
  }

  // a blade went through pieces that were already falling: cut them again. Returns how many.
  slicePieces(segs) {
    let n = 0;
    for (let i = this.pieces.length - 1; i >= 0 && n < 6; i--) {
      const p = this.pieces[i];
      if (p.limb || p.gen > 2 || p.age < 0.22 || p.y > H || polyArea(p.poly) < 9000) continue;
      const co = Math.cos(-p.rot), si = Math.sin(-p.rot);
      const loc = (x, y) => { const dx = x - p.x, dy = y - p.y; return [(dx * co - dy * si) / p.scale + p.cen[0], (dx * si + dy * co) / p.scale + p.cen[1]]; };
      for (const s of segs) {
        const [ax, ay] = loc(s[0], s[1]), [bx, by] = loc(s[2], s[3]);
        const span = segInPoly(p.poly, ax, ay, bx, by);
        if (!span) continue;
        const len = Math.hypot(bx - ax, by - ay);
        if (len < 1) continue;
        const hit = { x: p.cen[0], y: p.cen[1], dx: (bx - ax) / len, dy: (by - ay) / len };
        const c2 = Math.cos(p.rot), s2 = Math.sin(p.rot), ox = (HIT.cx - p.cen[0]) * p.scale, oy = (HIT.cy - p.cen[1]) * p.scale;
        this.pieces.splice(i, 1);
        this.split({ kind: p.kind, poly: p.poly, rot: p.rot, scale: p.scale, x: p.x + ox * c2 - oy * s2, y: p.y + ox * s2 + oy * c2, vx: p.vx, vy: p.vy }, p.c, hit, p.gen + 1);
        this.spray(p.x, p.y, 0, -1, 26, 1);
        this.splat(p.x, p.y, 44);
        n++;
        break;
      }
    }
    return n;
  }

  onKill(e) {
    if (this.blood) this.pool = Math.min(95, this.pool + (e.k.boss ? 45 : 2.6));
    const list = INNARDS[e.kind] || [];
    const n = list.length ? (e.k.boss ? 7 : e.kind === 'mini' ? 1 : 2) : 0;
    for (let i = 0; i < n && this.words.length < 40; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 420 + Math.random() * 620;
      this.words.push({ text: pick(list), x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: (Math.random() - 0.5), vr: (Math.random() - 0.5) * 7, size: (30 + Math.random() * 22) * (e.k.boss ? 1.35 : 1), life: 2 });
    }
  }

  ghost(e, sprite, text) {
    this.ghosts.push({ c: sprite, x: e.x, y: e.y, scale: e.scale, t: 0, text });
  }

  flingLimbs(e, n) {
    for (let i = 0; i < n; i++) {
      const which = Math.random() < 0.55 ? 'arm' : 'leg', key = e.kind + which;
      let img = this.limbs.get(key);
      if (!img) this.limbs.set(key, (img = drawLimb(e.kind, which)));
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 500 + Math.random() * 650;
      this.pieces.push({ limb: true, c: img, cen: [55, 110], gen: 9, scale: e.scale, x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 16, age: 0,
        cut: { x: 55, y: 32, nx: 0, ny: -1 }, gush: this.blood ? 1.7 : 0 });
    }
  }

  step(dt) {
    const W = this.W;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vy += 2100 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - dt * 1.6; d.life -= dt;
      if (d.life <= 0 || d.y > H + 60) {
        if (d.stick && d.y < H && d.x > 0 && d.x < W) this.splat(d.x, d.y, d.r * (1.4 + Math.random() * 2));
        this.drops[i] = this.drops[this.drops.length - 1]; this.drops.pop();
      }
    }
    this.t += dt;
    for (let i = this.words.length - 1; i >= 0; i--) {
      const w = this.words[i];
      w.vy += 1500 * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.rot += w.vr * dt; w.life -= dt;
      if (w.life <= 0 || w.y > H + 200) this.words.splice(i, 1);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const q = this.ghosts[i];
      q.t += dt; q.y -= 150 * dt;
      if (q.t > 3.6) this.ghosts.splice(i, 1);
    }
    for (let i = this.paper.length - 1; i >= 0; i--) {
      const p = this.paper[i];
      p.vy += 700 * dt; p.vx *= 1 - dt * 2.4; p.vy *= 1 - dt * 2.2; p.ph += dt * 8;
      p.x += (p.vx + Math.sin(p.ph) * 120) * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.life -= dt;
      if (p.life <= 0) { this.paper[i] = this.paper[this.paper.length - 1]; this.paper.pop(); }
    }
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      p.age += dt; p.vy += 1900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.gush > 0) {
        p.gush -= dt;
        const pulse = 0.55 + 0.45 * Math.sin(p.age * 17);
        if (Math.random() < dt * 55 * pulse) {
          const co = Math.cos(p.rot), si = Math.sin(p.rot);
          const lx = (p.cut.x - p.cen[0]) * p.scale, ly = (p.cut.y - p.cen[1]) * p.scale;
          this.spray(p.x + lx * co - ly * si, p.y + lx * si + ly * co, p.cut.nx * co - p.cut.ny * si, p.cut.nx * si + p.cut.ny * co, 3, 0.7 + pulse * 0.6);
        }
      }
      if (p.y > H + 500) this.pieces.splice(i, 1);
    }
    for (let i = this.lens.length - 1; i >= 0; i--) {
      const l = this.lens[i];
      l.t += dt;
      for (const d of l.drips) { d.len += d.v * dt; d.v *= 1 - dt * 0.7; }
      if (l.t > l.life) this.lens.splice(i, 1);
    }
    if ((this.fadeT += dt) > 0.6 && this.decal) {
      this.fadeT = 0;
      const g = this.decal.getContext('2d');
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.045)'; g.fillRect(0, 0, this.decal.width, this.decal.height); g.restore();
    }
  }

  drawDecals(g) {
    if (this.blood && this.decal) g.drawImage(this.decal, 0, 0, this.W, H);
  }

  drawFlying(g) {
    for (const p of this.pieces) {
      g.save();
      g.translate(p.x, p.y); g.rotate(p.rot); g.scale(p.scale, p.scale);
      g.drawImage(p.c, -p.cen[0], -p.cen[1]);
      g.restore();
    }
    for (const d of this.drops) {
      const sp = Math.hypot(d.vx, d.vy), a = Math.atan2(d.vy, d.vx);
      g.fillStyle = d.c;
      g.beginPath(); g.ellipse(d.x, d.y, d.r * (1 + sp / 700), d.r, a, 0, TAU); g.fill();
    }
    for (const p of this.paper) {
      g.save();
      g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(Math.cos(p.ph * 0.6)) * 0.85 + 0.15);
      g.globalAlpha = Math.min(1, p.life * 2);
      g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.w * 0.65, p.w, p.w * 1.3);
      g.fillStyle = 'rgba(30,30,30,.35)';
      for (let j = 0; j < 3; j++) g.fillRect(-p.w * 0.32, -p.w * 0.35 + j * p.w * 0.32, p.w * 0.64, p.w * 0.09);
      g.restore();
    }
  }

  drawOver(g) {
    for (const w of this.words) {
      g.save();
      g.translate(w.x, w.y); g.rotate(w.rot);
      g.globalAlpha = Math.min(1, w.life * 2);
      g.font = `400 ${w.size}px Impact, "Arial Narrow Bold", sans-serif-condensed, sans-serif`; g.textAlign = 'center';
      g.lineJoin = 'round'; g.lineWidth = w.size * 0.22; g.strokeStyle = this.blood ? '#5c0004' : '#2a2a2a'; g.fillStyle = this.blood ? '#ff5a5f' : '#fdfaf0';
      g.strokeText(w.text, 0, 0); g.fillText(w.text, 0, 0);
      g.restore();
    }
    for (const q of this.ghosts) {
      g.save();
      g.translate(q.x + Math.sin(q.t * 2.6) * 28, q.y); g.scale(q.scale, q.scale);
      g.globalAlpha = Math.min(0.75, q.t * 4, (3.6 - q.t) * 0.9);
      g.fillStyle = '#eef8ff'; g.strokeStyle = '#7aa7bd'; g.lineWidth = 6;
      for (const s of [-1, 1]) {
        g.beginPath(); g.ellipse(s * 170, 0, 110, 58 + Math.sin(q.t * 9) * 16, s * -0.5, 0, TAU); g.fill(); g.stroke();
      }
      g.drawImage(q.c, -HIT.cx, -HIT.cy);
      g.strokeStyle = '#ffd23f'; g.lineWidth = 18; g.beginPath(); g.ellipse(0, -230, 105, 32, 0, 0, TAU); g.stroke();
      g.font = '700 46px "Courier New", monospace'; g.textAlign = 'center';
      g.lineWidth = 10; g.strokeStyle = '#000'; g.fillStyle = '#fff';
      g.strokeText(q.text, 0, 265); g.fillText(q.text, 0, 265);
      g.restore();
    }
    // what has collected on the floor
    if (this.blood && this.pool > 1) {
      g.save();
      g.globalAlpha = 0.82; g.fillStyle = '#8d0309';
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= this.W + 60; x += 60) g.lineTo(x, H - this.pool + Math.sin(x * 0.012 + this.t * 2.2) * 9 + Math.sin(x * 0.031 - this.t * 1.4) * 5);
      g.lineTo(this.W + 60, H); g.closePath(); g.fill();
      g.restore();
    }
  }

  drawLens(g) {
    for (const l of this.lens) {
      const a = Math.min(1, (l.life - l.t) / 1.2) * 0.72;
      const pop = Math.min(1, l.t * 9);
      g.save(); g.translate(l.x, l.y); g.globalAlpha = a;
      g.fillStyle = '#b4050d';
      g.beginPath();
      for (const b of l.blobs) { g.moveTo(b.x + b.r * pop, b.y); g.arc(b.x, b.y, b.r * pop, 0, TAU); }
      for (const d of l.drips) {
        g.rect(d.x - d.w / 2, 0, d.w, d.len);
        g.moveTo(d.x + d.w * 0.8, d.len); g.arc(d.x, d.len, d.w * 0.8, 0, TAU);
      }
      g.fill('nonzero');
      g.restore();
    }
  }
}
