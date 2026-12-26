// node dragrace/dragrace.test.mjs [repo root]   one ok/FAIL line a check, exit 1 on any FAIL
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = resolve(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..'));
const read = (f) => readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n');
const json = (f) => JSON.parse(read('dragcars/data/' + f));
let bad = 0;
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) bad++; };

// the page: its script sends the visitor to the strip
let went = null;
const script = read('dragrace/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInNewContext(script, { URLSearchParams, location: { search: '?car=bmw_i8_2016', replace: (u) => { went = u; } } });
const to = went && new URL(went, 'http://x/dragrace/index.html');
check('dragrace/ goes to ../dragcars/index.html', !!to && to.pathname === '/dragcars/index.html' && existsSync(join(root, 'dragcars/index.html')));
check('dragrace/ sets drag=only and keeps ?car=', !!to && to.searchParams.get('drag') === 'only' && to.searchParams.get('car') === 'bmw_i8_2016');

const { dragOnly, pickCar, DEFAULT_CAR } = await import(pathToFileURL(join(root, 'dragcars/drag_only.js')));
check('no flag: not drag-only', !dragOnly('').on && !dragOnly('?drag=1').on && !dragOnly('?lobby=a').on);
check('?drag=only: drag-only, default car', dragOnly('?drag=only').on && dragOnly('?drag=only').car === DEFAULT_CAR);
check('an unknown car falls back to the default', pickCar('nope', (k) => k !== 'nope') === DEFAULT_CAR && pickCar('a', () => true) === 'a');
const m = json('models.json').models[DEFAULT_CAR];
check('default car has a sim and a 3D model (one of the four generic cars)', !!m && !!m.skin && !m.withheld && existsSync(join(root, 'dragcars/data/sim_cars/' + DEFAULT_CAR + '.json')) && existsSync(join(root, 'dragrace/models/' + m.glb.split('/').pop())));

// dragcars/index.html: the class only with the flag, and every rule for it scoped under it
const html = read('dragcars/index.html');
const flag = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]).find((s) => s.includes("classList.add('dragonly')"));
const classes = (search) => { const got = [], document = { title: 't', documentElement: { classList: { add: (c) => got.push(c) } } };
  if (flag) vm.runInNewContext(flag, { URLSearchParams, location: { search }, document }); return got.join(); };
