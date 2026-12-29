// review 1228 finding 6: a match found while in the Armory closes the shop first. node matchshop.test.mjs
import {readFileSync} from 'node:fs';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL matchshop:', m); } };
const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');
const m = /onMatch\(room,ch\)\{([\s\S]*?)startGuest\(room,ch,true\)\}/.exec(main);
ok(!!m, 'found onMatch');
ok(m && m[1].indexOf('shop.close()') >= 0 && m[1].indexOf('shop.close()') < m[1].indexOf('hub.suspend()'), 'onMatch closes the shop before the hub is suspended (so the Armory callback runs while the town still owns the screen)');
if (!fails) console.log('PASS matchshop');
if (fails) process.exit(1);
