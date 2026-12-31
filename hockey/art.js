// The pictures of the menus: plates, buttons, stick and the block-letter logo, all drawn as pixels here and used as images (no CSS shapes).
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const url = (c) => `url(${c.toDataURL()})`;
// a chunky block plate: dark edge with cut corners, light top, face with a few pixel specks, thick lower lip
function plate(w, h, { edge = '#24223a', face, hi, lo, lip = 3, speck = null, down = false }) {
  const c = cv(w, h), g = c.getContext('2d'), R = (x, y, a, b, f) => { g.fillStyle = f; g.fillRect(x, y, a, b); }; const o = down ? lip - 1 : 0, b = down ? 1 : lip;
  R(1, o, w - 2, h - o, edge); R(0, o + 1, w, h - o - 2, edge); R(1, o + 1, w - 2, h - o - 2 - b, face); R(1, o + 1, w - 2, 1, hi); R(1, o + 1, 1, h - o - 2 - b, hi); R(w - 2, o + 2, 1, h - o - 3 - b, lo); R(1, h - 1 - b, w - 2, b, lo);
  if (speck) for (const [x, y] of [[4, o + 4], [w - 6, o + 7], [7, h - b - 5]]) R(x, y, 2, 1, speck); return c;
}
function disc(n, face, hi, lo, edge = '#24223a', hollow = false) { const c = cv(n, n), g = c.getContext('2d'), r = n / 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r + (hollow ? 0 : 1.5)), d2 = Math.hypot(x + 0.5 - r, y + 0.5 - r); if (hollow) { if (d2 < r && d2 > r - 4) g.fillStyle = d2 > r - 1.2 || d2 < r - 3 ? edge : face; else if (d2 <= r - 4) g.fillStyle = 'rgba(36,34,58,.28)'; else continue; } else { if (d2 >= r) continue; g.fillStyle = d2 > r - 1.4 ? edge : d > r - 3.2 && y > r ? lo : d > r - 4 && y < r * 0.8 ? hi : face; } g.fillRect(x, y, 1, 1); } return c; }
export function pictures() {
  const s = document.documentElement.style, put = (k, c) => s.setProperty('--p-' + k, url(c)), W = 24;
  put('plate', plate(18, 18, { face: '#2b3160', hi: '#5a68b0', lo: '#1b2046', lip: 2 })); const ice = { face: '#bfe4f7', hi: '#ffffff', lo: '#6fa9d2', speck: '#e6f6fd', lip: 4 };
  put('btn', plate(W, W, ice)); put('hot', plate(W, W, { ...ice, face: '#ffe27a', lo: '#d9952c', speck: '#fff3bd' })); put('down', plate(W, W, { ...ice, face: '#ffd34a', lo: '#d9952c', down: true })); put('big', plate(W, W, { ...ice, face: '#ffd34a', hi: '#fff3bd', lo: '#d9822c', speck: '#ffe27a' })); put('off', plate(W, W, { ...ice, face: '#8d95b8', hi: '#a9b0cf', lo: '#5d6488', speck: null }));
  put('card', plate(20, 20, { face: '#d9eefa', hi: '#ffffff', lo: '#8fbfe0', lip: 2 })); put('cardhot', plate(20, 20, { face: '#fff0b0', hi: '#ffffff', lo: '#e0a53c', lip: 2 }));
  put('ring', disc(44, '#bfe4f7', '', '', '#24223a', true)); put('knob', disc(22, '#ffd34a', '#fff3bd', '#d9822c')); put('a', disc(34, '#8fd6ff', '#e6f6fd', '#3f86bd')); put('b', disc(34, '#ff8a5a', '#ffd0b0', '#c2452c'));
}
// block letters: the pixel font is read back pixel by pixel and every pixel becomes a lit block with a side and a drop
export function logo() {
  const word = (t) => { const c = cv(t.length * 11, 16), g = c.getContext('2d'); g.font = '16px "Pixel Operator"'; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fillText(t, 1, 13); const d = g.getImageData(0, 0, c.width, 16).data, p = []; let x0 = 999, x1 = 0, y0 = 99, y1 = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 120) { p.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { p: p.map(([x, y]) => [x - x0, y - y0]), w: x1 - x0 + 1, h: y1 - y0 + 1 }; };
  const a = word('CHUNKY'), b = word('PUCK'), S = 8, D = 5, puck = 17, W = Math.max(a.w, b.w + puck) * S + 16, H = (a.h + b.h + 1) * S + 22, c = cv(W, H), g = c.getContext('2d');
  const draw = (w, ox, oy, top, face, side) => { const has = new Set(w.p.map(([x, y]) => x + ',' + y)); g.fillStyle = '#1b1930'; for (const [x, y] of w.p) g.fillRect(ox + x * S - 4, oy + y * S - 4, S + 8, S + 8 + D + 3); for (const [x, y] of w.p) { g.fillStyle = side; g.fillRect(ox + x * S, oy + y * S + D, S, S); } for (const [x, y] of w.p) { g.fillStyle = y < w.h / 2 ? face[0] : face[1]; g.fillRect(ox + x * S, oy + y * S, S, S); g.fillStyle = top; if (!has.has(x + ',' + (y - 1))) g.fillRect(ox + x * S, oy + y * S, S, 2); g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(ox + x * S + S - 1, oy + y * S, 1, S); g.fillRect(ox + x * S, oy + y * S + S - 1, S, 1); } };
  draw(a, Math.round((W - a.w * S) / 2), 6, '#ffffff', ['#dff3ff', '#8fd0f5'], '#2f63d6'); const bx = Math.round((W - (b.w + puck) * S) / 2); draw(b, bx, 6 + (a.h + 1) * S + 2, '#fff3bd', ['#ffd34a', '#ff9a3c'], '#a83a24');
  // the grinning puck after the word
  const ox = bx + (b.w + 3) * S, oy = 6 + (a.h + 1) * S + 2, P = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(ox + x * S, oy + y * S, w * S, h * S); }, bh = b.h; P(1, 0.4, 12, bh, '#1b1930'); P(0.4, 1, 13.2, bh - 1.2, '#1b1930'); P(1, 1, 12, bh - 1.4, '#3c3a5a'); P(2, 1, 10, 1, '#6a688e'); P(3, 2.6, 2.6, 2.6, '#fff'); P(8.4, 2.6, 2.6, 2.6, '#fff'); P(4.4, 3.4, 1.2, 1.4, '#1b1930'); P(9.8, 3.4, 1.2, 1.4, '#1b1930'); P(3, bh - 3, 8, 1.6, '#fff'); for (const k of [4.6, 6.6, 8.6]) P(k, bh - 3, 0.4, 1.6, '#1b1930');
  c.className = 'logo'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Chunky Puck'); return c;
}
export function icon(c, rows, col = '#24223a') { const g = c.getContext('2d'); c.width = rows[0].length; c.height = rows.length; g.fillStyle = col; rows.forEach((r, y) => [...r].forEach((k, x) => { if (k === '#') g.fillRect(x, y, 1, 1); })); return c; }
export const ICONS = {
  pause: ['.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.'], left: ['.....#..', '....##..', '...###..', '..####..', '..####..', '...###..', '....##..', '.....#..'], right: ['..#.....', '..##....', '..###...', '..####..', '..####..', '..###...', '..##....', '..#.....'],
  sound: ['...#....', '..##..#.', '####...#', '####.#.#', '####.#.#', '####...#', '..##..#.', '...#....'], mute: ['...#....', '..##....', '####.#.#', '####..#.', '####..#.', '####.#.#', '..##....', '...#....'],
};
