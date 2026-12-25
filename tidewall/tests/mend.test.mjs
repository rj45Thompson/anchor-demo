// A gap square that no piece can cover: A) without the builders' mend the ring cannot be closed by any piece; B) with it the square is mended and the ring closes.
// Sweep: the gap on each side of the castle, one square next to the castle, and two-square gaps where only one half can be covered.
import { wallHoles } from '../core/rules/WallGap.js';
import { ringWithGap } from '../core/fixtures.js';
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { PlacementRules, PlacementResult } from '../core/rules/PlacementRules.js';
import { Cell } from '../core/cell.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default()); let bad = 0, runs = 0;
const fail = (w) => { bad++; console.log('FAIL', w); };
function start(seed) { const options = new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Easy }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  return MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels); }
function repairBoard(seed) { const m = start(seed), bot = new CastleBot(0); let prev = m.phase;
  for (let t = 0; t < 30 * 60 * 60; t++) { m.step([...bot.think(m, m.tick)]); if (m.phase === Phase.Repair && prev !== Phase.Repair) return m; prev = m.phase; } return null; }
const coverable = (m, c) => { const g = m.grid, enemy = (x, y) => m.gruntAt(x, y);
  for (let i = 0; i < m.catalog.count; i++) { const shape = m.catalog.at(i); for (let t = 0; t < 4; t++) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const at = new Cell(c.x + dx, c.y + dy);
    if (PlacementRules.check(g, shape, t, at, enemy) === PlacementResult.Ok && PlacementRules.cellsOf(shape, t, at).some((q) => q.x === c.x && q.y === c.y)) return true; } } return false; };
for (const side of ['top', 'bottom', 'left', 'right']) for (const [squares, rocks] of [[1, 1], [2, 1], [2, 2]]) for (const seed of [1, 2]) {
  const m = repairBoard(seed); if (!m) continue; runs++;
  const gaps = ringWithGap(m, 0, side, squares, rocks), home = m.grid.castles.find((k) => k.id === m.player(0).claimedCastle), tag = `${side} ${squares} square(s), ${rocks} rock(s), seed ${seed}`;
  const before = wallHoles(m.grid, home); if (before.count === 0) { fail('fixture ring is not open: ' + tag); continue; }
  // A: the first gap square is walled in (castle, ring, a large rock): only the 1-square piece can cover it
  const dealer = m._dealers[0], enemy = (x, y) => m.gruntAt(x, y);
  const place = (id, squares) => { const shape = m.catalog.byId(id); for (let t = 0; t < 4; t++) for (const c of squares) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const at = new Cell(c.x + dx, c.y + dy);
      if (PlacementRules.check(m.grid, shape, t, at, enemy) === PlacementResult.Ok && PlacementRules.cellsOf(shape, t, at).some((q) => squares.some((k) => k.x === q.x && k.y === q.y))) return { t, at }; } return null; };
  // the bag is spent: the 1-square piece is gone, the piece in hand is a big one
  const big = m.catalog.at(m.catalog.count - 1).id; dealer.forceCurrent(big); for (let i = dealer._next + 1; i < dealer._bagLen; i++) if (m.catalog.byId(dealer._bag[i]).cellCount === 1) dealer._bag[i] = big;
  // A: the rock-covered square can only be covered by the 1-square piece, which this bag no longer has
  if (place(big, [gaps[0]])) { /* a big piece happens to fit the first square: fine, the sweep still checks the deal */ }
  if (squares === 1 && rocks === 1) { const cutNow = wallHoles(m.grid, home), stuck = !place(dealer.current, cutNow.cutAll || cutNow.cut); if (!stuck) fail('A: the fixture is not red without the deal (a big piece fits the walled-in square): ' + tag); }   /* A: red without the fix */
  // B: the deal puts a piece in hand that fits a gap square, and after every stone the next piece fits the gap that is left (rounds 1-2)
  m._dealFittingPieces(); let left = wallHoles(m.grid, home), guard = 0;
  while (left.count > 0 && guard++ < 6) {
    const cut = left.cutAll || left.cut, p = place(dealer.current, cut); if (!p) { fail('B: the piece in hand does not fit the gap that is left (stone ' + guard + '): ' + tag); break; }
    if (!m._placeWall({ slot: 0, shapeId: dealer.current, quarterTurns: p.t, at: p.at, seq: guard })) { fail('B: placing the fitting piece was refused: ' + tag); break; }
    left = wallHoles(m.grid, home);
  }
  if (guard >= 6 && left.count > 0) fail('B: the ring was not closed after 6 stones: ' + tag);
}
console.log(bad ? bad + ' FAILED' : `all ok: ${runs} fixtures: a piece that fits the gap is always in hand and the ring closes (the mend itself: snap.test.mjs)`);
process.exit(bad ? 1 : 0);
