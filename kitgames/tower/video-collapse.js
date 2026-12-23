// driver for kit/video.mjs: a careful, led build of 16+ crates (4x fast), then wild drops until the tower comes down (normal speed)
(() => (s, seat, fr) => { const R = window.__tower, n = s.xs.length, top = s.xs[n - 1]; window.__speed = n < 16 ? 4 : 1; if (s.hand.fall || s.t < 0.5) return null;
  if (n < 16) return Math.abs(s.hand.x - (top + R.sway(s, n, s.t + 0.66))) < 0.07 ? { drop: true } : null;
  return Math.abs(s.hand.x - top) > 0.8 ? { drop: true } : null; })()
