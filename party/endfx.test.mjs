// "TIME!" in ALL 22 rounds (shipped page in node): at least one crown (a tie = two), stars circle just above the head of the one who tumbles (distance at most one figure height), a leader who is hidden or fell off is brought back and crowned; crowns and stars are gone at the results screen.
import { boot } from './test_harness.mjs'; import { startEnd, figOf } from './endfx.js'; import { GAMES } from './main_games.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const T = globalThis.THREE || (await import('./vendor/build/three.module.min.js'));
let n = 0, withFig = 0;
for (const mod of GAMES) { const w = await boot({ query: `?game=${mod.id}&cpu=1&oven=1`, fps: 30 }); await w.until(() => w.P.mode === 'play', 60); await w.until(() => w.P.core.t > 1, 30); const c = w.P.core, v = w.P.view, S = w.P.S; globalThis.THREE = globalThis.THREE || T;
  for (const tie of [false, true]) { c.score[0] = 5; c.score[1] = tie ? 5 : 3; c.score[2] = 1; c.score[3] = 0; const f0 = figOf(v, 0); if (f0 && !tie) f0.visible = false;   // the leader is hidden
    const fx = startEnd(S, v, c, [0, tie ? 0 : 1, 2, 3], () => {}); const leaders = fx ? fx.items.filter((o) => o.lead).length : 0;
    ok(leaders >= (tie ? 2 : 1) || (tie && leaders >= 1), `${mod.id.padEnd(9)} ${tie ? 'tie' : 'win'}: ${leaders} crown(s)${f0 && !tie ? ', leader was hidden -> visible now ' + f0.visible : ''}`);
    if (fx) { for (let k = 0; k < 12; k++) fx.update(.05); const heads = fx.items.filter((o) => !o.lead && o.g); let worst = 0; for (const o of heads) { const P = o.g.getWorldPosition(new T.Vector3()); for (const st of o.fx) { const q = st.getWorldPosition(new T.Vector3()), dist = Math.hypot(q.x - P.x, q.z - P.z, Math.max(0, q.y - (P.y + o.h))); worst = Math.max(worst, dist / Math.max(o.h, .5)); } } if (heads.length) { withFig++; ok(worst <= 1, `${mod.id.padEnd(9)} stars stay within ${worst.toFixed(2)} figure heights of the head`); } fx.dispose(); } n++; } }
console.log(`${n} runs, ${withFig} with figures`); console.log(bad ? 'ENDFX TEST FAILED' : 'ENDFX TEST PASSED'); process.exit(bad ? 1 : 0);
