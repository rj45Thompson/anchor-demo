// The villain is Silas Starch and his house is Starch Tower (renamed 12-31): the old name may not come back in anything a player reads. The ids, the file name of his model and the saves stay.
import fs from 'node:fs'; import * as C from './core.js';
let bad = 0; const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
for (const f of ['core.js', 'barks.js', 'main.js', 'view.js', 'index.html', 'firsthelp.js', 'goods.js']) { const hit = fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/models\/stark\.glb/g, '').match(/.{0,30}\bstark\b.{0,20}/i); check(!hit, `${f}: no old name${hit ? ' (' + hit[0] + ')' : ''}`); }
check(C.KINDS.starch.name === 'Silas Starch' && C.AREAS.tower.name === 'Starch Tower' && fs.existsSync(new URL('models/stark.glb', import.meta.url)), 'the names, and the model where it was');
{ const g = C.newGame(); C.loadData(g, {v: 1, area: 'tower', x: null, money: 12, score: 5, beaten: ['bigcoo', 'crumb', 'auditor'], progress: {tower: 4}, players: [{kind: 'mags', stats: {}, moves: []}]}); check(g.area === 'tower' && g.progress.tower === 4 && g.money === 12, 'a save from before stands in the tower'); }
process.exit(bad ? 1 : 0);
