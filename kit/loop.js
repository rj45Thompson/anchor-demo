// Fixed-step loop. Hidden tab = paused (no catch-up burst on return). Spiral guard: at most 5 steps per frame.
import { FIXED_DT } from './match.js';
export function startLoop({ step, draw, onHidden }) {
  let acc = 0, last = 0, raf = 0, run = true, paused = false;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 0; last = now;
    if (!paused) { acc += dt; let n = 0; while (acc >= FIXED_DT && n++ < 5) { step(FIXED_DT); acc -= FIXED_DT; } if (n >= 5) acc = 0; }
    draw(dt);
  };
  const vis = () => { last = 0; acc = 0; if (document.hidden) onHidden?.(); };
  document.addEventListener('visibilitychange', vis); raf = requestAnimationFrame(frame);
  return { setPaused: (p) => { paused = p; last = 0; acc = 0; }, get paused() { return paused; }, stop() { run = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); } };
}
