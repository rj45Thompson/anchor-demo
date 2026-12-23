// RJ 12-22: "fight Brisket, I got stuck facing the other way again". A Butcher (baker: circles at 1.7 m, crowds you, stays on top of you) fought with the thumb of a real
// player: stick drift, backing off a little, circling up and down, overlap, being hit from behind (a 2nd Butcher), his getup, a grab.
// Measure: the longest time the player STANDS, BLOCKS or WALKS UP/DOWN facing away (and every blow's first frame) from a living foe within 1.5 m x 0.9 m (the rule uses 1.8, the margin is for a foe stepping in as a blow starts). Must stay under 0.25 s.
//   node brawler/tests/brisket.mjs [seeds] [path to a core.js to test, default the current one]
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const C = await import(process.argv[3] ? pathToFileURL(path.resolve(process.argv[3])).href : '../core.js');
C.setBelt?.(true);
const DT = 1 / 60, N = +process.argv[2] || 200; const TR = +process.env.TRACE || 0;
let rng; const rnd = () => (rng = (rng * 1664525 + 1013904223) >>> 0) / 4294967296;
let worst = 0, worstSeed = -1, over = 0, awayAttacks = 0, attacks = 0;
for (let i = 0; i < N; i++) {
  const seed = 500 + i * 7919; rng = seed;
  const g = C.newGame({seed}), p = g.players[0];
  const butcher = C.spawnForTest(g, 'baker', p.x + 1.6, p.z); const second = i % 2 ? C.spawnForTest(g, 'baker', p.x - 3.5, p.z + 0.3) : null;
  g.spawnT = 1e9;
  let lastFirm = -9, lastFirmX = 0, away = 0, longest = 0, prevAtk = false, drift = 0, mode = 0, modeT = 0, tap = 0;
  for (let t = 0; t < 40 && p.state !== 'ko'; t += DT) {
    if ((modeT -= DT) <= 0) { mode = Math.floor(rnd() * 6); modeT = 0.5 + rnd() * 1.4; }
    drift += (rnd() - 0.5) * 0.12; drift = Math.max(-0.35, Math.min(0.35, drift));
    const foes = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko');
    const e = foes.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (!e) break;
    const toward = Math.sign(e.x - p.x) || 1; let inp = {};
    tap += DT; const press = (k, every) => { if (tap > every) { tap = 0; inp[k] = true; } };
    if (mode === 0) { inp = {x: drift}; press('punch', 0.2); }                                   // standing, thumb resting and drifting
    else if (mode === 1) { inp = {x: -toward * (0.3 + rnd() * 0.25)}; press('punch', 0.25); }      // backing off a little while punching
    else if (mode === 2) { inp = {x: drift, z: Math.sin(t * 5) > 0 ? 1 : -1}; press('kick', 0.5); }   // circling up and down
    else if (mode === 3) { inp = {x: toward * 0.9, z: 0}; press('punch', 0.18); }                // pushing into him (overlap)
    else if (mode === 4) { inp = {block: true, x: drift}; }                                      // blocking
    else { inp = {x: -toward * 0.9}; press('punch', 0.3); }                                      // firmly walking away
    if (t % 6 < 0.05 && i % 3 === 0) inp.grab = true;
    C.step(g, DT, [inp]); if (TR && seed === TR && t > +(process.env.T0 || 4.3) && t < +(process.env.T0 || 4.3) + 0.65) console.log(t.toFixed(2), p.state, p.move || '', 'face', p.face, 'x', inp.x?.toFixed?.(2), 'foes', g.fighters.filter((f) => f.team === 1 && f.state !== 'ko').map((f) => (f.x - p.x).toFixed(2) + '/' + (f.z - p.z).toFixed(2) + ' ' + f.state).join(' | '));
    const stand = p.held == null && ['idle', 'block'].includes(p.state) || (p.state === 'walk' && Math.abs(inp.x || 0) <= 0.6);   // walking up or down (or gently) counts too: only a firm push sideways may turn you away   // a swing in progress is locked on purpose: its start is judged below, standing and blocking here
    const inReach = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko' && f.state !== 'held' && !(f.state === 'down' && f.y <= 0.4) && Math.abs(f.x - p.x) <= 1.8 && Math.abs(f.x - p.x) > 0.25 && Math.abs(f.z - p.z) <= 0.9).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    const front = inReach.find((f) => Math.sign(f.x - p.x) === p.face);   // two foes within 0.2 m of equally near are a tie: either side is fine
    const near = inReach.length && Math.abs(inReach[0].x - p.x) <= 1.5 && Math.sign(inReach[0].x - p.x) !== p.face && (!front || Math.abs(front.x - p.x) > Math.abs(inReach[0].x - p.x) + 0.2) ? inReach[0] : null;   // facing away from the NEAREST foe, who is within 1.5 m (the rule looks 1.8 m out)
    if (Math.abs(inp.x || 0) > 0.6) { lastFirm = t; lastFirmX = inp.x; }   // the stick as it was when the button went down counts (the buffer keeps it for a moment)
    const fx = t - lastFirm < 0.3 ? lastFirmX : (inp.x || 0), sd = fx < 0 ? -1 : 1, firmAway = mode === 5 || (Math.abs(fx) > 0.6 && g.fighters.some((f) => f.team === 1 && f.state !== 'ko' && (f.x - p.x) * sd > 0.2 && Math.abs(f.x - p.x) < 4 && Math.abs(f.z - p.z) < 1.5));   // a firm push toward ANOTHER foe may send the blow there   // walking firmly away is allowed to turn you; judged only while not doing that
    const bad = stand && near && Math.sign(near.x - p.x) !== p.face && !firmAway;
    if (bad && process.env.DBG && away === 0 && seed === +process.env.DBG) console.log('start', t.toFixed(2), 'hitstop', g.hitstop.toFixed(2), 'landT', p.landT, 'held', p.held, 'hold', !!p.hold, 'mode', mode, p.state, p.move, 'face', p.face, 'inp', JSON.stringify(inp), 'foe', near.state, (near.x - p.x).toFixed(2), (near.z - p.z).toFixed(2));
    if (bad) { away += DT; longest = Math.max(longest, away); } else away = 0;
    const atk = p.state === 'attack'; if (atk && !prevAtk) { attacks++; if (near && Math.sign(near.x - p.x) !== p.face && !firmAway) { awayAttacks++; if (process.env.BL) console.log('blow away', seed, t.toFixed(2), p.move, 'face', p.face, 'inp', JSON.stringify(inp), 'near', (near.x - p.x).toFixed(2), near.state); } } prevAtk = atk;
  }
  if (longest > worst) { worst = longest; worstSeed = seed; } if (longest >= 0.25) over++;
}
console.log(`${N} Butcher fights: longest facing away from a foe within 1.5 m = ${worst.toFixed(2)} s (seed ${worstSeed}); ${over} fights over 0.25 s; ${awayAttacks} of ${attacks} blows started facing away`);
console.log(worst < 0.25 && awayAttacks <= attacks * 0.001 ? 'ok   never stuck facing away' : 'FAIL stuck facing away');
process.exit(worst < 0.25 && awayAttacks <= attacks * 0.001 ? 0 : 1);
