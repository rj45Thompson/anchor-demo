// A gap square that no piece can cover: A) without the builders' mend the ring cannot be closed by any piece; B) with it the square is mended and the ring closes.
// Sweep: the gap on each side of the castle, one square next to the castle, and two-square gaps where only one half can be covered.
import { ringWithGap } from '../core/fixtures.js';
import { wallHoles } from '../core/rules/WallGap.js';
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
// The fitting-piece cap: in rounds 3+ the longest run of pieces in hand that do not fit the gap is at most 1 (easy/medium) or 2 (hard); red without the cap.
// Also: does the cap make the bot's game easier? Lives lost and the round reached, with and without it.
const fitsAny = (m, id, cut) => { const g = m.grid, shape = m.catalog.byId(id), set = new Set(cut.map((c) => c.x + ',' + c.y)), enemy = (x, y) => m.gruntAt(x, y);
  for (let t = 0; t < 4; t++) for (const c of cut) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const at = new Cell(c.x + dx, c.y + dy);
    if (PlacementRules.check(g, shape, t, at, enemy) === PlacementResult.Ok && PlacementRules.cellsOf(shape, t, at).some((q) => set.has(q.x + ',' + q.y))) return true; } return false; };
function play(seed, level, noCap) {
  const options = new GameOptions({ field: Battlefield.Recruit, level }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels); m.noFitCap = noCap;
  const bot = new CastleBot(0); let run = 0, maxRun = 0, lastKey = '', lives0 = m.lives, rounds = 0;
  for (let t = 0; t < 30 * 60 * 40 && !m.ended; t++) { m.step([...bot.think(m, m.tick)]); rounds = Math.max(rounds, m.round);
    if (m.phase === Phase.Repair && m.round >= 3) { const home = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle); if (!home) continue; const wh = wallHoles(m.grid, home), cut = wh.cutAll && wh.cutAll.length ? wh.cutAll : wh.cut;
      if (wh.count > 0 && !wh.many && cut.length) { const d = m._dealers[0], key = m.round + ':' + d._next + ':' + d._bagsDealt; if (key !== lastKey) { lastKey = key; if (fitsAny(m, d.current, cut)) run = 0; else { run++; maxRun = Math.max(maxRun, run); } } } else run = 0; } }
  return { maxRun, lost: lives0 - m.lives, rounds };
}
// Adversarial: a spent bag (only big pieces that cannot go in a walled-in gap square), round 4, 8 deals in a row: the longest run of unfitting pieces
function starved(level, noCap) {
  const options = new GameOptions({ field: Battlefield.Recruit, level }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, 5, (k) => new SeededRandom(k), levels), bot = new CastleBot(0); let prev = m.phase;
  for (let t = 0; t < 30 * 60 * 60; t++) { m.step([...bot.think(m, m.tick)]); if (m.phase === Phase.Repair && prev !== Phase.Repair) break; prev = m.phase; }
  m.round = 4; m.noFitCap = noCap; const gaps = ringWithGap(m, 0, 'top', 1, 1), home = m.grid.castles.find((k) => k.id === m.player(0).claimedCastle), d = m._dealers[0], cut = gaps;
  const big = m.catalog.at(m.catalog.count - 1).id; for (let i = d._next; i < d._bagLen; i++) d._bag[i] = big; m._unfitRun = [];
  let run = 0, maxRun = 0;
  for (let k = 0; k < 8; k++) { m._dealFittingPieces(0); if (fitsAny(m, d.current, cut)) run = 0; else { run++; maxRun = Math.max(maxRun, run); } for (let i = d._next + 1; i < d._bagLen; i++) d._bag[i] = big; d.take(); }
  return maxRun;
}
for (const [name, level, cap] of [['easy', Difficulty.Easy, 1], ['medium', Difficulty.Medium, 1], ['hard', Difficulty.Tough, 2]]) {
  const withCap = starved(level, false), without = starved(level, true);
  console.log(`${name}, spent bag, round 4: longest run of unfitting pieces with the cap ${withCap} (limit ${cap}), without the cap ${without}`);
  if (withCap > cap) { bad++; console.log('FAIL the cap is exceeded'); }
  if (without <= cap) { bad++; console.log('FAIL the test is not red without the cap'); }
}
const N = +process.argv[2] || 12;
for (const [name, level, cap] of [['easy', Difficulty.Easy, 1], ['hard', Difficulty.Tough, 2]]) {
  const a = { maxRun: 0, lost: 0, rounds: 0 }, b = { maxRun: 0, lost: 0, rounds: 0 };
  for (let seed = 1; seed <= N; seed++) { const x = play(seed, level, false), y = play(seed, level, true); a.maxRun = Math.max(a.maxRun, x.maxRun); b.maxRun = Math.max(b.maxRun, y.maxRun); a.lost += x.lost; b.lost += y.lost; a.rounds += x.rounds; b.rounds += y.rounds; }
  console.log(`${name}: longest run of unfitting pieces in rounds 3+: with the cap ${a.maxRun} (limit ${cap}), without ${b.maxRun}; lives lost over ${N} bot games: with ${a.lost}, without ${b.lost}; rounds reached: with ${a.rounds}, without ${b.rounds}`);
  if (a.maxRun > cap) { bad++; console.log('FAIL the cap is exceeded'); }
}
process.exit(bad ? 1 : 0);
