// B140/B141/B144 source checks (the pictures are the browser proofs): Party menu fruits stay visible with the QR card; Air Hockey's banner is one line and the FREEZE name shrinks to fit; Fruit Sumo paints its sand colour before anything loads.
import fs from 'node:fs';
const rd = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
ok(!/g\.visible = !on/.test(rd('party/main.js')), 'B140: the menu fruits are not hidden while the QR card is open');
const ah = rd('air-hockey/index.html'), am = rd('air-hockey/main.js'); ok(/#goalbn\{[^}]*width:max-content;white-space:nowrap/.test(ah), 'B141: the goal banner is one line (max-content, nowrap)'); ok(/ie\.scrollWidth > b\.clientWidth/.test(am), 'B141: the FREEZE name shrinks until it fits its button');
const sm = rd('kitgames/sumo3d/index.html'); ok(sm.indexOf('html,body{background:#e8c47f}') > 0 && sm.indexOf('html,body{background:#e8c47f}') < sm.indexOf('<script'), 'B144: the sand colour is set before the first script');
console.log(bad ? 'BUGS1229 FAILED' : 'BUGS1229 PASSED'); process.exit(bad ? 1 : 0);
