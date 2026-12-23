// Juice: screen shake, dust/spark bursts, floating text, springs for squash. Screen-space pixels. Use: j.begin(g) ... draw the world ... j.end(g); j.update(dt) once per frame.
export const spring = (k = 180, d = 11) => { const s = { x: 0, v: 0, kick(v) { s.v += v; }, update(dt) { s.v += (-k * s.x - d * s.v) * dt; s.x += s.v * dt; return s.x; } }; return s; };
export function createJuice() {
  let parts = [], pops = [], rings = [], sh = 0, fl = 0;
  return {
    flash(a = 0.3) { fl = Math.max(fl, a); },
    shake(a) { sh = Math.max(sh, a); },
    burst(x, y, { n = 10, speed = 120, life = 0.5, size = 4, color = '#fff', grav = 0, dir = 0, spread = Math.PI * 2, round = true } = {}) {
      for (let i = 0; i < n; i++) { const a = dir + (Math.random() - 0.5) * spread, v = speed * (0.4 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6), l0: life, size: size * (0.6 + Math.random() * 0.8), color, grav, round }); }
    },
    ring(x, y, { r = 60, color = '#fff2a0', life = 0.5, width = 6 } = {}) { rings.push({ x, y, r, color, life, t: 0, width }); },
    pop(text, x, y, { color = '#fff2a0', size = 36 } = {}) { pops.push({ text, x, y, t: 0, color, size }); },
    update(dt) { fl *= Math.exp(-7 * dt); sh *= Math.exp(-9 * dt); for (const p of parts) { p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.vx *= Math.exp(-2 * dt); } parts = parts.filter((p) => p.life > 0); for (const p of pops) p.t += dt; for (const q of rings) q.t += dt; rings = rings.filter((q) => q.t < q.life); pops = pops.filter((p) => p.t < 1); },
    begin(g) { g.save(); if (sh > 0.3) g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh * 0.7); },
    end(g) {
      for (const p of parts) { g.globalAlpha = Math.max(0, Math.min(1, p.life / p.l0 * 1.5)); g.fillStyle = p.color; if (p.round) { g.beginPath(); g.arc(p.x, p.y, p.size, 0, 6.283); g.fill(); } else g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
      for (const q of rings) { const u = q.t / q.life; g.globalAlpha = 1 - u; g.strokeStyle = q.color; g.lineWidth = q.width * (1 - u) + 1; g.beginPath(); g.arc(q.x, q.y, q.r * (0.25 + 0.75 * Math.sqrt(u)), 0, 6.283); g.stroke(); }
      g.globalAlpha = 1; g.textAlign = 'center'; for (const p of pops) { const u = p.t; g.globalAlpha = Math.max(0, 1 - u * u); g.font = `${p.size * (1 + Math.max(0, 0.3 - u) * 2)}px Impact,sans-serif`; g.lineWidth = 5; g.strokeStyle = '#14100c'; g.strokeText(p.text, p.x, p.y - u * 70); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y - u * 70); }
      if (fl > 0.01) { g.globalAlpha = fl; g.fillStyle = '#fffbe8'; g.fillRect(-200, -200, 4000, 4000); } g.globalAlpha = 1; g.textAlign = 'left'; g.restore();
    },
  };
}
