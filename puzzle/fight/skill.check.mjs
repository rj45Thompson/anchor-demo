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
function chains(level) { let c2 = 0, c3 = 0, mins = 0; for (let s = 1; s <= 80; s++) { const R = lcg(s * 31 + 7), g = F.newGame(2, s); let i = 0; for (; i < 60 * 60 * 10 && !g.over; i++) { const h = g.players[0];
    if (i % 21 === 0 && h.alive) { for (let q = 0; q < 2; q++) { const k = fightKey(h); if (k) F.input(h, k); } } const k = F.aiAct(g.players[1], level); if (k) F.input(g.players[1], k); F.step(g);
    for (const e of g.players[1].events) if (e.type === 'clear') { if (e.chain === 2) c2++; if (e.chain >= 3) c3++; } } mins += i / 3600; } return [c2 / mins, c3 / mins]; }
const ch = [0, 1, 2, 3, 4, 5].map((l) => l ? chains(l) : null); for (let l = 1; l <= 5; l++) console.log(`skill ${l}: rival makes ${ch[l][0].toFixed(2)} x2 and ${ch[l][1].toFixed(2)} x3+ chains a minute`);
let bad = 0; if (ch[1][0] > 0.1 || ch[1][1] > 0.02) { bad++; console.log('FAIL skill 1 should make no chains'); } if (ch[3][0] < 0.25) { bad++; console.log('FAIL skill 3 should make a x2 chain every few minutes at least'); } if (ch[5][1] < 0.08) { bad++; console.log('FAIL skill 5 should now and then make x3'); } if (out[1][0] < 0.65 * N || out[1][0] > 0.9 * N) { bad++; console.log('FAIL skill 1 should be beaten 65-90 of 100 by this child'); }
if (out[2][0] < 0.45 * N || out[2][0] > 0.7 * N) { bad++; console.log('FAIL skill 2 should be beaten 45-70 of 100'); }
if (out[3][0] < 0.35 * N || out[3][0] > 0.6 * N) { bad++; console.log('FAIL skill 3 should be beaten 35-60 of 100'); }
if (out[5][0] < 0.1 * N || out[5][0] > 0.3 * N) { bad++; console.log('FAIL skill 5 should be beaten 10-30 of 100'); }
for (let l = 2; l <= 5; l++) if (out[l][0] > out[l - 1][0] + 0.05 * N) { bad++; console.log('FAIL skill ' + l + ' is easier than skill ' + (l - 1)); }
// the rival's plan is worked out over several ticks, not in one long frame
{ const g = F.newGame(2, 3), p = g.players[1]; let calls = 0; while (calls < 40) { calls++; const before = p._plFor; F.aiAct(p, 5); if (p._plFor === p.piece.a && before !== p.piece.a) break; F.step(g); }
  if (calls < 3) { console.log('FAIL the rival planned a whole piece in', calls, 'tick(s); it should take several'); bad++; } console.log('ok the rival plan took', calls, 'ticks'); }
process.exit(bad ? 1 : 0);
