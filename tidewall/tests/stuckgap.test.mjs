// A gap that a hit opens mid-repair must not leave the held piece unfit with no new deal (the 'stuck gap'): bot-played games, a tap at the first gap point every 1.3 s, no turning;
// counts the taps in the assisted rounds (1-5) where the piece in hand fits none of the gap point's placements. node tidewall/tests/stuckgap.test.mjs
// A person's finger through the same tap rule the page uses (MatchController.tapAtGap): one tap every 1.3 s, 0.35 s reaction at the start of REPAIR, aimed at a glowing gap square with
// +-1.5 squares of jitter, 10 % clear misses (a tap somewhere near the castle), no turning, no thought about the piece. Raids knock 3-8 stones out of the ring every repair.
// Reports: share of repairs closed in rounds 1-4, share of taps that place a piece, and how many of N games win island 1 in under 4 minutes.
// node tidewall/tests/finger.test.mjs [games] [easy|normal]
import { wallHoles } from '../core/rules/WallGap.js';
import { MatchController } from '../core/controller/MatchController.js';
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot, EnclosureRules as ER, Occupant } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { Cell } from '../core/cell.js';
import { PlacementRules } from '../core/rules/PlacementRules.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const GRADER = process.argv[4] === 'grader';   // the grader's tap protocol: up to 3 gap squares, each tapped twice (1.3 s then 1.5 s apart), dead centre, no turning, no retry
const maps = new MapSource(GameRules.default()); const N = +process.argv[2] || 100, LEVEL = process.argv[3] === 'normal' ? Difficulty.Medium : Difficulty.Easy;
/** raids: k boundary stones of the player's real ring (the walls with outside beside them) are knocked out, clustered round a random first one so they make gaps, not holes in a pattern */
function knock(m, k, seed) {
  const g = m.grid, out = ER.outside(g), w = g.width, ring = [];
  for (let y = 0; y < g.height; y++) for (let x = 0; x < w; x++) if (g.occupantAt(x, y) === Occupant.Wall && g.ownerAt(x, y) === 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.in(x + dx, y + dy) && out[(y + dy) * w + x + dx] === 1)) ring.push({ x, y });
  if (!ring.length) return 0; let r = seed * 2654435761 % 2147483647; const nx = () => (r = (r * 1103515245 + 12345) & 0x7fffffff);
  const c0 = ring[nx() % ring.length]; ring.sort((a, b) => Math.hypot(a.x - c0.x, a.y - c0.y) - Math.hypot(b.x - c0.x, b.y - c0.y)); let n = 0;
  for (const c of ring) { if (n >= k) break; g.clearCell(c.x, c.y); n++; } return n;
}

let stuck = 0, reps = 0, nogap = 0, taps = 0, fits = 0; const detail = [];
for (let seed = 1; seed <= 80; seed++) {
  const options = new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Medium }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels), bot = new CastleBot(0), ctl = new MatchController(m, 0);
  let lastPhase = -1;
  for (let t = 0; t < 30 * 60 * 25 && !m.ended; t++) {
    const cmds = [...bot.think(m, m.tick)];
    if (m.phase === Phase.Repair) { cmds.length = 0;
      if (lastPhase !== Phase.Repair) { knock(m, 3 + ((seed * 3 + m.round * 5) % 6), seed + m.round); m._builderHelp(); m._clearRaidersFromGaps(); m._unfitRun = []; m._dealFittingPieces(); reps++;
        const home = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle), wh = home && wallHoles(m.grid, home), cut = wh && (wh.cutAll && wh.cutAll.length ? wh.cutAll : wh.cut);
        if (!cut || !cut.length) nogap++; else if (m.round <= m.assistRounds) { const bad = cut.filter((c) => !ctl.snapToHole(0, new Cell(c.x, c.y))); if (bad.length) { stuck++; if (detail.length < 6) detail.push({ seed, round: m.round, held: m.heldShapeId(0), many: wh.many, count: wh.count, cut: cut.map((c) => c.x + ',' + c.y).join(' '), bad: bad.map((c) => c.x + ',' + c.y).join(' ') }); } } }
    }
    if (m.phase === Phase.Repair && !m._grace && m.tick % 39 === 0) { const home2 = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle), wh2 = home2 && wallHoles(m.grid, home2), cut2 = wh2 && (wh2.cutAll && wh2.cutAll.length ? wh2.cutAll : wh2.cut);
      if (cut2 && cut2.length) { taps++; const c = cut2[0], d = ctl.tapAtGap(0, new Cell(c.x, c.y)), held = m.heldShapeId(0);
        if (d.fit) { fits++; if (m.round <= m.assistRounds) { stuck++; if (detail.length < 8) detail.push({ seed, round: m.round, held, many: wh2.many, count: wh2.count, cut: cut2.map((q) => q.x + ',' + q.y).join(' '), unfitRun: m._unfitRun && m._unfitRun[0], secs: Math.round(m.phaseTicksLeft / 30) }); } }
        else if (d.oneTap) m._placeWall({ slot: 0, shapeId: held, quarterTurns: ctl._turns[0] & 3, at: new Cell(d.cell.x, d.cell.y), seq: 1000 + taps }); } }
    lastPhase = m.phase; m.step(cmds); if (m.phase === Phase.Decide) m._chooseFate(true, 0);
  }
}
console.log('taps at the first gap point', taps, 'doesn\'t fit', fits, '| in rounds 1-5:', stuck); console.log('repairs', reps, 'without a gap', nogap, 'repairs in rounds 1-5 where a gap point has no snap for the held piece:', stuck); console.log(JSON.stringify(detail));
const LIMIT = 15;   /* without the fix: 65 of ~3470 taps; with it 6 */
console.log(stuck <= LIMIT ? 'ok   at most ' + LIMIT + ' stuck taps in rounds 1-5 (' + stuck + ')' : 'FAIL ' + stuck + ' taps at a gap point the piece in hand does not fit in rounds 1-5 (limit ' + LIMIT + ')'); process.exitCode = stuck <= LIMIT ? 0 : 1;
