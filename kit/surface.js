// Surface block: a round plate (ice, wood, stone) over water with scratches, sheen, ripples and a cracking edge as it shrinks.
//   const plate = makeSurface({ kind:'ice', seed, R0:10 }); plate.draw(g, cx, cy, k, R, t)   (k = pixels per world unit, R = current radius, world units)
import { mulberry32 } from './rng.js';
const KINDS = { ice: { rim: '#16405e', top: '#d2edf9', mid: '#a6d3e8', low: '#6aa3c4', line: '#7fb4d2', hi: '#ffffff', water: '#0b1a2a', water2: '#12283c' }, stone: { rim: '#2a2824', top: '#c9c2b4', mid: '#a9a193', low: '#7d766a', line: '#5a554c', hi: '#efe9dc', water: '#1a1410', water2: '#2a2018' } };
export function makeSurface({ kind = 'ice', seed = 3, R0 = 10, water = true } = {}) {
  const K = KINDS[kind] || KINDS.ice, rnd = mulberry32(seed), scratches = Array.from({ length: 34 }, () => ({ a: rnd(6.283), r: rnd.range(0.1, 0.95), l: rnd.range(0.4, 2.4), b: rnd.range(-0.5, 0.5), w: rnd.range(0.5, 1.4) })),
    cracks = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * 6.283 + rnd.range(-0.2, 0.2), l: rnd.range(0.8, 2.6), j: [rnd.range(-0.3, 0.3), rnd.range(-0.3, 0.3)], at: rnd.range(0.05, 0.95) }));
  return {
    draw(g, cx, cy, k, R, t = 0, marks = []) {
      const shrink = 1 - (R - 3.4) / (R0 - 3.4);
      // water with slow ripples
      if (water) { g.fillStyle = K.water; g.fillRect(0, 0, g.canvas.width, g.canvas.height); } g.strokeStyle = K.water2; g.lineWidth = 2; for (let r = R0 + 1; r < R0 + 26; r += 2.6) { g.beginPath(); g.arc(cx, cy, (r + ((t * 0.6) % 2.6)) * k, 0, 6.283); g.stroke(); }
      // dark rim (thickness) and the lit top
      g.fillStyle = K.rim; g.beginPath(); g.arc(cx, cy + 0.35 * k, (R + 0.35) * k, 0, 6.283); g.fill();
      const gr = g.createRadialGradient(cx - R * k * 0.35, cy - R * k * 0.4, R * k * 0.1, cx, cy, R * k); gr.addColorStop(0, K.top); gr.addColorStop(0.55, K.mid); gr.addColorStop(1, K.low); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * k, 0, 6.283); g.fill();
      g.save(); g.beginPath(); g.arc(cx, cy, R * k, 0, 6.283); g.clip();
      g.strokeStyle = K.line; for (const s of scratches) { const sr = s.r * R, x = cx + Math.cos(s.a) * sr * k, y = cy + Math.sin(s.a) * sr * k; g.globalAlpha = 0.35; g.lineWidth = s.w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(s.a + 1.57 + s.b) * s.l * k, y + Math.sin(s.a + 1.57 + s.b) * s.l * k); g.stroke(); }
      g.globalAlpha = 0.28; g.fillStyle = K.hi; g.beginPath(); g.ellipse(cx - R * k * 0.3, cy - R * k * 0.42, R * k * 0.5, R * k * 0.11, -0.5, 0, 6.283); g.fill();   // window sheen
      g.globalAlpha = 1; g.strokeStyle = K.line; g.lineWidth = 2; for (const c of cracks) { if (c.at > shrink + 0.15) continue; const x0 = cx + Math.cos(c.a) * (R - c.l * 0.2) * k, y0 = cy + Math.sin(c.a) * (R - c.l * 0.2) * k, x1 = cx + Math.cos(c.a) * (R - c.l) * k, y1 = cy + Math.sin(c.a) * (R - c.l) * k; g.beginPath(); g.moveTo(x0, y0); g.lineTo((x0 + x1) / 2 + c.j[0] * k, (y0 + y1) / 2 + c.j[1] * k); g.lineTo(x1, y1); g.stroke(); }
      g.strokeStyle = K.line; g.lineCap = 'round'; for (const m of marks) { g.globalAlpha = 0.85; g.lineWidth = 1.5 + m.p * 2; for (let i = 0; i < 5; i++) { const a = m.a + i * 1.26 + Math.sin(i * 7 + m.a) * 0.3, l = (0.5 + m.p * 1.4) * k * (0.6 + 0.4 * Math.sin(i * 3.1 + m.a * 2) ** 2), x0 = cx + m.x * k, y0 = cy + m.y * k; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * l * 0.55 + Math.sin(a * 3) * 3, y0 + Math.sin(a) * l * 0.55); g.lineTo(x0 + Math.cos(a + 0.2) * l, y0 + Math.sin(a + 0.2) * l); g.stroke(); } g.globalAlpha = 1; }
      g.restore();
      // the edge: bright lip + a dashed warning ring that grows with the shrink
      g.strokeStyle = K.hi; g.globalAlpha = 0.7; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, R * k, Math.PI * 0.8, Math.PI * 1.55); g.stroke(); g.globalAlpha = 1;
      if (shrink > 0.02) { g.strokeStyle = `rgba(232,85,58,${0.25 + 0.5 * shrink})`; g.lineWidth = 3; g.setLineDash([9, 9]); g.beginPath(); g.arc(cx, cy, (R + 0.2) * k, 0, 6.283); g.stroke(); g.setLineDash([]); }
    },
  };
}
