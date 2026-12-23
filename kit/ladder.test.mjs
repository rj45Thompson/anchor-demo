// node kit/ladder.test.mjs  (the save/load logic Pop Stack never had a test for)
import assert from 'node:assert/strict'; import { makeLadder } from './ladder.js';
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), m }; };
const rungs = [{ name: 'A', note: 'warm up' }, { name: 'B', note: 'faster' }, { name: 'C' }];
let st = mem(), L = makeLadder({ id: 't', rungs, storage: st });
assert.equal(L.cur, 0); assert.equal(L.playLabel(), 'PLAY: A'); assert.ok(L.locked(1) && !L.locked(0)); assert.equal(L.select(2), false, 'locked rungs cannot be picked');
let r = L.result({ won: false, me: 8, them: 10 }); assert.match(r.line, /A WON 10 TO 8\. SO CLOSE/); assert.equal(r.btn, 'REMATCH A'); assert.equal(r.next, 0); assert.equal(L.S.r, 0, 'a loss unlocks nothing'); L.advance();
r = L.result({ won: true }); assert.equal(r.next, 1); assert.equal(r.btn, 'NEXT: B'); assert.equal(L.S.r, 1); assert.deepEqual(L.S.c, [true, false, false]); assert.ok(st.m.has('kit-t-ladder'), 'saved'); L.advance(); assert.equal(L.cur, 1); assert.equal(L.rung.name, 'B', 'the rung getter follows the current rung');
const L2 = makeLadder({ id: 't', rungs, storage: st }); assert.equal(L2.cur, 1, 'progress survives a reload'); assert.equal(L2.beaten(), 1);
L2.select(0); r = L2.result({ won: true }); assert.equal(L2.S.r, 1, 'beating an old rung does not move the unlock'); L2.advance(); L2.select(1); L2.result({ won: true }); L2.advance(); r = L2.result({ won: true }); assert.ok(r.champion && /CHAMPION/.test(r.line) && r.btn === 'PLAY C AGAIN');
st.setItem('kit-t-ladder', '{broken'); assert.equal(makeLadder({ id: 't', rungs, storage: st }).cur, 0, 'bad data falls back to rung 0'); st.setItem('kit-t-ladder', JSON.stringify({ r: 99, c: [1] })); assert.equal(makeLadder({ id: 't', rungs, storage: st }).S.r, 2, 'an out-of-range rung is clamped');
console.log('ladder ok');
