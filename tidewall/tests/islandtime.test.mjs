// Row 1 of the 4.4 list: a player who fires hardly at all must still finish island 1 (won or lost) inside 4 minutes. The bot builds and places cannons; every Nth shot of its own is let through (N = 'none' or 4). Red with noFleetLeaves, green without. node tidewall/tests/islandtime.test.mjs [seeds]
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot } from '../core/index.js';
import { CommandKind } from '../core/match/Commands.js';
import { Phase } from '../core/match/Entities.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default()), SEEDS = +process.argv[2] || 20;
function run(seed, noLeave, every, level) {
  const options = new GameOptions({ field: Battlefield.Recruit, level }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels), bot = new CastleBot(0); m.noFleetLeaves = noLeave; let nf = 0;
  for (let t = 0; t < 30 * 60 * 12; t++) { const cmds = [...bot.think(m, m.tick)].filter((c) => c.kind !== CommandKind.Fire || (every && (nf++ % every) === 0)); m.step(cmds); if (m.phase === Phase.Decide) m._chooseFate(true, 0); if (m.phase === Phase.Island || m.phase === Phase.Victory || m.phase === Phase.GameOver) return m.tick / 30; }
  return 720;
}
let bad = 0;
for (const [label, every] of [['no shots at all', 0], ['one shot in 4', 4]]) for (const level of [Difficulty.Easy, Difficulty.Medium]) {
  const a = [], b = []; for (let s = 1; s <= SEEDS; s++) { a.push(run(s, true, every, level)); b.push(run(s, false, every, level)); }
  const over = (x) => x.filter((v) => v > 240).length, med = (x) => x.sort((p, q) => p - q)[x.length >> 1];
  const ok = over(b) === 0; if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + label + ' ' + (level === Difficulty.Easy ? 'easy' : 'normal') + ': island 1 over 4 min in ' + over(a) + '/' + SEEDS + ' before, ' + over(b) + '/' + SEEDS + ' after; median ' + Math.round(med(a)) + ' s -> ' + Math.round(med(b)) + ' s'); }
process.exit(bad ? 1 : 0);
