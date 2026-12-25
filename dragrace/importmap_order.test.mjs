// houseofcars/index.html: nothing that starts a module fetch (a modulepreload link, a dynamic import) may come before the import map:
// a module preload started before the map caches a failed bare 'three' and the page never starts (12-24, seen in a Chromium on a fast or cached load)
import fs from 'node:fs';
const h = fs.readFileSync(new URL('../houseofcars/index.html', import.meta.url), 'utf8');
const map = h.indexOf('<script type="importmap">');
let bad = 0;
const fail = (m) => { console.log('FAIL ' + m); bad++; };
if (map < 0) fail('no import map in houseofcars/index.html');
for (const m of h.matchAll(/modulepreload/g)) if (m.index < map) fail('modulepreload at ' + m.index + ' before the import map at ' + map);
for (const m of h.matchAll(/<script[^>]*type="module"[^>]*>/g)) if (m.index < map) fail('a module script before the import map at ' + m.index);
if (!/modulepreload/.test(h)) console.log('note: no modulepreload at all');
if (!bad) console.log('ok   no module fetch starts before the import map');
process.exit(bad ? 1 : 0);
