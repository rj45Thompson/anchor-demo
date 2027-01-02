// way-finding (lobby redo phase 4, RJ 12-30: "right now I can't find them"): a hanging neon SIGNPOST over the START picture and a row of AREA PICTURES at the top of FIND A GAME.
// Both are images painted here (a bitmap plate with the area names drawn on it, hit zones laid over it): no CSS pill buttons (games-polish/UI_STANDARD.md). A tap puts the visitor in front of that area's first machine.
// Pure data first (AREA_SIGNS), so node can check that every area is on the board and every one leads to a machine (arcade/tests/wayfinding.mjs).
export const AREA_SIGNS = [   // the board's order, which is also the order of FIND A GAME: family areas first, the dark alley last. id: the floor.js area; to: the machine you land at; dir: where it lies from the start (the arrow); lines: the name on the plate; col: its colour.
  {id: 'beach',  to: 'volley',     dir: 'e',  lines: ['BEACH'],            col: '#ffc24a'},
  {id: 'puzzle', to: 'gembrawl',   dir: 'se', lines: ['PUZZLE', 'GARDEN'], col: '#ff8fc0'},
  {id: 'camera', to: 'grabnight',  dir: 'se', lines: ['CAMERA', 'DECK'],   col: '#b88cff'},
  {id: 'garage', to: 'dragrace',   dir: 's',  lines: ['GARAGE'],           col: '#f4c82a'},
  {id: 'stage',  to: 'jukebox',    dir: 'se', lines: ['STAGE'],            col: '#ff56c0'},
  {id: 'lab',    to: 'minebot',    dir: 'sw', lines: ['LAB'],              col: '#3fe8c8'},
  {id: 'retro',  to: 'quake',      dir: 'w',  lines: ['RETRO'],            col: '#ff9a3a'},
  {id: 'alley',  to: 'swarmbreak', dir: 'w',  lines: ['DARK', 'ALLEY'],    col: '#ff5a7a'},
];
// FIND A GAME groups the games by area in this order (the board's, with the main hall after the camera deck; the plates of the signpost follow it); a game that is violent or scary stands after the family ones of its area, and the dark alley is last of all (RJ: HELLFALL never above a child's game)
export const LIST_ORDER = ['beach', 'puzzle', 'camera', 'hall', 'garage', 'stage', 'lab', 'retro', 'alley'];
export const LIST_NAMES = {hall: 'MAIN HALL', beach: 'BEACH', puzzle: 'PUZZLE GARDEN', camera: 'CAMERA DECK', garage: 'GARAGE', stage: 'STAGE', lab: 'THE LAB', retro: 'RETRO CORNER', alley: 'DARK ALLEY'};
export const VIOLENT = new Set(['hellfall', 'doom', 'doommods', 'quake', 'quakemods', 'openarena', 'severance']);
export const LIST_AREA = {quake: 'alley'};   // Quake is violent: the list sets it with Doom in the last group, after every family game (its machine stays in the Retro Corner). Boss Ripper is listed in its own hall group
export const PIN = {volley: 0, swarmbreak: 0, brawler: 1, bossripper: 2, severance: 3, hellfall: 4, doommods: 5, quake: 5.5, doom: 6};   // a fixed place inside an area's group (Saltwater Slam first on the beach; Doom last of the alley)
export const listRank = (id, area) => (LIST_ORDER.indexOf(LIST_AREA[id] || area) * 2 + (VIOLENT.has(id) ? 1 : 0)) * 100 + (PIN[id] ?? 50);   // sort key: area first, then family before violent, then the pinned place

