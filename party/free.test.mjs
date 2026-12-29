// node party/free.test.mjs : a finished round gives back what it built and keeps what the next round shares
import assert from 'assert'; import * as T from './vendor/build/three.module.min.js'; import { freeTree, keepSet } from './free.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const counter = (o) => { const c = { d: 0 }; o.addEventListener('dispose', () => c.d++); return c; };
t('own geometry, material and picture are disposed; shared ones are not', () => {
  const sharedGeo = new T.BoxGeometry(1, 1, 1), sharedTex = new T.Texture(), sharedMat = new T.MeshBasicMaterial({ map: sharedTex }), ownGeo = new T.SphereGeometry(1, 6, 4), ownTex = new T.Texture(), ownMat = new T.MeshLambertMaterial({ map: ownTex });
  const root = new T.Group(); root.add(new T.Mesh(sharedGeo, sharedMat), new T.Mesh(ownGeo, ownMat), new T.Mesh(sharedGeo, ownMat));
  const cs = [sharedGeo, sharedTex, sharedMat, ownGeo, ownTex, ownMat].map(counter);
  const r = freeTree(root, keepSet([sharedGeo, sharedMat]));
  assert.deepEqual(cs.map((c) => c.d), [0, 0, 0, 1, 1, 1]); assert.equal(r.geometries, 1); });   // ownMat is on two meshes: freed once
t('arrays of materials, instanced meshes and an empty group', () => {
  const root = new T.Group(), g = new T.BoxGeometry(), m1 = new T.MeshBasicMaterial(), m2 = new T.MeshBasicMaterial(), im = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 4); root.add(new T.Mesh(g, [m1, m2]), im, new T.Group());
  const cs = [g, m1, m2, im.geometry, im.material].map(counter); freeTree(root); assert.deepEqual(cs.map((c) => c.d), [1, 1, 1, 1, 1]); });
t('sprites and points', () => { const root = new T.Group(), sm = new T.SpriteMaterial({ map: new T.Texture() }), c = counter(sm.map); root.add(new T.Sprite(sm), new T.Points(new T.BufferGeometry(), new T.PointsMaterial())); freeTree(root); assert.equal(c.d, 1); });
t('nothing to free is fine', () => { assert.deepEqual(freeTree(new T.Group()), { geometries: 0, materials: 0, textures: 0 }); });
console.log(n, 'passed');
