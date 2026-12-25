// (table only, no verdict) win rate of the slow newcomer over islands 1-5: // A slow, clumsy newcomer (one placement per 6 s, one in three wasted, the bot's cannons and guns) wins the FIRST ISLAND in >= 80 of 100 seeded games on easy and >= 60 on normal;
// an idle player (no wall placed at all) still loses; rounds 1-2 can never end the game. Red without the newcomer rules (noSlowHelp + noNewcomerRule), green with them.
import { wallHoles } from '../core/rules/WallGap.js';
import { GameRules, GameOptions, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot, EnclosureRules } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { PlacementRules, PlacementResult } from '../core/rules/PlacementRules.js';
import { Cell } from '../core/cell.js';
import { EnclosureRules as ER, Occupant } from '../core/index.js';
/** raids: k boundary stones of the player's real ring (the walls with outside beside them) are knocked out, clustered round a random first one so they make gaps, not holes in a pattern */
function knock(m, k, seed) {
  const g = m.grid, out = ER.outside(g), w = g.width, ring = [];
  for (let y = 0; y < g.height; y++) for (let x = 0; x < w; x++) if (g.occupantAt(x, y) === Occupant.Wall && g.ownerAt(x, y) === 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.in(x + dx, y + dy) && out[(y + dy) * w + x + dx] === 1)) ring.push({ x, y });
  if (!ring.length) return 0; let r = seed * 2654435761 % 2147483647; const nx = () => (r = (r * 1103515245 + 12345) & 0x7fffffff);
  const c0 = ring[nx() % ring.length]; ring.sort((a, b) => Math.hypot(a.x - c0.x, a.y - c0.y) - Math.hypot(b.x - c0.x, b.y - c0.y)); let n = 0;
  for (const c of ring) { if (n >= k) break; g.clearCell(c.x, c.y); n++; } return n;
}
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';
const maps = new MapSource(GameRules.default()); const N = +process.argv[2] || 100; let bad = 0;
function play(level, seed, mode, off) { const wonAt = [];
  const options = new GameOptions({ field: Battlefield.Recruit, level }), names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(1);
  const levels = { names, load: (n, r, c) => MapCheck.loadChecked(src.byName(n), r, c) };
  const m = MatchModel.startOn(GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names))), options, 1, seed, (k) => new SeededRandom(k), levels), bot = new CastleBot(0);
  if (process.env.ONE) { const f = m._enclosedEffects.bind(m); m._enclosedEffects = (o) => { console.log('   score: before effects without', JSON.stringify(m.playersWithoutACastle())); const r = f(o); console.log('   score: after effects without', JSON.stringify(m.playersWithoutACastle())); return r; }; const c0 = m._scoreRound.bind(m); m._scoreRound = () => { console.log('   score start without', JSON.stringify(m.playersWithoutACastle())); return c0(); }; }
  if (process.env.REPPCT) m._repairTicks = (r) => Math.trunc(r.repairTicks * +process.env.REPPCT / 100);
  if (off) { m.noSlowHelp = true; m.noNewcomerRule = true; }
  let lastIsland = '', lastPhase = -1, rnd = seed * 7919 + 17, seq = 1, nextAt = 0, lostEarly = 0, maxRoundSeen = 0; const next = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, enemy = (x, y) => m.gruntAt(x, y);
  const first = m.mapName;
  for (let t = 0; t < 30 * 60 * 60 && !m.ended; t++) {
    const cmds = [...bot.think(m, m.tick)];
    if (m.phase === Phase.Repair) {
      cmds.length = 0;
      if (m.phase !== lastPhase) { const home0 = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle); if (home0) { knock(m, 3 + ((seed * 3 + m.round * 5) % 6), seed + m.round); m._builderHelp(); m._clearRaidersFromGaps(); { const h0 = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle), w0 = h0 && wallHoles(m.grid, h0), key = 'r' + m.round; (globalThis.START = globalThis.START || {})[key] = (globalThis.START[key] || []).concat([w0 ? (w0.cutAll || w0.cut).length : 0]); } m._unfitRun = []; m._dealFittingPieces(); nextAt = m.tick + 6 * GameRules.TicksPerSecond; } }   // the raids' damage: the ring knocked open in 3-8 places (the real battles rarely do it in a test)

      if (mode === 'slow' && m.tick >= nextAt) {   // one placement attempt per 6 s
        nextAt = m.tick + 6 * GameRules.TicksPerSecond;
        const g = m.grid, home = g.castles.find((c) => c.id === m.player(0).claimedCastle), wh = home && wallHoles(g, home);
        if (home && wh.count > 0 && next() >= 1 / 3) {
          const cut = wh.cutAll && wh.cutAll.length ? wh.cutAll : wh.cut, id = m._dealers[0].current, shape = m.catalog.byId(id); let best = null;
          for (let q = 0; q < 4; q++) for (const c of cut) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const at = new Cell(c.x + dx, c.y + dy);
            if (PlacementRules.check(g, shape, q, at, enemy) !== PlacementResult.Ok) continue; const cov = PlacementRules.cellsOf(shape, q, at).filter((z) => cut.some((k) => k.x === z.x && k.y === z.y)).length;
            if (cov > 0 && (!best || cov > best.cov)) best = { cov, q, at }; }
          if (process.env.DBGR && m.round === +process.env.DBGR) console.log('   r' + m.round + ' attempt t' + m.tick + ' holes ' + wh.count + ' cut ' + cut.length + ' piece ' + id + ' best ' + (best ? best.cov : 'NONE'));
          if (best) cmds.push({ kind: 1, slot: 0, shapeId: id, quarterTurns: best.q, at: best.at, seq: seq++, _wall: true });
        }
      }
    }
    // the placement goes in through the model directly (the same call the controller's command ends in)
    for (let i = cmds.length - 1; i >= 0; i--) if (cmds[i]._wall) { const c = cmds.splice(i, 1)[0]; m._placeWall(c); }
    if (process.env.ONE && m.phase === Phase.Repair && (m.phaseTicksLeft === 1 || m.tick === nextAt - 6 * 30 + 1)) { const h = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle); const w = h && wallHoles(m.grid, h); console.log('  repair t', m.tick, 'enc', JSON.stringify(EnclosureRules.enclosedCastleIds(m.grid)), 'claimed', m.player(0).claimedCastle, 'without', JSON.stringify(m.playersWithoutACastle()), 'left', m.phaseTicksLeft, 'holes', w && w.count, 'cut', w && (w.cutAll || w.cut).length, 'mended', m.mended); }
    if (process.env.DBGR && m.phase === Phase.Repair && m.phaseTicksLeft === 1) { const hh = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle); console.log('  end of repair round', m.round, 'tick', m.tick, 'holes', hh ? wallHoles(m.grid, hh).count : 'nohome', 'lives', m.lives, 'enc', hh && EnclosureRules.enclosedCastleIds(m.grid).includes(hh.id)); }
    lastPhase = m.phase; const ph0 = m.phase, lives0 = m.lives; m.step(cmds);
    if (m.lives < lives0 || (m._newcomerSaves || 0) > (globalThis.__sv || 0)) { globalThis.__sv = m._newcomerSaves || 0; const hm = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle); const why = !hm ? 'nohome' : hm.ruined ? 'castle-ruined' : 'ring-open'; (globalThis.CAUSE = globalThis.CAUSE || {})[m.round + ':' + why] = ((globalThis.CAUSE || {})[m.round + ':' + why] || 0) + 1; }
    if (process.env.ONE && (m.phase !== ph0)) console.log('  events', m.events.map((e) => e.constructor.name).filter((n) => /Fell|Life|Ruined|Round|Cannon|Grunt/.test(n)).join(','));
    if (process.env.ONE && (m.phase !== ph0)) console.log('t', m.tick, 'phase', ph0, '->', m.phase, 'round', m.round, 'lives', m.lives, 'holes', (() => { const h = m.grid.castles.find((c) => c.id === m.player(0).claimedCastle); return h ? wallHoles(m.grid, h).count : 'nohome'; })());
    if ((m.phase === Phase.Island || m.phase === Phase.Victory) && lastIsland !== m.phase + ':' + m.level) { lastIsland = m.phase + ':' + m.level; wonAt.push(m.round); if (wonAt.length >= 5 || m.phase === Phase.Victory) return { wonAt }; }
    maxRoundSeen = Math.max(maxRoundSeen, m.round);
    if (m.phase === Phase.Decide) m._chooseFate(true, 0);   // a person who carries on; the early rounds never ask
  }
  return { wonAt };
}

if (process.env.DBGR) { const r = play(Difficulty.Easy, +process.env.SEED || 3, 'slow', false); console.log(JSON.stringify(r)); process.exit(0); }
const level = process.env.LEVEL === 'normal' ? Difficulty.Medium : Difficulty.Easy; const cnt = [0, 0, 0, 0, 0];
for (let s = 1; s <= N; s++) { const r = play(level, s, 'slow', false); for (let k = 0; k < r.wonAt.length; k++) cnt[k]++; }
console.log('cut stones at REPAIR start by round (mean, n):', Object.entries(globalThis.START || {}).map(([k, v]) => k + ' ' + (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) + ' (' + v.length + ')').join(', '));
console.log('losses by round:cause', JSON.stringify(globalThis.CAUSE));
console.log((process.env.LEVEL || 'easy') + ': slow clumsy player, ' + N + ' seeded games, share that has won island 1..5: ' + cnt.map((c, i) => (i + 1) + ': ' + Math.round(c / N * 100) + ' %').join(', '));
