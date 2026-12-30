import assert from 'node:assert/strict';
import {detailSources, lighten, lightLoader} from './lighten.js';
const src = (w) => ({data: {width: w, height: w, closed: 0, close() { this.closed++; }}}), tex = (s) => ({source: s});
const make = () => { const c = src(1024), n = src(1024), r = src(1024), small = src(256), both = src(1024); return {c, n, r, small, both, root: {traverse(f) { f({}); f({material: {map: tex(c), normalMap: tex(n), roughnessMap: tex(r), metalnessMap: tex(r)}}); f({material: [{map: tex(both), roughnessMap: tex(both), normalMap: tex(small)}]}); }}}; };
const shrink = async (b, w, h) => ({width: w, height: h});
{ const m = make(); assert.deepEqual(detailSources(m.root), [m.n, m.r]); const old = m.n.data; await lighten(m.root, {shrink});
  assert.equal(m.n.data.width, 512); assert.equal(m.r.data.width, 512); assert.equal(old.closed, 1, 'the big one is let go'); assert.equal(m.c.data.width, 1024, 'colour stays'); assert.equal(m.both.data.width, 1024, 'a picture that is also the colour stays'); assert.equal(m.small.data.width, 256); }
{ const m = make(); const old = m.n.data; await lighten(m.root, {shrink: async () => { throw new Error('no'); }}); assert.equal(m.n.data, old); assert.equal(old.closed, 0, 'a failed shrink keeps the original open'); }
{ const m = make(), L = {load(u, ok, p, err) { u === 'bad' ? err(new Error('404')) : ok({scene: m.root}); }}; lightLoader(L, {shrink}); lightLoader(L, {shrink}); const g = await new Promise((a, b) => L.load('x', a, null, b)); assert.equal(g.scene, m.root); assert.equal(m.n.data.width, 512); await assert.rejects(new Promise((a, b) => L.load('bad', a, null, b))); }
console.log('ok   lighten');
