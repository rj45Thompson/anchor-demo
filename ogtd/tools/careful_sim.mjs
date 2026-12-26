// The careful newcomer, headless: plays the solo game with the guide layer on (opts.guide), the way a careful first-time player does.
//   reads what is coming and builds the tower the note says, one at a time as the gold comes, on a spot near the road (not always the best one),
//   upgrades a tower when the purse is fat, takes the element picks, picks one of the two upgrades offered after waves 1, 3, 5 ... (a few seconds late),
//   and never taps Send or the fast-forward button.  Each seed changes the reaction times and the choices, so a win RATE means something.
//   node ogtd/tools/careful_sim.mjs [--seeds 40] [--waves 15] [--table]
import * as S from '../rules/sim.js';

function rng(seed) { let a = seed * 2654435761 >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function samples(g) { const out = []; for (const l of g.board.legs) for (let d = 0; d < l.len; d += 40) { const k = d / l.len; out.push([l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k]); } return out; }
function spots(g) {
  const b = g.board, sm = samples(g), tiles = [];
  for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) {
    if (S.canPlace(g, cx, cy)) continue;
    const x = (cx + 0.5) * b.tile, y = (cy + 0.5) * b.tile; let n = 0;
    for (const [px, py] of sm) if ((px - x) ** 2 + (py - y) ** 2 < 480 * 480) n++;
    tiles.push({ cx, cy, n });
  }
  return tiles.sort((a, b) => b.n - a.n || a.cx - b.cx || a.cy - b.cy);
}
const FIRST_OF = { Watchtower: 'ARCHER', 'Drum Cannon': 'CANNON' };

