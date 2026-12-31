// arcade room: the pure rules in room.js. node arcade/arcade.test.mjs
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {unzip} from '../games/dos/unzip.js';
import {unlha} from '../games/quake/lha.js';
import {CABINETS, CAB_SIZE, BOUNDS, START, REACH, SPEED, clampToRoom, frontSpot, cabinetInReach, inputDir, step} from './room.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const near = (a, b) => Math.abs(a - b) < 1e-6;
const inside = (p) => p.x >= BOUNDS.minX && p.x <= BOUNDS.maxX && p.z >= BOUNDS.minZ && p.z <= BOUNDS.maxZ;

// the guest a first-time player walks in as (guest.js): "Adjective Animal", fits the 14-letter name, and nothing rude on the lists
import {GUEST_ADJ, GUEST_ANIMAL, guestName, isGuestName} from './guest.js';
{
  const rude = /(ass|sex|damn|hell|shit|fuck|crap|poo|butt|nazi|drug|kill|die|dead|gay|fat|stupid|dumb|ugly|hate|porn|nude)/i;
  const all = [...GUEST_ADJ, ...GUEST_ANIMAL];
  check(all.every((w) => /^[A-Z][a-z]+$/.test(w)) && !all.some((w) => rude.test(w)), 'guest names: plain cute words, none rude');
  let longest = 0, n = 0; for (const a of GUEST_ADJ) for (const m of GUEST_ANIMAL) { const nm = a + ' ' + m; if (nm.length <= 14) n++; longest = Math.max(longest, nm.length); }
  check(n >= 150, 'guest names: most pairs fit in 14 letters (' + n + ' of ' + GUEST_ADJ.length * GUEST_ANIMAL.length + ')');
  check(Array.from({length: 300}, () => guestName()).every((nm) => nm.length <= 14 && isGuestName(nm)), 'guest names: every name made fits 14 letters');
  check(isGuestName('Hunter539') && !isGuestName('Tester') && !isGuestName('Rob'), 'guest names: the old Hunter123 and a made profile are told apart');
}
// whomp removed from the expected list: restore when whomp/ is rebuilt (re-add 'whomp' after 'doom')
check(CABINETS.map((c) => c.id).join(' ') === 'hockey beachkeeper partygames popstack gembrawl wordwheel swarmbreak bomber doommods bossripper 2048 quake tyrian omf jazz doom hellfall coconuts sumo hurdle coinrain airhockey grabnight rimriot wobbletower ringroll severance whomp ogtd brawler volley dday undertow emberreach dragrace jukebox tidewall breakout starfighter cairn', 'every game has a cabinet: the finished games first, the prototypes last, each newest first');
check(CABINETS.every((c) => /^\d{4}-\d\d-\d\d$/.test(c.released)) && CABINETS.every((c, i) => !i || (!!CABINETS[i - 1].prototype === !!c.prototype ? CABINETS[i - 1].released >= c.released : !c.prototype === false) && CABINETS[i - 1].x < c.x), 'every cabinet has its release date and stands newest at the left to oldest at the right, the prototypes after the finished games');
for (const c of CABINETS) check(new RegExp(`^  (${c.id}|'${c.id}')\\(g, t\\) \\{`, 'm').test(readFileSync(new URL('./cabinet.js', import.meta.url), 'utf8').replaceAll('\r', '')), c.title + ': it has an attract picture');
for (const c of CABINETS) if (c.url.startsWith('../')) check(existsSync(new URL(c.url.endsWith('/') ? c.url + 'index.html' : c.url, new URL('./', import.meta.url))), c.title + ': the page it opens exists');
check(CABINETS.filter((c) => c.preAlpha).map((c) => c.id).join() === 'jukebox,starfighter', 'Star Fighter and Juke Box Legend say they are pre-alpha');
check(CABINETS.filter((c) => !c.keepEsc).map((c) => c.id).join() === 'dragrace', 'Escape is left to every game but the drag race');
for (const c of CABINETS) {
  const s = frontSpot(c);
  check(inside(s), c.title + ': the front spot is inside the room');
  check(cabinetInReach(s.x, s.z) === c, c.title + ': in reach from its front spot');
  check(cabinetInReach(s.x, s.z + 1) === c, c.title + ': still in reach 1 m back');
  check(cabinetInReach(s.x, s.z + 1.6) === null, c.title + ': out of reach 1.6 m back');
  check(BOUNDS.minZ - (c.z + CAB_SIZE.d / 2) >= 0.3, c.title + ': the player cannot walk into the cabinet');
}
// guest games (12-28): someone else's game, with the maker's name on it, opened as a plain link on the maker's own site and never in a frame
{
  const h = CABINETS.find((c) => c.id === 'hellfall'), main = readFileSync(new URL('./main.js', import.meta.url), 'utf8'), family = readFileSync(new URL('./puzzleroom.js', import.meta.url), 'utf8');
  check(h?.guest && h.by === 'Petr Klika' && h.title === 'HELLFALL' && h.url === 'https://hellfall.online', "hellfall: Petr Klika's name on it, the link is the bare address of Petr's site");
  check(h.mature && /horror/.test(h.about) && /violent/.test(h.about) && !/hellfall/i.test(family), 'hellfall: says horror and violent, and stands in none of the Party, Puzzle and Camera rooms');
  check(CABINETS.filter((c) => c.guest).every((c) => c.by && /^https:\/\/[^/?#]+\/?$/.test(c.url)), 'guest games: each names its maker and links with nothing added to the address');
  check(/if \(s\.cab\.guest\) \{ guestCard\(s\); return; \}/.test(main) && /id="guestGo" target="_blank" rel="noopener noreferrer"/.test(main) && /c\.guest\) back\(\)/.test(readFileSync(new URL('./play.html', import.meta.url), 'utf8')), 'guest games: the card opens a new tab without opener or referrer, and the frame page sends them back to the hall');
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
  for (let i = 0; i < 450 && target; i++) ({pos, target} = step(pos, target, none, 1 / 30));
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
  check(cab?.keepEsc === true && cab.url === `../games/${dir === '2048' ? 'tidepals' : dir}/`, `${dir}: its cabinet opens it (2048 is Tide Pals now; Cairn opens with ?old=1) and leaves it Escape`);
}
for (const dir of ['doom']) check(/note: 'Content note: violent/.test(text(dir + '/index.html')) && /violent/.test(CABINETS.find((c) => c.id === dir).about), `${dir}: says it is violent, on the cabinet and the page`);
check(!CABINETS.some((c) => /cave/i.test(c.id + c.title)) && !existsSync(new URL('cavestory/', games)), 'Cave Story stays out until its author allows redistribution');
check(/GNU GENERAL PUBLIC LICENSE/.test(text('dos/LICENSE-GPL-2.0.txt')) && existsSync(new URL('dos/emulators-8.5.3-source.tar.gz', games)) && /emulators-8.5.3-source/.test(text('dos/README.txt')), 'the GPL emulator ships its licence and its source');
const size = (u) => statSync(u).isDirectory() ? readdirSync(u).reduce((n, f) => n + size(new URL(f, u.href.replace(/\/?$/, '/'))), 0) : statSync(u).size;
// Quake: id's licence (SLICNSE.TXT) lets the package be given away whole, compressed, free, with the agreement beside it, and nothing changed
const quakeSum = '8cee4d03ee092909fdb6a4f84f0c1357';
check(existsSync(new URL('quake/quake106.zip', games)) && md5(read('quake/quake106.zip')) === quakeSum, "quake/quake106.zip is id's package, unchanged");
const resource = (await entries('quake/quake106.zip'))['RESOURCE.1'], installed = Object.fromEntries(unlha(resource).map((f) => [f.path, f.contents]));
check(md5(installed['ID1/PAK0.PAK']) === '5906e5998fc3d896ddaf5e6a62e03abb', 'the browser installs the 1.06 shareware pak from it, byte for byte');
check(!installed['ID1/PAK1.PAK'], 'no registered Quake data');
check(Buffer.from(installed['SLICNSE.TXT']).equals(read('quake/SLICNSE.TXT')), 'quake: the licence beside the package is the one inside it');
const files = (u) => readdirSync(u, {withFileTypes: true}).flatMap((e) => e.isDirectory() ? files(new URL(e.name + '/', u)) : [e.name]);
const served = files(new URL('quake/', games));
check(!served.some((n) => /\.(pak|bsp|mdl|wad|lmp|wav|ogg|mp3|exe|dem|spr|png|jpg|gif)$|^resource/i.test(n)), 'quake: no unpacked game file, art or sound is served');
const page = text('quake/index.html'), app = text('quake/app.js');
check(page.includes('href="SLICNSE.TXT"') && /shareware licence/.test(page), 'quake: the page shows the licence line');
check(/class="note">Content note: violent/.test(page) && /violent/.test(CABINETS.find((c) => c.id === 'quake').about), 'quake: says it is violent, on the cabinet and the page');
check(!/<script[^>]+src="engine|quake106\.zip['"]\s*\)/.test(page) && /\$\('start'\)\.addEventListener\('click', \(\) => boot\(\)/.test(app), 'quake: engine and package load only after PLAY');
const q = CABINETS.find((c) => c.id === 'quake');
check(q.keepEsc === true && q.url === '../games/quake/', 'quake: its cabinet opens it and leaves it Escape');
check(/GNU GENERAL PUBLIC LICENSE/.test(text('quake/engine/LICENSE-GPL-2.0.txt')) && /WebQuake[\s\S]*commit 917617f/.test(text('quake/engine/README.txt')), 'the GPL engine ships its licence and says where its source comes from');
const names = app.match(/const ENGINE = \[([^\]]+)\]/)[1].match(/\w+/g);
check(names.length === 36 && names.every((n) => existsSync(new URL(`quake/engine/${n}.js`, games))), 'every engine file the page loads is there');
const quakeSize = size(new URL('quake/', games));
check(quakeSize > 9e6 && quakeSize < 10.5e6, `quake stays near the size of its package: ${(quakeSize / 1e6).toFixed(1)} MB`);

const added = ['doom/', '2048/', 'dos/'].reduce((n, d) => n + size(new URL(d, games)), 0);
check(added < 9e6, `the classics stay modest: ${(added / 1e6).toFixed(1)} MB`);

// ---------- One Must Fall (freeware), Tyrian and Jazz Jackrabbit (Epic shareware): each package is the publisher's own, unaltered ----------
const sha1b32 = (u8) => [...createHash('sha1').update(u8).digest()].map((b) => b.toString(2).padStart(8, '0')).join('').match(/.{5}/g).map((q) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[parseInt(q, 2)]).join('');
// SHA-1 as the Wayback Machine lists the file at the address it was published from (LICENCE.txt names it)
const packages = {omf: ['omf21cd.zip', 'JAX45FW2GNXPIHROSPT7UKLHCFYTOZZN'], tyrian: ['tyrsw20.zip', 'R2DRDBXTE3GFW3KOBXO2GL7MR6XFDXRT'], jazz: ['1jazz13.zip', 'CH7CRPIGBWO35L6LOLSUDYEYKKKR45SL']};
for (const [dir, [zip, sum]] of Object.entries(packages)) {
  const page = text(dir + '/index.html'), cab = CABINETS.find((c) => c.id === dir);
  check(existsSync(new URL(`${dir}/${zip}`, games)) && sha1b32(read(`${dir}/${zip}`)) === sum, `${dir}/${zip} is the publisher's package, unchanged`);
  check(cab?.keepEsc === true && cab.url === `../games/${dir}/`, `${dir}: its cabinet opens it and leaves it Escape`);
  check(page.includes("href: 'LICENCE.txt'") && page.includes(`href: '${zip}'`), `${dir}: the page links the licence and the package`);
  check(text(dir + '/.gitattributes').includes('* -text'), `${dir}: git may not rewrite its bytes`);
}
for (const [dir, zip, chain] of [['tyrian', 'tyrsw20.zip', []], ['jazz', '1jazz13.zip', ['JAZZ1X.EXE']]]) {
  let files = await entries(`${dir}/${zip}`);
  for (const n of chain) files = Object.fromEntries((await unzip(files[n])).map((f) => [f.path.toUpperCase(), f.contents]));
  const own = new TextDecoder('latin1').decode(files['LICENSE.DOC']).replace(/\s+/g, ' ');
  check(/allows and encourages bulletin board systems and online services to distribute the Program by modem/.test(own), `${dir}: the package's own licence lets an online service pass it on`);
  check(/allows and encourages bulletin board systems and online services/.test(text(dir + '/LICENCE.txt').replace(/\s+/g, ' ')), `${dir}: a copy of that licence sits beside it`);
  const page = text(dir + '/index.html'), about = CABINETS.find((c) => c.id === dir).about;
  check(/shareware/i.test(about) && /Epic MegaGames/.test(about), `${dir}: the cabinet says shareware and credits Epic`);
  check(/try-before-you-buy/.test(page) && /Epic MegaGames/.test(page) && !/freeware|free to play/i.test(page), `${dir}: the page says shareware, explains it, and never calls it free`);
  check(!Object.keys(files).some((n) => /^(TYRIAN\.(CFG|SAV)|SOUNDCRD\.INF|CONFIG\.\d+)$/.test(n)), `${dir}: nothing was added to the package`);
}
check(!existsSync(new URL('tyrian/tyrian21.zip', games)), 'the full Tyrian 2.1 stays off: its own licence forbids copies and no permission to host it was found');
const omfTerms = text('omf/LICENCE.txt').replace(/\s+/g, ' ');
check(/made freeware/.test(omfTerms) && /as long as they do not charge for it/.test(omfTerms), 'omf: the freeware release and its no-charge condition are written beside it');
check(/SETUP\.INI/.test(text('omf/index.html')), 'omf: the language file a match needs goes on the drive');
check(!CABINETS.some((c) => /supertux/i.test(c.id + c.title)) && !existsSync(new URL('supertux/', games)), 'SuperTux stays off: its web build is too heavy for the site');
const epic = ['omf/', 'tyrian/', 'jazz/'].reduce((n, d) => n + size(new URL(d, games)), 0);
check(epic < 11.5e6, `the three added games stay modest: ${(epic / 1e6).toFixed(1)} MB`);


// ---------- DOOM MODS: Dwasm (GPL) on Freedoom (BSD) with freely licensed mods; the shareware DOOM cabinet stays as it is ----------
{
  const page = text('doommods/index.html'), app = text('doommods/doommods.js'), lic = text('doommods/LICENCE.txt').replace(/\s+/g, ' ');
  const cab = CABINETS.find((c) => c.id === 'doommods');
  check(cab?.keepEsc === true && cab.url === '../games/doommods/' && cab.released === '2026-12-15' && /violent/.test(cab.about), 'doommods: its cabinet opens it, leaves it Escape, has its release date and says violent');
  check(/content note: violent/i.test(app), 'doommods: the page says it is violent');
  check(!/doommods|freedoom/i.test(text('doom/index.html')) && !existsSync(new URL('doom/doommods/', games)), 'the shareware DOOM cabinet is unchanged and unmodded');
  check(/GNU GENERAL PUBLIC LICENSE/.test(text('doommods/engine/COPYING-GPL-2.0.txt')) && existsSync(new URL('doommods/engine/Dwasm-2.2.0-source.tar.gz', games)) && /Dwasm-2\.2\.0-source/.test(lic) && /GPL-2\.0/.test(lic), 'doommods: the GPL engine ships its licence and its source');
  check(/Redistribution and use in source and binary forms/.test(text('doommods/freedoom/COPYING.txt').replace(/\s+/g, ' ')) && /BSD/.test(lic) && /freedoom\/freedoom\/releases\/download\/v0\.13\.0/.test(lic), 'doommods: Freedoom ships its BSD licence and its source URL is recorded');
  for (const [file, raw] of [['freedoom/freedoom1.wad.gz', '7323bcc168c5a45ff10749b339960e98314740a734c30d4b9f3337001f9e703d'], ['freedoom/freedoom2.wad.gz', 'a8772e088847032510d97ba2312406a6998f21cbab44d4ff10696faa9c0ecd4b'],
    ['mods/harmony/HarmonyC.wad.gz', 'bed92c305ab125b59710904a1b103e6d8e8f4d6e555e1f550bec9ff8b0ac2947'], ['mods/rekkr/REKKR.wad.gz', 'fadf0b0ddb492c56e19ba5f56c8ac2e77413f287e8436cbcab31f2d41d7e9b0f']]) {
    const wad = gunzipSync(read('doommods/' + file));
    check(createHash('sha256').update(wad).digest('hex') === raw && app.includes(raw) && lic.includes(raw), `doommods/${file}: the file is the one the licence file and the page name (SHA-256)`);
    check(/^[IP]WAD/.test(wad.subarray(0, 4).toString('latin1')), `doommods/${file}: it is a WAD`);
  }
  const wads = readdirSync(new URL('doommods/', games), {recursive: true}).filter((f) => /\.wad(\.gz)?$/i.test(f));
  check(!wads.some((f) => /(^|[\\/])(doom|doom2|doom1|plutonia|tnt|heretic|hexen)\.wad/i.test(f)) && !/<input[^>]*value="(doom|plutonia)/i.test(app), 'doommods: no commercial or shareware id WAD');
  for (const [name, licence, dir, text0] of [['Harmony', 'Creative Commons Attribution-NonCommercial-ShareAlike 4.0', 'harmony', 'HarmonyC.txt'], ['REKKR', 'Creative Commons Attribution-NonCommercial 4.0', 'rekkr', 'REKKR.txt']])
    check(text(`doommods/mods/${dir}/${text0}`).replace(/\s+/g, ' ').includes(licence) && lic.includes(name) && lic.includes(licence), `doommods: ${name} is credited with the licence its own readme gives`);
  check((page.match(/<script/g) || []).length === 3 && /<script src="\.\.\/\.\.\/gameui\/safestore\.js"><\/script>/.test(page) && /<script src="\.\.\/\.\.\/arcade\/fit\.js"><\/script>/.test(page) && /type="module" src="doommods\.js"/.test(page) && !/engine\/index\.js/.test(page) && /HERE \+ 'engine\/index\.js'/.test(app), 'doommods: engine, Freedoom and mods load only after PLAY');
  check((app.match(/^  \{id: '/gm) || []).length === 4 && /Harmony/.test(app) && /REKKR/.test(app), 'doommods: the start screen lists no mod, Freedoom Phase 1 and 2, Harmony and REKKR');
  check(/No mod: Freedoom Phase 2/.test(app) && /Bring your own file/.test(app) && /never uploaded/.test(app), 'doommods: "none" and bring-your-own-file are offered, files stay on the device');
  for (const b of ['FIRE', 'USE', 'WEAPON', 'MAP', 'MENU']) check(app.includes("'" + b + "'"), `doommods: the touch overlay has ${b}`);
  check(/dpad/.test(app) && /\.\.\/dos\/player\.css/.test(page) && /arcadeLeave/.test(app) && /arcade: 'close'/.test(app), 'doommods: stick, the shared touch style, CLOSE and the save flush on leaving');
  const total = size(new URL('doommods/', games));
  check(total > 40e6 && total < 56e6, `doommods: the added size is stated: ${(total / 1e6).toFixed(1)} MB in all, a player fetches 3.5 MB engine + 11 MB game + 8 to 15 MB mod`);
  check(/Netplay|network|multiplayer/i.test(text('doommods/LICENCE.txt')) && /no network code/.test(app), 'doommods: it says the engine build has no multiplayer');
}

check(!['wolf3d', 'keen'].some((d) => existsSync(new URL(d + '/', games)) || CABINETS.some((c) => c.id === d)), 'the Apogee games stay off the site (RJ chose Doom and 2048)');

console.log(bad ? `FAIL arcade (${bad})` : 'ok   arcade: all checks');
process.exit(bad ? 1 : 0);