check('index.html: dragonly class with ?drag=only', classes('?drag=only') === 'dragonly');
check('index.html: no class without it', !!flag && classes('') === '' && classes('?car=x') === '');
const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((x) => x[1]).find((s) => s.includes('dragonly')).replace(/\/\*[\s\S]*?\*\//g, '');
const sels = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((x) => x[1].split(',')).map((s) => s.trim()).filter((s) => s.includes('dragonly'));
check('index.html: every dragonly rule starts html.dragonly (nothing changes without the flag)', sels.length > 0 && sels.every((s) => s.startsWith('html.dragonly ')));
for (const [what, sel] of [['dealership title', 'header h1'], ['lot', '#showroom'], ['sales chat', '#salechat'], ['Lot button', '#back']])
  check('index.html: ' + what + ' hidden', sels.includes('html.dragonly ' + sel));

// play-test 12-17: a roadside tree stood on the trackside camera (24 m out), and 2-3 s of every run was filmed from inside its leaves.
// Every frame of a run, raced and alone, on a PC and both ways a phone is held: the camera is in no crown, and no crown is between it and the car
{
  const C = await import(pathToFileURL(join(root, 'dragcars/drag_cam.js')));
  const trees = [];
  for (let i = 0; C.TREE_ROW.from_m + i * C.TREE_ROW.every_m < 520; i++) for (const side of [-1, 1]) for (const crown of [3, 6, 9]) trees.push({ ...C.roadsideTree(side, i, crown), r: crown, side });
  let inside = null, between = null, frames = 0;
  for (const aspect of [16 / 9, 915 / 412, 412 / 915]) for (const raced of [false, true]) {
    const dir = C.makeDirector();
    for (let d = 0, t = 0; d < 520; d += 1.5, t += 1 / 30) {
      const car = { c: [d * 100, -600, 70], len: 540, halfWidth: 100, height: 155 };
      C.stepDirector(dir, { left: d > 0.3, distM: d, carX: car.c[0], quarterX: 40234 }, 1 / 30);
      const f = C.framing(dir, car, { laneY: -600, quarterX: 40234, aspect, other: raced ? { ...car, c: [car.c[0] + 400, 600, 70] } : undefined });
      const e = [f.eye[0] / 100, f.eye[1] / 100], c = [d, -6]; frames++;
      for (const q of trees) {
        if (!inside && Math.hypot(e[0] - q.x, e[1] - q.z) < q.r) inside = C.shotId(dir) + ' at ' + d + ' m, tree at ' + q.x + ', ' + q.z;
        const vx = c[0] - e[0], vz = c[1] - e[1], u = Math.max(0, Math.min(1, ((q.x - e[0]) * vx + (q.z - e[1]) * vz) / (vx * vx + vz * vz || 1)));
        if (!between && q.side < 0 && Math.hypot(e[0] + u * vx - q.x, e[1] + u * vz - q.z) < q.r) between = C.shotId(dir) + ' at ' + d + ' m, tree at ' + q.x + ', ' + q.z;
      }
    }
  }
  check('filmed run: the camera is never inside a roadside tree' + (inside ? ' (' + inside + ')' : ''), frames > 1000 && !inside);
  check('filmed run: no roadside tree stands between the camera and the car' + (between ? ' (' + between + ')' : ''), !between);
  check('app.js: the roadside trees are planted where roadsideTree says', /const at = roadsideTree\(side, i, crowns\[kind\] \* h\);\s*o\.position\.set\(at\.x, 0, at\.z\)/.test(read('dragcars/app.js')));
}

// app.js wiring
const app = read('dragcars/app.js');
check('app.js: opens straight on the strip', /if \(ONLY\.on\) \{[\s\S]*?startDrag\(\{ name: key/.test(app));
check('app.js: there is no lot in the page (no slides, no listings, no walk, no lot warm-up)', !/\bLOT\.|\bLOT\[|warmLot|from '\.\/(slides|walk|sale|know)\.js'|fetchJson\('(listings|showroom|photos)\.json'\)/.test(app) && !existsSync(join(root, 'dragcars/slides.js')));
check('app.js: no way back to the lot', /function backToShowroom\(\) \{\n\s*if \(ONLY\.on\) return;/.test(app));
check('app.js: no for-sale box on the slip', app.includes('const listing = L && !ONLY.on ?'));

// a phone on its side: the cluster cut to what a driver reads in a run (the screen itself: py dragrace/hud_check.py, a browser)
const { compactSpec, clusterSVG } = await import(pathToFileURL(join(root, 'dragcars/gauges.js')));
const small = Object.values(json('clusters.json').cars).map((c) => ({ c, s: compactSpec(c) }));
check('every short-screen cluster keeps the speed and the revs (or the power reserve)', small.length > 0 && small.every(({ s }) =>
  (s.dials.some((d) => /^speed/.test(d.id)) || s.texts.some((t) => t.fmt === 'speed')) && s.dials.some((d) => d.id === 'rpm' || d.id === 'reserve')));
check('every short-screen cluster is cut narrower than the car\'s own', small.every(({ c, s }) => s.view[2] < c.w && clusterSVG(s).includes('viewBox="' + s.view.join(' ') + '"')));


// the garage (dragrace/garage.js): cash, cars, upgrades; the strip's failure words (dragrace/strip.js)
const G = await import(pathToFileURL(join(root, 'dragrace/garage.js')));
const sims = new Set(G.CARS.map((c) => c.key));
check('garage: every car for sale has a sim and a model; the first car is free and owned at the start',
  G.CARS.every((c) => (c.skin || sims.has(c.key)) && existsSync(join(root, 'dragcars/data/sim_cars/' + c.key + '.json')) && !json('models.json').models[c.key].withheld) && G.CARS[0].price === 0 && G.CARS[0].key === G.FREE_CAR && !!G.newSave().owned[G.FREE_CAR]);
check('garage: cheapest first, the first car is free (with two generic cars the dearer one is a style, not a quicker car)', G.CARS.slice(1).every((c, i) => c.price > G.CARS[i].price) && G.CARS[0].price === 0 && G.CARS[0].key === G.FREE_CAR);
const sv = G.newSave();
check('garage: nothing can be bought without the cash', !G.canBuyCar(sv, G.CARS[1].key).ok && !G.canBuyUpgrade(sv, G.FREE_CAR, 'tyres').ok);
const typical = G.payout({ finished: true, won: true, reaction_s: 0.3, perfects: 3 }, 0).total, weak = G.payout({ finished: true, won: false, reaction_s: 0.8, perfects: 0 }, 0).total;
check('garage: a typical win pays about 600-900 and a weak loss the finish money (the first part after race 1; a loss pays about 40 % of a win)', typical >= 600 && typical <= 900 && weak === G.PAY.finish && weak >= G.UPGRADES.tyres.prices[0] && weak / G.payout({ finished: true, won: true, reaction_s: 0.8, perfects: 0 }, 0).total < 0.5);
check('garage: no pay for a red light, a stall, AUTO or a test drive; a loss ends the streak; a streak pays more',
  [{ finished: true, foul: true }, { finished: false }, { finished: true, auto: true }, { finished: true, test: true, won: true }].every((r) => G.payout(r, 2).total === 0)
  && G.payout({ finished: true, won: false }, 3).streak === 0 && G.payout({ finished: true, won: true, perfects: 2 }, 4).total > G.payout({ finished: true, won: true, perfects: 2 }, 0).total);
for (let i = 0; i < 3; i++) G.applyPay(sv, G.payout({ finished: true, won: true, reaction_s: 0.3, perfects: 3 }, sv.streak), true);
check('garage: the first purchase is after race 1', sv.races === 3 && G.canBuyUpgrade({ ...G.newSave(), cash: G.payout({ finished: true, won: false, reaction_s: 0.9, perfects: 0 }, 0).total }, G.FREE_CAR, 'tyres').ok);
G.buyUpgrade(sv, G.FREE_CAR, 'tyres');
check('garage: buying takes the price and the level is kept; turbo needs engine 1; maxed is refused', sv.owned[G.FREE_CAR].tyres === 1 && sv.cash < 3 * typical + 1 && G.canBuyUpgrade({ ...sv, cash: 1e6 }, G.FREE_CAR, 'turbo').why === 'needs Engine 1'
  && !G.canBuyUpgrade({ ...sv, cash: 1e6, owned: { [G.FREE_CAR]: { ...G.emptyUpg(), nitrous: 2 } } }, G.FREE_CAR, 'nitrous').ok);
{ const E = await import('./economy_sim.mjs'), med = (v) => { v = v.slice().sort((x, y) => x - y); return (v[9] + v[10]) / 2; }, rows = (p) => Array.from({ length: 20 }, (_, i) => E.run(p, i + 1));
  const care = rows('careful'), weakr = rows('weak'), firsts = (rs) => rs.map((x) => Math.min(...Object.values(x))), seconds = (rs) => rs.map((x) => Object.values(x).sort((a, b) => a - b)[1] ?? 99);
  check('garage money curve (economy_sim.mjs, 20 seeds each): a first part after race 1 and a second by race 3, for a careful and a weak newcomer', Math.max(...firsts(care), ...firsts(weakr)) === 1 && Math.max(...seconds(care), ...seconds(weakr)) <= 3);
  check('garage money curve: every level-1 part by about race 8 and the Hot Rod by about race 12 (the careful newcomer, medians)', med(care.map((x) => Math.max(x.tyres, x.engine, x.nitrous, x.weight, x.turbo))) <= 9 && med(care.map((x) => x.hotrod ?? 99)) <= 13); }
{ const T = await import('./economy_table.mjs'), { all } = T.gaps(20, 30), med = (v) => { v = v.slice().sort((a, b) => a - b); return v[v.length >> 1]; }, p90 = (v) => { v = v.slice().sort((a, b) => a - b); return v[Math.floor(v.length * 0.9)]; };
  const early = [], late = []; for (const a of all) for (const e of a) if (e.gap !== null) (e.n <= 10 ? early : late).push(e.gap);
  check('garage money curve (economy_table.mjs, a newcomer who wins half, 20 seeds): after the first buy something is affordable every 1-2 races through race 10 (median 1-2, 90 % within 2) and every 2-3 after (median <= 3, 90 % within 4)',
    med(early) <= 2 && p90(early) <= 2 && med(late) <= 3 && p90(late) <= 4 && late.length > 0);
  const oldPrices = { tyres: [250, 1500, 3000], weight: [450, 2000, 3800], engine: [650, 3000, 5500], turbo: [1000, 5000], nitrous: [600, 3500] };   // what a save made before 12-25 paid; a save holds levels and cash, never prices
  const owned = G.emptyUpg(); for (const k of G.UPGRADE_KEYS) owned[k] = oldPrices[k].length;
  const oldSave = G.loadSave(JSON.stringify({ v: 1, cash: 777, car: G.FREE_CAR, owned: { [G.FREE_CAR]: owned, tripo_hotrod: { ...G.emptyUpg(), tyres: 2, turbo: 1 } }, streak: 2, races: 40, wins: 25, earned: 60000, size: 'M' }));
  check('garage: an old save keeps everything it owns (every level, both cars, the cash) after the prices changed, and is never charged again', G.UPGRADE_KEYS.every((k) => oldSave.owned[G.FREE_CAR][k] === G.UPGRADES[k].prices.length) && oldSave.owned.tripo_hotrod.tyres === 2 && oldSave.owned.tripo_hotrod.turbo === 1 && oldSave.cash === 777 && oldSave.earned === 60000 && G.UPGRADE_KEYS.every((k) => G.priceOfNext(oldSave, G.FREE_CAR, k) === null)); }
{ const W = await import('../dragcars/scenery_worker.js'), S = await import('../dragcars/scenery.js'), gc = json('track.json').landscape_material.ground_col, eq = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
  for (const q of ['high', 'low']) { const a = W.sceneryData(1107, q, gc), L = S.layoutTrees(1107, q), H = S.hillGeometryData(1107, q, gc), d = S.grassDetailPixels(1107, S.QUALITY[q].grassPx);
    check('scenery worker (' + q + '): the numbers it makes are the main thread\'s own (trees, hills, grass)', a.L.count === L.count && eq(a.L.x, L.x) && eq(a.L.z, L.z) && eq(a.H.position, H.position) && eq(a.det.data, d.data) && Object.keys(a.trees).length > 0); } }
{ const { gainOf } = await import('./garage_gain.js'), { et } = await import('./garage_balance.mjs'), a = G.newSave(); a.cash = 5000;
  check('garage: a save made before the "new part" line (no fresh list) loads with an empty one', Array.isArray(G.loadSave(JSON.stringify({ ...a, fresh: undefined })).fresh) && G.loadSave(JSON.stringify({ ...a, fresh: undefined })).fresh.length === 0);
  G.buyUpgrade(a, G.FREE_CAR, 'tyres'); G.buyUpgrade(a, G.FREE_CAR, 'nitrous');
  const fl = G.freshLines(a, G.FREE_CAR, gainOf), sim = et(G.FREE_CAR, { ...G.emptyUpg(), tyres: 1 }).quarter_s - et(G.FREE_CAR, G.emptyUpg()).quarter_s;
  check('garage: the first race after a buy says what the part did, from the sim\'s own figure: "New tyres: 0.10 s faster over the quarter" (within 0.011 s of a fresh sim run), the nitrous says what it is, not a time',
    fl.length === 2 && /^New tyres: \d\.\d\d s faster over the quarter$/.test(fl[0].text) && Math.abs(fl[0].dq - sim) <= 0.011 && Math.abs(+fl[0].text.match(/(\d\.\d\d)/)[1] + sim) <= 0.011 && /^New nitrous: a 2\.5 s shot/.test(fl[1].text) && fl[1].dq === null);
  check('garage: the fresh list survives storage, belongs to its car, and is said once (cleared when the slip showed it); a second level says "Tyres level 2"',
    G.loadSave(JSON.stringify(a)).fresh.length === 2 && G.freshLines(a, 'tripo_hotrod', gainOf).length === 0 && (G.clearFresh(a, G.FREE_CAR), G.freshLines(a, G.FREE_CAR, gainOf).length === 0)
    && (a.cash = 5000, G.buyUpgrade(a, G.FREE_CAR, 'tyres'), /^Tyres level 2: /.test(G.freshLines(a, G.FREE_CAR, gainOf)[0].text)));
  { const l2 = G.freshLines(a, G.FREE_CAR, gainOf)[0], g2 = gainOf(G.FREE_CAR, 'tyres', 2);   // review of 12-26 (the grader): the garage said "0.07 s" for the NEXT level, the card "0.21 s" for the one just bought: each now names its level, one figure from one table
    check('garage: a level-2 buy is said as "0.07 s faster than level 1" (the garage\'s "level 2 adds 0.07 s more"), the same figure from the same table, never a bare number that reads as level 1', /^Tyres level 2: \d\.\d\d s faster than level 1$/.test(l2.text) && l2.text.includes((-g2[1]).toFixed(2)) && read('dragrace/garage_ui.js').includes("'level ' + (lvl + 1) + ' adds '")); }
  const ui = read('dragrace/garage_ui.js');
  check('garage_ui: the slip puts the fresh lines before the cash, only for a finished real race (not a test drive, not AUTO), and clears them after', /G\.freshLines\(save, gz\.car, gainOf\)/.test(ui) && /!gz\.test && !r\.selfDrive && run\.finished/.test(ui) && /G\.clearFresh\(save, gz\.car\)/.test(ui) && /\(r\.freshHtml \|\| ''\) \+ setup/.test(ui)); }
{ const html = read('dragcars/index.html'), app = read('dragcars/app.js'), um = read('dragrace/upgrade_marks.js');
  check('page: the START button sits below the car and above GAS when upright (64 %, not the 50 % that covered the rear)', /orientation:portrait\)\{#dstart\{top:64%!important\}\}/.test(html));
  check('page: a winning strip (you and the rival along the quarter mile) exists, is updated every frame of a run with a rival, and is hidden otherwise', /id="dmini"[^>]*hidden/.test(html) && /function miniTick\(r\)/.test(app) && /\n  miniTick\(r\);/.test(app) && /r\.opp && r\.opp\.rival/.test(app) && /Drag\.MARKS\.quarter/.test(app) && /classList\.add\('jump'\)/.test(app) && /<u>YOU<\/u>/.test(html));
  const gui = read('dragrace/garage_ui.js'), tch = read('dragrace/touch.js');
  check('phones: the NOS button says only NOS and the seconds (the X key hint is hidden on a coarse pointer), and upright it is at least 56 px wide, in the gap between GAS and SHIFT', /@media \(pointer:coarse\)\{#dnos small \.k\{display:none\}\}/.test(gui) && /<span class="k"> · X<\/span>/.test(gui) && /--nos:clamp\(56px,calc\(100vw - 10px - var\(--pk\)\*1\.3 - 16px - var\(--pk\)\*1\.5 - 10px\)/.test(tch));
  check('the winning strip: landscape it sits top right, clear of the car (21 vw wide from the right edge, below the shift lights)', /right:max\(8px,env\(safe-area-inset-right\)\);top:40px;width:min\(21vw,220px\)/.test(html));
  check('upgrade marks: the rear tyres get broader across (+15/+30/+45 %) with thicker rubber and only a slim painted line; carbon panels follow the body\'s height (no flat box over the bonnet or roof, no bonnet panel); the blower is seated by the lowest bonnet point under it', /\[0\.15, 0\.3, 0\.45\]\[ty - 1\]/.test(um) && /\[0\.02, 0\.04, 0\.06\]\[ty - 1\]/.test(um) && /const bw = r \* 0\.04/.test(um) && /const carbonPatch/.test(um) && !/BoxGeometry\(0\.5, 0\.012, 0\.36\)/.test(um) && !/BoxGeometry\(0\.9, 0\.012, ey/.test(um) && !/carbonPatch\(x, z, 0\.5, 0\.36\)/.test(um) && /Math\.min\(\.\.\.bTops, hoodY\)/.test(um)); }
const back = G.loadSave(JSON.stringify(sv));
{ const old = JSON.stringify({ v: 1, cash: 500, car: 'tripo_muscle_red', owned: { tripo_muscle_red: G.emptyUpg(), rolls_royce_ghost_2014: G.emptyUpg() }, streak: 0, races: 3, wins: 1, earned: 500, size: 'M' }), back2 = G.loadSave(old);
  check('garage: a save that owns or selected a removed car falls back to the free car, no error', back2.car === G.FREE_CAR && !!back2.owned[G.FREE_CAR] && !back2.owned.tripo_muscle_red && !back2.owned.rolls_royce_ghost_2014 && back2.cash === 500); }
check('garage: a save survives storage; a damaged one is a fresh save', JSON.stringify(back) === JSON.stringify(sv) && G.loadSave('{nope').cash === 0 && G.loadSave(null).car === G.FREE_CAR && G.loadSave('{"v":1,"cash":5,"owned":{},"car":"x"}').car === G.FREE_CAR);
const base = JSON.parse(read('dragcars/data/sim_cars/' + G.FREE_CAR + '.json')), up = G.applyUpgrades(base, { tyres: 3, weight: 3, engine: 3, turbo: 2, nitrous: 0 });
check('garage: upgrades change the sim file on a copy: torque up, mass down, grip up, less air drag; the original untouched',
  up.engine.max_torque.value > base.engine.max_torque.value * 1.3 && up.movement.mass.value < base.movement.mass.value * 0.85 && up.upgrades.grip > 1.3 && up !== base
  && base.upgrades === undefined && up.movement.drag_coefficient.value < base.movement.drag_coefficient.value && base.movement.drag_coefficient.value === JSON.parse(read('dragcars/data/sim_cars/' + G.FREE_CAR + '.json')).movement.drag_coefficient.value);
if (!process.env.NO_SIM) {
  const { et } = await import(pathToFileURL(join(root, 'dragrace/garage_balance.mjs')));
  const t0 = et(G.FREE_CAR, G.emptyUpg()).quarter_s, t1 = et(G.FREE_CAR, { ...G.emptyUpg(), engine: 3 }).quarter_s, t2 = et(G.FREE_CAR, { ...G.emptyUpg(), tyres: 3 }).quarter_s, t3 = et(G.FREE_CAR, { tyres: 3, weight: 3, engine: 3, turbo: 2, nitrous: 0 }).quarter_s;
  check('garage: in the sim, engine and tyres each cut the quarter mile and all of them together cut over a second (' + [t0, t1, t2, t3].map((x) => x.toFixed(2)).join(' ') + ')', Math.abs(t0 - G.CARS[0].et) < 0.05 && t1 < t0 - 0.2 && t2 < t0 - 0.05 && t3 < t0 - 1);   // tyres: lighter wheels now count too
}
const { failWords } = await import(pathToFileURL(join(root, 'dragrace/strip.js')));
check('strip: a car file that did not download says so plainly; anything else says the strip did not start', failWords(new Error('data/meshes/a.glb: HTTP 404')).title === 'The car did not download' && failWords(new TypeError('Failed to fetch')).title === 'The car did not download' && failWords(new Error('boom')).title === 'The drag strip did not start');
check('app.js: a failed start shows the error with Try again; failed downloads are not remembered', /catch \(e\) \{ console\.error\(e\); showLoadFail\(e, \(\) => startDrag\(entry, o\)\)/.test(app) && app.includes('bytesCache.delete(url)') && app.includes('glbCache.delete(url)') && app.includes('trackReady = null') && app.includes('gfxNotice(BACKEND'));

process.exit(bad ? 1 : 0);
