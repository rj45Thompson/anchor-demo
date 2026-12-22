// Deterministic headless balance sim: pure rules, no renderer. A reasonable bot builds, upgrades and picks elements; we print
// waves survived, the gold curve and leak counts. node ogtd/tools/balance_sim.mjs [--players 1,4] [--seeds 1,2,3] [--diff normal] [--curve] [--source]
// --source plays the source's flat waves (the game before the 12-22 difficulty pass) for the before/after numbers.
// The bot is a PROXY for a competent player (greedy dps per gold, best-covered tiles, fire/earth first), not a perfect one.
import * as S from '../rules/sim.js';
import { newCoop, stepCoop, coopCommand } from '../rules/coop.js';

const PICKS = ['fire', 'earth', 'fire', 'earth', 'water', 'fire', 'earth', 'nature', 'water', 'nature', 'light', 'dark', 'light', 'water', 'nature', 'dark', 'light', 'dark'];

function tileScores(g) {
  const b = g.board, pts = [];
  for (let d = 0; d < b.length; d += 40) pts.push(S.pointAtD ? S.pointAtD(g, d) : null);
  return null;
}
function pathSamples(g) {
  const b = g.board, out = [];
  for (const l of b.legs) for (let d = 0; d < l.len; d += 40) { const k = d / l.len; out.push([l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k]); }
  return out;
}
function freeTiles(g, samples) {
  const b = g.board, tiles = [];
  for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) {
    if (S.canPlace(g, cx, cy)) continue;
    const x = (cx + 0.5) * b.tile, y = (cy + 0.5) * b.tile;
    let n = 0; for (const [px, py] of samples) if ((px - x) ** 2 + (py - y) ** 2 < 560 * 560) n++;
    tiles.push({ cx, cy, n });
  }
  return tiles.sort((a, b) => b.n - a.n || a.cx - b.cx || a.cy - b.cy);
}
let SPL = 2.4;
const dps = (def) => (def.dmg || 0) / def.interval * (def.splash ? SPL : 1);

export function playBot(o = {}) {
  const { players = 1, seed = 1, diff = 'normal', maxWave = 55, towerCap = 36, opts = {}, spl = 2.4, picks = PICKS, patience = 0 } = o; SPL = spl;
  const c = newCoop({ players, seed, diff, ...opts }), g = c.g;
  const samples = pathSamples(g);
  const rows = []; let leaks = 0, leakW = {}, seat = 0, nextPick = 0, lastWave = 0, maxAlive = 0;
  const act = () => {
    // elements
    if (g.picks > 0 && nextPick < picks.length && !g.creeps.some((q) => q.kind === 'guardian') && (g.picksUsed === 0 || g.phase === 'break' && g.towers.length >= 2 + g.picksUsed && g.gold < 400)) {
      if (S.command(g, { c: 'pick', el: picks[nextPick] }).ok) nextPick++; else nextPick++;
    }
    for (let guard = 0; guard < 12; guard++) {
      const cands = [];
      const tiles = freeTiles(g, samples);
      const defs = S.buildable(g).filter((d) => S.meets(g, d));
      if (g.towers.length < towerCap && tiles.length) for (const d of defs) {
        const p = S.priceOf(g, d); if (!p || p > g.gold * 2 + 300) continue;
        cands.push({ v: dps(d) / p * 0.9, p, cmd: { c: 'build', type: d.id, cx: tiles[0].cx, cy: tiles[0].cy } });
      }
      for (const t of g.towers) {
        if (t.busy > 0 || t.clone) continue;
        const cur = S.TOWER[t.type];
        for (const u of cur.up) { const d = S.TOWER[u]; if (!d || !S.meets(g, d) || g.essence < d.essence) continue; const p = S.priceOf(g, d); if (p > g.gold * 2 + 300) continue; const v = (dps(d) - dps(cur)) / p; if (v > 0) cands.push({ v, p, cmd: { c: 'upgrade', id: t.id, type: u } }); }
      }
      if (!cands.length) break;
      cands.sort((x, y) => y.v - x.v);
      // wait for the best deal only if it is clearly better than what the purse buys now
      const top = cands[0], now = cands.find((x) => x.p <= g.gold);
      const best = !now ? null : (top.p <= g.gold || now.v * patience >= top.v) ? now : null;
      if (!best) break;
      const r = coopCommand(c, seat++ % players, best.cmd);
      if (!r.ok) break;
    }
  };
  let guardEvery = 0;
  const maxT = 55 * 160;
  while (!c.over && g.t < maxT) {
    if (g.tick % 15 === 0) act();
    stepCoop(c);
    for (const e of g.events) if (e.e === 'leak') { leaks += e.cost; leakW[g.wave] = (leakW[g.wave] || 0) + e.cost; }
    g.events.length = 0;
    if (g.wave !== lastWave) { lastWave = g.wave; rows.push({ w: g.wave, gold: g.gold, towers: g.towers.length, lives: g.lives, t: Math.round(g.t) }); }
    if (g.creeps.length > maxAlive) maxAlive = g.creeps.length;
    if (g.wave >= maxWave && g.completed >= maxWave) break;
    if (g.wave > maxWave) break;
  }
  return { players, seed, won: !!g.won, died: g.phase === 'lost', waves: g.completed, reached: g.wave, lives: g.lives, leaks, leakW, rows, t: Math.round(g.t), maxAlive, towers: g.towers.length };
}

