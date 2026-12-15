// arcade room: the pure rules in room.js. node arcade/arcade.test.mjs
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {unzip} from '../games/dos/unzip.js';
import {CABINETS, CAB_SIZE, BOUNDS, START, REACH, SPEED, clampToRoom, frontSpot, cabinetInReach, inputDir, step} from './room.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const near = (a, b) => Math.abs(a - b) < 1e-6;
const inside = (p) => p.x >= BOUNDS.minX && p.x <= BOUNDS.maxX && p.z >= BOUNDS.minZ && p.z <= BOUNDS.maxZ;

check(CABINETS.map((c) => c.id).join(' ') === 'bossripper starfighter shatterbelt tidewall breakout dragrace jukebox doom 2048', 'Boss Ripper first, then a cabinet for every game in the Games section (Duet Night is part of Juke Box Legend) and the free classics');
for (const c of CABINETS) if (c.url.startsWith('../')) check(existsSync(new URL(c.url.endsWith('/') ? c.url + 'index.html' : c.url, new URL('./', import.meta.url))), c.title + ': the page it opens exists');
check(CABINETS.filter((c) => c.preAlpha).map((c) => c.id).join() === 'starfighter,jukebox', 'Star Fighter and Juke Box Legend say they are pre-alpha');
check(CABINETS.filter((c) => !c.keepEsc).map((c) => c.id).join() === 'dragrace', 'Escape is left to every game but the drag race');
for (const c of CABINETS) {
  const s = frontSpot(c);
  check(inside(s), c.title + ': the front spot is inside the room');
  check(cabinetInReach(s.x, s.z) === c, c.title + ': in reach from its front spot');
  check(cabinetInReach(s.x, s.z + 1) === c, c.title + ': still in reach 1 m back');
  check(cabinetInReach(s.x, s.z + 1.6) === null, c.title + ': out of reach 1.6 m back');
  check(BOUNDS.minZ - (c.z + CAB_SIZE.d / 2) >= 0.3, c.title + ': the player cannot walk into the cabinet');
}
const spots = CABINETS.map(frontSpot);
check(spots.every((a, i) => spots.every((b, j) => i === j || Math.hypot(a.x - b.x, a.z - b.z) > 2 * REACH)), 'no spot reaches two cabinets');
check(cabinetInReach(START.x, START.z) === null && inside(START), 'no prompt where the player starts');
for (const [x, z] of [[99, 0], [-99, 0], [0, 99], [0, -99]]) check(inside(clampToRoom(x, z)), `walk bounds hold the point ${x},${z}`);
check(near(clampToRoom(99, 0).x, BOUNDS.maxX) && BOUNDS.maxX >= CABINETS.at(-1).x && near(clampToRoom(0, -99).z, -1.9), 'walk bounds are the room walls and the cabinet fronts');

const d = inputDir(new Set(['KeyW', 'KeyD']));
check(near(Math.hypot(d.x, d.z), 1) && d.x > 0 && d.z < 0, 'W+D walks up and right, no faster diagonally');
check(inputDir(new Set(['ArrowLeft'])).x === -1 && inputDir(new Set(['ArrowDown'])).z === 1, 'arrow keys walk');
check(inputDir(new Set(), {x: 0.5, y: 0}).x === 0.5, 'the touch stick walks, half push is half speed');

const none = {x: 0, z: 0};
let r = step(START, null, {x: 1, z: 0}, 0.1);
check(near(r.pos.x, START.x + SPEED * 0.1) && near(r.heading, Math.PI / 2), 'a step moves and turns toward the way walked');
check(step(START, {x: 0, z: 0}, {x: 1, z: 0}, 0.1).target === null, 'keys cancel a click target');
for (const c of CABINETS) {
  let pos = START, target = frontSpot(c);
  for (let i = 0; i < 300 && target; i++) ({pos, target} = step(pos, target, none, 1 / 30));
  check(!target && cabinetInReach(pos.x, pos.z) === c, c.title + ': click to walk arrives in reach and stops');
}
check(step(START, null, none, 0.1).moved === 0 && step(START, null, none, 0.1).heading === null, 'standing still does not turn');

