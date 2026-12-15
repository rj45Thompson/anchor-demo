// node dragrace/dragrace.test.mjs [repo root]   one ok/FAIL line a check, exit 1 on any FAIL
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = resolve(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..'));
const read = (f) => readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n');
const json = (f) => JSON.parse(read('houseofcars/data/' + f));
let bad = 0;
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) bad++; };

// the page: its script sends the visitor to the strip
let went = null;
const script = read('dragrace/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInNewContext(script, { URLSearchParams, location: { search: '?car=bmw_i8_2016', replace: (u) => { went = u; } } });
const to = went && new URL(went, 'http://x/dragrace/index.html');
check('dragrace/ goes to ../houseofcars/index.html', !!to && to.pathname === '/houseofcars/index.html' && existsSync(join(root, 'houseofcars/index.html')));
check('dragrace/ sets drag=only and keeps ?car=', !!to && to.searchParams.get('drag') === 'only' && to.searchParams.get('car') === 'bmw_i8_2016');

const { dragOnly, pickCar, DEFAULT_CAR } = await import(pathToFileURL(join(root, 'houseofcars/drag_only.js')));
check('no flag: not drag-only', !dragOnly('').on && !dragOnly('?drag=1').on && !dragOnly('?lobby=a').on);
check('?drag=only: drag-only, default car', dragOnly('?drag=only').on && dragOnly('?drag=only').car === DEFAULT_CAR);
check('an unknown car falls back to the default', pickCar('nope', (k) => k !== 'nope') === DEFAULT_CAR && pickCar('a', () => true) === 'a');
const m = json('models.json').models[DEFAULT_CAR];
check('default car is listed, has a sim and a 3D model', json('listings.json').cars.some((c) => c.key === DEFAULT_CAR) && json('ghosts/index.json').ghosts.some((g) => g.car === DEFAULT_CAR)
  && existsSync(join(root, 'houseofcars/data/sim_cars/' + DEFAULT_CAR + '.json')) && !!m && !m.withheld && existsSync(join(root, 'houseofcars/data/meshes/' + m.glb)));

// houseofcars/index.html: the class only with the flag, and every rule for it scoped under it
const html = read('houseofcars/index.html');
const flag = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]).find((s) => s.includes("classList.add('dragonly')"));
const classes = (search) => { const got = [], document = { title: 't', documentElement: { classList: { add: (c) => got.push(c) } } };
  if (flag) vm.runInNewContext(flag, { URLSearchParams, location: { search }, document }); return got.join(); };
check('index.html: dragonly class with ?drag=only', classes('?drag=only') === 'dragonly');
check('index.html: no class without it', !!flag && classes('') === '' && classes('?car=x') === '');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, '');
const sels = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((x) => x[1].split(',')).map((s) => s.trim()).filter((s) => s.includes('dragonly'));
check('index.html: every dragonly rule starts html.dragonly (nothing changes without the flag)', sels.length > 0 && sels.every((s) => s.startsWith('html.dragonly ')));
for (const [what, sel] of [['dealership title', 'header h1'], ['lot', '#showroom'], ['sales chat', '#salechat'], ['Lot button', '#back']])
  check('index.html: ' + what + ' hidden', sels.includes('html.dragonly ' + sel));

// app.js wiring
const app = read('houseofcars/app.js');
check('app.js: opens straight on the strip', /if \(ONLY\.on\) startDrag\(/.test(app));
check('app.js: no lot is built or waited for', app.includes('(ONLY.on ? 0 : LOT.length)') && /if \(!ONLY\.on\) \{\nawait warmLot\(\)/.test(app));
check('app.js: no way back to the lot', /function backToShowroom\(\) \{\n\s*if \(ONLY\.on\) return;/.test(app));
check('app.js: no for-sale box on the slip', app.includes('const listing = L && !ONLY.on ?'));

// a phone on its side: the cluster cut to what a driver reads in a run (the screen itself: py dragrace/hud_check.py, a browser)
const { compactSpec, clusterSVG } = await import(pathToFileURL(join(root, 'houseofcars/gauges.js')));
const small = Object.values(json('clusters.json').cars).map((c) => ({ c, s: compactSpec(c) }));
check('every short-screen cluster keeps the speed and the revs (or the power reserve)', small.length > 0 && small.every(({ s }) =>
  (s.dials.some((d) => /^speed/.test(d.id)) || s.texts.some((t) => t.fmt === 'speed')) && s.dials.some((d) => d.id === 'rpm' || d.id === 'reserve')));
check('every short-screen cluster is cut narrower than the car\'s own', small.every(({ c, s }) => s.view[2] < c.w && clusterSVG(s).includes('viewBox="' + s.view.join(' ') + '"')));

process.exit(bad ? 1 : 0);
