// aaa-defeat-tone: each tip follows from the fact it names.
import assert from 'node:assert/strict';
import {defeatTip} from './defeat.js';
import {TEAM_FULL, newState, addHero, pickBoss, snapshot} from './sim.js';

const lost = (o = {}) => ({mt: 0, tm: 3, b: {hp: 80, max: 100}, h: [{}, {}], ...o});

assert.match(defeatTip(lost({mt: TEAM_FULL, b: {hp: 5, max: 100}})), /TEAM SURGE/);
assert.doesNotMatch(defeatTip(lost({mt: TEAM_FULL - 1})), /TEAM SURGE/);
assert.match(defeatTip(lost({b: {hp: 25, max: 100}})), /So close/);
assert.doesNotMatch(defeatTip(lost({b: {hp: 26, max: 100}})), /So close/);
assert.match(defeatTip(lost({h: [{}]})), /alone/);
assert.match(defeatTip(lost({tm: 0})), /DUO STRIKE/);
assert.match(defeatTip(lost()), /stand beside/);

// the real snapshot carries every field the tip reads
const S = newState(); addHero(S, {owner: 'p', ch: 0, name: 'A'}); assert.ok(pickBoss(S, 'champion'));
const snap = snapshot(S);
for (const k of ['mt', 'tm']) assert.equal(typeof snap[k], 'number', k);
assert.ok(snap.b.max > 0 && snap.h.length === 1);
assert.match(defeatTip(snap), /alone/);
console.log('ALL PASS defeat tip');
