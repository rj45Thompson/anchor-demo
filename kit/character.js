// A small shaded worker with arms and moods. mood: calm | nervous | cheer | shock | dizzy | cover (hands over the eyes).
//   const c = createCharacter({ skin, suit, hat }); c.react('cheer', 1.2); c.update(dt); c.draw(g, x, y, size, t, lookX, lookY, { lever: 0..1 pushed, lean: -1..1 })
export function createCharacter({ skin = '#f0b98a', suit = '#3a8fb8', hat = '#f2c230' } = {}) {
  let mood = 'calm', left = 0, lever = 0;
  const ln = (g, a, b, c2, d, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); };
  return {
    react(m, secs = 1) { mood = m; left = secs; }, pull(v = 1) { lever = v; }, update(dt) { if (left > 0 && (left -= dt) <= 0) mood = 'calm'; lever *= Math.exp(-5 * dt); }, get mood() { return mood; },
    draw(g, x, y, s, t, lx = 0, ly = 0, o = {}) {
      const lean = o.lean || 0, bob = mood === 'cheer' ? Math.abs(Math.sin(t * 12)) * s * 0.18 : mood === 'nervous' ? Math.sin(t * 30) * s * 0.02 : Math.sin(t * 2) * s * 0.02, jx = mood === 'dizzy' ? Math.sin(t * 9) * s * 0.06 : 0, lv = Math.max(lever, o.lever || 0);
      g.save(); g.translate(x + jx + lean * s * 0.22, y - bob); g.rotate(lean * 0.16);
      const dark = '#14100c', sh = Math.max(2, s * 0.05);
      // lever (right side) the worker pulls on drop
      g.save(); g.translate(s * 0.62, s * 0.78); ln(g, 0, 0, 0, s * 0.1, s * 0.14, '#5a4a3a'); ln(g, 0, 0, (0.25 - lv * 0.7) * s, -s * 0.5, s * 0.07, '#8a8a92'); g.fillStyle = '#d83a2a'; g.beginPath(); g.arc((0.25 - lv * 0.7) * s, -s * 0.5, s * 0.1, 0, 6.283); g.fill(); g.restore();
      // body
      g.fillStyle = suit; g.beginPath(); g.ellipse(0, s * 0.5, s * 0.42, s * 0.5, 0, 0, 6.283); g.fill(); g.lineWidth = sh; g.strokeStyle = dark; g.stroke(); g.fillStyle = '#0003'; g.beginPath(); g.ellipse(s * 0.2, s * 0.52, s * 0.2, s * 0.42, 0, 0, 6.283); g.fill(); g.fillStyle = '#ffffff22'; g.beginPath(); g.ellipse(-s * 0.2, s * 0.42, s * 0.08, s * 0.28, 0.1, 0, 6.283); g.fill();
      // arms
      const sl = [-s * 0.34, s * 0.5], sr = [s * 0.34, s * 0.5], hand = { l: [-s * 0.42, s * 0.82], r: [s * 0.62 + (0.25 - lv * 0.7) * s - s * 0.62, s * 0.3] };
      let hl = [-s * 0.44, s * 0.84], hr = [s * (0.25 - lv * 0.7) + s * 0.62, s * 0.28];
      if (mood === 'nervous' || mood === 'shock') hl = [-s * 0.36, -s * 0.28]; if (mood === 'cheer') { hl = [-s * 0.55, -s * 0.2 + Math.sin(t * 14) * s * 0.06]; hr = [s * 0.55, -s * 0.25 + Math.cos(t * 14) * s * 0.06]; } if (mood === 'cover') { hl = [-s * 0.14, s * 0.06]; hr = [s * 0.14, s * 0.06]; }
      for (const [sp, hp] of [[sl, hl], [sr, hr]]) { ln(g, sp[0], sp[1], hp[0], hp[1], s * 0.17, dark); ln(g, sp[0], sp[1], hp[0], hp[1], s * 0.11, suit); g.fillStyle = skin; g.beginPath(); g.arc(hp[0], hp[1], s * 0.085, 0, 6.283); g.fill(); g.lineWidth = sh * 0.7; g.strokeStyle = dark; g.stroke(); }
      // head
      const hd = g.createRadialGradient(-s * 0.12, -s * 0.12, s * 0.05, 0, 0, s * 0.45); hd.addColorStop(0, '#fff2dc'); hd.addColorStop(0.35, skin); hd.addColorStop(1, '#b8744c'); g.fillStyle = hd; g.beginPath(); g.arc(0, 0, s * 0.4, 0, 6.283); g.fill(); g.lineWidth = sh; g.strokeStyle = dark; g.stroke();
      g.fillStyle = hat; g.beginPath(); g.arc(0, -s * 0.06, s * 0.42, Math.PI, 0); g.fill(); g.stroke(); g.fillRect(-s * 0.47, -s * 0.09, s * 0.94, s * 0.09); g.fillStyle = '#fff8'; g.beginPath(); g.ellipse(-s * 0.15, -s * 0.3, s * 0.12, s * 0.05, -0.5, 0, 6.283); g.fill();
      if (mood !== 'cover') { const ew = mood === 'shock' ? 0.15 : 0.11, ey = s * 0.1; for (const ex of [-0.16, 0.16]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex * s, ey, s * ew, s * (ew + (mood === 'shock' ? 0.05 : 0)), 0, 0, 6.283); g.fill(); g.stroke(); g.fillStyle = dark; g.beginPath(); g.arc(ex * s + Math.max(-1, Math.min(1, lx)) * s * 0.05, ey + Math.max(-1, Math.min(1, ly)) * s * 0.05, s * (mood === 'shock' ? 0.04 : 0.055), 0, 6.283); g.fill(); } }
      g.strokeStyle = dark; g.lineWidth = Math.max(2, s * 0.045); g.beginPath();
      if (mood === 'cheer') g.arc(0, s * 0.2, s * 0.14, 0.1, Math.PI - 0.1); else if (mood === 'shock' || mood === 'cover') g.ellipse(0, s * 0.27, s * 0.06, s * 0.09, 0, 0, 6.283); else if (mood === 'nervous') { g.moveTo(-s * 0.1, s * 0.3); g.lineTo(-s * 0.03, s * 0.27); g.lineTo(s * 0.03, s * 0.31); g.lineTo(s * 0.1, s * 0.28); } else g.arc(0, s * 0.24, s * 0.1, 0.2, Math.PI - 0.2);
      g.stroke(); if (mood === 'nervous') { g.fillStyle = '#7fd4ff'; g.beginPath(); g.ellipse(s * 0.38, -s * 0.05 + ((t * 3) % 1) * s * 0.2, s * 0.04, s * 0.07, 0, 0, 6.283); g.fill(); }
      if (mood === 'cover') for (const hx of [-0.14, 0.14]) { g.fillStyle = skin; g.beginPath(); g.arc(hx * s, s * 0.06, s * 0.09, 0, 6.283); g.fill(); g.lineWidth = sh * 0.7; g.strokeStyle = dark; g.stroke(); }
      g.restore();
    },
  };
}
