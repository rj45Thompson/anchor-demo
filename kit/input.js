// INPUT block, smallest form: tap, pull-back drag, virtual stick + buttons, keyboard per seat, all returning one plain object per seat.
// Extracted from Sumo's pull-back and Tower's tap, placement rules from gameui/touch.js (thumb >= 44 px, clear of notch / home bar).
//   const controls = makeControls({ mode: 'tap' | 'drag' | 'stick', pullPx: 110, buttons: [{ id: 'punch', key: 'KeyJ' }, ...], keys: [ {left:'KeyA', right:'KeyD', up:'KeyW', down:'KeyS'} per seat ], map: (r, seat, state) => input })
//   createGame({ controls })       read(seat, io, state) -> r  (or map(r)); draw(g, ctx) paints the stick and buttons; fit(ctx) re-places them (called on resize)
// mode 'pad': the Suds & Thunder stick + six art buttons + chords (kit/pad.js); r = { x, y, punch, kick, block, jump, grab, special, pressed, cancel }.
// r by mode:  tap -> { tap }   drag -> { drag:{ x, y, power, held }, release:{x,y,power}|null }   stick -> { x, y, <button ids>: held, pressed:{id:true} }   all modes also carry the keyboard axes x, y and buttons.
import { createPad } from './pad.js';
export function makeControls({ padArt, padChords, shared = false, mode = 'tap', pullPx = 110, buttons = [], keys = [], map, art = {} } = {}) {
  const st = { pull: null, was: false, stick: null, held: {}, prev: {} }, L = { w: 390, h: 780, bs: [], sr: 60 }, img = {};
  for (const k of Object.keys(art)) { const i = new Image(); i.src = art[k]; img[k] = i; }
  let pad = null; const ensurePad = () => { if (!pad && mode === 'pad' && typeof document !== 'undefined') pad = createPad({ art: padArt, chords: padChords }); return pad; };
  const fit = (c) => { ensurePad(); L.w = c.w; L.h = c.h; const r = Math.max(26, Math.min(c.w, c.h) * 0.075), pad = r * 0.9 + 8; L.sr = r * 1.8; L.bs = buttons.map((b, i) => { const col = i % 2, row = Math.floor(i / 2); return { ...b, r, x: c.w - pad - r - col * (r * 2.3), y: c.h - pad - r - row * (r * 2.3) - 22 }; }); };
  const keyAxes = (seat, io) => { const k = keys[seat] || {}, on = (c) => !!c && io.keys.has(c); return { x: (on(k.right) ? 1 : 0) - (on(k.left) ? 1 : 0), y: (on(k.down) ? 1 : 0) - (on(k.up) ? 1 : 0) }; };
  function read(seat, io, state) {
    let r = { ...keyAxes(seat, io), pressed: {} };
    const th = {}; for (const b of buttons) r[b.id] = !!(io.keys.has(b.key) && (shared || seat < Math.max(1, keys.length)));
    if (mode === 'pad' && seat === 0 && ensurePad()) { const q = pad.read(); r = { ...r, x: r.x || q.x, y: r.y || q.y, cancel: q.cancel }; for (const id of Object.keys(q.pressed)) r.pressed[id] = true; for (const k of ['punch', 'kick', 'block', 'jump', 'grab', 'special']) r[k] = r[k] || q[k]; }
    if ((seat === 0 || shared) && mode !== 'pad') {
      const p = io.pointer;
      if (mode === 'tap') r.tap = !!p.pressed;
      else if (mode === 'drag') { r.release = null; if (p.pressed) st.pull = { ax: p.x, ay: p.y, x: p.x, y: p.y };
        if (st.pull && p.down) { st.pull.x = p.x; st.pull.y = p.y; }
        if (st.pull && !p.down && st.was) { const dx = st.pull.ax - st.pull.x, dy = st.pull.ay - st.pull.y, l = Math.hypot(dx, dy); if (l > 14) r.release = { x: dx / pullPx, y: dy / pullPx, power: Math.min(1, l / pullPx) }; st.pull = null; }
        if (seat === 0) st.was = p.down; const d = st.pull ? { x: (st.pull.ax - st.pull.x) / pullPx, y: (st.pull.ay - st.pull.y) / pullPx, power: Math.min(1, Math.hypot(st.pull.ax - st.pull.x, st.pull.ay - st.pull.y) / pullPx), held: true } : null; r.drag = d; }
      else if (mode === 'stick') {
        const t = io.touches ? [...io.touches.values()] : p.down ? [{ id: 'mouse', x: p.x, y: p.y, sx: p.x, sy: p.y, fresh: p.pressed }] : [], used = new Set(), down = {};
        for (const b of L.bs) { const hit = t.find((q) => Math.hypot(q.x - b.x, q.y - b.y) < b.r * 1.15); if (hit) { used.add(hit.id); down[b.id] = true; } }
        const sx = t.find((q) => !used.has(q.id) && (st.stick?.id === q.id || (!st.stick && q.sx < L.w * 0.55)));
        if (sx) { if (!st.stick || st.stick.id !== sx.id) st.stick = { id: sx.id, cx: sx.sx, cy: sx.sy }; const dx = sx.x - st.stick.cx, dy = sx.y - st.stick.cy, l = Math.hypot(dx, dy), m = Math.min(1, l / L.sr); if (l > L.sr * 0.15) { r.x = (dx / l) * m; r.y = (dy / l) * m; } st.stick.x = sx.x; st.stick.y = sx.y; } else st.stick = null;
        for (const b of buttons) if (down[b.id]) th[b.id] = true; }
    }
    for (const b of buttons) { const held = !!(th[b.id] || r[b.id]), key = seat + b.id; if (held && !st.prev[key]) r.pressed[b.id] = true; st.prev[key] = held; r[b.id] = held; }
    if (io.pads?.[seat]) r = { ...r, ...io.pads[seat] };
    return map ? map(r, seat, state) : r;
  }
  function draw(g, c) {
    if (mode !== 'stick') return; if (!L.bs.length || L.w !== c.w) fit(c);
    g.save(); g.globalAlpha = 0.85;
    if (st.stick) { g.strokeStyle = '#fff2a0'; g.lineWidth = 4; g.beginPath(); g.arc(st.stick.cx, st.stick.cy, L.sr, 0, 6.283); g.stroke(); g.fillStyle = 'rgba(255,242,160,.55)'; g.beginPath(); g.arc(st.stick.x ?? st.stick.cx, st.stick.y ?? st.stick.cy, L.sr * 0.42, 0, 6.283); g.fill(); }
    for (const b of L.bs) { const on = st.prev['0' + b.id], im = img[on ? 'buttonDown' : 'button']; if (im?.complete && im.naturalWidth) g.drawImage(im, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); else { g.fillStyle = on ? '#8a6e48' : '#5a4630'; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.fill(); g.strokeStyle = '#14100c'; g.lineWidth = 4; g.stroke(); }
      g.fillStyle = '#fff2a0'; g.font = `${Math.round(b.r * 0.5)}px Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.label || b.id.toUpperCase(), b.x, b.y); }
    g.restore();
  }
  return { read, draw, fit, get pull() { return st.pull; }, state: st };
}
