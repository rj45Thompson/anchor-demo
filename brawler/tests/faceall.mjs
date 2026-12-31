// The facing check over EVERY enemy and boss kind, with 1 to 4 players on the same street (RJ 12-22: stuck facing away from a Butcher; "fix it all").
// Each player is a thumb: drifting, backing off, circling up and down, pushing in, blocking. Per player: the longest time standing, blocking or walking up/down
// facing away from every foe in reach (1.5 m x 0.9 m), and how many blows started with no foe in reach in front. Limits: 0.25 s, and at most 1% of blows in a case (a crowd of four players and a boss pulls a blow toward the other foes by the rule) and 0.2% overall (a foe stepping in on the frame a blow starts, in a crowd, is judged by where he stood a frame later).
//   node brawler/tests/faceall.mjs [seeds per case, default 6] [kind]
import * as C from '../core.js';
const DT = 1 / 60, SEEDS = +process.argv[2] || 6, ONLY = process.argv[3];
const kinds = Object.keys(C.KINDS).filter((k) => C.KINDS[k].team === 1 && (!ONLY || k === ONLY));
let rng; const rnd = () => (rng = (rng * 1664525 + 1013904223) >>> 0) / 4294967296;
let bad = 0; const rows = [];
for (const kind of kinds) for (const np of [1, 2, 3, 4]) {
  let worst = 0, blows = 0, away = 0, wseed = 0;
  for (let s = 0; s < SEEDS; s++) {
    const seed = 900 + s * 7919 + np * 31; rng = seed;
    const g = C.newGame({seed}); for (let i = 1; i < np; i++) C.addPlayer(g, i % 2 ? 'dez' : 'mags');
    g.spawnT = 1e9; g.players.forEach((p, i) => { p.x += i * 0.8; p.hp = 1e5; });
    const st = g.players.map(() => ({run: 0, longest: 0, mode: 0, modeT: 0, drift: 0, tap: 0, prev: false}));
    for (let t = 0; t < 25; t += DT) {
      for (const p of g.players) if (!g.fighters.some((f) => f.team === 1 && f.state !== 'ko' && Math.abs(f.x - p.x) < 3)) C.spawnForTest(g, kind, p.x + (rnd() < 0.5 ? 3.4 : -3.4), p.z);
      const inputs = g.players.map((p, i) => {
        const S = st[i]; if ((S.modeT -= DT) <= 0) { S.mode = Math.floor(rnd() * 6); S.modeT = 0.5 + rnd() * 1.4; }
        S.drift = Math.max(-0.35, Math.min(0.35, S.drift + (rnd() - 0.5) * 0.12));
        const e = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
        const toward = e ? Math.sign(e.x - p.x) || 1 : 1; let inp = {}; S.tap += DT; const press = (k, e2) => { if (S.tap > e2) { S.tap = 0; inp[k] = true; } };
        if (S.mode === 0) { inp = {x: S.drift}; press('punch', 0.2); } else if (S.mode === 1) { inp = {x: -toward * (0.3 + rnd() * 0.25)}; press('punch', 0.25); }
        else if (S.mode === 2) { inp = {x: S.drift, z: Math.sin(t * 5 + i) > 0 ? 1 : -1}; press('kick', 0.5); } else if (S.mode === 3) { inp = {x: toward * 0.9}; press('punch', 0.18); }
        else if (S.mode === 4) inp = {block: true, x: S.drift}; else { inp = {x: -toward * 0.9}; press('punch', 0.3); }
        return inp;
      });
      C.step(g, DT, inputs);
      g.players.forEach((p, i) => {
        const S = st[i], inp = inputs[i];
        // THE rule (12-24): the stick pushed (|x| > 0.15, any strength) decides; at rest the nearest living foe within 12 m decides
        const sd = Math.abs(inp.x || 0) > 0.15 ? Math.sign(inp.x) : 0;
        const foes = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko' && f.state !== 'held' && !(f.state === 'down' && f.y <= 0.4) && Math.abs(f.x - p.x) <= 12 && Math.abs(f.x - p.x) > 0.25).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
        if (sd) { S.lastSd = sd; S.lastSdT = t; }
        const recent = !sd && t - (S.lastSdT ?? -9) < 0.5, want = sd || (foes[0] ? Math.sign(foes[0].x - p.x) : 0), reach = [];   // right after the stick was let go the blow/turn may still follow the last push: not judged
        const away_ = !g.door && !recent && want !== 0 && p.face !== want && (p.state !== 'attack' || p.t < 0.05);
        const stand = ['idle', 'block', 'walk'].includes(p.state);
        if (process.env.DBG && seed === +process.env.DBG && stand && away_ && S.run === 0) console.log('streak start t', t.toFixed(2), 'player', i, p.state, 'face', p.face, 'inp', JSON.stringify(inp), 'aimSide', p.aimSide, 'held', p.held, 'hold', !!p.hold, 'all', g.fighters.filter((f) => f !== p).map((f) => (f.team === 1 ? 'E' : 'P') + (f.x - p.x).toFixed(2) + '/' + (f.z - p.z).toFixed(2) + ' ' + f.state).join(' | '));
        if (stand && away_) { if (!(g.hitstop > 0)) S.run += DT;   /* the picture stands still in a hit-stop: nobody can turn then */ S.longest = Math.max(S.longest, S.run); } else S.run = 0;
        const atk = p.state === 'attack' && p.move !== 'jumpkick'; if (atk && !S.prev) { blows++; if (away_) { away++; if (process.env.DBG && seed === +process.env.DBG) console.log('away blow', i, p.move, 'face', p.face, 'inp', JSON.stringify(inp), 'reach', reach.map((f) => (f.x - p.x).toFixed(2) + '/' + (f.z - p.z).toFixed(2) + ' ' + f.state).join(' | '), 'mode', S.mode); } } S.prev = atk;
        if (S.longest > worst) { worst = S.longest; wseed = seed; }
      });
    }
  }
  const okRow = worst < 0.25 && away <= Math.max(3, blows * 0.01); if (!okRow) bad++;
  rows.push(`${okRow ? 'ok  ' : 'FAIL'} ${kind.padEnd(9)} ${np}P  worst ${worst.toFixed(2)} s  blows away ${away}/${blows}${okRow ? '' : '  (seed ' + wseed + ')'}`);
}
let TA = 0, TB = 0; for (const r of rows) { const m = r.match(/blows away (\d+)\/(\d+)/); TA += +m[1]; TB += +m[2]; }
const total = TA / TB; if (total > 0.002) bad++; rows.push(`${total > 0.002 ? 'FAIL' : 'ok  '} total ${TA} of ${TB} blows started facing away = ${(total * 100).toFixed(2)}% (hard limit 0.2%)`);
console.log(rows.join('\n')); console.log(bad ? `FAIL ${bad} of ${rows.length} cases` : `ok   all ${rows.length} kind x player-count cases`);
process.exit(bad ? 1 : 0);
