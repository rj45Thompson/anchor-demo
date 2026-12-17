// Seconds to the next heartbeat. It quickens as the nearest thing coming at you closes (near: 0 far off, 1 on you),
// so you can hear how long you have.
export function heartGap(mood, fear, near) {
  const base = (mood === 'boss' ? 0.66 : mood === 'fight' ? 0.82 : 1.15) * (1 - fear * 0.25);
  const k = Math.min(1, Math.max(0, near)) ** 1.5;
  return Math.max(0.34, base + (0.36 - base) * k);
}
