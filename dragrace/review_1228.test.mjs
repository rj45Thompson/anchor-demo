// 12-28 core review of Drag Race (reviews-1228/dragrace.md): the faults the page's own code can show in node. One block per review number.
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../dragcars/app.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
let bad = 0; const check = (n, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + n); if (!ok) bad++; };
const between = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a.slice(0, 40)); return app.slice(i, j); };

// ---- 1: RACE AGAIN tapped twice: one load at a time, the newest request runs after it, a failed load leaves nothing behind
{ const src = between('let dragBusy = false', 'function garageHTML');
  const make = () => { const log = [], gates = []; const stubs = { hideLoadFail() { log.push('hide'); }, showLoadFail(e) { log.push('fail:' + e.message); }, console: { error() {} },
      startDragRun: (entry, o) => new Promise((ok, no) => { log.push('run:' + entry.name + (o.n || '')); gates.push({ ok, no }); }) };
    const f = new Function(...Object.keys(stubs), src + '\nreturn { startDrag, state: () => ({ dragBusy, dragNext, dragAdded }) };')(...Object.values(stubs)); return { ...f, log, gates }; };
  const t = make(); const p1 = t.startDrag({ name: 'a' }, { n: 1 }); t.startDrag({ name: 'a' }, { n: 2 }); t.startDrag({ name: 'a' }, { n: 3 });
  check('1: three taps while a race loads start ONE load (' + t.log.join(' ') + ')', t.log.filter((x) => x.startsWith('run:')).length === 1 && t.state().dragBusy);
  t.gates[0].ok(); await new Promise((r) => setTimeout(r, 0));
  check('1: when it is done the newest request runs, once, the middle one is dropped (' + t.log.join(' ') + ')', t.log.filter((x) => x.startsWith('run:')).join() === 'run:a1,run:a3' && t.state().dragBusy);
  t.gates[1].ok(); await p1; await new Promise((r) => setTimeout(r, 0));
  check('1: after the last one the loader is free again', !t.state().dragBusy && t.state().dragNext === null);
  const t2 = make(); const q = t2.startDrag({ name: 'b' }, {}); t2.gates[0].no(new Error('rival file'));
  await q; check('1: a load that fails frees the loader and says so (' + t2.log.join(' ') + ')', !t2.state().dragBusy && t2.log.includes('fail:rival file')); }
