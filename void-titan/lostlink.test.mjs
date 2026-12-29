// review 1228 finding 7: a dropped town link says so and tries once to come back. node lostlink.test.mjs
import {readFileSync} from 'node:fs';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL lostlink:', m); } };
const hub = readFileSync(new URL('./hub.js', import.meta.url), 'utf8');
const m = /onLost: \(w\) => \{([^\n]*)\}\};/.exec(hub);
ok(!!m, 'found onLost');
ok(m && /lobby\.note\('Connection lost/.test(m[1]), 'the player is told the connection was lost');
ok(m && /setTimeout\([\s\S]*dial\(true\)[\s\S]*2000\)/.test(m[1]), 'one automatic try after 2 s');
ok(m && !/setInterval/.test(m[1]), 'no endless retry loop');
ok(/if \(retry\) lobby\.note\('Could not reconnect/.test(hub), 'if the try fails the player gets an honest line');
if (!fails) console.log('PASS lostlink');
if (fails) process.exit(1);
