// Gem Brawl: how a simulated child (one input per 0.35 s, up to two moves queued, with and without a third of the moves wrong) fares against each rival skill, 1-on-1, 100 seeded games.
// node puzzle/fight/skill.check.mjs [games]   Prints one line per skill; exit 1 if skill 1 is not beatable 60-70+ of 100 or a higher skill got easier than the one below it.
import { createRequire } from 'module'; const rq = createRequire(import.meta.url);
const F = rq('./core.js'); const N = +process.argv[2] || 100;
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, KEYS = ['left', 'right', 'rot', 'down', 'hard'];
function fightKey(p) { if (!p.alive || p.phase !== 'fall' || !p.piece) return null; const pl = F.aiPlan(p); if (!pl) return null; if (p.piece.rot !== pl.rot) return 'rot'; if (p.piece.x < pl.x) return 'right'; if (p.piece.x > pl.x) return 'left'; return 'down'; }
function win(level, wrongP) { let w = 0; for (let s = 1; s <= N; s++) { const R = lcg(s * 31 + 7), g = F.newGame(2, s);
  for (let i = 0; i < 60 * 60 * 10 && !g.over; i++) { const h = g.players[0];
    if (i % 21 === 0 && h.alive) { for (let q = 0; q < 2; q++) { let k = fightKey(h); if (k && R() < wrongP) k = KEYS[Math.floor(R() * KEYS.length)]; if (!k && R() < wrongP) k = KEYS[Math.floor(R() * KEYS.length)]; if (k) F.input(h, k); } }
    const k = F.aiAct(g.players[1], level); if (k) F.input(g.players[1], k); F.step(g); }
  if (g.over && g.winner === 0) w++; } return w; }
const out = {}; for (const level of [1, 2, 3, 4, 5]) { out[level] = [win(level, 0), win(level, 1 / 3)]; console.log(`skill ${level}: child wins ${out[level][0]}/${N} with no mistakes, ${out[level][1]}/${N} with a third wrong`); }
let bad = 0; if (out[1][0] < 0.6 * N || out[1][0] > 0.8 * N) { bad++; console.log('FAIL skill 1 should be beaten 60-80 of 100 by this child'); }
if (out[2][0] < 0.35 * N || out[2][0] > 0.55 * N) { bad++; console.log('FAIL skill 2 should be beaten about 45 of 100'); }
if (out[3][0] < 0.15 * N || out[3][0] > 0.35 * N) { bad++; console.log('FAIL skill 3 should be beaten about 25 of 100'); }
for (let l = 2; l <= 5; l++) if (out[l][0] > out[l - 1][0] + 0.05 * N) { bad++; console.log('FAIL skill ' + l + ' is easier than skill ' + (l - 1)); }
process.exit(bad ? 1 : 0);
