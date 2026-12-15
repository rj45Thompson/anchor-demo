// casino-style: the casino and the betting card use the game's plates, not their own purple app.
import {readFileSync} from 'fs';
const css = readFileSync(new URL('../../../bets.css', import.meta.url), 'utf8');
const bad = css.split('\n').filter(l => /#hall|\.bprow button|\.bpx|\.bppick button/.test(l) && /#6d5bd0|#2a1a5c|#ff3d81|#3d2a85/i.test(l));
console.log(bad.length ? `FAIL ${bad.length} casino rules still paint their own buttons` : 'ok   casino buttons are the game buttons'); process.exit(bad.length ? 1 : 0);
