// Fixed-step loop. Hidden tab = paused (no catch-up burst on return). Spiral guard: at most 5 steps per frame.
// One failing frame must not stop the game: the error is reported ONCE (onError, default console.error) and the loop goes on. After MAX_BAD frames in a row
// that threw, it stops and shows a plain PLAY AGAIN panel (onGiveUp replaces it, e.g. in tests) instead of leaving a frozen picture.
import { FIXED_DT } from './match.js';
export const MAX_BAD = 60;
function playAgainPanel() {
  if (typeof document === 'undefined' || !document.body) return;
  const d = document.createElement('div'); d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(20,16,12,.94);color:#fff2a0;font:700 22px Impact,sans-serif;text-align:center';
  const t = document.createElement('div'); t.textContent = 'SOMETHING WENT WRONG'; const b = document.createElement('button'); b.textContent = 'PLAY AGAIN'; b.style.cssText = 'min-width:200px;min-height:56px;font:inherit;color:#14100c;background:#ffd24a;border:4px solid #14100c;cursor:pointer';
  b.onclick = () => location.reload(); d.append(t, b); document.body.appendChild(d);
}
export function startLoop({ step, draw, onHidden, onError, onGiveUp }) {
  let acc = 0, last = 0, raf = 0, run = true, paused = false, bad = 0, said = new Set();
  const report = (e) => { const k = String((e && e.message) || e); if (said.has(k)) return; said.add(k); try { (onError || ((x) => console.error('game error (reported once):', x)))(e); } catch (x) { /* the reporter must not stop the loop either */ } };
  const frame = (now) => {
    raf = requestAnimationFrame(frame); let failed = false;
    const dt = last ? Math.min(0.25, (now - last) / 1000) : 0; last = now;
    if (!paused) { acc += dt; let n = 0; try { while (acc >= FIXED_DT && n++ < 5) { step(FIXED_DT); acc -= FIXED_DT; } } catch (e) { failed = true; acc = 0; report(e); } if (n >= 5) acc = 0; }
    try { draw(dt); } catch (e) { failed = true; report(e); }
    bad = failed ? bad + 1 : 0;
    if (bad >= MAX_BAD && run) { run = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); try { (onGiveUp || playAgainPanel)(); } catch (e) { /* nothing more to do */ } }
  };
  const vis = () => { last = 0; acc = 0; if (document.hidden) onHidden?.(); };
  document.addEventListener('visibilitychange', vis); raf = requestAnimationFrame(frame);
  return { setPaused: (p) => { paused = p; last = 0; acc = 0; }, get paused() { return paused; }, get running() { return run; }, stop() { run = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); } };
}
