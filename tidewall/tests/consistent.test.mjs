// "Castle secured!" (LoopClosed) and the HOLES chip (wallHoles) must never disagree about the HOME castle: whenever the home ring is enclosed there is no hole, whenever it is open
// there is at least one, and a LoopClosed for the home castle is only ever raised with 0 holes. Throws on the first difference. A LoopClosed for ANOTHER castle (a neutral one the ring took in) is allowed.
import { wallHoles } from '../core/rules/WallGap.js';
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot, EnclosureRules } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { LoopClosed } from '../core/match/Events.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default()); const N = +process.argv[2] || 12; let checks = 0, closedHome = 0, closedOther = 0;
for (const level of [Difficulty.Easy, Difficulty.Medium, Difficulty.Tough]) for (let seed = 1; seed <= N; seed++) {
  const options = new GameOptions({ field: Battlefield.Recruit, level }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels), bot = new CastleBot(0);
  for (let t = 0; t < 30 * 60 * 40 && !m.ended; t++) {
    m.step([...bot.think(m, m.tick)]);
    const home = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle);
    if (m.phase === Phase.Repair && home) {
      const enc = EnclosureRules.enclosedCastleIds(m.grid).includes(home.id), wh = wallHoles(m.grid, home); checks++;
      if (wh.noCut) continue;
      if (enc !== (wh.count === 0)) throw new Error(`seed ${seed} tick ${m.tick}: home enclosed=${enc} but wallHoles.count=${wh.count}`);
    }
    for (const e of m.drainEvents ? m.drainEvents() : (m._events || [])) if (e instanceof LoopClosed && home && m.phase === Phase.Repair && e.tick >= m.tick - 1) { if (e.castleId === home.id) { closedHome++; if (wallHoles(m.grid, home).count !== 0) { const w=wallHoles(m.grid, home); throw new Error('LoopClosed for home with holes: seed '+seed+' level '+level+' phase '+m.phase+' tick '+m.tick+' enc '+EnclosureRules.enclosedCastleIds(m.grid).includes(home.id)+' count '+w.count+' noCut '+w.noCut+' pits '+w.pits+' cut '+JSON.stringify(w.cut)); }; } else closedOther++; }
  }
}
console.log(`ok   Castle secured and the HOLES chip agree: ${checks} checks, home loops ${closedHome}, other-castle loops ${closedOther}`);
