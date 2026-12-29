// PAD block: the on-screen stick + six art buttons, extracted from Suds & Thunder (brawler/main.js touch section and style.css, live 4313be36):
// thumb-tested sizes (stick 138 px, buttons 74 / 62 / 52 px), the stick zone covers the lower-left 46% x 68% so any thumb there steers, pointer capture per finger,
// chords (punch + kick within 90 ms = grab, as in the brawler). Pure state in padState (node-testable), a thin DOM layer in createPad.
//   const pad = createPad({ art: { stick: 'url', knob: 'url', buttons: { punch: ['up.png', 'down.png'], ... } } });  pad.read() -> { x, y, punch, kick, block, jump, grab, special, pressed:{...}, cancel }
export const SIZES = { punch: 74, kick: 74, jump: 62, block: 62, grab: 52, special: 52 };
export const LAYOUT = { punch: { right: 68, bottom: 82 }, kick: { right: 68, bottom: 12 }, jump: { right: 204, bottom: 78 }, block: { right: 204, bottom: 6 }, grab: { right: 136, bottom: 142, op: 0.55 }, special: { right: 72, bottom: 146, op: 0.55 } };
export function padState({ chords = [{ from: ['punch', 'kick'], to: 'grab' }], within = 90 } = {}) {
  const S = { x: 0, y: 0, down: new Set(), tapped: new Set(), at: {}, chord: null, owner: {} };   // owner[id] = the pointer that holds the button (only that finger lets go)
  return {
    press(id, now = 0, ptr) { if (ptr !== undefined && S.owner[id] !== undefined && S.owner[id] !== ptr) return; if (ptr !== undefined) S.owner[id] = ptr; for (const c of chords) { if (!c.from.includes(id)) continue; const o = c.from.find((k) => k !== id); if (S.down.has(o) || now - (S.at[o] ?? -1e9) < within) { S.chord = c.to; S.down.delete(o); S.tapped.delete(o); return; } } S.at[id] = now; S.down.add(id); S.tapped.add(id); },
    release(id, ptr) { if (ptr !== undefined && S.owner[id] !== undefined && S.owner[id] !== ptr) return; delete S.owner[id]; S.down.delete(id); },
    /** let go of everything: lost finger, app switch, rotation, pause. A button that was held is NOT counted as a tap. */
    reset() { S.x = S.y = 0; S.down.clear(); S.tapped.clear(); S.chord = null; S.owner = {}; },
    /** dead: fraction of the radius (0 = today's behaviour); inside it the stick reads 0, outside it rescales so it still reaches 1 */
    stick(dx, dy, r, dead = 0) { const d = Math.hypot(dx, dy); if (d <= dead * r) { S.x = S.y = 0; return; } const k = d > r ? r / d : 1, m = dead ? (Math.min(d, r) - dead * r) / ((1 - dead) * r) : Math.min(d, r) / r; S.x = (dx / d) * (dead ? m : d * k / r); S.y = (dy / d) * (dead ? m : d * k / r); },
    stickOff() { S.x = S.y = 0; },
    /** one frame: held buttons, taps since the last read (a quick tap is never missed), and `cancel` on a chord */
    read() { const o = { x: S.x, y: S.y, pressed: {} }; for (const id of Object.keys(SIZES)) o[id] = S.down.has(id) || S.tapped.has(id); for (const id of S.tapped) o.pressed[id] = true; if (S.chord) { o[S.chord] = true; o.pressed[S.chord] = true; o.cancel = true; S.chord = null; } S.tapped.clear(); return o; },
    state: S,
  };
}
export function createPad({ parent = document.body, art = {}, chords, buttons = Object.keys(SIZES), layout = LAYOUT, hidden = false, guard = false, dead = 0 } = {}) {   // guard: let go on blur / app switch / rotation; dead: stick dead zone (both off = today's behaviour)
  const P = padState({ chords }), root = document.createElement('div'); root.id = 'kit-pad'; root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;touch-action:none' + (hidden ? ';display:none' : '');
  const img = (u) => (u ? `url(${u}) center / 100% 100% no-repeat` : '');
  const zone = document.createElement('div'); zone.style.cssText = 'position:absolute;left:0;bottom:0;width:46%;height:68%;pointer-events:auto;touch-action:none';
  const base = document.createElement('div'); base.style.cssText = `position:absolute;left:calc(26px + env(safe-area-inset-left));bottom:26px;width:138px;height:138px;opacity:.42;transition:opacity .2s;${art.stick ? 'background:' + img(art.stick) : 'border:4px solid #fff2a0;box-sizing:border-box'}`;
  const knob = document.createElement('i'); knob.style.cssText = `position:absolute;left:50%;top:50%;width:62px;height:62px;margin:-31px;${art.knob ? 'background:' + img(art.knob) : 'background:rgba(255,242,160,.6);border:3px solid #14100c;box-sizing:border-box'}`; base.appendChild(knob); zone.appendChild(base);
  let id = null, ox = 0, oy = 0; const move = (e) => { const r = base.clientWidth * 0.36; let dx = e.clientX - ox, dy = e.clientY - oy; P.stick(dx, dy, r, dead); const d = Math.hypot(dx, dy); if (d > r) { dx *= r / d; dy *= r / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; };
  zone.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; zone.setPointerCapture(id); const b = base.getBoundingClientRect(); ox = b.left + b.width / 2; oy = b.top + b.height / 2; base.style.opacity = 1; move(e); });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const up = (e) => { if (e.pointerId !== id) return; id = null; P.stickOff(); knob.style.transform = ''; base.style.opacity = ''; }; zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  root.appendChild(zone);
  for (const b of buttons) { const L = layout[b], sz = SIZES[b], el = document.createElement('button'), [u, d] = art.buttons?.[b] || []; el.dataset.pad = b; el.setAttribute('aria-label', b);
    el.style.cssText = `position:absolute;right:calc(${L.right}px + env(safe-area-inset-right));bottom:${L.bottom + 12}px;width:${sz}px;height:${sz}px;pointer-events:auto;touch-action:none;padding:0;border:${u ? 'none' : '3px solid #14100c'};border-radius:${u ? 0 : '50%'};opacity:${L.op ?? 1};color:#fff2a0;font:700 ${Math.round(sz * 0.26)}px Impact,sans-serif;background:${u ? img(u) : '#5a4630'}`; if (!u) el.textContent = b.toUpperCase();
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); P.press(b, performance.now(), guard ? e.pointerId : undefined); if (d) el.style.background = img(d); else el.style.background = '#8a6e48'; });
    const off = (e) => { P.release(b, guard && e ? e.pointerId : undefined); el.style.background = u ? img(u) : '#5a4630'; }; el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); root.appendChild(el); }
  parent.appendChild(root);
  const reset = () => { P.reset(); id = null; knob.style.transform = ''; base.style.opacity = ''; for (const el of root.querySelectorAll('button')) el.dispatchEvent(new Event('pointercancel')); };
  const hide = () => { if (document.hidden) reset(); };
  if (guard) { addEventListener('blur', reset); addEventListener('pagehide', reset); addEventListener('orientationchange', reset); document.addEventListener('visibilitychange', hide); }
  const destroy2 = () => { if (guard) { removeEventListener('blur', reset); removeEventListener('pagehide', reset); removeEventListener('orientationchange', reset); document.removeEventListener('visibilitychange', hide); } root.remove(); };
  return { reset, destroy2, read: () => P.read(), show: (on) => { root.style.display = on ? '' : 'none'; }, destroy() { destroy2(); }, el: root, state: P };
}