const ANG = {e: 0, se: Math.PI / 4, s: Math.PI / 2, sw: 3 * Math.PI / 4, w: Math.PI};
const font = (n) => `900 ${n}px "Space Grotesk", system-ui, sans-serif`;
function arrow(c, x, y, r, dir, col) {   // a flat arrow drawn as a shape (never an emoji or a text glyph)
  c.save(); c.translate(x, y); c.rotate(ANG[dir]); c.fillStyle = col; c.beginPath(); c.moveTo(r, 0); c.lineTo(r * 0.1, -r * 0.75); c.lineTo(r * 0.1, -r * 0.3); c.lineTo(-r * 0.85, -r * 0.3); c.lineTo(-r * 0.85, r * 0.3); c.lineTo(r * 0.1, r * 0.3); c.lineTo(r * 0.1, r * 0.75); c.closePath(); c.fill(); c.restore();
}
// the signpost: two chains, a dark board with a neon frame, eight plates: two rows of four on a wide screen (low, so it does not cover the machine's title), three rows on an upright phone
export const BOARD = {wide: {cols: 4, W: 880, H: 250}, tall: {cols: 3, W: 880, H: 400}};
export function paintSignpost(canvas, {cols: COLS, W, H} = BOARD.tall) {
  canvas.width = W; canvas.height = H; const c = canvas.getContext('2d'); c.clearRect(0, 0, W, H);
  c.strokeStyle = '#8a93a8'; c.lineWidth = 7; c.setLineDash([14, 8]); for (const x of [W * 0.2, W * 0.8]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 46); c.stroke(); } c.setLineDash([]);
  const y0 = 44, bh = H - y0 - 6; c.fillStyle = '#0c0818'; c.fillRect(6, y0, W - 12, bh); c.strokeStyle = '#ff2fb3'; c.lineWidth = 6; c.shadowColor = '#ff2fb3'; c.shadowBlur = 22; c.strokeRect(10, y0 + 4, W - 20, bh - 8); c.shadowBlur = 0;
  c.strokeStyle = '#22e4ff'; c.lineWidth = 2.5; c.strokeRect(20, y0 + 14, W - 40, bh - 28);
  const ROWS = Math.ceil(AREA_SIGNS.length / COLS), cw = (W - 56) / COLS, ch = (bh - 44) / ROWS, cells = [];   // the rows are counted: with the height of two rows the third hung out of the board and was cut off
  AREA_SIGNS.forEach((a, i) => { const row = Math.floor(i / COLS), inRow = Math.min(COLS, AREA_SIGNS.length - row * COLS), col = i % COLS, x = 28 + (col + (COLS - inRow) / 2) * cw, y = y0 + 22 + row * ch;
    c.fillStyle = '#1b1230'; c.fillRect(x + 4, y + 4, cw - 8, ch - 8); c.strokeStyle = a.col; c.lineWidth = 3.5; c.shadowColor = a.col; c.shadowBlur = 10; c.strokeRect(x + 4, y + 4, cw - 8, ch - 8); c.shadowBlur = 0;
    const left = a.dir === 'w' || a.dir === 'sw', ar = ch * 0.3, ax = left ? x + 14 + ar : x + cw - 14 - ar; arrow(c, ax, y + ch / 2, ar, a.dir, a.col);
    c.fillStyle = '#fff6e0'; c.textAlign = 'center'; c.textBaseline = 'middle'; const tx = left ? x + cw / 2 + ar * 0.9 : x + cw / 2 - ar * 0.9, tw = cw - 36 - ar * 1.8;
    const n = a.lines.length, fs = n > 1 ? ch * 0.3 : ch * 0.38; c.font = font(fs); a.lines.forEach((t, k) => c.fillText(t, tx, y + ch / 2 + (k - (n - 1) / 2) * fs * 1.02, tw));
    cells.push({id: a.id, to: a.to, x: x / W, y: y / H, w: cw / W, h: ch / H}); });
  return cells;
}
// mount: the signpost over the start picture (visible while the walker stands at the start) and the tile row in the FIND A GAME menu. go(machineId) goes there.
export function mountWayfinding({doc = document, menuList, go, near}) {
  const css = doc.createElement('style'); css.textContent = `#signpost{position:fixed;left:50%;transform:translateX(-50%);top:98px;width:min(72vw,280px);aspect-ratio:880/400;z-index:6;pointer-events:none}#signpost img,#signpost canvas{width:100%;height:100%;display:block}#signpost[hidden]{display:none}
/* it hangs UNDER the top bar (name, MENU: 10 to 70 px), never on it; on a phone held sideways the bar stands at the right and the sign beside it, 330 px kept free for the longest name */
@media (orientation:landscape){#signpost{top:calc(max(10px,env(safe-area-inset-top)) + 66px);width:min(400px,72vw);aspect-ratio:880/250}}
@media (orientation:landscape) and (max-height:500px) and (min-width:660px) and (max-width:1100px){#signpost{top:2px;left:auto;transform:none;right:max(calc(330px + env(safe-area-inset-right)),calc(50% - 100px));width:min(400px,calc(100vw - 396px - env(safe-area-inset-left) - env(safe-area-inset-right)))}}
#signpost button{position:absolute;pointer-events:auto;background:transparent;border:0;padding:0;margin:0;cursor:pointer}#signpost button:active{background:#fff3;}
#areaTiles{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 10px}#areaTiles button{position:relative;padding:0;border:0;background:none;cursor:pointer;display:block}#areaTiles img{width:100%;height:auto;display:block}#areaTiles span{position:absolute;left:0;right:0;bottom:0;padding:3px 2px;background:#0c0818e6;border-top:2px solid #ff2fb3;color:#fff6e0;font:900 11px 'Space Grotesk',system-ui,sans-serif;letter-spacing:.06em;text-align:center}#areaTiles button:active img{filter:brightness(1.4)}`;
  doc.head.appendChild(css);
  const sp = doc.createElement('div'); sp.id = 'signpost'; sp.hidden = true; const cv = doc.createElement('canvas'); sp.appendChild(cv); doc.body.appendChild(sp);
  const wide = matchMedia('(orientation:landscape)');
  const hang = () => { sp.querySelectorAll('button').forEach((b) => b.remove()); for (const c of paintSignpost(cv, wide.matches ? BOARD.wide : BOARD.tall)) { const b = doc.createElement('button'); b.type = 'button'; b.dataset.area = c.id; b.setAttribute('aria-label', AREA_SIGNS.find((a) => a.id === c.id).lines.join(' ')); Object.assign(b.style, {left: c.x * 100 + '%', top: c.y * 100 + '%', width: c.w * 100 + '%', height: c.h * 100 + '%'}); b.onclick = () => go(c.to); sp.appendChild(b); } };
  hang(); wide.addEventListener('change', hang);   // the phone is turned: the other board
  const row = doc.createElement('div'); row.id = 'areaTiles';
  for (const a of AREA_SIGNS) { const im = doc.createElement('img'); im.src = new URL('./ui/area-' + a.id + '.webp', import.meta.url).href; im.width = 320; im.height = 180; im.loading = 'lazy'; im.alt = a.lines.join(' '); const b = doc.createElement('button'); b.type = 'button'; b.dataset.area = a.id; const cap = doc.createElement('span'); cap.textContent = a.lines.join(' '); b.append(im, cap); b.onclick = () => go(a.to); row.appendChild(b); }
  menuList.insertAdjacentElement('beforebegin', row);
  setInterval(() => { sp.hidden = !near(); }, 250);
  return {sp, row};
}
