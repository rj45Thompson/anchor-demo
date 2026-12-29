// The "stuck backwards" bug, with real three.js: Actor.getUp() writes root.quaternion (a pure turn); three reads that as Euler x=180,z=180 beyond 90 degrees; view.js then wrote only rotation.y, so the drawn body faced the wrong way.   node brawler/tests/getupyaw.test.mjs
import {createRequire} from 'module'; const require = createRequire(import.meta.url); globalThis.window = globalThis; const T = require('../../three.min.js');
let bad = 0, n = 0; const wrongOld = [], wrongNew = [];
const fwd = (r) => new T.Vector3(0, 0, 1).applyQuaternion(r.quaternion);
for (let deg = 0; deg < 360; deg += 10) {
  const yawIn = deg * Math.PI / 180, mk = () => { const r = new T.Object3D(); r.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), yawIn); return r; };   // what getUp leaves
  const want = new T.Vector3(Math.sin(yawIn), 0, Math.cos(yawIn));
  // the old frame: only rotation.y written, to the yaw the game wants (the get-up angle)
  const o = mk(); o.rotation.y = Math.atan2(fwd(o).x, fwd(o).z); if (fwd(o).distanceTo(want) > 1e-6) wrongOld.push(deg);
  // the new frame: the whole rotation, and p.yaw handed the real angle
  const q = mk(), yaw = Math.atan2(fwd(q).x, fwd(q).z); q.rotation.set(0, yaw, 0); if (fwd(q).distanceTo(want) > 1e-6) wrongNew.push(deg); n++;
}
console.log('old write: wrong at ' + wrongOld.length + ' of ' + n + ' angles (' + wrongOld.slice(0, 6).join(',') + '...); new write: wrong at ' + wrongNew.length);
if (!wrongOld.length) { bad++; console.log('FAIL the test does not reproduce the old fault'); }
if (wrongNew.length) { bad++; console.log('FAIL the new write still faces the wrong way'); }
process.exit(bad ? 1 : 0);
