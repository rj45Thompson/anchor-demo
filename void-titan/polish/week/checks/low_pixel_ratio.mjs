// every place view.js sets the screen's starting sharpness honours the Low setting
import {readFileSync} from 'node:fs';
const s = readFileSync(new URL('../../../view.js', import.meta.url), 'utf8');
const sets = [...s.matchAll(/renderer\.setPixelRatio\(Math\.min\(devicePixelRatio,([^)]*)\)\)/g)].map((m) => m[1]);
const bad = sets.filter((x) => !x.startsWith("DETAIL==='low'?1:"));
console.log((sets.length && !bad.length ? 'ok   ' : 'FAIL ') + `${bad.length} of ${sets.length} ignore Low`); process.exit(sets.length && !bad.length ? 0 : 1);
