// The leftover fleet gives up (rounds 1-5, after one replay): a FleetGaveUp event naming the ships, fewer points than sinking, no ShipSunk, the island saved. node tidewall/tests/fleetgivesup.test.mjs
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot, FleetGaveUp, ShipSunk } from '../core/index.js';
import { CommandKind } from '../core/match/Commands.js';
import { Phase } from '../core/match/Entities.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default()); let bad = 0, gave = 0, saw = 0, scoreUp = 0;
for (let seed = 1; seed <= 6; seed++) {
  const options = new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Easy }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels), bot = new CastleBot(0); let ev = null, sunkAfter = 0, island = false;
  for (let t = 0; t < 30 * 60 * 12; t++) { const n0 = m.events.length; m.step([...bot.think(m, m.tick)].filter((c) => c.kind !== CommandKind.Fire)); for (const e of m.events.slice(n0)) { if (e instanceof FleetGaveUp) ev = e; else if (ev && e instanceof ShipSunk) sunkAfter++; } if (m.phase === Phase.Island) { island = true; break; } if (m.phase === Phase.Decide) m._chooseFate(true, 0); }
  saw++; if (ev) { gave++; if (ev.ships.length > 0 && ev.points > 0 && ev.points < 16 * ev.ships.length * 2 && sunkAfter === 0 && island && !m.enemiesAfloat()) scoreUp++; }
}
const ok = gave > 0 && scoreUp === gave; if (!ok) bad++;
console.log((ok ? 'ok   ' : 'FAIL ') + 'no shots: fleet gave up in ' + gave + '/' + saw + ' games, each with ships named, points paid, no sinking, island saved: ' + scoreUp + '/' + gave);
process.exit(bad ? 1 : 0);
