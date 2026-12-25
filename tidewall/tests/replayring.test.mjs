// Review 12-25 (66): CONTINUE (a replay) rebuilds the home ring even where rocks, pits or rubble landed on it. node tidewall/tests/replayring.test.mjs
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom } from '../core/index.js';
import { Occupant } from '../core/grid.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default());
const options = new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Easy }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, 1, (k) => new SeededRandom(k), levels);
const g = m.grid, home = g.castles[0]; let bad = 0;
const xs = home.cells.map((c) => c.x), ys = home.cells.map((c) => c.y), r = m.rules.ringRadius, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
const ring = []; for (let y = y0 - r; y <= y1 + r; y++) for (let x = x0 - r; x <= x1 + r; x++) { const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0; if (Math.max(dx, dy) === r && g.in(x, y)) ring.push([x, y]); }
m._players[0].claimedCastle = home.id;
const dirty = [Occupant.RockSmall, Occupant.Pit, Occupant.Rubble];
ring.forEach(([x, y], i) => { if (g.terrainAt(x, y) === 1 && (g.occupantAt(x, y) === Occupant.Empty || g.occupantAt(x, y) === Occupant.Wall)) { if (i % 3 === 0) { g._occupant[g._i(x, y)] = dirty[(i / 3 | 0) % 3]; } } });
const before = ring.filter(([x, y]) => g.occupantAt(x, y) !== Occupant.Empty).length;
m._replayHome(m._players[0]);
const open = ring.filter(([x, y]) => g.terrainAt(x, y) === 1 /* Land */ && g.occupantAt(x, y) !== Occupant.Wall && g.occupantAt(x, y) !== Occupant.Cannon && g.occupantAt(x, y) !== Occupant.Castle && g.occupantAt(x, y) !== Occupant.Tree && g.occupantAt(x, y) !== Occupant.House && g.occupantAt(x, y) !== Occupant.RockLarge);
console.log((open.length === 0 ? 'ok   ' : 'FAIL ') + 'ring squares dirtied ' + before + ', still open after the replay: ' + open.length); if (open.length) bad++;
process.exit(bad ? 1 : 0);
