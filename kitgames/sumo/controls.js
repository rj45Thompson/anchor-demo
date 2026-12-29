// Slingshot controls. Pointer pull-back comes from kit/input.js (drag mode: press, pull back, release = flick the other way).
// Keyboard (per seat): left/right turn, hold the charge key, release to flick. Phone pads (later): io.pads[seat].flick is passed straight through.
import { makeControls } from '../../kit/input.js';
export const aim = [0, 1, 2, 3].map(() => ({ ang: 0, charge: 0, pull: null, held: false }));
const KEYS = [['ArrowLeft', 'ArrowRight', 'ArrowUp'], ['KeyA', 'KeyD', 'KeyW'], ['KeyJ', 'KeyL', 'KeyI'], ['Numpad4', 'Numpad6', 'Numpad8']];
export const PULL_PX = 110;
// 2 to 4 people on one screen (touch or mouse): each finger belongs to the wrestler it started on, so every person pulls their own sling. The page tells us where a wrestler is drawn:
// bind(seat => ({ x, y, r }) in canvas pixels, or null). One person alone keeps the old way (pull back anywhere).
let where = null; export const bind = (fn) => { where = fn; };
export const humanSeats = () => { const s = globalThis.__kit?.match?.seats; return s ? s.reduce((n, k) => n + (k === 'human' ? 1 : 0), 0) : 1; };
const owner = new Map(), pulls = [null, null, null, null];   // finger id -> seat (-1 = started on no wrestler: nobody's); the pull each seat is making
function fingers(seat, io, state) {
  if (io.pointer?.cancelled) { owner.clear(); for (let k = 0; k < 4; k++) pulls[k] = null; return null; }   // the page lost a finger or the focus: no flick comes out of it
  const live = io.touches ? [...io.touches.values()] : [];
  for (const id of [...owner.keys()]) if (!live.some((t) => t.id === id)) owner.delete(id);
  for (const t of live) if (!owner.has(t.id)) { let best = -1, bd = 1e9; const humans = globalThis.__kit?.match?.seats || [];
    for (let k = 0; k < (state?.blobs?.length || 0); k++) { if (humans[k] !== 'human' || !state.blobs[k].alive || [...owner.values()].includes(k)) continue; const w = where(k); if (!w) continue; const d = Math.hypot(t.sx - w.x, t.sy - w.y); if (d < Math.max(44, w.r * 1.6) && d < bd) { bd = d; best = k; } }
    owner.set(t.id, best); }
  const mine = live.find((t) => owner.get(t.id) === seat); let out = null, p = pulls[seat];
  if (mine) { if (!p || p.id !== mine.id) p = pulls[seat] = { id: mine.id, ax: mine.sx, ay: mine.sy, x: mine.x, y: mine.y }; else { p.x = mine.x; p.y = mine.y; } }
  else if (p) { const dx = p.ax - p.x, dy = p.ay - p.y; if (Math.hypot(dx, dy) > 14) out = { flick: { x: dx / PULL_PX, y: dy / PULL_PX } }; pulls[seat] = p = null; }
  aim[seat].pull = p; return out; }
const drag = makeControls({ mode: 'drag', pullPx: PULL_PX });
export function read(seat, io, state) {
  const a = aim[seat], me = state?.blobs?.[seat]; let out = null;
  if (io.pads?.[seat]?.flick) { out = { flick: io.pads[seat].flick }; io.pads[seat] = null; }
  if (where && humanSeats() > 1) { const f = fingers(seat, io, state); if (f) out = f; }
  else if (seat === 0) { const r = drag.read(0, io, state); a.pull = drag.pull; if (r.release) out = { flick: { x: r.release.x, y: r.release.y } }; }
  const [L, R, C] = KEYS[seat];
  if (io.keys.has(L)) a.ang -= 0.05; if (io.keys.has(R)) a.ang += 0.05;
  if (io.keys.has(C)) { a.charge = Math.min(1, a.charge + 1 / 55); a.held = true; }
  else if (a.held) { out = { flick: { x: Math.cos(a.ang) * Math.max(0.25, a.charge), y: Math.sin(a.ang) * Math.max(0.25, a.charge) } }; a.charge = 0; a.held = false; }
  if (me && !a.init) { a.ang = Math.atan2(-me.y, -me.x); a.init = true; }
  return out;
}
