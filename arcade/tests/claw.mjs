// the claw tension game's rules (claw.js): sweet-spot maths, slips, fails, wins, token spending, the secret prize's odds and unlock
import assert from 'node:assert';
import {PRIZES, SECRET} from '../clawprizes.js';
import {balance, earn} from '../coins.js';
import {COST, SLOTS, BAND, slotAt, slotX, sweet, grab, attempt, secretChance, SECRET_BASE, SECRET_MAX, unlocks, hasSecret, failedTries} from '../claw.js';
assert.equal(PRIZES.length, 8); assert.equal(SLOTS, 8); assert.equal(new Set(PRIZES.map((p) => p.id)).size, 8);
for (const p of [...PRIZES, SECRET]) { for (const k of ['id', 'name', 'weight', 'model']) assert.ok(k in p, p.id + ' has ' + k); assert.ok(p.model === null || /\.glb$/.test(p.model)); }
assert.equal(SECRET.id, 'secret-prize'); assert.ok(SECRET.shiny);
// slots
assert.equal(slotAt(0), 0); assert.equal(slotAt(0.999), 7); assert.equal(slotAt(1), 7); assert.equal(slotAt(-0.1), -1); assert.equal(slotAt(1.1), -1); assert.equal(slotAt(slotX(3)), 3);
// sweet spot: a band BAND wide, in 0..1, moving tighter with weight
let prev = -1; for (const w of [1, 2, 3, 4, 5]) { const s = sweet({weight: w}); assert.ok(s.lo > 0 && s.hi < 1); assert.ok(Math.abs(s.hi - s.lo - BAND) < 1e-9); assert.ok(s.mid > prev); prev = s.mid; }
const duck = PRIZES.find((p) => p.id === 'duck'), anvil = PRIZES.find((p) => p.id === 'robot');
const sd = sweet(duck), sa = sweet(anvil); assert.equal(grab(duck, sd.mid), 'win'); assert.equal(grab(anvil, sa.mid), 'win');
assert.equal(grab(duck, sd.lo - 0.01), 'slip'); assert.equal(grab(duck, sd.hi + 0.01), 'fail'); assert.equal(grab(duck, sa.mid), 'fail', 'the robot grip crushes the duck'); assert.equal(grab(anvil, sd.mid), 'slip', 'the duck grip drops the robot');
assert.equal(grab(duck, 0), 'slip'); assert.equal(grab(duck, 1), 'fail'); assert.equal(grab(duck, sd.lo), 'win'); assert.equal(grab(duck, sd.hi), 'win');
// tokens: no token, no try; each try costs COST
assert.equal(balance(), 0); let r = attempt(slotX(1), sd.mid); assert.deepEqual([r.ok, r.why], [false, 'no-tokens']); assert.equal(balance(), 0); assert.equal(failedTries(), 0);
earn(10); r = attempt(slotX(0) /* bear */, 0, () => 0.99); assert.equal(r.result, 'slip'); assert.equal(balance(), 10 - COST); assert.equal(r.prize.id, 'bear'); assert.equal(failedTries(), 1);
r = attempt(slotX(0), 1, () => 0.99); assert.equal(r.result, 'fail'); assert.equal(failedTries(), 2); assert.equal(balance(), 8);
r = attempt(-0.5, 0.5, () => 0); assert.equal(r.result, 'miss'); assert.equal(balance(), 7); assert.equal(failedTries(), 2, 'a miss is not a failed grab'); assert.ok(!hasSecret());
// a win: the prize in that slot, the failed streak resets, nothing unlocked when the roll misses
const bear = PRIZES[0]; r = attempt(slotX(0), sweet(bear).mid, () => 0.99); assert.equal(r.result, 'win'); assert.equal(r.prize.id, 'bear'); assert.ok(!r.secret && !hasSecret()); assert.equal(failedTries(), 0); assert.equal(balance(), 6);
// the secret prize: low odds that rise with each failed try, capped
assert.equal(secretChance(0), SECRET_BASE); assert.ok(secretChance(1) > secretChance(0)); assert.ok(secretChance(5) > secretChance(1)); assert.equal(secretChance(1000), SECRET_MAX); assert.ok(SECRET_BASE <= 0.05);
r = attempt(slotX(0), sweet(bear).mid, () => SECRET_BASE - 1e-9); assert.ok(r.secret && r.unlocked && r.prize.id === 'secret-prize'); assert.equal(r.result, 'win'); assert.equal(hasSecret(), true); assert.deepEqual(unlocks(), {secretPrize: true}); assert.equal(failedTries(), 0);
// after failures the same roll that missed at the base odds now hits (rising odds)
earn(5); attempt(slotX(0), 0, () => 1); attempt(slotX(0), 0, () => 1); attempt(slotX(0), 0, () => 1); assert.equal(failedTries(), 3);
r = attempt(slotX(0), sweet(bear).mid, () => SECRET_BASE + 0.05); assert.ok(r.secret, 'three failures raised the odds past this roll');
console.log('claw ok');
