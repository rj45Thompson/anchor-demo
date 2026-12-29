// A gamepad for the 3D machines (claw, skee, whack, hoops): they only listen to keys and touch, so a pad that opened one could never play it.
// The pad is turned into the keys each machine already knows. Pure functions here (node tests them); common.js polls the pad and fires the events.
export const DEFAULT = {buttons: {0: ['Space', 'Enter'], 9: ['Enter'], 3: ['KeyC']}};   // A throws / drops / presses and starts a round, Start starts, Y turns the claw's view
const ARROWS = [['ArrowLeft', (p) => (p.axes && p.axes[0] < -0.5) || on(p, 14)], ['ArrowRight', (p) => (p.axes && p.axes[0] > 0.5) || on(p, 15)], ['ArrowUp', (p) => (p.axes && p.axes[1] < -0.5) || on(p, 12)], ['ArrowDown', (p) => (p.axes && p.axes[1] > 0.5) || on(p, 13)]];
const on = (p, i) => !!(p.buttons && p.buttons[i] && p.buttons[i].pressed);
// every key held by any of the pads right now
export function codesOf(pads, map = DEFAULT) {
  const s = new Set();
  for (const p of pads) { if (!p) continue; for (const [i, codes] of Object.entries(map.buttons)) if (on(p, +i)) codes.forEach((c) => s.add(c)); if (map.stick !== false) for (const [c, f] of ARROWS) if (f(p)) s.add(c); }
  return s;
}
// what to fire to go from the keys held last frame to the ones held now
export function diff(prev, next) { return {down: [...next].filter((c) => !prev.has(c)), up: [...prev].filter((c) => !next.has(c))}; }