check('1: every car group a load adds is remembered and taken out at the next load', /trackView\.scene\.add\(car\.group\); dragAdded\.push\(car\.group\)/.test(app) && /trackView\.scene\.add\(body\.group\); dragAdded\.push\(body\.group\)/.test(app) && /for \(const g of dragAdded\) dropFromScene\(g\); dragAdded = \[\]/.test(app));
// ---- 5: Back or Esc within 1.2 s of a buy: START, GAS and SHIFT stay hidden (body.partcam is only taken off by partCamTick, which a new race never runs)
{ const run = between('async function startDragRun', 'const garaged ='), after = app.slice(app.indexOf('async function startDragRun')), at = after.indexOf("document.body.classList.remove('partcam')"), show = after.indexOf("mode = 'show'");
  check("5: startDragRun takes body.partcam off before the new race is shown", at > 0 && show > at && show - at < 400);
  check('5: partCamTick is the only other place that sets or clears it, and it needs r.partCam', (app.match(/classList\.(toggle|remove|add)\('partcam'/g) || []).length === 2 && /function partCamTick\(r, cam, dt\) \{\n  const p = r\.partCam/.test(app)); }
// ---- 7: an upgraded car, a free TRY IT run or an AUTO SHIFT run must not get onto the shared board (the garage says it stays off)
{ const qb = between('function quarterBoard', '\n}\n'), i = qb.indexOf("msg('AUTO: no leaderboard"), j = qb.indexOf('if (!stockRun)'), k = qb.indexOf('qualifies(rows');
  check('7: the board refuses a non-stock run before it asks whether it qualifies, after the AUTO line (' + [i, j, k].join('<') + ')', i > 0 && j > i && k > j);
  check('7: stockRun is false for r.garage.stock === false and for r.autoShift', /const stockRun = !\(r\.garage && !r\.garage\.stock\) && !r\.autoShift;/.test(qb));
  check('7: the house row of an upgraded car is not shown for it', /ranked\(rows, stockRun \? house : null, true\)/.test(qb));
  const G = await import('./garage.js'); check('7: garage.js marks a car with parts as not stock and an empty set as stock (what r.garage.stock is made of)', G.isStock(G.emptyUpg()) === true && G.isStock({ ...G.emptyUpg(), tyres: 1 }) === false); }
// ---- 2: the garage's numbers are the QUICK SHIFT house run's (the gearbox the page starts everybody on), from the same simulation that runs the race
{ const G = await import('./garage.js'), { GAIN, gainOf } = await import('./garage_gain.js'), { et } = await import('./garage_balance.mjs');
  const gb = fs.readFileSync(new URL('./garage_balance.mjs', import.meta.url), 'utf8');
  check('2: et() runs the house run with no clutch options, as app.js does unless the clutch gearbox is on', /export function et\(key, upg, houseOpts = undefined\)/.test(gb) && /Drag\.houseRun\(Chaos, settle\(Chaos\.makeVehicle\(carJson, opts\)\), strip, null, houseOpts\)/.test(gb) && !/road: 'dry' \}\)\.slip/.test(gb) && /const houseOpts = DRAGBOX\.clutch \? \{ road: /.test(app));
  for (const c of G.CARS) { const s = et(c.key, G.emptyUpg());
    check('2: ' + c.short + ' card says ' + c.et.toFixed(2) + ' s / 0-100 ' + c.z100.toFixed(2) + ' s, the sim runs ' + s.quarter_s.toFixed(2) + ' s / ' + s.kmh100_standing_s.toFixed(2) + ' s', Math.abs(s.quarter_s - c.et) < 0.011 && Math.abs(s.kmh100_standing_s - c.z100) < 0.011 && Math.abs(GAIN[c.key].stock.q - s.quarter_s) < 0.006); }
  const lvl = (car, k, n) => (n ? -GAIN[car][k][n - 1][1] : 0);
  for (const car of ['tripo_muscle', 'tripo_hotrod']) for (const k of ['tyres', 'weight', 'engine']) { const top = G.UPGRADES[k].prices.length, s = et(car, { ...G.emptyUpg(), [k]: top });
    check('2: ' + car.slice(6) + ' ' + k + ' ' + top + ' is worth ' + lvl(car, k, top).toFixed(2) + ' s in the table, the sim says ' + (GAIN[car].stock.q - s.quarter_s).toFixed(2), Math.abs(lvl(car, k, top) - (GAIN[car].stock.q - s.quarter_s)) < 0.006); }
  check('2: the Hot Rod is the quicker car stock (' + GAIN.tripo_hotrod.stock.q + ' s against ' + GAIN.tripo_muscle.stock.q + ' s) and costs more', GAIN.tripo_hotrod.stock.q < GAIN.tripo_muscle.stock.q && G.CARS.find((c) => c.key === 'tripo_hotrod').price > G.CARS.find((c) => c.key === 'tripo_muscle').price);
  // the price follows the speed: what the Muscle would have to spend on parts to match the Hot Rod's stock time (cheapest set of levels, the table's own numbers, added) is about the Hot Rod's price
  const need = GAIN.tripo_muscle.stock.q - GAIN.tripo_hotrod.stock.q, price = (k, n) => G.UPGRADES[k].prices.slice(0, n).reduce((a, b) => a + b, 0); let min = Infinity;
  for (let t = 0; t <= 3; t++) for (let w = 0; w <= 3; w++) for (let e = 0; e <= 3; e++) for (let u = 0; u <= (e ? 2 : 0); u++) { const g = lvl('tripo_muscle', 'tyres', t) + lvl('tripo_muscle', 'weight', w) + lvl('tripo_muscle', 'engine', e) + lvl('tripo_muscle', 'turbo', u); if (g >= need) min = Math.min(min, price('tyres', t) + price('weight', w) + price('engine', e) + price('turbo', u)); }
  const hp = G.CARS.find((c) => c.key === 'tripo_hotrod').price;
  check('2: the Hot Rod\'s price $' + hp + ' is about what the Muscle needs in parts to match it ($' + min + ' for ' + need.toFixed(2) + ' s)', hp >= min * 0.9 && hp <= min * 1.3);
  // fairRival promises the figure the garage showed: tyres 1 on the Hot Rod is worth what the sim says, not 0.43 s
  check('2: Hot Rod tyres 1 is ' + (-gainOf('tripo_hotrod', 'tyres', 1)[1]).toFixed(2) + ' s (it was written as 0.43 s)', Math.abs(gainOf('tripo_hotrod', 'tyres', 1)[1] + 0.067) < 0.01); }
// ---- 6: the engine note hangs behind the menu and through the loading screen
{ const tick = between('function tickDrag', 'if (online || liveTest');
  check('6: a run covered by the menu or the garage silences the engine once, before it returns', tick.includes('coveredBy()) { touch.throttle = false; if (!hushed) { silence(audio); hushed = true; } return; }') && /return; \}[^\n]*\n\s*hushed = false;/.test(tick));
  const sd = app.slice(app.indexOf('async function startDragRun')), at = sd.indexOf('silence(audio); hushed = true;'), show = sd.indexOf("mode = 'show'");
  check('6: a new race load silences the last note at once (before mode is show)', at > 0 && at < show);
  check('6: silence is imported from audio.js', /import \{[^}]*\bsilence\b[^}]*\} from '\.\/audio\.js'/.test(app)); }
