// The mod relay end to end, on this machine, with no Claude key and no Cloudflare account: the stand-in Messages API and the real
// worker under `wrangler dev` (test/lab_parts.mjs), then every step and alternate of "a player makes a mod by chatting" and
// "a player shares a mod" (../MODS.md) driven over HTTP. Run: node test/e2e.mjs
import assert from 'node:assert/strict';
import {validateMod} from '../../mods.js';
import {EXAMPLES} from '../../mod_examples.js';
import {RELAY, PAGE, DUMMY, startStandin, startRelay, COMMON_VARS} from './lab_parts.mjs';

const seen = [];
let passed = 0, failed = 0;
const check = async (name, fn) => {
  try { await fn(); passed++; console.log('  pass  ' + name); }
  catch (e) { failed++; console.log('  FAIL  ' + name + '\n        ' + e.message.split('\n').join('\n        ')); }
};
const upstream = await startStandin(seen);
const base = 'http://127.0.0.1:' + RELAY;
const H = (origin = PAGE) => ({'Content-Type': 'application/json', ...(origin ? {Origin: origin} : {})});
const make = (body, origin) => fetch(base + '/make', {method: 'POST', headers: H(origin), body: JSON.stringify(body)});
const share = (mod) => fetch(base + '/share', {method: 'POST', headers: H(), body: JSON.stringify({mod})});
const get = (path, origin = PAGE) => fetch(base + path, {headers: H(origin)});

