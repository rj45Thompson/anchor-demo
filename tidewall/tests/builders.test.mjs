// A gap square that no piece can cover: A) without the builders' mend the ring cannot be closed by any piece; B) with it the square is mended and the ring closes.
// Sweep: the gap on each side of the castle, one square next to the castle, and two-square gaps where only one half can be covered.
import { ringWithGap, breakRing } from '../core/fixtures.js';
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
// The builders' help: at the start of REPAIR what is left of a broken ring fits the budget a normal player can build in the time (1 placement per 2.5 s x 60 / 80 / 100 %,
// about 2 stones per placement), at least one gap stays for the player; a clumsy player (1 placement per 2.5 s, 1 in 4 misplaced) closes rounds 1-3 at least 95 % of the time.
const N = +process.argv[2] || 14;
function budgetOf(m) { const secs = m.phaseTicksLeft / GameRules.TicksPerSecond, pct = m.round <= 2 ? 0.6 : m.options.level >= 2 ? 1 : m.options.level === 1 ? 0.8 : 0.6; return Math.max(1, Math.floor(Math.max(0, secs / 2.5 - 1) * pct * 1.1)); }
function run(level, noBuilders) {
  let boards = 0, over = 0, noGapLeft = 0, clumsyBoards = 0, clumsyClosed = 0;
  for (let seed = 1; seed <= N; seed++) {
    const options = new GameOptions({ field: Battlefield.Recruit, level }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
    const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
    const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels), bot = new CastleBot(0); m.noBuilders = noBuilders; let prev = m.phase;
    for (let t = 0; t < 30 * 60 * 40 && !m.ended; t++) { m.step([...bot.think(m, m.tick)]);
      if (m.phase === Phase.Repair && prev !== Phase.Repair) { const g = m.grid, home = g.castles.find((c) => c.id === m.player(0).claimedCastle);
        if (home) { /* the board is replaced by a badly broken ring (the bots rarely break one): the castle's hugging ring with the gap and 9-14 stones knocked out */ ringWithGap(m, 0, 'top', 1, 0); breakRing(m, 0, 9 + (seed % 6), seed); m.round = 1 + (seed % 4); const before = wallHoles(g, home).count; if (!noBuilders) m._builderHelp(); const wh = wallHoles(g, home); if (before > 0 && wh.count === 0) { noGapLeft++; boards++; } if (wh.count > 0) { const cut = (wh.cutAll || wh.cut).filter((c) => g.occupantAt(c.x, c.y) !== 1); boards++; if (cut.length > budgetOf(m) && cut.length > 1) over++; if (cut.length === 0) noGapLeft++;
          if (m.round <= 3 && !wh.pits && !wh.noCut) { clumsyBoards++;   // a clumsy player on this board
            const placements = Math.floor(m.phaseTicksLeft / GameRules.TicksPerSecond / 2.5), enemy = (x, y) => m.gruntAt(x, y); let rnd = seed * 7919 + m.round * 31;
            const next = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
            for (let k = 0; k < placements; k++) { const left = wallHoles(g, home); if (left.count === 0) break; if (next() < 0.25) continue;   // misplaced: that placement is wasted
              const cutNow = left.cutAll || left.cut, id = m._dealers[0].current, shape = m.catalog.byId(id); let best = null;
              for (let q = 0; q < 4; q++) for (const c of cutNow) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const at = new Cell(c.x + dx, c.y + dy);
                if (PlacementRules.check(g, shape, q, at, enemy) !== PlacementResult.Ok) continue; const cov = PlacementRules.cellsOf(shape, q, at).filter((z) => cutNow.some((k2) => k2.x === z.x && k2.y === z.y)).length;
                if (cov > 0 && (!best || cov > best.cov)) best = { cov, q, at }; }
              let done = false; if (best) done = m._placeWall({ slot: 0, shapeId: id, quarterTurns: best.q, at: best.at, seq: k });
              if (!done) m._dealers[0].take(); }
            if (wallHoles(g, home).count === 0) clumsyClosed++; } } } }
      prev = m.phase; if (boards >= 3 + 0 && false) break; }
  }
  return { boards, over, noGapLeft, clumsyBoards, clumsyClosed };
}
for (const [name, level] of [['easy', Difficulty.Easy], ['medium', Difficulty.Medium], ['hard', Difficulty.Tough]]) {
  const without = run(level, true), withB = run(level, false);
  const rate = withB.clumsyBoards ? withB.clumsyClosed / withB.clumsyBoards : 1, rateWithout = without.clumsyBoards ? without.clumsyClosed / without.clumsyBoards : 1;
  console.log(`${name}: open rings at REPAIR start ${withB.boards}; over the budget: without the builders ${without.over}, with ${withB.over}; rings left with no gap for the player: ${withB.noGapLeft}; clumsy player closes rounds 1-3: with ${(rate * 100).toFixed(0)} % of ${withB.clumsyBoards}, without ${(rateWithout * 100).toFixed(0)} % of ${without.clumsyBoards}`);
  if (withB.over > 0) { bad++; console.log('FAIL a ring is over the budget after the builders'); }
  if (withB.noGapLeft > 0) { bad++; console.log('FAIL the builders left no gap for the player'); }
  if (rate < 0.95) { bad++; console.log('FAIL a clumsy player closes fewer than 95 % of rounds 1-3'); }
}
process.exit(bad ? 1 : 0);
