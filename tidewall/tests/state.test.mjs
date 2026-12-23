// Tidewall game states, headless: bot teams play whole campaigns and every phase change is logged; the rules below must hold in all of them.
//   node tidewall/tests/state.test.mjs [seeds] [--table]      (--table prints every phase change)
import { wallHoles, findWallGap } from '../core/rules/WallGap.js';
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot, EnclosureRules } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { Occupant } from '../core/grid.js';
import { PhaseChanged, IslandSaved, HomeMoved, LifeLost, CastleClaimed, RoundScored, LevelStarted, PlayerFell } from '../core/match/Events.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const N = +process.argv[2] || 3, TABLE = process.argv.includes('--table');
var bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } };
const maps = new MapSource(GameRules.default()), PH = Object.fromEntries(Object.entries(Phase).map(([k, v]) => [v, k]));
function start(options, players, seed) {
  const names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(players);
  const levels = { names, load: (name, rules, challenge) => MapCheck.loadChecked(src.byName(name), rules, challenge) };
  const first = GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names)));
  return MatchModel.startOn(first, options, players, seed, (key) => new SeededRandom(key), levels);
}
const wallCount = (m) => { let n = 0; for (let y = 0; y < m.grid.height; y++) for (let x = 0; x < m.grid.width; x++) if (m.grid.wallOwnerAt && m.grid.wallOwnerAt(x, y) >= 0) n++; return n; };
const held = (m, slot, castleId) => { const c = m.castleById(castleId); if (!c || c.ruined) return false; const terr = EnclosureRules.map(m.grid), region = terr.regionAt(c.cells[0].x, c.cells[0].y); return region !== 0 && terr.holds(slot, region); };
const rows = []; let islandsSeen = 0, homeMoves = 0, phasesSeen = new Set();
let lifeLosses = 0, decides = 0;
for (let seed = 1; seed <= N * 2; seed++) {
  const sloppy = seed > N;   // the second half of the seeds: the team drops its repair commands in some rounds, so rounds are lost and homes fall open
  const m = start(new GameOptions({ field: Battlefield.Recruit, level: sloppy ? Difficulty.Tough : Difficulty.Easy }), 1, seed), bot = new CastleBot(0);
  let islandStartTick = -1, islandMap = null, islandWalls = -1, homeAtIsland = -1, prevPhase = m.phase;
  for (let t = 0; t < 30 * 60 * 90 && !m.ended; t++) {
    const before = m.events.length; m.step([...bot.think(m, m.tick)].filter((c) => !(sloppy && m.phase === Phase.Repair && (m.round + seed) % 3 === 0 && m.phaseTicksLeft < 700)));
    for (const e of m.events) {
      if (e instanceof PhaseChanged) {
        phasesSeen.add(e.phase); const p = m.player(0);
        rows.push({ seed, tick: e.tick, phase: PH[e.phase], round: e.round, map: m.mapName, home: p.claimedCastle, lives: m.lives, score: m.teamScore });
        // rule: Score never goes straight into a new Claim: a new island always passes through Island
        check(!(prevPhase === Phase.Score && e.phase === Phase.Claim), `seed ${seed}: Score went straight to Claim at tick ${e.tick}`);
        if (e.phase === Phase.Island) { islandsSeen++; islandStartTick = e.tick; islandMap = m.mapName; islandWalls = wallCount(m); homeAtIsland = p.claimedCastle; check(p.claimedCastle !== 0, `seed ${seed}: Island entered without a home castle`); }
        if (prevPhase === Phase.Island) { check(e.phase === Phase.Claim, `seed ${seed}: Island ended in ${PH[e.phase]}, not Claim`); check(m.mapName !== islandMap, `seed ${seed}: the island did not change`); check(p.claimedCastle === 0, `seed ${seed}: new island starts with a castle already claimed`); check(e.tick - islandStartTick >= m.rules.islandTicks - 1, `seed ${seed}: Island lasted only ${e.tick - islandStartTick} ticks`); }
        prevPhase = e.phase;
      } else if (e instanceof LifeLost) { lifeLosses++; }
      else if (e instanceof HomeMoved) { homeMoves++; check(!held(m, e.slot, e.fromId) && held(m, e.slot, e.toId), `seed ${seed}: HomeMoved from a held castle or to one not held`); }
    }
    // during the island nothing on the board changes
    if (m.phase === Phase.Island) { check(m.mapName === islandMap && wallCount(m) === islandWalls && m.player(0).claimedCastle === homeAtIsland, `seed ${seed}: the board changed during Island (tick ${m.tick})`); }
    // after the score is counted, a player who did not fall holds the castle that is called home
    if (m.phase === Phase.Score && m.phaseTicksLeft === m.rules.scoreTicks - 1) { const p = m.player(0); if (m.playersWithoutACastle().length === 0 && p.claimedCastle !== 0) check(held(m, 0, p.claimedCastle), `seed ${seed}: round ${m.round} scored with home castle ${p.claimedCastle} not held while the player survived`); }
    // from the cannons on, every connected player has a home castle
    if ([Phase.Cannons, Phase.Battle, Phase.Repair].includes(m.phase)) check(m.player(0).claimedCastle !== 0, `seed ${seed}: no home castle in ${PH[m.phase]} (tick ${m.tick})`);
    m.events.length = 0;
  }
}
if (TABLE) for (const r of rows) console.log(`seed ${r.seed} t${String(r.tick).padStart(6)} ${r.phase.padEnd(8)} round ${String(r.round).padStart(2)} ${String(r.map).padEnd(14)} home ${r.home} lives ${r.lives} score ${r.score}`);
check(phasesSeen.has(Phase.Island), 'a bot campaign reaches at least one Island phase (' + islandsSeen + ' islands, ' + homeMoves + ' home moves)');
console.log(`islands ${islandsSeen}, home moves ${homeMoves}, lives lost ${lifeLosses}`);
console.log(bad ? bad + ' FAILED' : 'all ok');
process.exitCode = bad ? 1 : 0;

