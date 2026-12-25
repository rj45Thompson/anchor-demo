// Two on one screen: pads, the shop for a partner who is down, player 2's Zone, places with a pad only.
import {loadSuds, check, done, pad, press} from './suds.mjs';
const P = await loadSuds({store: {'suds.introSeen': '1'}}); await P.frame(16, 3); const C = __suds.core;
P.$('#start').click(); await P.frame(16, 2); P.$('#mstory').click(); console.log('the button says:', P.$('#p2').textContent); P.$('#p2').click(); await P.frame(16, 2); P.$('#fight').click(); await P.frame(16, 2); P.$('#fight').click(); await P.frame(16, 5);
const g = __suds.g, [a, b] = g.players; const quiet = () => { g.fighters = [...g.players]; g.spawnT = 1e9; g.lock = null; }; quiet(); console.log('players', g.players.length, 'mode', __suds.mode);
const walk = async () => { a.x = 15; b.x = 25; await P.frame(1000 / 60, 40); return [a.x - 15, b.x - 25].map((v) => +v.toFixed(1)); };
// a) one pad and one keyboard
const p0 = pad(0), p1 = pad(1); globalThis.pads = [p0, null, null, null]; p0.axes[0] = 1; let m = await walk();
check(m[1] > 0.5 && m[0] === 0, `one pad on the couch, pushed right: player 1 moved ${m[0]} m, player 2 moved ${m[1]} m (the button promised the pad to player 2)`);
// b) two pads, then the first one's battery goes
p0.axes[0] = 0; p1.axes[0] = 1; globalThis.pads = [p0, p1, null, null]; m = await walk(); check(m[1] > 0.5 && m[0] === 0, `control, two pads, the second pushed right: player 1 ${m[0]} m, player 2 ${m[1]} m`);
globalThis.pads = [null, p1, null, null]; m = await walk(); check(m[1] > 0.5 && m[0] === 0, `the first pad drops out, the second still pushed right: player 1 moved ${m[0]} m, player 2 moved ${m[1]} m`);
globalThis.pads = [null, null, null, null];
// c) a meal for a partner who is down
C.enterArea(g, 'market', 14); quiet(); g.money = 100; b.hp = 0; b.state = 'ko'; b.t = 1; b.y = 0; a.z = 1; a.x = 14; await P.frame(16, 3);
P.key('KeyE'); await P.frame(16, 2); P.key('KeyE', false); console.log('shop:', P.$('#panel h2').textContent); P.$('[data-buyer="1"]').click(); const it = P.$('[data-item="pot"]'); console.log('buys:', it.textContent, '| shop is open to a partner who is down, button disabled =', it.disabled); it.click(); console.log('says:', P.$('.msg').textContent, '| cash', g.money, '| health', Math.round(b.hp), '/', C.maxHp(b)); P.$('#back').click(); await P.frame(16, 120);
check(b.state !== 'ko', `$30 "full health" for the partner who is down: he is ${b.state === 'ko' ? 'still lying there' : 'up'}, bar shows ${Math.round(100 * b.hp / C.maxHp(b))}%`);
C.enterArea(g, 'ledger', 3); check(b.hp >= C.maxHp(b) * 0.99, `and on the next street he gets up with ${Math.round(100 * b.hp / C.maxHp(b))}% of his health`); quiet();
// d) places with a pad only (or a phone as a pad)
C.enterArea(g, 'market', 14); quiet(); a.z = 1; a.x = 14; globalThis.pads = [p0, p1, null, null]; await P.frame(16, 3); const prompt = P.$('#prompt').textContent; let opened = [];
for (let n = 0; n < 17; n++) { a.x = 14; a.z = 1; Object.assign(a, {state: 'idle', move: null, hold: null, hp: 100}); press(p0, n); await P.frame(16, 3); press(p0, n, false); await P.frame(16, 3); if (__suds.mode !== 'play') { opened.push(n + ':' + __suds.mode); P.$('#back')?.click(); } }
check(opened.length > 0, `standing at the shop, the sign says "${prompt}"; all 17 pad buttons pressed in turn: ${opened.length ? 'opened by ' + opened : 'none opens the shop, and none pauses'}`);
P.key('KeyE'); await P.frame(16, 2); check(__suds.mode === 'shop', 'control: the E key opens it: ' + __suds.mode);
done();
