// The signs of Beach Keeper, in Saltwater Slam's own dark wood and letters: score at the left, time (and pause) at the right, the combo only above 1. Nothing else.
const UI = new URL('../volley/ui/', import.meta.url).href, IMG = {}; let FONT = null;
const img = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { IMG[n] = i; ok(); }; i.onerror = no; i.src = UI + n + '.png'; });
/** One word at a time at a place: a new word that would lie over an older one goes under it and stays under it while both rise; an old word that is nearly gone makes room. box(p, t) says where a word is drawn: { x, y, w, h }. */
export function clear(pops, p, box, t) {
  let old = pops; p.low = 0; for (let n = 0; n < 6; n++) { const b = box(p, t), q = old.find((o) => { const end = Math.min(o.t + o.life, t + p.life) - t; return end > 0 && [0, 0.2, 0.4, 0.6, 0.8, 1].some((u) => { const v = box(p, t + u * end), c = box(o, t + u * end); return Math.abs(v.x - c.x) < (v.w + c.w) / 2 && Math.abs(v.y - c.y) < (v.h + c.h) * 0.48; }); }); if (!q) break; if (q.life - (t - q.t) < 0.25) { old = old.filter((o) => o !== q); continue; } const c = box(q, t), d = (b.h + c.h) * 0.5; p.y = c.y + d; p.low = box(q, 1e9).y + d; }
  return [...old, p];
}
export async function createHud(cv) {
  [FONT] = await Promise.all([fetch(UI + 'font.json').then((r) => r.json()), ...['score', 'plank', 'pause', 'font-gold', 'font-white', 'font-aqua', 'font-coral'].map(img)]);
  const g = cv.getContext('2d'); let last = '', W = 0, H = 0, dpr = 1;
  const width = (s, size) => [...s].reduce((w, ch) => w + (FONT.adv[ch] ?? FONT.adv[' ']) + 3, 0) * size / FONT.size;
  const text = (s, x, y, size, col, align = 'left', to = g) => { s = s.toUpperCase(); const k = size / FONT.size, c = FONT.cell; let px = align === 'left' ? x : align === 'right' ? x - width(s, size) : x - width(s, size) / 2; for (const ch of s) { const i = FONT.chars.indexOf(ch); if (i > 0) to.drawImage(IMG['font-' + col], (i % FONT.cols) * c, Math.floor(i / FONT.cols) * c, c, c, px - FONT.pad * k, y - (FONT.top + 46) * k, c * k, c * k); px += ((FONT.adv[ch] ?? FONT.adv[' ']) + 3) * k; } };
  // a plank keeps its nails: the two ends as they are, the middle stretched
  const plank = (x, y, w, h) => { const e = 60, k = h / 110; g.imageSmoothingEnabled = false; g.drawImage(IMG.score, 0, 0, e, 110, x, y, e * k, h); g.drawImage(IMG.score, e, 0, 400, 110, x + e * k, y, w - 2 * e * k, h); g.drawImage(IMG.score, 460, 0, e, 110, x + w - e * k, y, e * k, h); g.imageSmoothingEnabled = true; };
  // words that rise from the place of a catch and fade; a banner for one short order; both in Saltwater's letters
  let pops = [], banner = null; const now = () => performance.now() / 1000;
  const spot = (p, t) => { const por = H > W, w = width(p.s.toUpperCase(), p.size); return { x: Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, p.x)), y: Math.max(p.low || 0, p.life > 0.9 && !por ? p.size * 0.62 : por ? 82 : 86, p.y - 30 * (t - p.t)), w, h: p.size }; };
  const hud = { text, width, plank, label(b, s, col = 'white') { const c = document.createElement('canvas'), r = 3, w = 260, h = 40; c.width = w * r; c.height = h * r; c.style.cssText = `width:${w}px;height:${h}px;display:block;margin:auto`; const x = c.getContext('2d'); x.scale(r, r); const z = Math.min(25, 236 / width(s, 1)); text(s, w / 2, h / 2, z, col, 'center', x); b.replaceChildren(c); b.setAttribute('aria-label', s); }, pop(s, x, y, col = 'gold', size = 26, life = 0.6, weak = false) { if (weak && pops.length) return; pops = pops.filter((p) => !p.weak); pops = clear(pops, { s, x, y, col, size, life, weak, t: now() }, spot, now()); if (pops.length > 6) pops.shift(); }, banner(s, col = 'gold', top = false, at = null) { if (banner?.s !== s) { banner = s ? { s, col, top, at, t: now() } : null; last = ''; } }, extra: null, pause: { x: 0, y: 0, r: 23 }, fit(w, h, ratio = 1) { W = w; H = h; dpr = ratio; cv.width = w * dpr; cv.height = h * dpr; last = ''; },
    draw({ score, left, combo = 0, mult = 1, label = 'SCORE', clock = null, more = null, tag = '' }) {   // clock: other words than m:ss; more(g, y, por): signs of a mode under the planks, drawn anew when `tag` changes
      const key = [score, left, combo, mult, W, H, label, clock, tag].join(); if (key === last && !pops.length && !banner && !hud.extra && !hud.dirty) return; last = key; hud.dirty = pops.length > 0 || !!banner || !!hud.extra; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); if (hud.off) { last = ''; return; }
      const por = H > W, h = por ? 40 : 44, y = 8, sw = por ? 158 : 186, P = hud.pause; P.r = h / 2 + 1; P.x = W - 8 - P.r; P.y = y + h / 2;
      plank(8, y, sw, h); text(label, 8 + h * 0.42, y + h * 0.5, h * 0.36, 'aqua'); text(String(score), 8 + sw - h * 0.42, y + h * 0.49, h * 0.62, 'gold', 'right');
      const tw = por ? 92 : 108, tx = P.x - P.r - 8 - tw; plank(tx, y, tw, h); { const s = clock ?? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; text(s, tx + tw / 2, y + h * 0.49, Math.min(h * 0.62, (tw - 22) / width(s, 1)), clock == null && left <= 10 ? 'coral' : 'white', 'center'); }
      g.drawImage(IMG.pause, P.x - P.r, P.y - P.r, P.r * 2, P.r * 2);
      more?.(g, y + h, por); if (mult > 1 && !more) text(`COMBO X${mult}`, 14, y + h + 15, h * 0.4, 'gold');
      const T = now(); pops = pops.filter((p) => T - p.t < p.life); for (const p of pops) { const a = T - p.t, k = Math.min(1, a / 0.12), size = p.size * (0.6 + 0.5 * k - 0.1 * Math.min(1, a / 0.25)), q = spot(p, T); g.globalAlpha = Math.min(1, (p.life - a) / 0.15); text(p.s, q.x, q.y, size, p.col, 'center'); g.globalAlpha = 1; }
      if (banner) { const a = T - banner.t, size = Math.min(por ? 34 : 38, W * 0.8 / width(banner.s, 1)) * (banner.at ? 1 + 0.1 * Math.sin(a * 13) : 1 + 0.05 * Math.sin(a * 9)) * Math.min(1, 0.5 + a / 0.15 * 0.5); const p = banner.at?.(), hw = width(banner.s, size) / 2 + 8; text(banner.s, p ? Math.max(hw, Math.min(W - hw, p[0])) : W / 2, p ? Math.min(H - size * 0.7, p[1] + size * 0.5) : banner.top ? H * 0.4 : H * (por ? 0.8 : 0.9), size, banner.col, 'center'); }
      hud.extra?.(g);
    } };
  return hud;
}
