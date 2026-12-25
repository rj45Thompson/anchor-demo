// Pit statistics for the hole marking: a REAL battle, the enemy breaks a wall ring, the board at the start of Repair, printed cell by cell.
import { wallHoles, findWallGap, _compute } from '../core/rules/WallGap.js';
import { GameType } from '../core/rules/Campaign.js';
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
const players = 1, SEEDS = +process.argv[2] || 60;
for (const [name, lvl] of [['easy', Difficulty.Easy], ['hard', Difficulty.Tough]]) {
  const kinds = { n: 0 }, kinds2 = { n: 0 }; globalThis.__dump = 99; globalThis.__d2 = 99; globalThis.__bad = 0; let starts = 0, open = 0, pitNear = 0, pitStarts = 0, unclosable = 0, closableBehind = 0, ships = 0, pitsMade = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const m = start(new GameOptions({ type: process.argv[4] === 'full' ? GameType.Full : GameType.Normal, field: Battlefield[process.argv[3] || 'Recruit'], level: lvl }), players, seed), bot = new CastleBot(0); let prev = m.phase;
    for (let t = 0; t < 30 * 60 * 60 && !m.ended; t++) {
      m.step([...bot.think(m, m.tick)]);
      if (m.phase !== prev && m.phase === Phase.Repair) {
        const p = m.player(0), g = m.grid, home = g.castles.find((c) => c.id === p.claimedCastle); if (home) {
          starts++; const cx = home.cells[0].x, cy = home.cells[0].y; let near = 0, any = 0;
          for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (g.occupantAt(x, y) === Occupant.Pit) { any++; if (Math.hypot(x - cx, y - cy) <= m.rules.ringRadius + 3) near++; }
          pitsMade += any; if (near) pitNear++;
          const h = wallHoles(g, home); if (h.count > 0) { open++; if (h.pits || h.noCut) { unclosable++; if (globalThis.__d2 < 4) { globalThis.__d2++; const cc = home.cells; const px = []; for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (g.occupantAt(x, y) === Occupant.Pit) px.push(Math.hypot(x - cc.reduce((a, c) => a + c.x, 0) / cc.length, y - cc.reduce((a, c) => a + c.y, 0) / cc.length).toFixed(1)); console.log('level', m.options.level, 'cut', JSON.stringify(h.cut), 'pit distances', px.join(' '), 'castle', cc.length); } (h.pits ? kinds : kinds2).n++; if (!h.pits) { const hist = {}; const cc = home.cells[0]; for (let y = cc.y - 8; y <= cc.y + 8; y++) for (let x = cc.x - 8; x <= cc.x + 8; x++) { if (x < 0 || y < 0 || x >= g.width || y >= g.height) continue; const o = g.occupantAt(x, y); if (o > 4) hist[o] = (hist[o] || 0) + 1; } console.log('other-unclosable board: occupants 5 smallRock 6 largeRock 7 tree 8 house 9 graveyard 10 pit 11 kite 12 block nearby:', JSON.stringify(hist)); } if (!h.pits && globalThis.__dump < 2) { globalThis.__dump++; const cx0 = home.cells[0].x, cy0 = home.cells[0].y; for (let y = cy0 - 6; y <= cy0 + 8; y++) { let r = ''; for (let x = cx0 - 8; x <= cx0 + 8; x++) { const o = g.occupantAt(x, y); r += g.terrainAt(x, y) === 0 ? '~' : o === 0 ? '.' : o === 1 ? 'W' : o === 2 ? 'C' : o === 3 ? 'K' : o === 4 ? 'r' : o === 10 ? 'P' : String(o % 10); } console.log(r); } console.log('---'); } } else if (near) closableBehind++; }
        } }
      prev = m.phase;
    }
  }
  if (kinds.n > 0) { globalThis.__bad++; console.log('FAIL pit-caused unclosable rings at the start of REPAIR: ' + kinds.n); }
  console.log(`${name}: ${starts} REPAIR starts, ring open at ${open}; pits or small rocks within the ring's reach at ${pitNear}; unclosable by any stone at ${unclosable}; open but closable although pits are near: ${closableBehind}; pit squares seen ${pitsMade}; (pit-caused ${kinds.n}, other ${kinds2.n}); a pit burns out after ${new GameRules().pitBattles} battles`);
}
process.exit(globalThis.__bad ? 1 : 0);
