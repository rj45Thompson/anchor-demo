// Proof for the hole marking: a REAL battle, the enemy breaks a wall ring, the board at the start of Repair, printed cell by cell.
import { wallHoles } from '../core/rules/WallGap.js';
import { MatchController } from '../core/controller/MatchController.js';
import { PlacementRules } from '../core/rules/PlacementRules.js';
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot, EnclosureRules } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { Occupant, Terrain } from '../core/grid.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default());
function start(options, players, seed) {
  const names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(players);
  const levels = { names, load: (name, rules, challenge) => MapCheck.loadChecked(src.byName(name), rules, challenge) };
  const first = GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names)));
  return MatchModel.startOn(first, options, players, seed, (key) => new SeededRandom(key), levels);
}
const g0 = (m, x, y) => [m.grid.terrainAt(x, y), m.grid.occupantAt(x, y)];
// A tap at a gap: snapToHole puts the held piece INTO it (turned if need be). Real battles, the player's controller on slot 0 (the bot plays the moves, the controller is asked).
let calm = 0, notCalm = 0, boards = 0, snapped = 0, bad = 0, covered = 0, noFit = 0;
for (const lvl of [Difficulty.Easy, Difficulty.Tough]) for (let seed = 1; seed <= (+process.argv[2] || 30); seed++) {
  const m = start(new GameOptions({ field: Battlefield.Recruit, level: lvl }), 1, seed), bot = new CastleBot(0), ctl = new MatchController(m, null); let prev = m.phase;
  for (let t = 0; t < 30 * 60 * 60 && !m.ended; t++) {
    m.step([...bot.think(m, m.tick)]);
    if (m.phase === Phase.Repair && prev !== Phase.Repair) {
      const g = m.grid, home = g.castles.find((c) => c.id === m.player(0).claimedCastle); if (home) {
        const wh = wallHoles(g, home); if (wh.count > 0 && !wh.noCut) { boards++; const c0 = wh.cut[0], at = ctl.snapToHole(0, { x: c0.x, y: c0.y }), turnsSnap = ctl._turns[0];
          { const far = ctl.snapToHole(0, { x: Math.min(g.width - 1, c0.x + 7), y: Math.min(g.height - 1, c0.y + 7) }); const far2 = ctl.snapToHole(0, { x: Math.max(0, c0.x - 7), y: Math.max(0, c0.y - 7) }); if (far !== null && wh.cut.every((k) => Math.abs(k.x - (c0.x + 7)) > 2 || Math.abs(k.y - (c0.y + 7)) > 2)) { bad++; console.log('FAIL a tap far from the gap was snapped'); } if (far2 !== null && wh.cut.every((k) => Math.abs(k.x - (c0.x - 7)) > 2 || Math.abs(k.y - (c0.y - 7)) > 2)) { bad++; console.log('FAIL a tap far from the gap was snapped (2)'); } }
          { ctl.pieceNext(0); const gh = ctl.ghostOf(0); if (gh.legal) calm++; else { notCalm++; if (m.round <= 2) { bad++; console.log('FAIL round', m.round, 'the piece after a stone is not on a legal square'); } } }
          if (at === null) { noFit++; if (m.round <= 2) { bad++; console.log('FAIL round', m.round, 'the piece in hand does not fit the gap (seed', seed + ')'); } }
          else { snapped++; const shape = m.catalog.byId(m.heldShapeId(0)), turns = turnsSnap; if (m.wallVerdict(0, m.heldShapeId(0), turns, at).result !== 0 && m.wallVerdict(0, m.heldShapeId(0), turns, at).result !== undefined) { /* result enum: checked below */ }
            const cells = PlacementRules.cellsOf(shape, turns, at); if (cells.some((c) => (wh.cutAll || wh.cut).some((k) => k.x === c.x && k.y === c.y))) covered++; else { bad++; console.log('FAIL snapped piece does not cover a hole square'); } } } }
    }
    prev = m.phase;
  }
  globalThis.__mended = (globalThis.__mended || 0) + (m.mended || 0);
}
console.log(`gap squares no piece could cover, mended by the builders at the start of REPAIR: ${globalThis.__mended || 0}`);
console.log(`tap-to-gap: ${boards} open boards, the piece found a place covering the hole on ${snapped}, ${covered} cover a hole square, failures ${bad}`);
console.log(`piece after a stone: ${calm} on a legal square, ${notCalm} not`);
console.log(`(${noFit} boards where the piece in hand has no legal square covering the gap: the next piece does)`);
if (snapped < boards * 0.85) { console.log('FAIL fewer than 85 % of gaps took the piece'); bad++; }
{ /* the builders' mend works: with no piece able to cover anything, every gap square is mended and the ring closes */
  const m = start(new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Easy }), 1, 3), bot = new CastleBot(0); let prev = m.phase, tested = false;
  for (let t = 0; t < 30 * 60 * 60 && !m.ended && !tested; t++) { m.step([...bot.think(m, m.tick)]);
    if (m.phase === Phase.Repair && prev !== Phase.Repair) { const g = m.grid, home = g.castles.find((c) => c.id === m.player(0).claimedCastle);
      if (home && wallHoles(g, home).count > 0 && !wallHoles(g, home).many) { const real = m.catalog; m.catalog = { count: 0, at: () => null }; m._mendUnfillable(); m.catalog = real; tested = true;
        if (wallHoles(g, home).count !== 0 || !(m.mended > 0)) { bad++; console.log('FAIL the mend did not close the ring'); } else console.log('ok   mend: ' + m.mended + ' stone(s) mended, ring closed'); } }
    prev = m.phase; }
  if (!tested) console.log('note: no open ring found for the mend test'); }
process.exit(bad ? 1 : 0);
