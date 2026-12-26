// Ratings War prize vault: 44 painted game-show prizes (own names, own icons drawn here as vector art) plus the four Tripo-model prizes.
// Each prize is [id, name, value, icon]. An icon is SVG on a 64x64 board; everything gets a dark outline from the wrapper.
const R = (x, y, w, h, f, rx = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
const C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const P = (d, f) => `<path d="${d}" fill="${f}"/>`;
const L = (d, s, w = 3) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
const E = (x, y, rx, ry, f) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
const wheel = (x, y) => C(x, y, 5, '#2b2b3a') + C(x, y, 2, '#c9ced8');

export const PRIZE_LIST = [
  ['jetski', 'JET SKI', 12000, P('M6 44 Q10 34 24 34 L40 30 L50 22 L54 26 L46 36 L58 38 Q56 48 44 48 L12 48Z', '#ffd23f') + R(20, 28, 14, 7, '#ff3b6b') + L('M4 52 Q16 48 28 52 T52 52', '#35c9ff')],
  ['vacation', 'VACATION FOR TWO', 15000, C(46, 16, 9, '#ffd23f') + R(30, 30, 5, 22, '#8a5a2b') + P('M32 30 Q20 18 8 26 Q22 24 32 30 Q42 18 56 24 Q42 24 32 30Z', '#2fcf6b') + P('M4 54 Q32 40 60 54Z', '#35c9ff')],
  ['theatre', 'HOME THEATRE', 14000, R(6, 12, 52, 30, '#2a2f55') + R(10, 16, 44, 22, '#6fe3ff') + R(22, 46, 20, 5, '#888') + R(14, 50, 36, 6, '#ff3b6b', 3)],
  ['sportscar', 'SPORTS CAR', 30000, P('M4 42 L8 32 L22 28 L30 18 L46 18 L54 30 L60 34 L60 44Z', '#ff2f4f') + P('M24 29 L31 21 L44 21 L50 29Z', '#9be9ff') + wheel(18, 44) + wheel(48, 44)],
  ['hoverboots', 'HOVER BOOTS', 1200, P('M8 12 H22 V34 H32 Q34 40 28 40 H8Z', '#6a3bd6') + P('M34 20 H48 V42 H58 Q60 48 54 48 H34Z', '#6a3bd6') + R(8, 40, 20, 4, '#ffd23f') + R(34, 48, 20, 4, '#ffd23f') + P('M12 46 L18 60 L24 46Z', '#ff8a3b') + P('M38 54 L44 63 L50 54Z', '#ff8a3b')],
  ['vaultkey', 'VAULT KEY', 3000, C(20, 32, 13, '#ffd23f') + C(20, 32, 5, '#2a1840') + R(30, 29, 28, 6, '#ffd23f') + R(46, 35, 5, 9, '#ffd23f') + R(54, 35, 4, 7, '#ffd23f')],
  ['hottub', 'HOT TUB', 9000, R(6, 28, 52, 24, '#b57a3c', 6) + R(10, 24, 44, 8, '#6fe3ff', 4) + C(22, 18, 4, '#fff') + C(34, 12, 3, '#fff') + C(44, 18, 4, '#fff')],
  ['pizza', 'PIZZA FOR A YEAR', 4000, P('M8 14 L56 14 L32 58Z', '#ffc94a') + P('M8 14 L56 14 L53 20 L11 20Z', '#d98a2b') + C(26, 28, 4, '#d3262b') + C(38, 28, 4, '#d3262b') + C(32, 42, 4, '#d3262b')],
  ['clock', 'GRANDFATHER CLOCK', 3500, R(18, 6, 28, 52, '#8a5a2b', 4) + C(32, 20, 9, '#fff6d8') + L('M32 20 V14 M32 20 L37 22', '#2a1840', 2) + R(23, 34, 18, 18, '#5a3a1a') + C(32, 44, 4, '#ffd23f')],
  ['pinball', 'PINBALL MACHINE', 8000, P('M8 54 L16 22 L48 22 L56 54Z', '#6a3bd6') + R(16, 12, 32, 12, '#ff3b8a', 3) + C(32, 38, 6, '#ffd23f') + C(22, 46, 3, '#fff') + C(44, 46, 3, '#fff')],
  ['speedboat', 'SPEEDBOAT', 25000, P('M4 38 L60 34 L52 50 L12 50Z', '#fff') + R(26, 22, 14, 14, '#35c9ff', 3) + R(10, 40, 40, 4, '#ff3b6b') + L('M2 56 Q14 52 26 56 T50 56', '#35c9ff')],
  ['balloon', 'BALLOON RIDE', 6000, E(32, 24, 20, 20, '#ff4f6a') + P('M14 30 Q32 52 50 30 Q32 38 14 30Z', '#ffd23f') + R(25, 46, 14, 9, '#b57a3c') + L('M22 42 L26 48 M42 42 L38 48', '#2a1840', 2)],
  ['ring', 'DIAMOND RING', 20000, L('M32 54 A16 16 0 1 1 32.1 54', '#ffd23f', 6) + P('M24 18 L32 6 L40 18 L32 24Z', '#9be9ff')],
  ['chest', 'TREASURE CHEST', 18000, R(8, 28, 48, 26, '#8a5a2b', 3) + P('M8 28 Q32 6 56 28Z', '#a8702f') + R(8, 38, 48, 4, '#ffd23f') + R(28, 34, 8, 12, '#ffd23f', 2)],
  ['trophy', 'GOLDEN TROPHY', 10000, P('M16 8 H48 Q48 30 32 34 Q16 30 16 8Z', '#ffd23f') + R(28, 34, 8, 12, '#d9a521') + R(18, 46, 28, 8, '#b57a3c', 3) + L('M16 12 Q6 14 12 24 M48 12 Q58 14 52 24', '#ffd23f', 3)],
  ['microwave', 'MICROWAVE OVEN', 1000, R(6, 18, 52, 32, '#cfd5df', 3) + R(10, 22, 30, 24, '#273044') + C(48, 28, 3, '#ff3b3b') + R(44, 36, 9, 10, '#8f98a8')],
  ['tent', 'CAMPING TENT', 1500, P('M4 54 L32 10 L60 54Z', '#ff8a3b') + P('M32 10 L32 54 L22 54Z', '#c55a1a') + P('M26 54 L32 36 L38 54Z', '#2a1840')],
  ['bicycle', 'MOUNTAIN BIKE', 1400, C(14, 42, 11, '#ccd') + C(50, 42, 11, '#ccd') + C(14, 42, 6, '#2a1840') + C(50, 42, 6, '#2a1840') + L('M14 42 L28 22 L42 42 L50 42 M28 22 H38 M24 42 L42 42', '#ff3b6b', 4)],
  ['skis', 'SKI SET', 2000, L('M10 56 L30 8 M24 56 L44 8', '#35c9ff', 6) + L('M46 56 L54 14', '#fff', 3)],
  ['surfboard', 'SURFBOARD', 2200, E(32, 32, 10, 28, '#ff8a3b') + L('M32 6 V58', '#fff', 3) + P('M24 30 H40 V34 H24Z', '#35c9ff')],
  ['guitar', 'ELECTRIC GUITAR', 2600, P('M22 36 Q10 38 12 50 Q16 60 28 54 Q36 50 34 42Z', '#ff2f4f') + L('M32 42 L56 10', '#8a5a2b', 5) + R(52, 6, 8, 8, '#2a1840') + C(24, 46, 3, '#fff')],
  ['piano', 'GRAND PIANO', 7000, P('M6 44 L6 24 Q36 6 58 24 L58 44Z', '#2a2f55') + R(6, 44, 52, 6, '#fff') + L('M14 44 V50 M22 44 V50 M30 44 V50 M38 44 V50 M46 44 V50', '#2a1840', 1.5) + R(10, 50, 4, 8, '#111') + R(50, 50, 4, 8, '#111')],
  ['recliner', 'RECLINER CHAIR', 1800, R(14, 8, 20, 30, '#b8402f', 8) + R(12, 34, 34, 12, '#d9553f', 5) + R(40, 40, 18, 7, '#d9553f', 3) + R(18, 46, 5, 10, '#2a1840') + R(44, 46, 5, 10, '#2a1840')],
  ['fridge', 'FRIDGE FREEZER', 2500, R(14, 4, 36, 54, '#e5eaf2', 4) + L('M14 22 H50', '#8f98a8', 2) + R(40, 10, 3, 8, '#8f98a8') + R(40, 28, 3, 14, '#8f98a8')],
  ['washer', 'WASHING MACHINE', 2400, R(10, 6, 44, 52, '#e5eaf2', 4) + C(32, 36, 14, '#8f98a8') + C(32, 36, 10, '#6fe3ff') + C(18, 14, 3, '#ff3b6b') + C(28, 14, 3, '#35c9ff')],
  ['mower', 'LAWN MOWER', 1600, R(14, 30, 34, 14, '#e5342f', 4) + L('M44 30 L56 8 H62', '#2a1840', 4) + wheel(18, 48) + wheel(44, 48)],
  ['fishtank', 'FISH TANK', 1900, R(6, 14, 52, 38, '#6fe3ff', 3) + R(6, 44, 52, 8, '#ffd23f') + P('M20 28 L34 22 L34 34Z', '#ff8a3b') + P('M34 28 L40 22 V34Z', '#ff8a3b') + C(26, 28, 1.5, '#111')],
  ['robot', 'ROBOT BUTLER', 22000, R(18, 8, 28, 22, '#cfd5df', 5) + C(26, 18, 4, '#6fe3ff') + C(38, 18, 4, '#6fe3ff') + R(14, 32, 36, 22, '#8f98a8', 4) + R(30, 2, 4, 6, '#ff3b6b') + R(22, 42, 20, 5, '#ffd23f')],
  ['telescope', 'TELESCOPE', 2800, P('M6 36 L44 14 L50 26 L12 46Z', '#35c9ff') + R(42, 10, 12, 10, '#2a2f55', 3) + L('M26 38 L16 58 M26 38 L36 58', '#8a5a2b', 4)],
  ['karaoke', 'KARAOKE MACHINE', 3200, R(10, 20, 44, 32, '#6a3bd6', 4) + C(22, 36, 8, '#2a1840') + C(42, 36, 8, '#2a1840') + R(14, 24, 36, 4, '#ff3b8a') + L('M48 4 V16', '#fff', 4) + C(48, 4, 4, '#ffd23f')],
  ['arcade', 'ARCADE CABINET', 6500, R(14, 4, 36, 54, '#ff3b8a', 4) + R(18, 10, 28, 20, '#111') + R(20, 12, 24, 16, '#35c9ff') + C(24, 42, 3, '#ffd23f') + C(38, 42, 4, '#3bff7a')],
  ['sofa', 'COMFY SOFA', 2100, R(8, 20, 48, 20, '#2f8f9d', 6) + R(4, 30, 56, 14, '#2f8f9d', 6) + R(10, 36, 44, 10, '#45bccb', 4) + R(10, 46, 5, 8, '#2a1840') + R(49, 46, 5, 8, '#2a1840')],
  ['bunk', 'BUNK BEDS', 1700, R(8, 8, 48, 6, '#b57a3c') + R(8, 32, 48, 6, '#b57a3c') + L('M10 8 V56 M54 8 V56', '#8a5a2b', 4) + R(12, 18, 40, 12, '#ff6b8a', 3) + R(12, 42, 40, 12, '#6fe3ff', 3)],
  ['gnome', 'GARDEN GNOME', 800, P('M32 4 L46 30 H18Z', '#e5342f') + C(32, 32, 9, '#ffd2a8') + P('M22 36 Q32 56 42 36Z', '#fff') + R(22, 44, 20, 14, '#2f8fe0', 4)],
  ['pedal', 'PEDAL BOAT', 3300, C(20, 24, 12, '#ffd23f') + P('M6 40 H58 Q52 54 38 54 H22 Q10 54 6 40Z', '#ff4f6a') + L('M26 38 L42 28', '#2a1840', 3)],
  ['icecream', 'ICE CREAM TRUCK', 16000, R(4, 22, 46, 28, '#fff6d8', 4) + R(46, 30, 14, 20, '#ff8fb8', 3) + P('M14 22 L22 8 L30 22Z', '#ffd2a8') + C(22, 8, 5, '#ff3b8a') + wheel(16, 50) + wheel(46, 50)],
  ['helicopter', 'HELICOPTER', 40000, E(30, 36, 20, 12, '#ff2f4f') + L('M6 14 H54 M30 14 V24', '#2a1840', 3) + L('M50 34 H62 M60 28 V38', '#ff2f4f', 4) + P('M20 30 H34 V38 H20Z', '#9be9ff') + L('M16 52 H46', '#2a1840', 3)],
  ['island', 'PRIVATE ISLAND', 50000, P('M4 50 Q32 38 60 50Z', '#ffd23f') + R(31, 22, 4, 22, '#8a5a2b') + P('M33 22 Q20 10 10 20 Q24 18 33 22 Q44 10 56 18 Q42 18 33 22Z', '#2fcf6b') + L('M2 56 Q16 52 30 56 T58 56', '#35c9ff')],
  ['castle', 'REAL CASTLE', 45000, R(10, 26, 44, 30, '#aab2c0') + R(6, 14, 12, 42, '#8f98a8') + R(46, 14, 12, 42, '#8f98a8') + P('M6 14 L12 4 L18 14Z M46 14 L52 4 L58 14Z', '#e5342f') + P('M26 56 V42 A6 6 0 0 1 38 42 V56Z', '#2a1840')],
  ['fireworks', 'FIREWORKS SHOW', 1300, L('M32 56 V30', '#8a5a2b', 4) + L('M32 22 V8 M20 14 L26 22 M44 14 L38 22 M14 26 H24 M50 26 H40', '#ffd23f', 3) + C(32, 22, 4, '#ff3b8a')],
  ['parrot', 'PET PARROT', 2700, E(30, 30, 14, 20, '#e5342f') + P('M14 22 Q6 30 16 44Z', '#2f8fe0') + C(36, 22, 3, '#fff') + P('M40 22 Q52 24 44 32Z', '#ffd23f') + L('M30 50 V58', '#8a5a2b', 4)],
  ['camera', 'VIDEO CAMERA', 1700, R(6, 20, 38, 24, '#3a3f4c', 4) + P('M44 28 L60 20 V44 L44 36Z', '#8f98a8') + C(20, 32, 7, '#6fe3ff') + C(10, 16, 4, '#ff3b3b')],
  ['ticket', 'GOLDEN TICKET', 5000, P('M6 18 H58 V28 A4 4 0 0 0 58 36 V46 H6 V36 A4 4 0 0 0 6 28Z', '#ffd23f') + L('M22 22 V42', '#b57a3c', 2) + C(40, 32, 6, '#ff3b8a')],
  ['popcorn', 'POPCORN FOR LIFE', 900, P('M14 28 H50 L44 58 H20Z', '#e5342f') + L('M24 28 L26 58 M32 28 V58 M40 28 L38 58', '#fff', 3) + C(20, 24, 6, '#fff6d8') + C(32, 20, 7, '#fff6d8') + C(44, 24, 6, '#fff6d8')],
  ['umbrella', 'BEACH UMBRELLA', 1100, P('M4 30 Q32 -6 60 30Z', '#ff3b8a') + P('M18 30 Q32 6 46 30Z', '#fff') + L('M32 30 V58', '#8a5a2b', 3)],
  ['crown', 'ROYAL CROWN', 8500, P('M8 46 L6 18 L20 30 L32 12 L44 30 L58 18 L56 46Z', '#ffd23f') + C(32, 12, 3, '#ff3b8a') + C(6, 18, 3, '#9be9ff') + C(58, 18, 3, '#9be9ff')],
  ['motorbike', 'MOTORBIKE', 7500, wheel(14, 44) + wheel(50, 44) + P('M18 40 L28 24 H40 L48 36 L52 38 V44H20Z', '#ff8a3b') + L('M40 24 L46 14 H54', '#2a1840', 4)],
  ['yacht', 'LUXURY YACHT', 48000, P('M4 40 H60 L52 54 H14Z', '#fff') + R(20, 28, 24, 12, '#e5eaf2', 3) + R(24, 32, 5, 4, '#35c9ff') + R(34, 32, 5, 4, '#35c9ff') + R(30, 16, 4, 12, '#8f98a8') + P('M4 40 H60 V44 H6Z', '#2f8fe0')],
  ['suitcase', 'SUITCASE OF CASH', 6000, R(8, 20, 48, 34, '#8a5a2b', 5) + R(24, 12, 16, 8, '#5a3a1a', 3) + R(8, 34, 48, 4, '#ffd23f') + R(28, 30, 8, 10, '#ffd23f', 2)],
  ['vault', 'BANK VAULT', 24000, C(32, 32, 26, '#2f8f9d') + C(32, 32, 17, '#45bccb') + C(32, 32, 5, '#ffd23f') + L('M32 32 V20 M32 32 H44 M32 32 L22 42', '#ffd23f', 3)],
  ['ufo', 'FLYING SAUCER', 35000, E(32, 34, 26, 9, '#aab2c0') + P('M20 30 Q32 6 44 30Z', '#9be9ff') + C(16, 36, 2.5, '#ffd23f') + C(32, 40, 2.5, '#ffd23f') + C(48, 36, 2.5, '#ffd23f')],
];

// power-ups that are not Tripo models: id -> [label, colour, icon]
export const POWER_ICONS = {
  RAPID: ['RAPID FIRE', 0xffe14d, P('M36 4 L14 36 H28 L24 60 L50 26 H34Z', '#ffe14d')],
  LIFE: ['EXTRA LIFE', 0x3bff7a, P('M32 56 C6 38 6 14 20 12 C28 11 32 18 32 18 C32 18 36 11 44 12 C58 14 58 38 32 56Z', '#ff3b6b')],
  X2: ['SCORE x2', 0xff2fb3, '<text x="32" y="46" font-family="Chakra Petch,sans-serif" font-weight="900" font-size="34" text-anchor="middle" fill="#fff" stroke="#b0006a" stroke-width="2">x2</text>'],
};

const svgFor = (inner, rim) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="-8 -8 80 80"><defs><radialGradient id="g" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#5b3aa8"/><stop offset="1" stop-color="#1b0f3a"/></radialGradient></defs><circle cx="32" cy="32" r="37" fill="url(#g)" stroke="${rim}" stroke-width="3.5"/><circle cx="32" cy="32" r="33" fill="none" stroke="#fff6" stroke-width="1"/><g stroke="#1a1030" stroke-width="2.2" stroke-linejoin="round" transform="translate(32 32) scale(.9) translate(-32 -32)">${inner}</g></svg>`;
const cache = new Map();
/** an Image of the prize card (spotlit disc, rim, icon); img.ready resolves once drawn */
export function cardImage(id) {
  if (cache.has(id)) return cache.get(id);
  const pr = PRIZE_LIST.find((q) => q[0] === id), pw = POWER_ICONS[id];
  const svg = svgFor(pr ? pr[3] : pw[2], pr ? (pr[2] >= 15000 ? '#ffe14d' : pr[2] >= 4000 ? '#ff9ad5' : '#7ee7ff') : '#' + pw[1].toString(16).padStart(6, '0'));
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  img.ready = new Promise((ok) => { img.onload = () => ok(img); img.onerror = () => ok(img); });
  cache.set(id, img); return img;
}
/** weighted pick: cheap prizes are common, the big ones rare; boost > 0 favours the big ones (boss drops, prize rooms) */
export function randomPrize(boost = 0, rng = Math.random) {
  let sum = 0; const w = PRIZE_LIST.map((p) => { const x = 1 / Math.sqrt(p[2] / 1000) * (1 + boost * Math.sqrt(p[2] / 1000)); sum += x; return x; });
  let r = rng() * sum; for (let i = 0; i < w.length; i++) if ((r -= w[i]) <= 0) return PRIZE_LIST[i];
  return PRIZE_LIST[0];
}
export const prizeInfo = (id) => PRIZE_LIST.find((p) => p[0] === id);
// what the vault unlocks, by how many different prizes you have won: [count, name, what it gives]
export const UNLOCKS = [[5, 'STAGE PASS', 'start every show with a shield'], [12, 'ROADIE', 'start with one extra life'], [20, 'SPONSOR DEAL', 'start with x2 score for 20 seconds'], [30, 'FAST LANE', 'start with running shoes for 25 seconds'], [42, 'HALL OF FAME', 'start with rapid fire for 20 seconds']];
