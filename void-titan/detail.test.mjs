// detail: the pick is honoured, a new phone starts low, and every low model exists beside its full one
import {pickDetail, detailUrl} from './detail.js';
import {readdirSync, statSync} from 'node:fs';
let bad = 0;
const ok = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } };
ok(pickDetail(null, true) === 'low' && pickDetail(null, false) === 'high', 'a new phone starts low, a computer high');
ok(pickDetail('high', true) === 'high' && pickDetail('low', false) === 'low', 'the player pick wins');
ok(detailUrl('low', 'bosses/knight.glb') === 'low/bosses/knight.glb' && detailUrl('high', 'bosses/knight.glb') === 'bosses/knight.glb', 'low reads from low/');
for (const dir of ['heroes', 'bosses', 'minions']) for (const f of readdirSync(new URL(dir + '/', import.meta.url)).filter(f => f.endsWith('.glb'))) {
  let s = null; try { s = statSync(new URL('low/' + dir + '/' + f, import.meta.url)).size; } catch (_) { s = 0; }
  ok(s > 0 && s < statSync(new URL(dir + '/' + f, import.meta.url)).size, 'low/' + dir + '/' + f + ' exists and is smaller');
}
console.log(bad ? 'FAIL detail' : 'PASS detail: low and high picks, and a light copy of every model'); process.exit(bad ? 1 : 0);