// HOME MOVES: the home ring is open but another castle is walled in -> that castle is home now (HomeMoved), the player does not fall
{ bad = 0; const m = start(new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Easy }), 1, 5);
  const ids = m.grid.castles.map((c) => c.id); check(ids.length >= 2, 'the first island has two castles to test with');
  m.step([]); const p = m.player(0); const evs = []; let homeRing = null;
  // claim castle ids[0] by hand, then ring ids[1] too and open one square of the home ring
  p.claimedCastle = ids[0]; m._buildRing(0, ids[0], false);
  for (const e of m.events) if (e.constructor.name === 'RingBuilt' && e.castleId === ids[0]) homeRing = e.cells; m.events.length = 0;
  check(!!homeRing && homeRing.length > 0, 'the home ring was built'); if (homeRing) for (const c of homeRing.slice(0, 8)) m.grid.clearCell(c.x, c.y);   // a gap along one side
  m._buildRing(0, ids[1], false);
  check(m.playersWithoutACastle().length === 0, 'the player holds the second castle (does not fall)');
  m._scoreRound();
  const hm = m.events.find((e) => e instanceof HomeMoved);
  check(!!hm && hm.fromId === ids[0] && hm.toId === ids[1], 'HomeMoved says the flag moved from castle ' + ids[0] + ' to ' + ids[1] + (hm ? '' : ' (no event)'));
  check(p.claimedCastle === ids[1], 'claimedCastle follows: ' + p.claimedCastle);
  console.log(bad ? bad + ' HOME-MOVE CHECKS FAILED' : 'home move ok'); if (bad) process.exitCode = 1; }

// HOLES: the display's hole finder reads an open ring (a counted hole, where the wall is missing), says 0 when it is closed, and closing the gaps one by one ends at 0
{ bad = 0; const m = start(new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Easy }), 1, 5), ids = m.grid.castles.map((c) => c.id); m.step([]);
  const p = m.player(0); p.claimedCastle = ids[0]; m._buildRing(0, ids[0], false); const ring = m.events.filter((e) => e.constructor.name === 'RingBuilt' && e.castleId === ids[0]).flatMap((e) => e.cells); m.events.length = 0;
  const home = m.grid.castles.find((c) => c.id === ids[0]), before = wallHoles(m.grid, home);
  check(before.count === 0, 'a freshly built home ring has no holes (' + before.count + ')');
  for (const c of ring.slice(0, 8)) m.grid.clearCell(c.x, c.y);
  const open = wallHoles(m.grid, home); check(open.count >= 1 && open.cells.length >= 1, 'an opened ring shows at least one hole: ' + open.count + ' hole(s), ' + open.cells.length + ' squares');
  check(open.cells.every((c) => m.grid.occupantAt(c.x, c.y) !== Occupant.Wall), 'a hole square is never a wall');
  let guard = 0; while (wallHoles(m.grid, home).count > 0 && guard++ < 40) { const gap = findWallGap(m.grid, home); if (!gap) break; m.grid.setWall(gap.x, gap.y, 0, m.rules.wallHealth); }
  const done = wallHoles(m.grid, home); check(done.count === 0, 'filling the gaps one by one ends with 0 holes (' + guard + ' squares)');
  check(!EnclosureRules.outside(m.grid)[home.cells[0].y * m.grid.width + home.cells[0].x], 'and the castle is enclosed again');
  console.log(bad ? bad + ' HOLE CHECKS FAILED' : 'holes ok (' + open.count + ' hole(s) found, closed in ' + guard + ' squares)'); if (bad) process.exitCode = 1; }

// every phase has music (a missing one threw in the page and stopped the game: found by a real run, 12-23)
{ bad = 0; let ok = true; const { musicFor } = await import('../app/soundbank.js'), { Screen } = await import('../core/index.js');
  for (const [name, v] of Object.entries(Phase)) { try { musicFor({ screen: Screen.Playing, demo: false, attract: false, phase: v, boss: false }); } catch (e) { ok = false; check(false, 'no music for phase ' + name + ': ' + e.message); } }
  console.log(ok ? 'music ok for every phase' : 'MUSIC CHECK FAILED'); if (!ok) process.exitCode = 1; }
