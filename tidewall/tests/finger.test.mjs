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

function play(seed) {
  const options = new GameOptions({ field: Battlefield.Recruit, level: LEVEL }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels), bot = new CastleBot(0), ctl = new MatchController(m, null);
  let lastIsl = '', gq = null, gi = 0, rnd = seed * 7919 + 17, lastPhase = -1, nextTap = 0, seq = 1, ghost = null; const nx = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const out = { open: 0, openPlaced: 0, reps: 0, closed: 0, taps: 0, placed: 0, moved: 0, fit: 0, nothing: 0, wonAt: null };
  for (let t = 0; t < 30 * 60 * 40 && !m.ended; t++) {
    const cmds = [...bot.think(m, m.tick)];
    if (m.phase === Phase.Repair) {
      if (!process.env.GOOD) cmds.length = 0;   /* GOOD=1: the bot also builds (a good player's repairs); the raid still knocks the ring */
      if (lastPhase !== Phase.Repair) { knock(m, 3 + ((seed * 3 + m.round * 5) % 6), seed + m.round); m._builderHelp(); m._clearRaidersFromGaps(); m._unfitRun = []; m._dealFittingPieces(); nextTap = m.tick + 10; ghost = null; gq = null; }
      if (m.tick >= nextTap && !process.env.GOOD) {
        nextTap = m.tick + (+process.env.TAP || 39);
        const g = m.grid, home = g.castles.find((c) => c.id === m.player(0).claimedCastle), wh = home && wallHoles(g, home);
        if (home && wh.count > 0) {
          const cut = wh.cutAll && wh.cutAll.length ? wh.cutAll : wh.cut; let cell;
          if (GRADER) { if (gq === null) { const seen = [], pick = []; for (const c of cut) if (!seen.some((q) => Math.abs(q.x - c.x) <= 1 && Math.abs(q.y - c.y) <= 1)) { seen.push(c); pick.push(c); } gq = []; for (const c of pick.slice(0, 3)) gq.push(c, c); gi = 0; }
            if (gi >= gq.length) { nextTap = m.tick + 39; cell = new Cell(0, 0); } else { cell = new Cell(gq[gi].x, gq[gi].y); nextTap = m.tick + (gi % 2 === 0 ? 39 : 45); gi++; } }
          else if (nx() < 0.1) { const c0 = home.cells[0]; cell = new Cell(c0.x + Math.round(nx() * 8 - 4), c0.y + Math.round(nx() * 8 - 4)); }
          else { const c = cut[Math.floor(nx() * cut.length)]; cell = new Cell(c.x + Math.round(nx() * 3 - 1.5), c.y + Math.round(nx() * 3 - 1.5)); }
          out.taps++; (globalThis.__tapBy = globalThis.__tapBy || {})[m.round] = (globalThis.__tapBy[m.round] || 0) + 1; const wasOpen = ctl.nearGap(0, cell, 1.5); if (wasOpen) out.open++;
          const d = ctl.tapAtGap ? ctl.tapAtGap(0, cell) : (() => { const h = ctl.snapToHole(0, cell); return h ? { cell: h, oneTap: false, fit: false } : { cell, oneTap: false, fit: ctl.nearGap(0, cell) }; })();
          const held = m.heldShapeId(0), place = (at) => m._placeWall({ slot: 0, shapeId: held, quarterTurns: ctl._turns[0] & 3, at: new Cell(at.x, at.y), seq: seq++ });
          if (d.oneTap) { if (place(d.cell)) { out.placed++; if (wasOpen) out.openPlaced++; ghost = null; } else out.nothing++; }
          else if (d.fit) { out.fit++; (globalThis.__fitBy = globalThis.__fitBy || {})[m.round] = (globalThis.__fitBy[m.round] || 0) + 1; if (process.env.DBGF && out.fit <= 6) console.log('  fit round', m.round, 'held', held, 'cut', cut.map((c) => c.x + ',' + c.y).join(' '), 'cell', cell.x + ',' + cell.y, 'many', wh.many, 'pits', wh.pits);
            if (process.env.DBGF && out.fit <= 3) { const shape = m.catalog.byId(held); let okChk = 0, okVerdict = 0; const set = new Set(cut.map((c) => c.x + ',' + c.y)); for (let q = 0; q < 4; q++) for (const c of cut) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const at = new Cell(c.x + dx, c.y + dy); const cells = PlacementRules.cellsOf(shape, q, at); if (!cells.some((z) => set.has(z.x + ',' + z.y))) continue; if (PlacementRules.check(g, shape, q, at, (x, y) => m.gruntAt(x, y)) === 0) okChk++; const vr = m.wallVerdict(0, held, q, at).result; if (vr === 0) { okVerdict++; } else if (PlacementRules.check(g, shape, q, at, (x, y) => m.gruntAt(x, y)) === 0) console.log('       rules ok but verdict', vr, 'phase', m.phase, 'sword', m._players[0].sword, 'grace', m._grace, m._graceUsed); } console.log('     dealer.current ' + m._dealers[0].current + ' heldShapeId ' + m.heldShapeId(0) + ' unfitRun ' + JSON.stringify(m._unfitRun) + ' noFitCap ' + m.noFitCap + ' placements covering the cut: by rules ' + okChk + ', by wallVerdict ' + okVerdict + ', turns ' + ctl._turns[0]); } }
          else if (d.cell === cell && !(ctl.snapToHole && false)) out.nothing++;   // a tap that is not at a gap and moves nothing useful
          else if (ghost && ghost.x === d.cell.x && ghost.y === d.cell.y) { if (place(d.cell)) { out.placed++; if (wasOpen) out.openPlaced++; ghost = null; } else out.nothing++; }
          else { ghost = { x: d.cell.x, y: d.cell.y }; out.moved++; }
        }
      }
      if (m.phaseTicksLeft === 1 && m.round <= 4) { const home = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle); out.reps++; if (home && ER.enclosedCastleIds(m.grid).includes(home.id)) out.closed++; }
    }
    lastPhase = m.phase; m.step(cmds);
    if ((m.phase === Phase.Island || m.phase === Phase.Victory) && lastIsl !== m.level + ':' + m.phase) { lastIsl = m.level + ':' + m.phase; (out.isl = out.isl || []).push(m.tick / 30); if (out.wonAt === null) out.wonAt = m.tick / 30; if (!process.env.ISL || out.isl.length >= +process.env.ISL || m.phase === Phase.Victory) break; }
    if (m.phase === Phase.Decide) m._chooseFate(true, 0);
  }
  return out;
}
const islCnt = [0, 0, 0, 0, 0, 0, 0, 0];
const tot = { open: 0, openPlaced: 0, reps: 0, closed: 0, taps: 0, placed: 0, moved: 0, fit: 0, nothing: 0 }; let fast = 0, won = 0;
for (let s = 1; s <= N; s++) { const r = play(s); for (const k of Object.keys(tot)) tot[k] += r[k]; for (let k = 0; k < (r.isl || []).length; k++) islCnt[k]++; if (r.wonAt !== null) { won++; if (r.wonAt <= 240) fast++; } }
const pc = (a, b) => (b ? Math.round(a / b * 100) : 0) + ' %';
console.log(`${LEVEL === Difficulty.Easy ? 'easy' : 'normal'}, ${N} games: repairs in rounds 1-4 closed ${tot.closed}/${tot.reps} (${pc(tot.closed, tot.reps)}); taps ${tot.taps}: placed ${pc(tot.placed, tot.taps)}, only moved the ghost ${pc(tot.moved, tot.taps)}, "doesn't fit" ${pc(tot.fit, tot.taps)}, did nothing ${pc(tot.nothing, tot.taps)}; island 1 won ${won}/${N}, in under 4 minutes ${fast}/${N}`);
console.log(`taps within 1.5 squares of a gap still open: ${tot.open} of ${tot.taps}; of those ${pc(tot.openPlaced, tot.open)} closed/placed`);
console.log('doesn\'t-fit taps by round: ' + Object.keys(globalThis.__tapBy || {}).map((r) => r + ': ' + (globalThis.__fitBy && globalThis.__fitBy[r] || 0) + '/' + globalThis.__tapBy[r]).join('  '));
if (process.env.ISL) console.log('share of games that won island 1..' + process.env.ISL + ': ' + islCnt.slice(0, +process.env.ISL).map((c, i) => (i + 1) + ': ' + c + ' %').join(', '));
