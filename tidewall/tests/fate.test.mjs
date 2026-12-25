// Review 12-25 (163): the CONTINUE / GIVE UP answer is sent by the first seat still connected. node tidewall/tests/fate.test.mjs
import { MatchController } from '../core/controller/MatchController.js';
let bad = 0; const check = (w, ok) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + w); };
const send = (conn) => { const f = { model: { player: (i) => ({ connected: conn[i] }) }, _seq: new Int32Array(conn.length), _pending: [] }; MatchController.prototype.decide.call(f, true); return f._pending[0].slot; };
check('both here: seat 0 answers', send([true, true]) === 0);
check('seat 0 gone: seat 1 answers', send([false, true]) === 1);
check('seats 0 and 1 gone: seat 2 answers', send([false, false, true, true]) === 2);
process.exit(bad ? 1 : 0);
