// How strong are the CPUs? One person-like player (seat 0: reacts late, one direction at a time like the touch stick) against three CPUs, all maps.
// node winrate.mjs [games] [easy|normal]    BOMBER_DIR=<older copy> gives the before. Compare: the person's share of wins may not drop by more than 3 points.
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const DIR = process.env.BOMBER_DIR || path.join(import.meta.dirname, '..'), { makeGame, step, botInput, DT, MAPS, rng } = await import(pathToFileURL(path.join(DIR, 'core.js')).href);
const N = +process.argv[2] || 700, easy = process.argv[3] === 'easy', LATE = +(process.env.LATE ?? 0); let won = 0, draws = 0, secs = 0, own = 0;
for (let s = 1; s <= N; s++) {
  const g = makeGame(s * 7919 + 5, 4, { map: s % MAPS.length }), r = rng(s * 31 + 7), m = [0, 1, 2, 3].map((i) => ({ cool: r(), hunt: r() < 0.5 ? 1 : 0, easy: easy && i > 0 })), late = [];
  while (g.winner === null && g.t < 240) { const inp = {};
    for (const p of g.players) { m[p.id].cool -= DT; const i = botInput(g, p, m[p.id]); if (p.id) { inp[p.id] = i; continue; }
      if ((i.l || i.r) && (i.u || i.d)) { if (p.dir < 2) i.u = i.d = 0; else i.l = i.r = 0; } late.push(i); inp[0] = late.length > LATE ? late.shift() : {}; }
    step(g, inp); for (const e of g.events) if (e.e === 'die' && e.by === e.id && e.id) own++; }
  if (g.winner === 0) won++; else if (g.winner < 0 || g.winner === null) draws++; secs += g.t; }
console.log(`${easy ? 'easy' : 'normal'} CPUs, ${N} rounds: the person wins ${(100 * won / N).toFixed(1)}%, draws ${(100 * draws / N).toFixed(1)}%, round ${(secs / N).toFixed(1)} s, CPUs blown up by their own bomb ${(own / N).toFixed(2)} a round`);
