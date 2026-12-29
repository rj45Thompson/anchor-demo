// Tapping through TIME! must not skip the result screen: a press made before it came does not close it (old code: gone after 1.5 s).
import { boot } from './test_harness.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const w = await boot({ query: '?game=sprint&cpu=1', fps: 60 }); w.pad(0);
let tPod = 0, tGone = 0, mode = '';
for (let f = 0; f < 60 * 80; f++) { if (w.P && w.P.mode === 'play' || w.P && (w.P.mode === 'over')) { if (f % 6 === 0) { w.key('Space', true); } else if (f % 6 === 3) w.key('Space', false); } await w.frame(); const m = w.P && w.P.mode; if (m === 'res' && !tPod) tPod = w.t; if (tPod && m !== 'res') { tGone = w.t; break; } if (tPod && w.t - tPod > 3000) break; }
ok(tPod > 0, 'the result screen came'); ok(!tGone, `result screen stayed (nobody pressed after it came; old code left it after exactly 1.5 s on a press made before it (${tGone ? tGone - tPod : '>3000'} ms)`);
console.log(bad ? 'RESULTS TAP TEST FAILED' : 'RESULTS TAP TEST PASSED'); process.exit(bad ? 1 : 0);
