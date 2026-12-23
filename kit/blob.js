// Blob block: a shaded, squashing creature with a face that reacts. face: calm | scared | dizzy | cheer | angry.
//   drawBlob(g, x, y, r, { color, vx, vy, face, t, look:[dx,dy], alpha, spin })
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f))); return `rgb(${c(16)},${c(8)},${c(0)})`; };
export function drawBlob(g, x, y, r, { color = '#e8553a', vx = 0, vy = 0, face = 'calm', t = 0, look = [0, 0], alpha = 1, spin = 0, shadow = true } = {}) {
  const sp = Math.hypot(vx, vy), ang = Math.atan2(vy, vx), sq = 1 + Math.min(0.3, sp * 0.022);
  g.save(); g.globalAlpha = alpha;
  if (shadow) { g.fillStyle = 'rgba(8,20,36,.35)'; g.beginPath(); g.ellipse(x + r * 0.12, y + r * 0.28, r * 1.02, r * 0.86, 0, 0, 6.283); g.fill(); }
  g.translate(x, y); g.rotate(spin || (sp > 0.5 ? ang : 0)); g.scale(sq, 1 / sq);
  const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05); gr.addColorStop(0, shade(color, 1.35)); gr.addColorStop(0.5, color); gr.addColorStop(1, shade(color, 0.62)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill();
  g.lineWidth = Math.max(2.5, r * 0.09); g.strokeStyle = '#14100c'; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = r * 0.07; g.beginPath(); g.arc(0, 0, r * 0.86, Math.PI * 1.1, Math.PI * 1.5); g.stroke();    // rim light, upper left
  g.save(); g.rotate(spin || (sp > 0.5 ? -ang : 0)); g.rotate(0);   // face stays upright
  const ex = r * 0.3, ey = -r * 0.08, big = face === 'scared' ? 0.27 : 0.2;
  for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * ex, ey, r * big, r * (big + 0.04), 0, 0, 6.283); g.fill(); g.lineWidth = r * 0.05; g.strokeStyle = '#14100c'; g.stroke();
    if (face === 'dizzy') { g.beginPath(); for (let a = 0; a < 9; a += 0.4) g.lineTo(s * ex + Math.cos(a + t * 9) * a * r * 0.014, ey + Math.sin(a + t * 9) * a * r * 0.014); g.stroke(); }
    else { g.fillStyle = '#14100c'; g.beginPath(); g.arc(s * ex + Math.max(-1, Math.min(1, look[0])) * r * 0.07, ey + Math.max(-1, Math.min(1, look[1])) * r * 0.07, r * (face === 'scared' ? 0.05 : 0.09), 0, 6.283); g.fill(); } }
  g.strokeStyle = '#14100c'; g.lineWidth = r * 0.07; g.lineCap = 'round'; g.beginPath();
  if (face === 'scared') g.ellipse(0, r * 0.42, r * 0.1, r * 0.14, 0, 0, 6.283); else if (face === 'cheer') g.arc(0, r * 0.22, r * 0.26, 0.15, Math.PI - 0.15); else if (face === 'dizzy') { g.moveTo(-r * 0.2, r * 0.42); g.lineTo(-r * 0.07, r * 0.36); g.lineTo(r * 0.07, r * 0.44); g.lineTo(r * 0.2, r * 0.38); } else if (face === 'angry') { g.moveTo(-r * 0.2, r * 0.38); g.lineTo(r * 0.2, r * 0.38); g.moveTo(-r * 0.5, ey - r * 0.3); g.lineTo(-r * 0.12, ey - r * 0.2); g.moveTo(r * 0.5, ey - r * 0.3); g.lineTo(r * 0.12, ey - r * 0.2); } else g.arc(0, r * 0.2, r * 0.17, 0.2, Math.PI - 0.2);
  g.stroke(); g.restore(); g.restore();
}
