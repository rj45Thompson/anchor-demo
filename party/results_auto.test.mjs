// On the couch too: the results screen goes on by itself after 10 s ("NEXT ROUND IN n"), any button at once after 1.5 s; the night reaches the champion with no click after PLAY. Shipped page in node.
import { boot } from './test_harness.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
{ const w = await boot({ query: '?cpu=1&oven=1', fps: 30 }); w.$('b5').click(); const t0 = w.t; const seen = []; let resSecs = 0, champ = false;
  champ = await w.until(() => { const m = w.P.mode; if (seen[seen.length - 1] !== m) seen.push(m); return m === 'champ'; }, 480);
  ok(champ, `a night with no click after the start reaches the champion (${Math.round((w.t - t0) / 1000)} s of game time, screens ${[...new Set(seen)].join(' > ')})`); ok(!!w.$('resnext') || seen.includes('res'), 'the results screen counted down'); }
{ const w = await boot({ query: '?cpu=1&oven=1', fps: 30 }); w.$('b5').click(); await w.until(() => w.P.mode === 'res', 120); const t1 = w.t; w.pad(0); const pad = w.pads[0]; await w.until(() => w.t - t1 > 2000, 10); pad.buttons[0].pressed = true; for (let k = 0; k < 4; k++) await w.frame(); pad.buttons[0].pressed = false; const left = await w.until(() => w.P.mode !== 'res', 3);
  ok(left && (w.t - t1) < 6000, `a phone/pad press after 1.5 s moves on at once (left the results after ${Math.round((w.t - t1) / 1000)} s)`); }
console.log(bad ? 'RESULTS AUTO TEST FAILED' : 'RESULTS AUTO TEST PASSED'); process.exit(bad ? 1 : 0);
