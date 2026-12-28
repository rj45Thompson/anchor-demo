// The first match against KIT is gentle: 300 simulated first matches with a clumsy player and with one who does nothing for 20 s: no loss under 60 s
// (the old rules lose some); a normal beginner still wins most. node puzzle/panel/gentle.test.mjs
import { createRequire } from 'module'; const C = createRequire(import.meta.url)('./core.js'); const K = C.LADDER[0];
function play(seed, gentle, who) { const G = C.newGame(2, seed, { rise: K.rise, rr: K.rr, lvEvery: K.lvEvery, rows: K.rows, rain: K.rain, mirror: true, gentle }); let t = 0;
  while (!G.over && t++ < 60 * 60 * 6) { for (let k = 0; k < 2; k++) { const p = G.players[k]; let lv = k === 0 ? (who === 'clumsy' ? 0.3 : who === 'idle' ? (t < 1200 ? -1 : 1) : 2) : K.lv; if (lv < 0) continue; const a = C.aiAct(p, lv); if (a) C.input(p, a); } C.step(G); }
  return { lostEarly: G.winner !== 0 && t < 3600, won: G.winner === 0, t }; }
let bad = 0; const N = 300;
for (const [who, name] of [['clumsy', 'a clumsy player'], ['idle', 'one who does nothing for 20 s'], ['beginner', 'a normal beginner (skill 2)']]) {
  for (const gentle of [false, true]) { let early = 0, won = 0; for (let s = 1; s <= N; s++) { const r = play(s, gentle, who); if (r.lostEarly) early++; if (r.won) won++; }
    console.log((gentle ? 'gentle ' : 'old    ') + name + ': lost under 60 s ' + early + '/' + N + ', won ' + Math.round(100 * won / N) + ' %');
    if (gentle && who !== 'beginner' && early > 0) bad++; if (gentle && who === 'beginner' && (won / N < .7 || early > 0)) bad++; } }
console.log(bad ? 'FAIL ' + bad : 'ok   gentle first match'); process.exitCode = bad ? 1 : 0;
