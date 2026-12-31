// nothing can be in neither list: every folder of the repo with an index.html (and every games/* page) is either IN the arcade (some cabinet, school game or new floor game opens it) or LEFT OUT with a reason.   node arcade/tests/inventory.mjs
import fs from 'node:fs'; import path from 'node:path';
import {CABINETS} from '../room.js'; import {SCHOOL} from '../school.js'; import {QUAKE_ROOM} from '../quakeroom.js';
const ROOT = path.resolve(import.meta.dirname, '../..');
const NEW = ['../beachkeeper/', '../coconuts/', '../guitar/', '../games/2048/'];   // floor games that stand on the one floor but are not in room.js yet
const IN = new Set([...CABINETS.map((c) => c.url), ...SCHOOL.map((c) => c.url), ...QUAKE_ROOM.map((c) => c.url), ...NEW, '../party/', '../puzzle/', '../air-hockey/', '../camera/'].filter((u) => u && !u.startsWith('http')).map((u) => u.replace(/^\.\.\//, '').split('/').slice(0, u.includes('games/') ? 2 : 1).join('/').replace(/\?.*$/, '').replace(/\.html$/, '')));
const OUT = {   // folder -> why it is left out
  sandwall: 'test box', tow: 'test box', houseofcars: 'retired, moved page', 'houseofcars-demo': 'retired', sega: 'private ROM room', join: 'phone helper page', phonepad: 'phone helper page',
  harness: 'tool page', proof: 'portfolio page', u2ue: 'tool page', teach: 'article', gga: 'tool page', memsentinel: 'tool page', 'options-bot': 'trading bot, not a game', casement: 'tool page', dragstory: 'story page',
  karaoke: 'moved to Juke Box Legend', solar: 'moved page', 'void-titan-duel': 'moved page', dragcars: 'older Drag Race page', kitgames: 'the 2D versions; the 3D ones are in', arena: 'same as the Lab cabinet', headhunt: 'same as the Lab cabinet', gatefly: 'same as the Lab cabinet',
  priorgpt: 'same as the Lab cabinet', vecscope: 'same as the Lab cabinet', snipershot: 'same as the Lab cabinet', minebot: 'same as the Lab cabinet', shatterbelt: 'the game Blueprint shows beside its code', blueprint: 'the Lab cabinet BLUEPRINT page',
  partyroom: 'room shell, its games are in', quake: 'room shell, its game is in', school: 'room shell, its games are in', engine: 'engine page', 'games/tami-ropes': 'private', arcade: 'the lobby itself', '3d': 'site page', vfx: 'effects library page, not a game',
  'games/starfighter': 'the Starfighter cabinet opens it externally', 'games/postprocessing': 'library',
  animlib: 'the library of movement clips, not a game', core: 'the shared parts the games are built from, not a game', toolkit: 'porting toolkit article',
};
const WAITING = {hockey: 'Chunky Puck, new 12-30, still being built in its own lane'};   // real games that MUST get a cabinet: they are named at every run until they stand on the floor
let bad = 0; const gone = [], look = [];
for (const d of fs.readdirSync(ROOT, {withFileTypes: true})) if (d.isDirectory() && fs.existsSync(path.join(ROOT, d.name, 'index.html'))) look.push(d.name);
if (fs.existsSync(path.join(ROOT, 'games'))) for (const d of fs.readdirSync(path.join(ROOT, 'games'), {withFileTypes: true})) if (d.isDirectory() && fs.existsSync(path.join(ROOT, 'games', d.name, 'index.html'))) look.push('games/' + d.name);
look.push('games/resume-arkanoid', 'games/starfighter');
for (const f of look) { const ok = IN.has(f) || f in OUT || f in WAITING || [...IN].some((i) => i.startsWith(f + '/') || f.startsWith(i + '/')); if (!ok) { bad++; console.log('FAIL in neither IN nor LEFT OUT: ' + f); } }
for (const [k, why] of Object.entries(WAITING)) { if (IN.has(k)) { bad++; console.log('FAIL ' + k + ' has a cabinet now: take it off WAITING'); } else console.log('note: NO CABINET YET: ' + k + ' (' + why + ')'); }
for (const k of Object.keys(OUT)) if (!fs.existsSync(path.join(ROOT, k)) && !fs.existsSync(path.join(ROOT, k + '.html'))) console.log('note: LEFT OUT entry has no folder any more: ' + k);
console.log(bad ? bad + ' FAILED' : 'inventory ok (' + look.length + ' pages checked, ' + IN.size + ' in, ' + Object.keys(OUT).length + ' left out)'); process.exit(bad ? 1 : 0);
