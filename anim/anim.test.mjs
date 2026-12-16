// node anim/anim.test.mjs   -- the runtime without a browser, on three r128 (brawler) and on the module build volley ships
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { loadClips, Actor, makeSkeleton, createImpact, BONES } from './anim.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const r128 = (() => { const box = { module: { exports: {} } }; box.exports = box.module.exports; vm.runInNewContext(read('../three.min.js'), box); return box.module.exports; })();
const rNew = await import('../volley/vendor/build/three.module.min.js');
const clips = await loadClips(...['fight', 'horror', 'move'].map((p) => JSON.parse(read(`./clips/${p}.json`))));

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('  ok', name); };
const DT = 1 / 60;
const run = (a, seconds) => { for (let t = 0; t < seconds; t += DT) a.update(DT); };

for (const [label, THREE] of [['r128', r128], ['module', rNew]]) {
  console.log(label, 'three r' + THREE.REVISION);
  const make = () => {
    const sk = makeSkeleton(THREE, { height: 1.78 }), root = new THREE.Group();
    root.add(sk.root);
    return new Actor(THREE, root, clips);
  };

  ok('every clip decodes and poses a skeleton without NaN', () => {
    const a = make();
    for (const name of Object.keys(clips)) {
      a.reset(); a.play(name, { fade: 0 });
      for (const t of [0, 0.3, 0.7]) {
        a.update(t);
        for (const b of BONES) { const p = a.where(b); assert.ok(Number.isFinite(p.x + p.y + p.z), name + ' ' + b); }
      }
    }
  });

  ok('the guard stands on the floor, facing +Z', () => {
    const a = make(); a.play('guard'); a.update(0);
    assert.ok(a.where('Hips').y > 0.6 && a.where('Hips').y < 1.15);
    assert.ok(a.where('LeftFoot').y > -0.08 && a.where('LeftFoot').y < 0.3);
    assert.ok(a.where('LeftFoot').z > a.where('RightFoot').z, 'orthodox: left foot leads');
  });

  ok('hitIn puts the contact where it was asked for, and onHit fires once', () => {
    for (const hitIn of [0.18, 0.3, 0.6]) {
      const a = make(); a.play('guard'); a.update(0);
      let at = null, calls = 0, t = 0;
      a.play('jab', { hitIn, onHit: () => { calls++; at = t; } });
      for (let i = 0; i < 120; i++) { t += DT; a.update(DT); }
      assert.equal(calls, 1);
      assert.ok(Math.abs(at - hitIn) <= DT * 1.5, `asked ${hitIn}, got ${at}`);
    }
  });

  ok('a jab reaches forward, further than the guard holds the hand', () => {
    const a = make(); a.play('guard'); a.update(0);
    const p = a.contactPoint('jab');
    assert.ok(p.z > 0.55 && p.y > 1.1, p.toArray().join());
  });

  ok('nothing advances during hit-stop', () => {
    const a = make(), fx = createImpact(); a.play('jab', { fade: 0 }); a.update(0.2);
    const before = a.where('LeftHand').clone();
    fx.hit(1);
    for (let i = 0; i < 4; i++) a.update(fx.step(DT));
    assert.ok(a.where('LeftHand').distanceTo(before) < 1e-6);
  });

  ok('a head shot snaps the head away from the clip and it comes back', () => {
    const a = make(), b = make();
    for (const x of [a, b]) { x.play('guard_still'); run(x, 0.5); }
    a.hit({ part: 'head', dir: { x: 0, y: 0, z: -1 }, power: 0.8 });
    let most = 0;
    for (let i = 0; i < 40; i++) { a.update(DT); b.update(DT); most = Math.max(most, b.point('face').z - a.point('face').z); }
    assert.ok(most > 0.08, 'head moved ' + most);
    run(a, 3); run(b, 3);
    assert.equal(a.physics, false);
    assert.ok(a.where('Head').distanceTo(b.where('Head')) < 0.01);
  });

  ok('a knockout ends on the ground, settled, with no point under the floor', () => {
    const a = make(); a.play('guard'); run(a, 0.5);
    let settled = 0; a.onSettle = () => settled++;
    a.knockout({ part: 'jaw', dir: { x: -1, y: 0.2, z: -1 }, power: 1 });
    run(a, 7);
    assert.equal(a.state, 'ragdoll'); assert.equal(settled, 1);
    assert.ok(a.where('Hips').y < 0.45 && a.where('Head').y < 0.5);
    for (let i = 0; i < a.x.length / 3; i++) assert.ok(a.x[i * 3 + 1] > 0);
    for (const bone of ['Spine2', 'Neck', 'Hips']) assert.ok(a.where(bone).y > -0.02, bone + ' ' + a.where(bone).y);
  });

  ok('getUp stands them back up where they fell', () => {
    const a = make(); a.play('guard'); run(a, 0.5);
    a.knockout({ part: 'jaw', dir: { x: 0, y: 0.2, z: -1 }, power: 1 });
    run(a, 7);
    const lay = a.where('Hips').clone();
    let done = 0;
    a.getUp({ onEnd: () => done++ });
    a.update(DT);
    assert.ok(a.where('Hips').distanceTo(lay) < 0.15, 'no pop: ' + a.where('Hips').distanceTo(lay));
    run(a, 4);
    assert.equal(a.state, 'anim'); assert.equal(done, 1);
    assert.ok(a.where('Hips').y > 0.6);
  });

  ok('a limp arm hangs below where the zombie walk holds it', () => {
    const a = make(), b = make();
    for (const x of [a, b]) { x.play('zombie_walk'); run(x, 0.5); }
    a.limp('arm_r'); run(a, 2); run(b, 2);
    assert.ok(a.where('RightHand').y < b.where('RightHand').y - 0.25);
    assert.ok(Math.abs(a.where('LeftHand').y - b.where('LeftHand').y) < 0.06);
  });

  ok('sever shrinks the limb and reset puts it back', () => {
    const a = make(); a.play('guard'); a.update(0);
    const s = a.sever('arm_l');
    assert.ok(Number.isFinite(s.position.x));
    assert.ok(a.bones.LeftArm.scale.x < 0.01);
    a.reset();
    assert.equal(a.bones.LeftArm.scale.x, 1);
  });

  ok('mirror throws the jab with the other hand', () => {
    const a = make(); a.play('guard'); a.update(0);
    a.reset(); a.play('jab', { fade: 0, from: clips.jab.contact }); a.update(0);
    assert.ok(a.where('LeftHand').z > a.where('RightHand').z + 0.2);
    a.reset(); a.play('jab', { fade: 0, from: clips.jab.contact, mirror: true }); a.update(0);
    assert.ok(a.where('RightHand').z > a.where('LeftHand').z + 0.2);
  });
}

// cost of one actor in the worst state, so a slow change to the solver is noticed
{
  const sk = makeSkeleton(rNew), root = new rNew.Group(); root.add(sk.root);
  const a = new Actor(rNew, root, clips); a.play('guard'); a.update(DT);
  a.limp('arm_r');
  const t0 = performance.now();
  for (let i = 0; i < 600; i++) a.update(DT);
  console.log(`  info  one actor with physics running: ${((performance.now() - t0) / 600).toFixed(2)} ms a frame`);
}
console.log(`\n${n} checks passed`);
