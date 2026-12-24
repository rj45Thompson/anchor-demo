// THE facing rule, proven (12-24): stick pushed (>0.15, ANY strength) = face is the stick, no "or"; stick at rest = the nearest living foe within 12 m within 0.25 s; after a hit the same.
// Analog sticks 0.2 / 0.35 / 0.5 / 1.0, 1 to 3 foes at random places, 300 runs of 12 s. node brawler/tests/facerule.mjs
import * as C from '../core.js';
globalThis.__ZONE = true;
const DT = 1 / 60; let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
let bad = 0, worstStick = 0, worstRest = 0, cases = 0; const ex = [];
for (const mag of [0.2, 0.35, 0.5, 1.0]) for (let nf = 1; nf <= 3; nf++) for (let r = 0; r < 25; r++) {
  const g = C.newGame(); g.spawnT = 1e9; const p = g.players[0]; p.x = 20; p.z = 2; p.hp = 1e6; const foes = [];
  for (let i = 0; i < nf; i++) { const f = C.spawnForTest(g, 'baker', 20 + (rnd() < 0.5 ? -1 : 1) * (0.8 + rnd() * 6), 1.5 + rnd() * 1.5); f.hp = f.max = 1e6; f.frozen = rnd() < 0.5; foes.push(f); }
  let sx = 0, hold = 0, runStick = 0, runRest = 0; cases++;
  for (let n = 0; n < 12 / DT; n++) {
    if (hold <= 0) { const k = rnd(); sx = k < 0.35 ? 0 : (rnd() < 0.5 ? -1 : 1) * mag; hold = Math.floor(10 + rnd() * 70); } hold--;
    const inp = {x: sx, z: 0}; const q = rnd(); if (q < 0.01) inp.move = 'jab'; else if (q < 0.013) inp.block = true;
    C.step(g, DT, [inp]);
    if (p.hp < 1e5) p.hp = 1e6;
    const free = (p.state === 'idle' || p.state === 'walk' || p.state === 'block') && !g.hitstop && !g.zone;
    if (free && Math.abs(sx) > 0.15 && p.face !== Math.sign(sx)) { runStick += DT; } else runStick = 0;
    worstStick = Math.max(worstStick, runStick);
    const near = g.fighters.filter((o) => o.team === 1 && o.state !== 'ko' && o.state !== 'held' && !(o.state === 'down' && o.y <= 0.4) && Math.abs(o.x - p.x) <= 12 && Math.abs(o.x - p.x) > 0.25).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (free && Math.abs(sx) <= 0.15 && near && Math.sign(near.x - p.x) !== p.face) runRest += DT; else runRest = 0;
    worstRest = Math.max(worstRest, runRest);
    if ((runStick > 0.03 || runRest > 0.25) && ex.length < 4) ex.push({mag, nf, r, n, runStick: +runStick.toFixed(2), runRest: +runRest.toFixed(2), state: p.state, face: p.face, sx});
  }
}
console.log(`${cases} runs; longest face != stick while pushed: ${worstStick.toFixed(3)} s (limit 0.03: one frame); longest face != nearest foe at rest: ${worstRest.toFixed(2)} s (limit 0.25)`);
if (worstStick > 0.03 || worstRest > 0.25) { console.log('FAIL', JSON.stringify(ex)); process.exit(1); }
console.log('ok   facing rule');
