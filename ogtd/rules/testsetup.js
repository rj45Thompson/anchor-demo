// ?test=1&wave=N (the grader's start): the solo game begins in the break before wave N with a fair set of towers for that wave, so the wave-10 boss,
// the wave-15 elite pack and the wave-20 boss can be seen. NEVER active without test=1 (testWave returns null). Pure, node tests it (tests/guide.test.mjs GD-28).
import { hintSpot } from './guide.js';
export function testWave(search) {
  const q = new URLSearchParams(search || '');
  if (q.get('test') !== '1') return null;
  const n = Math.floor(Number(q.get('wave')));
  return Number.isFinite(n) && n >= 2 && n <= 55 ? n : null;
}
// Which set: ?set=good for the good player, anything else the median newcomer (the default). ?elem=right | wrong | weak: every tower is an element tower of the element that is RIGHT (x3),
// WRONG (x1/2) or WEAK (x1/3) against the armour of the wave that is coming, so the same towers can be compared (the grader's element test).
export function testSet(search) { return new URLSearchParams(search || '').get('set') === 'good' ? 'good' : 'median'; }
export function testElem(search) { const e = new URLSearchParams(search || '').get('elem'); return e === 'right' || e === 'wrong' || e === 'weak' ? e : null; }
// The measured medians of the careful bots at the start of waves 10, 15 and 20 (node, seeds 1-400): newcomer 8 / 15 / 24 towers (almost all plain, 0-8% element), good player 9 / 16 / 24 (up to 13% element).
// Between those waves the counts are interpolated. The test start never gives more than a real player of that kind has (it once gave 3.6x to 7x and every fight was over in 15 s).
// A real player has also taken the upgrade choice after every second wave: the same perks are in the test start (without them the "median" set was about half as strong as the bots).
const MEDIAN = { median: [[2, 2], [10, 8], [15, 15], [20, 24]], good: [[2, 2], [10, 9], [15, 16], [20, 24]] };
const ELEMENT_COUNT = { median: [[10, 1], [15, 1], [20, 2]], good: [[10, 1], [15, 2], [20, 3]] };
const GOOD_SHARE = 0.25;      // the good set from wave 8 on: 25% of the towers (best squares) are the RIGHT element for the wave, the rest plain (measured: the queen dies in about 8 s, 0 lives lost)
const PERK_ORDER = ['dmg', 'speed', 'dmg', 'range', 'speed', 'dmg', 'gold', 'range', 'dmg', 'speed', 'range', 'gold', 'speed', 'dmg'];
const curve = (pts, n) => { if (n <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (n <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return Math.round(va + (vb - va) * (n - a) / (b - a)); } return pts[pts.length - 1][1]; };
export function testStart(S, g, n, set = 'median', elem = null) {
  const b = g.board, pts = [];
  for (const l of b.legs) for (let d = 0; d < l.len; d += 40) { const k = d / l.len; pts.push([l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k]); }
  const tiles = [];
  for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) {
    if (S.canPlace(g, cx, cy)) continue;
    const x = (cx + 0.5) * b.tile, y = (cy + 0.5) * b.tile; let c = 0; for (const [px, py] of pts) if ((px - x) ** 2 + (py - y) ** 2 < 480 * 480) c++;
    tiles.push({ cx, cy, c });
  }
  tiles.sort((p, q) => q.c - p.c || p.cx - q.cx || p.cy - q.cy);
  for (const e of ['fire', 'water', 'earth']) g.elem[e] = 1;
  g.picks = 0; g.picksUsed = 3;
  // the perks a player has by now: one choice after every second wave
  if (g.perks) { const got = Math.floor(n / 2); const cap = { dmg: 4, speed: 4, range: 3, gold: 3 }; for (let i = 0; i < got && i < PERK_ORDER.length; i++) { const id = PERK_ORDER[i]; if (g.perks[id] < cap[id]) g.perks[id]++; } }
  const info = S.waveInfo(g, n), adv = S.adviseWave(g, n), right = adv.beat || null;                     // the element that is x3 against this wave's armour
  const ring = ['light', 'dark', 'water', 'fire', 'nature', 'earth'], ai = ring.indexOf(info.armor);
  const plainArmour = !right;                                                 // a wave with no armour element: nothing is right or wrong, the comparison uses fire
  const pick = !elem ? null : plainArmour ? 'fire' : elem === 'right' ? right : elem === 'weak' ? ring[(ai + 1) % 6] : elem === 'wrong' ? ring[(ai + 3) % 6] : null;       // weak = the element just after the armour (x1/3), wrong = the one opposite (x1/2)
  const count = Math.min(tiles.length, curve(MEDIAN[set] || MEDIAN.median, n)), nEl = n >= 8 ? curve(ELEMENT_COUNT[set] || ELEMENT_COUNT.median, Math.max(10, n)) : 0;
  const els = ['FIRE', 'WATER', 'EARTH'], fams = ['ARCHER', 'CANNON'];
  const spread = [];                                                          // keep towers two squares apart where the field allows it
  for (const t of tiles) if (spread.length < count && spread.every((s) => Math.max(Math.abs(s.cx - t.cx), Math.abs(s.cy - t.cy)) >= 2)) spread.push(t);
  for (const t of tiles) if (spread.length < count && !spread.includes(t)) spread.push(t);
  if (pick) g.elem[pick] = 3;
  spread.forEach((t, i) => {
    const fam = fams[i % 2]; let type = fam;
    if (pick) type = `${pick.toUpperCase()} ${fam}`;                          // every tower the same element: right, wrong or weak
    else if (set === 'good' && n >= 8 && right) { g.elem[right] = 3; type = i < Math.ceil(count * GOOD_SHARE) ? `${right.toUpperCase()} ${fam}` : fam; }      // the good set: the RIGHT element for the wave on the best squares, the rest plain
    else if (i < nEl) type = `${els[i % 3]} ${fam}`;                          // the first few (best squares) are element towers, the rest plain
    if (!S.TOWER[type]) type = fam;
    const tw = S.makeTower(g, type, t.cx, t.cy); tw.busy = 0; g.towers.push(tw);
  });
  g.wave = n - 1; g.phase = 'break'; g.timer = 6; g.gold = 300; g.lives = g.startLives;
  g.events.push({ e: 'incoming', ...S.adviseWave(g, n) });
  return g.towers.length;
}
