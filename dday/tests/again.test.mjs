// The second request for a model that never answers (js/planes.js, fetchModel): node dday/tests/again.test.mjs
import {readFileSync} from 'node:fs'; import {mock} from 'node:test'; import assert from 'node:assert/strict';
const s = readFileSync(new URL('../js/planes.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), a = s.indexOf('const QUIET ='), b = s.indexOf('export async function loadModels');
const fetchModel = new Function(s.slice(a, b).replace('export ', '') + '\nreturn fetchModel;')();
mock.timers.enable({apis: ['setTimeout']}); console.warn = () => {};
const tick = async (ms) => { for (let t = 0; t < ms; t += 500) { mock.timers.tick(500); for (let i = 0; i < 6; i++) await null; } };
async function run(plan, ms) {   // plan: for each request, (progress) => promise
  const asked = []; let got = null; fetchModel({loadAsync: (u, p) => { asked.push(u); return plan[asked.length - 1](p); }}, 'm.glb').then((x) => { got = 'ok ' + x; }, (e) => { got = 'fail ' + e.message; });
  await tick(ms); return {asked: asked.length, got, urls: asked};
}
const never = () => new Promise(() => {}), at = (ms, x) => () => new Promise((r) => setTimeout(() => r(x), ms)), bad = () => Promise.reject(new Error('404'));
let r = await run([at(3000, 'a')], 60000); assert.deepEqual([r.asked, r.got], [1, 'ok a']);                       // answers: asked for once
r = await run([never, at(1000, 'b')], 12000); assert.deepEqual([r.asked, r.got], [2, 'ok b']); assert.notEqual(r.urls[0], r.urls[1]);   // silent: asked again under another address
r = await run([(p) => new Promise((d) => { for (let t = 4000; t < 60000; t += 4000) setTimeout(p, t); setTimeout(() => d('slow'), 60000); })], 61000); assert.deepEqual([r.asked, r.got], [1, 'ok slow']);   // slow but coming: left alone
r = await run([bad, at(500, 'c')], 3000); assert.deepEqual([r.asked, r.got], [2, 'ok c']);                       // refused once
r = await run([never, never, never], 40000); assert.equal(r.asked, 3); assert.match(r.got, /^fail no answer/);   // never: it ends
r = await run([bad, bad, bad], 3000); assert.equal(r.asked, 3); assert.equal(r.got, 'fail 404');
r = await run([never, bad, bad], 40000); assert.equal(r.asked, 3); assert.match(r.got, /^fail/);
console.log('again: ok');
