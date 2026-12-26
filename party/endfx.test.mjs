// "TIME!": the leader (a tie = both) gets a crown, the others stars; nothing breaks; the scene is not DOM. Shipped page in node (test_harness.mjs).
import { boot } from './test_harness.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const g of ['balance', 'boulder', 'potato', 'hurdle', 'redlight', 'sprint']) for (const tie of [false, true]) {
  const w = await boot({ query: `?game=${g}&cpu=1&oven=1`, fps: 30 }); await w.until(() => w.P.mode === 'play', 40); await w.until(() => w.P.core.t > 1, 20); const c = w.P.core; c.score[0] = 5; c.score[1] = tie ? 5 : 3; c.score[2] = 1; c.score[3] = 0; c.done = true;
  await w.until(() => w.P.mode === 'over', 5); for (let k = 0; k < 14; k++) await w.frame();
  const kids = []; const walk = (o) => { kids.push(o); (o.children || []).forEach(walk); }; walk(w.P.S.root); const crowns = kids.filter((o) => o.userData && o.userData.crown).length, stars = kids.filter((o) => o.userData && o.userData.star).length;
  ok(crowns === (tie ? 2 : 1) && stars === (tie ? 6 : 9) && w.err.length === 0, `${g.padEnd(8)} ${tie ? 'tie ' : 'win '} crowns ${crowns} (want ${tie ? 2 : 1}), stars ${stars} (want ${tie ? 6 : 9}), errors ${w.err.length}`);
  await w.until(() => w.P.mode === 'res', 5); const left = (function () { const k2 = []; const wk = (o) => { k2.push(o); (o.children || []).forEach(wk); }; wk(w.P.S.root); return k2.filter((o) => o.userData && (o.userData.crown || o.userData.star)).length; })(); ok(left === 0, `${g} ${tie ? 'tie ' : 'win '} crowns and stars are gone at the results screen (${left} left)`); }
console.log(bad ? 'ENDFX TEST FAILED' : 'ENDFX TEST PASSED'); process.exit(bad ? 1 : 0);
