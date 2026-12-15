// settings can be reached from the game menu; no line promises allies or a room that are not there; one name for the Armory
import {readFileSync} from 'node:fs';
const read = (f) => readFileSync(new URL('../../../' + f, import.meta.url), 'utf8');
const bad = [];
if (!read('index.html').includes('data-st="shrine">SETTINGS')) bad.push('no SETTINGS in the game menu');
if (read('index.html').includes('the seal in the middle of the ring')) bad.push('still points at a shrine in a ring');
if (read('defeat.js').includes('Bring allies')) bad.push('"Bring allies"');
if (read('main.js').includes('complete in this room.`') && !read('main.js').includes("app.role==='local'?'':' in this room'")) bad.push('"in this room" when alone');
if (read('shop.js').includes('BACK-ROOM BAZAAR')) bad.push('Armory opens as "Back-Room Bazaar"');
console.log((bad.length ? 'FAIL ' : 'ok   ') + (bad.join('; ') || 'words match what is there')); process.exit(bad.length ? 1 : 0);
