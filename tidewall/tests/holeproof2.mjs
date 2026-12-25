// Proof for the hole marking: a REAL battle, the enemy breaks a wall ring, the board at the start of Repair, printed cell by cell.
import { wallHoles, findWallGap, _compute } from '../core/rules/WallGap.js';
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
const players = +process.argv[2] || 1, SEEDS = +process.argv[3] || 25;
const times = []; let pitsBehind = 0, pitsMarked = 0, pits = 0, noCut = 0, cutSquares = 0, cornerSquares = 0, cornerBoards = 0, boards = 0, bad = 0, many = 0, maxCut = 0, worst = 0, extraTotal = 0, cutTotal = 0, holes2 = 0;
const fail = (m) => { bad++; if (bad < 15) console.log('FAIL', m); };
for (const [name, lvl] of [['easy', Difficulty.Easy], ['hard', Difficulty.Tough]]) for (let seed = 1; seed <= SEEDS; seed++) {
  const m = start(new GameOptions({ field: Battlefield.Recruit, level: lvl }), players, seed), bots = Array.from({ length: players }, (_, i) => new CastleBot(i));
  let prev = m.phase, stop = false;
  for (let t = 0; t < 30 * 60 * 60 && !m.ended; t++) {
    m.step(bots.flatMap((b) => [...b.think(m, m.tick)]));
    if (m.phase !== prev && m.phase === Phase.Repair) {
      for (let s = 0; s < m.playerCount; s++) {
        const p = m.player(s), g = m.grid, home = g.castles.find((c) => c.id === p.claimedCastle); if (!home) continue;
        for (let k = 0; k < 30; k++) _compute(g, home);   /* warm the JIT first: a real game calls it thousands of times */
        const t0 = process.hrtime.bigint(), h = _compute(g, home), ms = Number(process.hrtime.bigint() - t0) / 1e6; worst = Math.max(worst, ms); if (h.count > 0) times.push(ms);
        const w = g.width, open = (extra) => { const o = EnclosureRules.outside(g, new Set(extra.map((c) => c.y * w + c.x))); return home.cells.some((k) => o[k.y * w + k.x]); };
        const wasOpen = open([]);
        if (h.count > 0 !== wasOpen) fail(`${name} seed ${seed} s${s}: castle open=${wasOpen} but wallHoles count ${h.count}`);
        if (!wasOpen) continue;
        boards++; if (h.count > 1) holes2++; maxCut = Math.max(maxCut, h.cut.length); extraTotal += h.cells.length - h.cut.length; cutTotal += h.cut.length;
        { /* corner gap: a cut square with no wall pair across it (left+right or up+down): the wall ends meet only at its corner, diagonally, so the wall LOOKS closed */
          let corner = 0; const wl = (x, y) => x >= 0 && y >= 0 && x < w && y < g.height && g.occupantAt(x, y) === Occupant.Wall;
          for (const c of h.cut) { cutSquares++; if (h.cut.some((o) => o !== c && Math.abs(o.x - c.x) <= 1 && Math.abs(o.y - c.y) <= 1)) continue;   /* only a LONE square can be a corner gap: a stretch of two or more is a plainly missing wall */ const across = (wl(c.x - 1, c.y) && wl(c.x + 1, c.y)) || (wl(c.x, c.y - 1) && wl(c.x, c.y + 1)); const diag = wl(c.x - 1, c.y - 1) || wl(c.x + 1, c.y - 1) || wl(c.x - 1, c.y + 1) || wl(c.x + 1, c.y + 1); if (!across && diag) { corner++; cornerSquares++; } }
          if (corner > 0) cornerBoards++; }
        if (h.noCut) { noCut++; continue; }
        if (h.many) { many++; continue; }
        if (open(h.cut)) fail(`${name} seed ${seed} s${s} round ${m.round}: filling the cut ${JSON.stringify(h.cut)} does NOT close the castle`);
        for (let i = 0; i < h.cut.length; i++) if (h.cut.length > 1 && !open(h.cut.filter((_, j) => j !== i))) fail(`${name} seed ${seed} s${s}: cut square ${JSON.stringify(h.cut[i])} is not needed (the others close it)`);
        for (const c of h.cells) if (g.occupantAt(c.x, c.y) !== Occupant.Empty && g.occupantAt(c.x, c.y) !== Occupant.Rubble) fail(`${name} seed ${seed}: marker on ${g.occupantAt(c.x, c.y)} at ${c.x},${c.y}`);
        const gap = findWallGap(g, home); if (!gap || !h.cut.some((c) => c.x === gap.x && c.y === gap.y)) fail(`${name} seed ${seed}: arrow ${JSON.stringify(gap)} is not a cut square`);
        { const g2 = g, before = []; for (const c of h.cut) { before.push([c.x, c.y, g2.occupantAt(c.x, c.y)]); }
          let placed = 0; for (const c of h.cut) { try { g2.setWall(c.x, c.y, s, m.rules.wallHealth); placed++; } catch (e) { fail('setWall threw at ' + c.x + ',' + c.y + ' ' + e.message); } }
          const after = wallHoles(g2, home); if (after.count !== 0 || placed !== h.cut.length || g2.occupantAt(h.cut[0].x, h.cut[0].y) !== Occupant.Wall) fail(`${name} seed ${seed}: really placing the cut squares leaves ${after.count} holes (placed ${placed}/${h.cut.length}, occupant now ${g2.occupantAt(h.cut[0].x, h.cut[0].y)} was ${JSON.stringify(before)})`);
          /* burning pits in the ring's line: the ring now leaks through squares no wall can be built on until they burn out */
          const seg = []; for (let y = 0; y < g2.height && seg.length < 3; y++) for (let x = 1; x < w - 1 && seg.length < 3; x++) if (g2.occupantAt(x, y) === Occupant.Wall && g2.occupantAt(x - 1, y) === Occupant.Wall && g2.occupantAt(x + 1, y) === Occupant.Wall && Math.hypot(x - home.cells[0].x, y - home.cells[0].y) < 9 && !seg.some((q) => Math.abs(q.x - x) > 1 || q.y !== y)) seg.push({ x, y });
          if (seg.length >= 2) { pits++; for (const c of seg) g2.setThing(c.x, c.y, Occupant.Pit, 1);
            const hp = wallHoles(g2, home); const pitCells = new Set(seg.map((c) => c.x + ',' + c.y));
            if (hp.count === 0) fail(`${name} seed ${seed}: pits in the ring but wallHoles says closed`);
            else if (!hp.cut.some((c) => pitCells.has(c.x + ',' + c.y))) { for (const c of hp.cut) g2.setWall(c.x, c.y, s, m.rules.wallHealth); if (wallHoles(g2, home).count !== 0) fail(`${name} seed ${seed}: pits in the ring, cut behind them does not close`); else pitsBehind++; }
            else pitsMarked++;
          }
          /* the board is changed now: this seed is done */ stop = true; }
      }
    }
    prev = m.phase; if (stop) break;
  }
}
times.sort((a, b) => a - b); const med = times[times.length >> 1], p95 = times[Math.floor(times.length * 0.95)];
console.log(`${players} player(s): ${boards} open boards, ${holes2} with 2+ separate holes, ${many} with more than 8 needed squares (one marker), biggest cut ${maxCut}, extra squares ${extraTotal} beside ${cutTotal} cut squares, wallHoles per call: median ${med.toFixed(2)} ms, p95 ${p95.toFixed(2)} ms, max ${worst.toFixed(2)} ms; x4 slow: median ${(med * 4).toFixed(1)}, p95 ${(p95 * 4).toFixed(1)} ms, failures ${bad}`);
console.log(`pits in the ring's line: ${pits} cases, ${pitsBehind} closed by squares behind the pits, ${pitsMarked} with the pits themselves marked`);
console.log(`${noCut} of ${boards} open boards cannot be closed by any wall (a burning pit or cannon in the line): not counted in the proofs above`);
console.log(`corner gaps (wall ends meet diagonally, wall looks closed): ${cornerSquares} of ${cutSquares} cut squares (${(100 * cornerSquares / cutSquares).toFixed(0)} %), on ${cornerBoards} of ${boards} open boards (${(100 * cornerBoards / boards).toFixed(0)} %)`);
process.exit(bad ? 1 : 0);
