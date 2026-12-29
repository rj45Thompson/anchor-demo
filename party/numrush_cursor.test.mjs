// Number Rush: the cursor frame is drawn on its tile (tiles are 2.0 apart; the frame used 1.5, half a tile off at the left and right columns).
import { readFileSync } from 'node:fs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const src = readFileSync(new URL('./games/numberrush.js', import.meta.url), 'utf8'); ok(/cx = \(k % 3 - 1\) \* 2\.0, cy = \(1 - Math\.floor\(k \/ 3\)\) \* 1\.0; v\.cur/.test(src) && !/cx = \(k % 3 - 1\) \* 1\.5/.test(src), 'Number Rush: the cursor frame uses the tile spacing (2.0)');
console.log(bad ? 'NUMRUSH CURSOR TEST FAILED' : 'NUMRUSH CURSOR TEST PASSED'); process.exit(bad ? 1 : 0);
