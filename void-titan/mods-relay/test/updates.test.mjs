// The updates loop's rules (src/updates.js), no network: node --test test/updates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as UP from '../src/updates.js';

const NOW = Date.parse('2026-12-15T05:00:00Z');
const c = (sha, msg, minsAgo) => ({sha, commit: {message: msg, committer: {date: new Date(NOW - minsAgo * 60000).toISOString()}}});
const LIST = [   // newest first, as GitHub gives it
  c('f6', 'loop: taking next-thing', 2),
  c('f5', 'boss-hit-flash-weak: a hit lights every boss, dark armour included', 20),
  c('f4', "Merge remote-tracking branch 'origin/main' into h-solo", 25),
  c('f3', 'loop: list', 30),
  c('f2', "blade-sword-bent: Blade's sword follows the hand\n\nlonger body text", 40),
  c('f1', 'ally-hp-thin: every health bar is thick and green', 60),
];

test('lineOf drops the slug, markup and mention characters, and caps the length', () => {
  assert.equal(UP.lineOf('ally-hp-thin: every health bar is thick'), 'Every health bar is thick');
  assert.equal(UP.lineOf('Fix @everyone `code` <b>'), 'Fix everyone code b');
  assert.ok(UP.lineOf('x: ' + 'y'.repeat(300)).length <= 140);
});
test('loop bookkeeping, merges and wip are not player changes', () => {
  for (const m of ['loop: list', 'loop: taking x', 'Merge branch x', 'WIP stuff', '']) assert.equal(UP.isPlayerChange(m), false, m);
  assert.equal(UP.isPlayerChange('tidewall: cannon fire scatters blocks'), true);
});
test('the first run remembers the newest settled commit and posts nothing', () => {
  assert.deepEqual(UP.pick(LIST, '', NOW), {head: 'f5', post: [], more: 0});
});
test('later runs post the real changes since last, oldest first, skipping unsettled commits', () => {
  assert.deepEqual(UP.pick(LIST, 'f1', NOW), {head: 'f5', post: ["Blade's sword follows the hand", 'A hit lights every boss, dark armour included'], more: 0});
  assert.deepEqual(UP.pick(LIST, 'f5', NOW), {head: 'f5', post: [], more: 0});
  assert.deepEqual(UP.pick(LIST, 'f4', NOW).post, ['A hit lights every boss, dark armour included']);
});
test('a lost last sha posts at most SHOW lines and counts the rest', () => {
  const many = Array.from({length: 12}, (_, i) => c('m' + i, 'fix-' + i + ': change number ' + i, 10 + i));
  const p = UP.pick(many, 'gone', NOW);
  assert.equal(p.post.length, UP.SHOW); assert.equal(p.more, 4); assert.equal(p.post.at(-1), 'Change number 0');
});
test('nothing settled means nothing to remember', () => {
  assert.deepEqual(UP.pick([c('n1', 'a: b', 1)], 'f1', NOW), {head: null, post: [], more: 0});
});
test('the message pings nobody and fits Discord', () => {
  const m = UP.message(['One', 'Two'], 3);
  assert.deepEqual(m.allowed_mentions, {parse: []});
  assert.match(m.content, /^\*\*New in Community Game Builder\*\*\n- One\n- Two\n- and 3 more\nPlay it: </);
  assert.ok(UP.message(Array(50).fill('z'.repeat(140)), 0).content.length <= 1990);
});
