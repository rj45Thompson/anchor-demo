// side-ledges-same: no two stages share a platform look. Every boss stage has its own entry (the Knight's stone bridges are built in view.js).
import assert from 'node:assert/strict';
import {LEDGES} from './ledges.js';
import {PLATS} from './sim.js';

const ids=Object.keys(PLATS).filter(id=>id!=='knight');
for(const id of ids)assert.ok(LEDGES[id],`${id} has platforms but no ledge look of its own`);
for(const key of ['shape','tex'])assert.equal(new Set(ids.map(id=>LEDGES[id][key])).size,ids.length,`two stages share a ledge ${key}`);
assert.equal(new Set(ids.map(id=>LEDGES[id].body[0])).size,ids.length,'two stages share a ledge colour');
console.log('ledges: ALL PASS',ids.length,'stages');
