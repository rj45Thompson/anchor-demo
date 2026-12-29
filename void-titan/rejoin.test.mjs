// review 1228 finding 8: a drop in an online fight tries once to come back, then says so honestly. node rejoin.test.mjs
import {readFileSync} from 'node:fs';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL rejoin:', m); } };
const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');
const i = main.indexOf(' onBye(why){   // review 1228'), j = main.indexOf(' onVsErr(m)', i), b = main.slice(i, j);
ok(i > 0 && j > i, 'found the guest onBye');
ok(/startGuest\(l\.room,ch\)/.test(b), 'it tries to join the same room again');
ok(/app\.rejoined\)return toMenu\(why\)/.test(b) && /app\.rejoined=true/.test(b), 'only one automatic try at a time (no loop)');
ok(/gold and items are not kept/.test(b), 'the player is told the hero comes back without gold and items');
ok(/Could not rejoin room/.test(b) && /toMenu\(why\)/.test(b), 'if it fails the player is sent to the town with a line');
if (!fails) console.log('PASS rejoin');
if (fails) process.exit(1);
