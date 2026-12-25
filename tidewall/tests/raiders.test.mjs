// A gap square that no piece can cover: A) without the builders' mend the ring cannot be closed by any piece; B) with it the square is mended and the ring closes.
// Sweep: the gap on each side of the castle, one square next to the castle, and two-square gaps where only one half can be covered.
import { wallHoles } from '../core/rules/WallGap.js';
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot } from '../core/index.js';
import { GruntModel } from '../core/match/Entities.js';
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
// A raider (grunt) parked on or beside the last gap must never cost a round: at the start of REPAIR raiders on/beside a gap step back (>= 2 squares), during REPAIR none steps onto a
// gap square, and a piece placed on a gap square where one still stands knocks it away. Red without the rule (noRaiderRule), green with it. 40 seeds x 3 levels.
const N = +process.argv[2] || 40;
function run(level, noRule) {
  let boards = 0, blocked = 0, onGap = 0, besideGap = 0, entered = 0, knockedOk = 0, knockBoards = 0;
  for (let seed = 1; seed <= N; seed++) {
    const options = new GameOptions({ field: Battlefield.Recruit, level }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
    const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
    const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels), bot = new CastleBot(0); m.noRaiderRule = noRule; let prev = m.phase, done = false;
    // raiders are put near the wall just BEFORE REPAIR starts (the last tick of the battle), the way they gather at a breached wall
    for (let t = 0; t < 30 * 60 * 60 && !m.ended && !done; t++) {
      if (m.phase === Phase.Battle && m.phaseTicksLeft === 1) { const g = m.grid, home = g.castles.find((c) => c.id === m.player(0).claimedCastle);
        if (home) { const wh = wallHoles(g, home); if (wh.count > 0 && !wh.pits && !wh.noCut) { const cut = wh.cutAll || wh.cut; let id = 5000;
          const cx0 = home.cells[0].x, cy0 = home.cells[0].y;   // a crowd at the wall: every free land square beside a wall within 9 squares of the castle
          for (let y = cy0 - 9; y <= cy0 + 9; y++) for (let x = cx0 - 9; x <= cx0 + 9; x++) { if (!g.in(x, y) || g.terrainAt(x, y) !== 1 || g.occupantAt(x, y) > 4 || g.occupantAt(x, y) === 1 || g.occupantAt(x, y) === 2 || m.gruntAt(x, y)) continue;
            if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.in(x + dx, y + dy) && g.occupantAt(x + dx, y + dy) === 1)) continue; m._grunts.push(new GruntModel(id++, new Cell(x, y), 20, 30)); } m._tmpCut = cut.map((c) => ({ x: c.x, y: c.y })); } } }
      m.step([...bot.think(m, m.tick)]);
      if (m.phase === Phase.Repair && prev !== Phase.Repair && m._tmpCut) { const g = m.grid, home = g.castles.find((c) => c.id === m.player(0).claimedCastle), wh = wallHoles(g, home); if (wh.count > 0) {
          boards++; const cut = wh.cutAll || wh.cut, set = new Set(cut.map((c) => c.x + ',' + c.y)); let any = false;
          for (const gr of m._grunts) if (gr.alive) { if (set.has(gr.at.x + ',' + gr.at.y)) { onGap++; any = true; } else if (cut.some((c) => Math.max(Math.abs(c.x - gr.at.x), Math.abs(c.y - gr.at.y)) <= 1)) { besideGap++; any = true; } }
          // the 1-square piece on the first gap square: refused if a raider stands there?
          const d = m._dealers[0]; d.forceCurrent(m.catalog.at(0).id); const c0 = cut[0];
          { const gr = new GruntModel(9000, new Cell(c0.x, c0.y), 20, 30); m._grunts.push(gr); m._gapSet = set;   /* a raider parked ON the gap */
            const v = m.wallVerdict(0, m.catalog.at(0).id, 0, new Cell(c0.x, c0.y)).result; if (v !== 0) blocked++;
            else { const sc = m.teamScore, ok = m._placeWall({ slot: 0, shapeId: m.catalog.at(0).id, quarterTurns: 0, at: new Cell(c0.x, c0.y), seq: 1 }); if (ok && (gr.at.x !== c0.x || gr.at.y !== c0.y) && m.teamScore > sc) knockedOk++; } }
          // no raider steps onto a gap square during the next 200 ticks of REPAIR
          for (let k = 0; k < 200 && m.phase === Phase.Repair; k++) { m.step([...bot.think(m, m.tick)]); for (const gr of m._grunts) if (gr.alive && m._gapSet && m._gapSet.has(gr.at.x + ',' + gr.at.y) && g.occupantAt(gr.at.x, gr.at.y) !== 1) { entered++; break; } }
          done = true; } m._tmpCut = null; }
      prev = m.phase; }
  }
  return { boards, onGap, besideGap, blocked, entered, knockedOk };
}
for (const [name, level] of [['easy', Difficulty.Easy], ['medium', Difficulty.Medium], ['hard', Difficulty.Tough]]) {
  const a = run(level, true), b = run(level, false);
  console.log(`${name}: boards with raiders at the wall ${b.boards}; raiders on a gap square / beside one at REPAIR start: without the rule ${a.onGap}/${a.besideGap}, with ${b.onGap}/${b.besideGap}; a piece refused because of a raider: without ${a.blocked}, with ${b.blocked}; raiders that walked onto a gap during REPAIR: without ${a.entered}, with ${b.entered}; a piece placed on a raider-held gap knocked it away and paid: ${b.knockedOk} of ${b.boards}`);
  if (b.onGap || b.besideGap || b.blocked || b.entered || b.knockedOk !== b.boards) { bad++; console.log('FAIL with the rule a raider still blocks a gap'); }
  if (!(a.onGap + a.besideGap + a.blocked + a.entered > 0 && a.blocked > 0)) { bad++; console.log('FAIL the test is not red without the rule'); }
}
process.exit(bad ? 1 : 0);
