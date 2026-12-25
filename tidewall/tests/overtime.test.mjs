// Review 12-25 (48): a player who keeps pressing fire must not keep a battle open past its clock. node tidewall/tests/overtime.test.mjs
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { Command } from '../core/match/Commands.js';
import { Cell } from '../core/cell.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default()); let bad = 0; const fail = (w) => { bad++; console.log('FAIL', w); };
for (const hold of [true, false]) {
  const options = new GameOptions({ field: Battlefield.Recruit, level: Difficulty.Easy }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, 1, (k) => new SeededRandom(k), levels), bot = new CastleBot(0);
  while (m.phase !== Phase.Battle) m.step([...bot.think(m, m.tick)]);
  let seq = 1000, over = 0, fired = 0;
  for (let t = 0; t < 30 * 200 && m.phase === Phase.Battle; t++) {
    const cmds = [...bot.think(m, m.tick)];
    const ship = m.ships.find((s) => s.alive);
    if (hold) cmds.push(Command.fire(0, seq++, ship ? new Cell(ship.at.x, ship.at.y) : new Cell(2, 2), m.tick));
    const n0=m.events.length, z0=m.phaseTicksLeft===0; m.step(cmds); if(z0) fired += m.events.slice(n0).filter((e)=>e.constructor.name==="ShotFired"&&e.fromSlot===0).length; if (m.phaseTicksLeft === 0 && m.phase === Phase.Battle) over++;
  }
  console.log((over <= 150 ? 'ok  ' : 'FAIL') + ' fire ' + (hold ? 'held' : 'never') + ': overtime ' + (over / 30).toFixed(1) + " s, fired after clock 0: " + fired); if (over > 150) bad++;
}
process.exit(bad ? 1 : 0);
