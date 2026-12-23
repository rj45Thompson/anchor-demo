// driver for kit/video.mjs: tidy drops for the first crates (the first ones PERFECT), then one sloppy drop that topples the tower
(() => { let phase = 0; return (s, seat, fr) => { if (s.hand.fall || s.t < 0.5) return null; const top = s.xs[s.xs.length - 1], d = Math.abs(s.hand.x - top);
  if (s.xs.length < 4) return d < 0.08 ? { drop: true } : null;
  return d > 1.3 && d < 1.7 ? { drop: true } : null; }; })()
