// Every rule of the mod relay, with no network: node --test test/rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';
import {EXAMPLES} from '../../mod_examples.js';

const good = EXAMPLES[0].mod;
const msg = (text, stop = 'end_turn') => ({content: [{type: 'thinking', thinking: '', signature: 'x'}, {type: 'text', text}], stop_reason: stop});

test('step 2: origins and CORS', () => {
  const a = R.allowedOrigins('https://a.example, http://127.0.0.1:8840');
  assert.ok(R.allowedOrigin('http://127.0.0.1:8840', a));
  assert.ok(!R.allowedOrigin('https://evil.example', a));
  assert.ok(!R.allowedOrigin(null, a));
  assert.throws(() => R.allowedOrigins(''), /empty/);
  assert.equal(R.corsHeaders('https://a.example')['Access-Control-Allow-Origin'], 'https://a.example');
});

test('step 2: a make request is a prompt and maybe a mod to edit, both checked', () => {
  assert.deepEqual(R.readMake({prompt: '  low gravity  '}), {ok: true, prompt: 'low gravity', base: null});
  assert.equal(R.readMake({prompt: ''}).ok, false);
  assert.equal(R.readMake({prompt: 'x'.repeat(601)}).ok, false);
  assert.match(R.readMake({prompt: 'x', extra: 1}).why, /does not know: extra/);
  assert.equal(R.readMake([]).ok, false);
  assert.equal(R.readMake({prompt: 'x', base: good}).ok, true);
  assert.match(R.readMake({prompt: 'x', base: {...good, rules: {gravity: 99}}}).why, /does not pass the checks: rules.gravity/);
});

test('sharing: only a mod that passes is accepted; ids are 8 unambiguous characters', () => {
  assert.equal(R.readShare({mod: good}).ok, true);
  const bad = R.readShare({mod: {...good, evil: 1}});
  assert.equal(bad.ok, false); assert.ok(bad.errors.some((e) => e.includes('"evil"')));
  assert.equal(R.readShare({}).ok, false);
  const id = R.newId(new Uint8Array([0, 1, 2, 3, 250, 251, 252, 253]));
  assert.ok(R.isId(id), id);
  for (const s of ['abcd', 'ABCDEFGH', 'abcdefg0', 'abcdefgl', '../../x', 'abcdefghi']) assert.ok(!R.isId(s), s);
  assert.throws(() => R.newId(new Uint8Array(4)), /8 random bytes/);
});

test('step 3: caps, the site cap first, and each say names its number', () => {
  const env = {MAKE_PER_VISITOR_PER_MINUTE: '3', MAKE_PER_VISITOR_PER_DAY: '20', MAKE_SITE_PER_DAY: '300', SHARE_PER_VISITOR_PER_MINUTE: '3', SHARE_PER_VISITOR_PER_DAY: '20', SHARE_SITE_PER_DAY: '500', SUGGEST_PER_VISITOR_PER_MINUTE: '1', SUGGEST_PER_VISITOR_PER_DAY: '3', SUGGEST_SITE_PER_DAY: '200'};
  const L = R.readLimits(env);
  assert.deepEqual(L.make, {visitorPerMinute: 3, visitorPerDay: 20, sitePerDay: 300});
  assert.throws(() => R.readLimits({...env, MAKE_SITE_PER_DAY: '0'}), /MAKE_SITE_PER_DAY/);
  assert.deepEqual(R.decide({minute: 0, visitorToday: 0, siteToday: 0}, L.make, 'make'), {ok: true});
  assert.equal(R.decide({minute: 9, visitorToday: 99, siteToday: 300}, L.make, 'make').why, 'site');
  assert.match(R.decide({minute: 0, visitorToday: 20, siteToday: 0}, L.make, 'make').say, /\(20\)/);
  assert.equal(R.decide({minute: 3, visitorToday: 0, siteToday: 0}, L.make, 'make').why, 'minute');
  assert.match(R.decide({minute: 0, visitorToday: 20, siteToday: 0}, L.share, 'share').say, /shares/);
});

test('step 4: the system prompt carries the schema and every hero, boss and attack, and is byte-stable', () => {
  const s = R.buildSystem();
  assert.equal(s, R.buildSystem());
  assert.ok(s.includes('"bossripper-mod"'));
  for (const n of R.HERO_NAMES) assert.ok(s.includes('- ' + n + ':'), n);
  for (const id of ['champion', 'knight', 'seraph', 'sovereign', 'vharaxis', 'colossus', 'sweep', 'brood', 'grab', 'nova', 'meteors']) assert.ok(s.includes('- ' + id + ':'), id);
  assert.ok(!/undefined/.test(s), 'no hole in the catalogue');
  assert.match(R.firstTurn('make it floaty', null), /make it floaty/);
  assert.match(R.firstTurn('harder', good), /"name":"Moon Gravity Boss Rush"/);
  assert.match(R.repairTurn(['rules.gravity is 9']), /rules.gravity is 9/);
});

test('step 5: reading the reply - a good mod, a fenced one, every way it can fail', () => {
  assert.deepEqual(R.readModReply(msg(JSON.stringify(good))), {ok: true, mod: good});
  assert.equal(R.readModReply(msg('```json\n' + JSON.stringify(good) + '\n```')).ok, true);
  const inv = R.readModReply(msg(JSON.stringify({...good, rules: {gravity: 9}})));
  assert.equal(inv.kind, 'invalid'); assert.ok(inv.errors[0].includes('gravity'));
  assert.equal(R.readModReply(msg('Sure! Here is a mod about gravity.')).kind, 'invalid');
  assert.equal(R.readModReply(msg('{"format": oops}')).kind, 'invalid');
  assert.equal(R.readModReply({content: [], stop_reason: 'refusal'}).kind, 'declined');
  assert.equal(R.readModReply(msg('{"format":"bossripper-mod","ver', 'max_tokens')).kind, 'cut');
  assert.equal(R.readModReply(msg('')).kind, 'empty');
  assert.throws(() => R.readModReply({}), /no content list/);
});

test('step 5: a turn sent back keeps its blocks, and after a fallback drops only the thinking before it', () => {
  const plain = [{type: 'thinking', thinking: '', signature: 'a'}, {type: 'text', text: '{}'}];
  assert.equal(R.echoContent(plain), plain);
  const fb = [{type: 'thinking', thinking: '', signature: 'a'}, {type: 'text', text: 'part'}, {type: 'fallback', from: {}, to: {}}, {type: 'thinking', thinking: '', signature: 'b'}, {type: 'text', text: '{}'}];
  assert.deepEqual(R.echoContent(fb).map((b) => b.type + (b.signature || '')), ['text', 'fallback', 'thinkingb', 'text']);
});

test('alternates: the API\'s own words are passed on', () => {
  assert.equal(R.sayForStatus(401, 'bad key', 'm').kind, 'key');
  assert.match(R.sayForStatus(400, 'Your credit balance is too low', 'm').say, /credit balance/);
  assert.equal(R.sayForStatus(529, null, 'm').kind, 'down');
  assert.match(R.sayForStatus(404, null, 'claude-x').say, /claude-x/);
});