// ---- 8: from the second race on the loading number said 100% from start to end
{ const html = fs.readFileSync(new URL('../dragcars/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  check("8: LP.done() marks the page (html.lpdone) ...", /done: function \(\) \{[^}]*finished = true; render\(\); document\.documentElement\.classList\.add\('lpdone'\); \}/.test(html));
  check('8: ... and the number and the bar are hidden from then on', /html\.lpdone #lpct,html\.lpdone #bar\{visibility:hidden\}/.test(html));
  check('8: LP.set returns at once once finished (the reason the number stays at 100)', /function set\(k, f\) \{ if \(finished\) return;/.test(html)); }
// ---- 4: a new camera and a new post chain for every race (graphics memory grew with each race)
{ check('4: the race camera is made once for the visit', (app.match(/new THREE\.PerspectiveCamera\(60, innerWidth/g) || []).length === 1 && /race\.camera = dragCam \|\| \(dragCam = new THREE\.PerspectiveCamera\(60/.test(app));
  check('4: the post chain is made once and used with that camera', (app.match(/makePost\(renderer/g) || []).length === 1 && /race\.post = dragPost \|\| \(dragPost = makePost\(renderer, trackView\.scene, dragCam,/.test(app));
  check('4: every race resets what a race may have left on the shared camera (fov, aspect, the garage view offset)', /dragCam\.fov = 60; dragCam\.aspect = innerWidth \/ innerHeight; dragCam\.clearViewOffset\(\); dragCam\.updateProjectionMatrix\(\);/.test(app));
  check('4: the post chain is made from the strip scene, which the visit keeps (so a kept chain draws the same scene)', /makePost\(renderer, trackView\.scene, dragCam/.test(app) && (app.match(/trackView = /g) || []).length >= 1); }
// ---- sign: the finish board's lettering was on its two end faces, which nobody sees
{ const i = app.indexOf("dragBoard('FINISH"), seg = app.slice(i - 200, i + 900);
  check('sign: FINISH is painted on the board\'s two LONG faces (material slots 0 and 1: +x and -x), not on the +z/-z ends', /\[new THREE\.MeshBasicNodeMaterial\(\{ map: finTex \}\), new THREE\.MeshBasicNodeMaterial\(\{ map: finTex \}\), mat\(0x222, 0\.5\), mat\(0x222, 0\.5\), mat\(0x222, 0\.5\), mat\(0x222, 0\.5\)\]/.test(seg)
    && /BoxGeometry\(0\.5, 1\.6, W \+ 2\.4\)/.test(seg)); }
// ---- wheel blur discs and the spark cloud (skinWheelFx) were added to the scene root for every race and never taken out (found by the browser check: +4 meshes +1 Points per RACE AGAIN)
{ const fx = between('function skinWheelFx', 'const sp = Math.abs(v.forwardSpeedCmS)');
  check('fx: the four discs and the point cloud go into dragAdded, which the next load takes out', /root\.add\(m\); dragAdded\.push\(m\)/.test(fx) && /root\.add\(fx\.pts\); dragAdded\.push\(fx\.pts\)/.test(fx));
  check('fx: what dragAdded holds is detached; its geometry is disposed after the next race is in the scene, only if nothing in the scene still draws it', /function dropFromScene\(g\) \{\s+g\.removeFromParent\(\);/.test(app) && /function freeDropped\(\) \{ const live = new Set\(\); trackView\.scene\.traverse[^\n]*if \(!live\.has\(g\)\) g\.dispose\(\)/.test(app) && /mode = 'drag'; freeDropped\(\);/.test(app)); }
// ---- B150 (12-29): the heap grew 2.7 MB a minute over restarts: a race's meshes were kept by three's renderer (a render object each, held through the long-lived camera until the mesh's own material is disposed;
// the shadow pass's own record never lets go) so what looks the same race after race is reused, and what is a race's own gives its materials back
{ const k = between('async function skinModel', '// body pitch');
  check('B150: the car model is taken from the pool when one is parked, cloned only when none is', /poolTake\(pk\)/.test(k) && (k.match(/\.clone\(true\)/g) || []).length === 1);
  check('B150: a reused model is put back to rest (scale, position, rotation, userData) and its matrices updated before the fit measures it', /holder\.scale\.setScalar\(1\); turn\.position\.set\(0, 0, 0\); wrap\.rotation\.set\(0, 0, 0\); wrap\.userData = \{ poolKey: pk \}; wrap\.updateMatrixWorld\(true\);/.test(k));
  const d = between('const carPool = new Map()', 'async function startDrag(');
  check('B150: dropFromScene parks what is pooled (userData.poolKey) and disposes every other material of the group', /for \(const c of g\.children\.slice\(\)\) if \(c\.userData && c\.userData\.poolKey\) poolPark\(c\);/.test(d) && /if \(o\.material\) for \(const mt of \[\]\.concat\(o\.material\)\) mt\.dispose\(\);/.test(d));
  check('B150: the geometry of a parked piece is never queued for disposal (it is shared with the next race)', d.indexOf('poolPark(c)') < d.indexOf('dragDropped.push(o.geometry)'));
  check('B150: the upgrade marks come from marksOn (pooled by car and upgrade set) at the race load and at a purchase', /marksOn\(entry\.name,/.test(app) && /marksOn\(key, GAR\.upgOf\(key\)/.test(app) && (app.match(/addUpgradeMarks\(THREE/g) || []).length === 1);
  check('B150: a ghost clone of the car group does not carry the pool key', /delete o\.userData\.poolKey/.test(app));
  // run the pool for real: a piece parked by a drop comes back from poolTake once, and the drop disposes the others
  const f = new Function('THREE', 'addUpgradeMarks', 'let dragDropped = [];\n' + d.slice(0, d.indexOf('// the upgrade marks of a car')) + 'return { poolTake, dropFromScene, carPool, dragDropped: () => dragDropped };');
  const mk = (name, extra = {}) => { const o = { name, userData: {}, children: [], parent: null, removeFromParent() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }, add(c) { c.parent = this; this.children.push(c); },
    traverse(fn) { fn(this); for (const c of this.children.slice()) c.traverse(fn); }, ...extra }; return o; };
  let disposed = 0; const T = f({}, () => null), body = mk('body'), shadow = mk('shadow', { material: { dispose() { disposed++; } }, geometry: {} }), g = mk('car');
  body.userData.poolKey = 'body:x'; body.material = { dispose() { disposed += 100; } }; body.geometry = { id: 'shared' }; g.add(body); g.add(shadow);
  T.dropFromScene(g);
  check('B150: dropping a car parks its pooled body (not disposed), disposes the shadow\'s material, queues only the shadow\'s geometry', disposed === 1 && g.children.length === 1 && T.poolTake('body:x') === body && T.poolTake('body:x') === null && T.dragDropped().length === 1 && T.dragDropped()[0] !== body.geometry); }
process.exit(bad ? 1 : 0);
