// index.html's module version stamps must match the files: run node tidewall/tools/stamp.mjs after editing any module.
import { execFileSync } from 'node:child_process';
try { process.stdout.write(execFileSync(process.execPath, [new URL('../tools/stamp.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), '--check'], { encoding: 'utf8' })); }
catch (e) { process.stdout.write(String(e.stdout || e.message)); process.exit(1); }
// nothing that starts a module fetch (a modulepreload link, a module script) may come before the import map (a failed bare 'three' gets cached)
import fs from 'node:fs';
const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), map = h.indexOf('<script type="importmap">'); let bad = 0;
if (map < 0) { console.log('FAIL no import map'); bad++; }
for (const m of h.matchAll(/modulepreload/g)) if (m.index < map) { console.log('FAIL modulepreload before the import map'); bad++; }
for (const m of h.matchAll(/<script[^>]*type="module"[^>]*>/g)) if (m.index < map) { console.log('FAIL a module script before the import map'); bad++; }
console.log(bad ? 'FAILED' : 'ok   no module fetch starts before the import map');
process.exit(bad ? 1 : 0);
