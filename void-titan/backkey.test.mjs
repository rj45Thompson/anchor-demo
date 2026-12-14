// backkey: the Back button closes what is open; each check prints whether it held
import {createBackGuard} from './backkey.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
let depth = 0, pushed = 0, left = 0;
const g = createBackGuard({isOpen: () => depth > 0, close: () => depth--, hist: {pushState: () => pushed++, back: () => left++}, later: (f) => f()});
g.sync(); ok(pushed === 0, 'nothing open, no spare entry');
depth = 2; g.sync(); g.sync(); ok(pushed === 1, 'one spare entry however many screens');
g.pop(); ok(depth === 1 && pushed === 2 && left === 0, 'Back closes one screen and arms again');
g.pop(); ok(depth === 0 && pushed === 2 && left === 0, 'Back closes the last one and stays in the game');
g.pop(); ok(left === 0, 'a Back that is not ours is left alone');
depth = 1; g.sync(); depth = 0; g.pop(); ok(left === 1, 'closed by a button: the next Back leaves, not a dead press');
console.log(bad ? 'FAIL backkey' : 'PASS backkey'); process.exit(bad ? 1 : 0);
