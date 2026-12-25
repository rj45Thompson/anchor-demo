// node kit/serve.test.mjs : one short start and stop of kit/serve.mjs (free port, BUILD.txt, files, no escape from the folder, stops itself)
import assert from 'node:assert/strict'; import { startServe } from './serve.mjs';
const s = await startServe({ dir: new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), minutes: 0.03 });
assert.ok(s.port > 1024, 'a free port was chosen: ' + s.port);
const b = await (await fetch(s.url + 'BUILD.txt')).text(); assert.match(b, /branch: /); assert.match(b, /commit: [0-9a-f]{7,}/); assert.match(b, /started: 20/);
const r = await fetch(s.url + 'kit/serve.mjs'); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /javascript/);
assert.equal((await fetch(s.url + 'nothing-here.html')).status, 404); assert.notEqual((await fetch(s.url + '..%2f..%2fwindows%2fwin.ini')).status, 200, 'cannot leave the folder');
await new Promise((ok) => setTimeout(ok, 2200));   // 0.03 min = 1.8 s: it stops itself
await assert.rejects(fetch(s.url + 'BUILD.txt'), 'the server stopped itself');
const t = await startServe({ dir: '.', minutes: 5 }); await t.stop(); await assert.rejects(fetch(t.url + 'BUILD.txt'), 'stop() works');
console.log('kit/serve ok');
