// the token machine's feed sequence and counter (coins.js): bill in, out, in, out, sign lit, three tokens; counter kept and never negative
import assert from 'node:assert';
import {frame, balance, earn, spend, PAY, LEN} from '../coins.js';
const evs = []; for (let t = 0; t < LEN + 0.1; t += 0.05) { const e = frame(t).ev; if (evs[evs.length - 1] !== e) evs.push(e); }
assert.deepEqual(evs, ['in', 'think', 'out', 'in2', 'think2', 'out2', 'pay']);
assert.equal(frame(0).bill, 0); assert.equal(frame(1.2).bill, 1); assert.equal(frame(2.5).bill, 0); assert.equal(frame(LEN).bill, 0, 'the bill always comes back');
assert.equal(frame(1.0).sign, 0); assert.ok(frame(2.2).sign > 0); assert.equal(frame(LEN).tokens, PAY); assert.ok(frame(LEN).done && !frame(3).done);
assert.equal(balance(), 0); earn(PAY); assert.equal(balance(), PAY); assert.equal(spend(2), true); assert.equal(balance(), 1); assert.equal(spend(5), false); assert.equal(balance(), 1);
console.log('coins ok');