export function playCareful(o = {}) {
  const { seed = 1, waves = 15, diff = 'normal', maxT = 3600, hurry = true, express = false, caller = false } = o;
  const r = rng(seed), g = S.newGame({ seed, diff, ...(express ? { express: true } : { waves }), guide: true });
  S.autoPick(g, 'fire');
  const skill = o.skill !== undefined ? o.skill : r();            // one newcomer: 0 = fumbling, 1 = tidy. Spread over the seeds.
  const tiles = spots(g), used = new Set();
  let want = 'ARCHER', nextAct = 5 + r() * 9 + (1 - skill) * 15, choiceAt = null, livesAtW = {}, firstLossWave = 0, leaks = 0;
  const tail = {}; let tailRun = 0, worstTail = 0;       // seconds of game time with 1-2 enemies left and nothing to spawn, and what the hurry makes of it
  let hurried = 0, earned12 = null, thiefCaught = 0, thiefEscaped = 0;
  const picks = ['water', 'earth', 'nature', 'light', 'dark'];
  while (g.phase !== 'lost' && !g.won && g.phase !== 'done' && g.t < maxT) {
    for (const e of g.events) {
      if (o.onEvent) o.onEvent(e, g);
      if (e.e === 'incoming') want = r() < 0.5 + 0.5 * skill ? FIRST_OF[e.towers && e.towers.length > 1 ? e.towers[Math.floor(r() * e.towers.length)] : e.tower] || 'ARCHER' : (r() < 0.5 ? 'ARCHER' : 'CANNON');
      if (e.e === 'choice') choiceAt = r() < 0.6 + 0.4 * skill ? g.t + 2 + r() * 4 + (1 - skill) * 10 : null;
      if (e.e === 'die' && e.type === 'thief') thiefCaught++;
      if (e.e === 'leak' && e.type === 'thief') thiefEscaped++;
      if (e.e === 'leak') { leaks += e.cost; if (!firstLossWave) firstLossWave = g.wave; livesAtW[g.wave] = g.lives; }
    }
    g.events.length = 0;
    if (g.choice && choiceAt !== null && g.t >= choiceAt) {
      const order = ['dmg', 'speed', 'range', 'gold', 'slow', 'cheap', 'life'], mine = g.choice.opts.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
      S.command(g, { c: 'perk', id: r() < 0.7 ? mine[0] : mine[1] }); choiceAt = null;
    }
    if (g.t >= nextAct) {
      nextAct = g.t + 3 + (1 - skill) * 14 + r() * 5;
      if (g.picks > 0 && !g.creeps.some((q) => q.kind === 'guardian') && g.towers.length >= 3 && skill > 0.3) S.command(g, { c: 'pick', el: picks[g.picksUsed % picks.length] });
      // upgrade when the purse is fat and a tower can take it; else build what the note said
      let done = false;
      if (g.towers.length >= 3 && g.gold >= 250 && r() < 0.2 + 0.5 * skill) {
        for (const t of g.towers) {
          if (t.busy > 0 || t.clone) continue;
          const up = S.TOWER[t.type].up.map((u) => S.TOWER[u]).filter((d) => d && S.meets(g, d) && g.essence >= d.essence && S.priceOf(g, d) <= g.gold).sort((a, b) => S.priceOf(g, b) - S.priceOf(g, a));
          if (up.length && S.command(g, { c: 'upgrade', id: t.id, type: up[0].id }).ok) { done = true; break; }
        }
      }
      if (!done && g.towers.length < 24) {
        const pool = tiles.filter((t) => !used.has(t.cx + ',' + t.cy) && !S.canPlace(g, t.cx, t.cy)).slice(0, 8 + Math.round(20 * (1 - skill)));
        const t = pool[Math.floor(r() * Math.min(pool.length, 6 + Math.round(14 * (1 - skill))))];
        if (t && g.gold >= S.priceOf(g, S.TOWER[want]) && S.command(g, { c: 'build', type: want, cx: t.cx, cy: t.cy }).ok) used.add(t.cx + ',' + t.cy);
      }
    }
        if (caller && g.phase === 'break' && g.towers.length >= 1 && g.timer > 1.2 && g.wave >= 1) S.command(g, { c: 'call' });    // the early caller: every break, as soon as it can
    if (earned12 === null && g.completed >= 12) earned12 = g.earned || 0;
    if (S.tailHurry(g)) { tailRun += 1 / S.HZ; worstTail = Math.max(worstTail, tailRun); hurried += 1 / S.HZ; } else tailRun = 0;
    if (o.probe) o.probe(g);
    S.step(g);
  }
  return { seed, thiefCaught, thiefEscaped, earned12, earned: Math.round(g.earned || 0), skill: +skill.toFixed(2), won: !!g.won || g.phase === 'done', lost: g.phase === 'lost', wave: g.wave, lives: g.lives, leaks, firstLossWave, towers: g.towers.length, t: Math.round(g.t), worstTail: +(worstTail / S.TAIL_SPEED).toFixed(1), perks: g.perks };
}

if (process.argv[1]?.endsWith('careful_sim.mjs')) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const N = +arg('seeds', 40), waves = +arg('waves', 15), rows = [];
  for (let s = 1; s <= N; s++) rows.push(playCareful({ seed: s, waves, express: process.argv.includes('--express') }));
  const won = rows.filter((x) => x.won).length, lost = rows.filter((x) => x.lost);
  console.log(`careful newcomer, ${waves}-wave map, ${N} seeds: won ${won}/${N} = ${Math.round(100 * won / N)}%; lost games ${lost.length} (earliest loss wave ${lost.length ? Math.min(...lost.map((x) => x.wave)) : '-'}); first life lost: median wave ${rows.map((x) => x.firstLossWave).sort((a, b) => a - b)[Math.floor(N / 2)] || 'never'}; lives left median ${rows.map((x) => x.lives).sort((a, b) => a - b)[Math.floor(N / 2)]}; longest tail ${Math.max(...rows.map((x) => x.worstTail))} s`);
  if (process.argv.includes('--table')) for (const x of rows) console.log(JSON.stringify({ ...x, perks: undefined }));
}