// The idle player: two Watchtowers on the best tiles at the start, then nothing (no upgrades, no more towers, no picks beyond the free one).
// Waiting must cost: by wave 5 this player has lost a chunk of lives and by about wave 8 is dying.
export function playIdle(o = {}) {
  const { players = 1, seed = 1, diff = 'normal', opts = {} } = o;
  const c = newCoop({ players, seed, diff, ...opts }), g = c.g;
  S.autoPick(g, 'fire');
  const tiles = freeTiles(g, pathSamples(g));
  for (let i = 0; i < 2; i++) coopCommand(c, i % players, { c: 'build', type: 'ARCHER', cx: tiles[i * 3].cx, cy: tiles[i * 3].cy });
  const livesAt = {}; let leaks = 0, lastWave = 0;
  while (!c.over && g.t < 55 * 160) {
    stepCoop(c);
    for (const e of g.events) if (e.e === 'leak') leaks += e.cost;
    g.events.length = 0;
    if (g.wave !== lastWave) { lastWave = g.wave; livesAt[g.wave] = g.lives; }
    if (g.completed >= 14) break;
  }
  const at5 = g.completed >= 5 ? livesAt[6] ?? g.lives : g.lives;      // lives when wave 6 begins = after wave 5 has had its go
  return { players, died: g.phase === 'lost', diedWave: g.phase === 'lost' ? g.wave : null, lives5: at5, livesAt, leaks };
}
// What a new player who keeps building does: the same greedy bot, no element planning, first 5 waves.
export function playBuilder(o = {}) {
  let best = null;
  for (const patience of [0, 100]) {               // waits for upgrades, or spends on towers as the gold comes: the better of the two
    const r = playBot({ patience, ...o, maxWave: 6 }), l = r.rows.find((x) => x.w === 6), lives5 = l ? l.lives : r.lives;
    if (!best || lives5 > best.lives5) best = { ...r, lives5 };
  }
  return best;
}

const EL6 = ['fire', 'water', 'nature', 'earth', 'light', 'dark'];
// "Competent" = the best of the 30 ordered element-pair openings (a player who has found a build that works); median is shown too.
export function bestOf(o = {}) {
  const runs = [];
  for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) {
    if (a === b) continue;
    const rest = EL6.filter((_, i) => i !== a && i !== b);
    const picks = [EL6[a], EL6[b], EL6[a], EL6[b], EL6[a], EL6[b], ...rest, ...rest, ...rest];
    const r = playBot({ ...o, picks }); r.plan = EL6[a] + '+' + EL6[b]; runs.push(r);
  }
  runs.sort((x, y) => y.waves - x.waves || y.lives - x.lives);
  return { best: runs[0], median: runs[Math.floor(runs.length / 2)], worst: runs[runs.length - 1], runs };
}

if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('balance_sim.mjs')) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const players = arg('players', '1,4').split(',').map(Number), seeds = arg('seeds', '1,2,3').split(',').map(Number), diff = arg('diff', 'normal');
  const curve = process.argv.includes('--curve');
  for (const p of players) {
    if (process.argv.includes('--idle')) { const a = playIdle({ players: p, diff, opts: { source: process.argv.includes('--source') } }), b2 = playBuilder({ players: p, diff, opts: { source: process.argv.includes('--source') } }); console.log(`players=${p}: IDLE (2 Watchtowers, nothing else) lives after wave 5: ${a.lives5}/50, ${a.died ? 'dead in wave ' + a.diedWave : 'alive after wave 14'} | BUILDER lives after wave 5: ${b2.lives5}/50`); continue; }
    const b = bestOf({ players: p, diff, seed: seeds[0], opts: { source: process.argv.includes('--source') } });
    const r = b.best;
    console.log(`players=${p} diff=${diff}: BEST ${r.plan} ${r.waves}${r.won ? ' WON' : ''} waves (lives left ${r.lives}, leaks ${r.leaks}, peak creeps ${r.maxAlive}) | median ${b.median.waves} | worst ${b.worst.waves}`);
    if (curve) { console.log(' gold@wave: ' + r.rows.filter((x) => x.w % 5 === 0 || x.w === 1).map((x) => `w${x.w}:${x.gold}g/${x.towers}t/${x.lives}L`).join('  ')); console.log(' leaks by wave: ' + Object.entries(r.leakW).map(([w, n]) => `w${w}:${n}`).join(' ')); }
  }
}
