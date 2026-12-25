// Slingshot controls. Pointer pull-back comes from kit/input.js (drag mode: press, pull back, release = flick the other way).
// Keyboard (per seat): left/right turn, hold the charge key, release to flick. Phone pads (later): io.pads[seat].flick is passed straight through.
import { makeControls } from '../../kit/input.js';
export const aim = [0, 1, 2, 3].map(() => ({ ang: 0, charge: 0, pull: null, held: false }));
const KEYS = [['ArrowLeft', 'ArrowRight', 'ArrowUp'], ['KeyA', 'KeyD', 'KeyW'], ['KeyJ', 'KeyL', 'KeyI'], ['Numpad4', 'Numpad6', 'Numpad8']];
export const PULL_PX = 110;
const drag = makeControls({ mode: 'drag', pullPx: PULL_PX });
export function read(seat, io, state) {
  const a = aim[seat], me = state?.blobs?.[seat]; let out = null;
  if (io.pads?.[seat]?.flick) { out = { flick: io.pads[seat].flick }; io.pads[seat] = null; }
  if (seat === 0) { const r = drag.read(0, io, state); a.pull = drag.pull; if (r.release) out = { flick: { x: r.release.x, y: r.release.y } }; }
  const [L, R, C] = KEYS[seat];
  if (io.keys.has(L)) a.ang -= 0.05; if (io.keys.has(R)) a.ang += 0.05;
  if (io.keys.has(C)) { a.charge = Math.min(1, a.charge + 1 / 55); a.held = true; }
  else if (a.held) { out = { flick: { x: Math.cos(a.ang) * Math.max(0.25, a.charge), y: Math.sin(a.ang) * Math.max(0.25, a.charge) } }; a.charge = 0; a.held = false; }
  if (me && !a.init) { a.ang = Math.atan2(-me.y, -me.x); a.init = true; }
  return out;
}
