// What the play pages on this beach share (beachkeeper/play.js, coconuts/play.js): the card with its buttons (after a round and in a pause also the way out), the 3-2-1, the softer picture for a slow phone, where a place of the world is on the screen.
const $ = (id) => document.getElementById(id);
/** card(kind, a, b, onA, onB): kind '' before a round, 'stop' in a pause, 'end' after it (then #sum shows too). */
export const makeCard = (hud, snd, play) => (kind, a, b, onA, onB) => { $('card').className = kind; $('sum').hidden = kind !== 'end'; hud.label($('touch'), a, 'gold'); hud.label($('cam'), b); $('touch').onclick = () => { snd.unlock(); play('ui'); onA(); }; $('cam').onclick = () => { snd.unlock(); play('ui'); onB(); }; $('cam').hidden = false; const out = $('out'); if (out) { out.hidden = kind === ''; if (kind) { hud.label(out, 'TO THE ARCADE'); out.onclick = () => { play('ui'); leave(); }; } } $('card').hidden = false; };
/** Back to the arcade: inside it, its own CLOSE; on a page of its own, the arcade's address. */
export function leave() { if (window.parent !== window) window.parent.postMessage({ arcade: 'close' }, location.origin); else location.href = new URL('../arcade/', import.meta.url).href; }
/** 3-2-1: gameui's own (with beeps) as soon as it has come in. go() starts it and shows it on the hud; tick(dt) each frame while on. */
export function makeCount(hud, skip) {
  let c = { t: 0, start(d = 2.4) { this.t = d; }, get on() { return this.t > 0; }, tick(dt) { this.t -= dt; } }; import('../gameui/countin.js').then((m) => { if (!c.on) c = new m.CountIn(skip); });
  return { get on() { return c.on; }, go() { c.start(); hud.extra = c.on ? () => { const f = c.t % 1, s = c.t > 0.4 ? String(Math.ceil(c.t)) : 'GO!'; hud.text(s, innerWidth / 2, innerHeight * 0.42, Math.min(innerWidth, innerHeight) * (0.26 + 0.08 * f), 'gold', 'center'); } : null; }, tick(dt) { c.tick(dt); if (!c.on) hud.extra = null; } };
}
/** Fits picture and signs to the window; pace(seconds of the last frame): a phone that cannot keep up gets a softer picture, not a slower game. */
export function makeFit(V, hud) { let sharp = Math.min(2, devicePixelRatio || 1), slow = 0; const fit = () => { V.fit(innerWidth, innerHeight, sharp); hud.fit(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); }; addEventListener('resize', fit); fit(); return { pace(raw) { if (raw >= 0.2) return; slow += ((raw > 0.024 ? 1 : 0) - slow) * 0.01; if (slow > 0.6 && sharp > 1.05) { sharp = Math.max(1, sharp * 0.75); slow = 0; fit(); } } }; }
export const onScreen = (V, v) => { const p = v.clone().project(V.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
