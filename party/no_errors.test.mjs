// All 22 rounds played to the end by bots in the shipped page (node): no page error, and every sound option that reached the sound player is finite (Coin Rain once threw ~50 NaN AudioParam errors a round).
import { boot } from './test_harness.mjs'; import { GAMES } from './main_games.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const mod of GAMES) { globalThis.__cues = []; globalThis.__cueOpts = []; const w = await boot({ query: `?game=${mod.id}&cpu=1&oven=1`, fps: 30 }); const done = await w.until(() => w.P.mode === 'res' || w.P.mode === 'champ', 150);
  const nonFinite = (globalThis.__cueOpts || []).filter((o) => o && Object.values(o).some((x) => typeof x === 'number' && !isFinite(x))).length;
  ok(done && w.err.length === 0 && nonFinite === 0, `${mod.id.padEnd(9)} played to the results: ${w.err.length} page errors${w.err[0] ? ' (' + String(w.err[0]).slice(0, 60) + ')' : ''}, ${(globalThis.__cues || []).length} cues, ${nonFinite} with a non-finite option`); }
console.log(bad ? 'NO ERRORS TEST FAILED' : 'NO ERRORS TEST PASSED'); process.exit(bad ? 1 : 0);
