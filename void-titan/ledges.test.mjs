// side-ledges-same: no two stages share a platform look. Every boss stage has its own entry (the Knight's stone bridges are built in view.js).
import assert from 'node:assert/strict';
import {LEDGES,underLedge,ledgeFade} from './ledges.js';
import {PLATS} from './sim.js';

const ids=Object.keys(PLATS).filter(id=>id!=='knight');
for(const id of ids)assert.ok(LEDGES[id],`${id} has platforms but no ledge look of its own`);
for(const key of ['shape','tex'])assert.equal(new Set(ids.map(id=>LEDGES[id][key])).size,ids.length,`two stages share a ledge ${key}`);
assert.equal(new Set(ids.map(id=>LEDGES[id].body[0])).size,ids.length,'two stages share a ledge colour');
// mob-under-ledge: a minion under a ledge counts like a hero; one on top or still falling from above does not
{const p={x0:2,x1:5,y:2.4},mob=(x,y)=>({h:[{x:-6,y:0}],mb:[[1,'shield',x,y]]});
 assert.equal(underLedge(p,mob(3.5,0)),true,'a shield-bearer under the ledge');
 assert.equal(underLedge(p,mob(3.5,2.4)),false,'a minion standing on the ledge');
 assert.equal(underLedge(p,mob(3.5,8)),false,'a minion falling in from above');
 assert.equal(underLedge(p,mob(-1,0)),false,'a minion away from the ledge');
 assert.equal(underLedge(p,{h:[{x:3,y:0}]}),true,'a hero under the ledge, as before');
 assert.equal(underLedge(p,{h:[{x:3,y:2.4}]}),false,'a hero on the ledge')}
// vharaxis-ledge-blend: on the warm titan's stage the ledge is cool stone, and its top is clearly lighter than its rock
{const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),L=LEDGES.vharaxis,[cr,,cb]=rgb(L.cap[0]),[br,,bb]=rgb(L.body[0]),sum=h=>rgb(h).reduce((a,b)=>a+b);
 assert.ok(cb>cr&&bb>br,'the Vharaxis ledge is warm again and reads as part of the boss');
 assert.ok(sum(L.cap[0])>2*sum(L.body[0]),'the Vharaxis ledge top does not stand out from its rock')}
console.log('ledges: ALL PASS',ids.length,'stages');

// ledge-washes-over-own-hero
{const p={x0:2,x1:5,y:2.2},S=h=>({h});
 assert.deepEqual(ledgeFade(p,S([{id:1,x:3,y:0}]),[1],false),[.05,.28],'your hero behind the slab: nearly clear');
 assert.deepEqual(ledgeFade(p,S([{id:2,x:3,y:0}]),[1],false),[.22,1],'an ally behind the slab: as before');
 assert.deepEqual(ledgeFade(p,S([{id:1,x:3,y:2.4}]),[1],false),[1,1],'your hero on the slab: solid');
 assert.deepEqual(ledgeFade(p,S([{id:1,x:-4,y:0}]),[1],false),[1,1],'your hero out from behind: solid');
 assert.deepEqual(ledgeFade(p,S([{id:1,x:-4,y:0}]),[1],true),[.35,1],'across the boss face: as before');}