// ---------- the free classics: what may be on the site, byte for byte, and what each page must say ----------
const games = new URL('../games/', import.meta.url);
const read = (p) => readFileSync(new URL(p, games));
const text = (p) => (existsSync(new URL(p, games)) ? read(p).toString('utf8') : '');
const md5 = (u8) => createHash('md5').update(u8).digest('hex');
const entries = async (p) => Object.fromEntries((await unzip(new Uint8Array(read(p)))).map((f) => [f.path.toUpperCase(), f.contents]));
// the publishers' own packages (checksums as Debian game-data-packager and the idgames archive give them)
for (const [p, sum] of [['doom/doom19s.zip', '244d181457c9be5f28b91b488e67e042']])
  check(existsSync(new URL(p, games)) && md5(read(p)) === sum, `${p} is the publisher's package, unchanged`);
const doom = await entries('doom/doom19s.zip'), inner = await unzip(new Uint8Array(Buffer.concat([doom['DOOMS_19.1'], doom['DOOMS_19.2']])));
check(md5(inner.find((f) => f.path === 'DOOM1.WAD').contents) === 'f0cefca49926d00903cf57551d901abe', 'Doom runs the 1.9 shareware WAD and no other');
check(!inner.some((f) => /^DOOM(2|U)?\.WAD$/i.test(f.path)), 'no commercial Doom WAD');
for (const [dir, about] of [['doom', /may make copies of the Software/], ['2048', /Permission is hereby granted, free of charge/]]) {
  const licence = text(dir + (dir === '2048' ? '/LICENSE.txt' : '/LICENCE.txt'));
  check(about.test(licence.replace(/\s+/g, ' ')), `${dir}: its licence sits beside it`);
  check(text(dir + '/index.html').includes(dir === '2048' ? 'href="LICENSE.txt"' : "href: 'LICENCE.txt'"), `${dir}: the page links the licence`);
  const cab = CABINETS.find((c) => c.id === dir);
  check(cab?.keepEsc === true && cab.url === `../games/${dir}/`, `${dir}: its cabinet opens it and leaves it Escape`);
}
for (const dir of ['doom']) check(/note: 'Content note: violent/.test(text(dir + '/index.html')) && /violent/.test(CABINETS.find((c) => c.id === dir).about), `${dir}: says it is violent, on the cabinet and the page`);
check(!CABINETS.some((c) => /cave/i.test(c.id + c.title)) && !existsSync(new URL('cavestory/', games)), 'Cave Story stays out until its author allows redistribution');
check(/GNU GENERAL PUBLIC LICENSE/.test(text('dos/LICENSE-GPL-2.0.txt')) && existsSync(new URL('dos/emulators-8.5.3-source.tar.gz', games)) && /emulators-8.5.3-source/.test(text('dos/README.txt')), 'the GPL emulator ships its licence and its source');
const size = (u) => statSync(u).isDirectory() ? readdirSync(u).reduce((n, f) => n + size(new URL(f, u.href.replace(/\/?$/, '/'))), 0) : statSync(u).size;
const added = ['doom/', '2048/', 'dos/'].reduce((n, d) => n + size(new URL(d, games)), 0);
check(added < 9e6, `the classics stay modest: ${(added / 1e6).toFixed(1)} MB`);

check(!['wolf3d', 'keen'].some((d) => existsSync(new URL(d + '/', games)) || CABINETS.some((c) => c.id === d)), 'the Apogee games stay off the site (RJ chose Doom and 2048)');

console.log(bad ? `FAIL arcade (${bad})` : 'ok   arcade: all checks');
process.exit(bad ? 1 : 0);