console.log('relay with a key (stand-in API)');
let relay = startRelay({...COMMON_VARS, ANTHROPIC_API_KEY: DUMMY});
try {
  await relay.ready;
  await check('health says ready and names the model', async () => {
    assert.deepEqual(await (await fetch(base + '/health')).json(), {ok: true, ready: true, model: 'claude-opus-5-5'});
  });
  await check('step 2: no Origin, or another site, is refused before anything is spent or read', async () => {
    for (const o of [null, 'https://evil.example']) {
      const r = await make({prompt: 'x'}, o); assert.equal(r.status, 403); assert.equal((await r.json()).kind, 'origin');
      assert.equal((await get('/mods', o)).status, 403);
    }
    assert.equal(seen.length, 0, 'the API was not called');
  });
  await check('step 2: a request over the size limit is refused before the API is called', async () => {
    const r = await make({prompt: 'x'.repeat(601)}); assert.equal(r.status, 400); assert.match((await r.json()).say, /at most 600/);
    assert.equal(seen.length, 0);
  });
  await check('steps 2-5: a request comes back as a checked mod; Opus 5.5, cached schema prompt, fallbacks on, no sampling fields', async () => {
    const r = await make({prompt: 'make a low-gravity boss rush with double minions'}); const b = await r.json();
    assert.equal(r.status, 200, JSON.stringify(b)); assert.equal(b.ok, true); assert.equal(b.tries, 1);
    assert.ok(validateMod(b.mod).ok); assert.equal(b.mod.rules.gravity, 0.4); assert.match(b.mod.description, /low-gravity boss rush/);
    const s = seen[seen.length - 1];
    assert.match(s.path, /^\/v1\/messages/);
    assert.equal(s.body.model, 'claude-opus-5-5');
    assert.equal(s.body.fallbacks, 'default');
    assert.match(String(s.headers['anthropic-beta']), /server-side-fallback-2026-07-01/);
    assert.deepEqual(s.body.output_config, {effort: 'medium'});
    assert.deepEqual(s.body.system[0].cache_control, {type: 'ephemeral'});
    assert.match(s.body.system[0].text, /"bossripper-mod"/);
    for (const f of ['temperature', 'top_p', 'top_k', 'thinking']) assert.ok(!(f in s.body), f + ' must not be sent');
    assert.equal(s.headers.authorization, 'Bearer ' + DUMMY, 'the key travels only in the auth header');
  });
  await check('editing: the mod being changed goes to Claude with the request', async () => {
    const r = await make({prompt: 'make it harder', base: EXAMPLES[1].mod}); assert.equal(r.status, 200);
    assert.match(seen[seen.length - 1].body.messages[0].content, /"name":"Glass Cannons"/);
  });
  await check('step 5: a mod that fails the checks gets one repair turn with the reasons, and the fixed mod comes back', async () => {
    const n = seen.length; const r = await make({prompt: 'BADONCE please'}); const b = await r.json();
    assert.equal(r.status, 200, JSON.stringify(b)); assert.equal(b.tries, 2); assert.equal(seen.length - n, 2);
    const m = seen[seen.length - 1].body.messages;
    assert.equal(m.length, 3); assert.equal(m[1].role, 'assistant'); assert.equal(m[1].content[0].type, 'thinking', 'thinking block sent back unchanged');
    assert.match(m[2].content, /rules.gravity is 9/);
  });
  await check('alternate: a mod that fails twice is refused with every reason, never patched', async () => {
    const r = await make({prompt: 'BADTWICE'}); const b = await r.json();
    assert.equal(r.status, 422); assert.equal(b.kind, 'invalid'); assert.match(b.say, /after 2 tries/); assert.ok(b.errors.some((e) => /gravity/.test(e)));
  });
  await check('alternate: Claude declines', async () => {
    const b = await (await make({prompt: 'REFUSE'})).json(); assert.equal(b.ok, false); assert.equal(b.kind, 'declined');
  });
  await check('alternate: Anthropic refuses (empty credit) and its own words reach the player', async () => {
    const r = await make({prompt: 'CREDIT'}); const b = await r.json();
    assert.equal(r.status, 502); assert.equal(b.kind, 'request'); assert.match(b.say, /credit balance is too low/);
  });
  await check('step 3: the per-minute cap (7 here) stops the 8th make, and says so', async () => {
    assert.equal((await make({prompt: 'seventh'})).status, 200);
    const n = seen.length; const r = await make({prompt: 'eighth'}); const b = await r.json();
    assert.equal(r.status, 429); assert.equal(b.why, 'minute'); assert.match(b.say, /\(7 a minute\)/); assert.equal(seen.length, n, 'the API was not called');
  });
  let id = null;
  await check('sharing: a mod is stored under an 8-character id and anyone on the page reads back exactly it', async () => {
    const r = await share(EXAMPLES[2].mod); const b = await r.json();
    assert.equal(r.status, 200, JSON.stringify(b)); assert.match(b.id, /^[a-z2-9]{8}$/); id = b.id;
    const g = await (await get('/mod/' + id)).json();
    assert.equal(g.ok, true); assert.deepEqual(g.mod, validateMod(EXAMPLES[2].mod).mod); assert.ok(g.created > 0);
  });
  await check('sharing: the list shows the newest first, with its count', async () => {
    await share(EXAMPLES[3].mod);
    const l = await (await get('/mods')).json();
    assert.equal(l.ok, true); assert.equal(l.total, 2); assert.equal(l.shown, 2); assert.equal(l.mods[0].name, 'Swarm Night'); assert.equal(l.mods[1].id, id);
  });
  await check('sharing: a mod that fails the checks is not stored; a bad or unknown id is said plainly', async () => {
    const r = await share({...EXAMPLES[0].mod, script: 'x'}); const b = await r.json();
    assert.equal(r.status, 400); assert.ok(b.errors.some((e) => /"script"/.test(e)));
    assert.equal((await get('/mod/../etc')).status, 404);
    assert.equal((await get('/mod/ABC')).status, 400);
    const m = await get('/mod/zzzzzzzz'); assert.equal(m.status, 404); assert.equal((await m.json()).kind, 'missing');
    assert.equal((await (await get('/mods')).json()).total, 2);
  });
} finally { await relay.stop(); }

console.log('relay with no key');
relay = startRelay({...COMMON_VARS});
try {
  await relay.ready;
  await check('not switched on: health says so, a make is refused with a sentence, sharing still works', async () => {
    assert.equal((await (await fetch(base + '/health')).json()).ready, false);
    const n = seen.length; const r = await make({prompt: 'x'}); assert.equal(r.status, 503); assert.match((await r.json()).say, /not switched on/);
    assert.equal(seen.length, n);
    assert.equal((await share(EXAMPLES[0].mod)).status, 200);
  });
} finally { await relay.stop(); }
upstream.close();
console.log(failed ? 'FAILED ' + failed + ' of ' + (passed + failed) : 'PASS e2e: ' + passed + ' checks');
process.exit(failed ? 1 : 0);
