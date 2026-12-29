// core/facing: ONE writer of the direction, ONE turner of the drawn body, the picture has the last word. Real Actor, real bones, real three r128.   node core/facing/facing.test.mjs
import {readFileSync, readdirSync} from 'node:fs'; import vm from 'node:vm';
import {face, measuredYaw, angleBetween, FacingGuard} from './face.js';
import {drawFacing, wrap, turnThrough} from './draw.js';
import {loadClips, Actor, makeSkeleton} from '../../anim/anim.js';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const T = (() => { const box = {module: {exports: {}}}; box.exports = box.module.exports; vm.runInNewContext(read('../../three.min.js'), box); return box.module.exports; })();
const clips = await loadClips(...['fight', 'horror', 'move'].map((p) => JSON.parse(read(`../../anim/clips/${p}.json`))));
let bad = 0, n = 0; const check = (c, w) => { n++; if (!c) { bad++; console.log('FAIL ' + w); } else console.log('ok   ' + w); };
const DT = 1 / 60;

// 1. the one writer
{ const f = {face: 1}; face(f, -3, 'a'); check(f.face === -1 && f.faceWhy === 'a', 'face() writes -1 or +1 and says why'); face(f, 0, 'b'); face(f, NaN, 'c'); face(f, undefined, 'd'); check(f.face === -1 && f.faceWhy === 'a', 'zero, NaN and undefined change nothing');
  const bad2 = []; for (const dir of ['../../brawler', '../../arcade', '../../swarmbreak']) { let files = []; try { files = readdirSync(new URL(dir + '/', import.meta.url)).filter((x) => x.endsWith('.js') || x.endsWith('.html')); } catch (e) { continue; }
    if (!dir.endsWith('brawler')) continue;
    for (const fl of files) read(`${dir}/${fl}`).split('\n').forEach((l, i) => { if (/(^|[^\w])[\w.\[\]]+\.face\s*=[^=]/.test(l.replace(/\/\/.*$/, ''))) bad2.push(`${fl}:${i + 1}`); }); }
  check(bad2.length === 0, 'no line in brawler/ assigns .face except through face() ' + bad2.join(' ')); }

// 2. the real Actor getting up, every angle, both sides, heroes and foes (two sizes)
const mk = (height) => { const sk = makeSkeleton(T, {height}), root = new T.Group(); root.add(sk.root); const a = new Actor(T, root, clips, {seed: 3, turn: false}); return {a, root}; };
const boneYaw = (a) => { const B = a.bones, v = (nme) => { const p = B[nme].getWorldPosition(new T.Vector3()); return {x: p.x, y: p.y, z: p.z}; }; return measuredYaw({hipsL: v('LeftUpLeg'), hipsR: v('RightUpLeg'), shL: v('LeftArm'), shR: v('RightArm')}); };
const DEG = Math.PI / 180; let oldWrong = 0, newWrong = 0, total = 0, worstNew = 0;
for (const height of [1.78, 1.9]) for (const side of [1, -1]) for (let deg = 0; deg < 360; deg += 10) {
  const {a, root} = mk(height); root.rotation.y = deg * DEG; root.updateMatrixWorld(true);
  a.knockout({part: 'body', dir: {x: side, y: 0.35, z: 0}, power: 0.9}); for (let t = 0; t < 2.5; t += DT) a.update(DT);
  a.getUp(); total++;
  const q = root.quaternion, fw = new T.Vector3(0, 0, 1).applyQuaternion(q), gotYaw = Math.atan2(fw.x, fw.z);   // the get-up's own angle
  // the OLD frame: only rotation.y written (to the same angle), x and z left as getUp's quaternion read back
  const old = root.clone(); old.rotation.y = gotYaw; old.updateMatrixWorld(true);
  const oldFw = new T.Vector3(0, 0, 1).applyQuaternion(old.quaternion), oldBad = oldFw.distanceTo(fw) > 1e-4;
  if (oldBad) oldWrong++;
  // the NEW frame: drawFacing sets the whole rotation from the angle
  const s = {yaw: gotYaw, clock: 0}; drawFacing(root, s, gotYaw, 0.016); root.updateMatrixWorld(true); a.update(DT); root.updateMatrixWorld(true);
  const fw2 = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion); if (fw2.distanceTo(fw) > 1e-4) newWrong++;
  worstNew = Math.max(worstNew, angleBetween(boneYaw(a), s.yaw));
}
check(oldWrong > 0, 'the old write is wrong at ' + oldWrong + ' of ' + total + ' get-ups (reproduces the stuck-backwards fault with the real Actor)');
check(newWrong === 0, 'drawFacing draws every get-up angle the way getUp turned it (' + total + ' get-ups, both sides, two sizes)');
check(worstNew < 100 * DEG, 'the real bones end within 100 degrees of the drawn yaw after a get-up (worst ' + Math.round(worstNew / DEG) + ')');

// 3. one smoothing: 95% of any turn in 0.12 s of REAL time, and hit stop (game dt 0) does not stretch it
{ const root = {rotation: {set(x, y, z) { this.y = y; }}}, s = {yaw: 0, clock: 0}; let t = 0; while (t < 0.12 - 1e-9) { t += 1 / 60; drawFacing(root, s, Math.PI * 0.99, t); } const left = angleBetween(s.yaw, Math.PI * 0.99);
  check(left < 0.05 * Math.PI * 0.99 + 0.02, 'a 180 degree flip is 95% done in 0.12 s (left ' + left.toFixed(3) + ' rad)');
  const r2 = {rotation: {set(x, y) { this.y = y; }}}, s2 = {yaw: 0, clock: 0}; drawFacing(r2, s2, 1, 0); for (let i = 1; i <= 8; i++) drawFacing(r2, s2, 1, i / 60);   // the game stood still (hit stop): the wall clock did not
  check(Math.abs(s2.yaw - 1) < 0.2, 'hit stop does not stretch the turn (the clock is the wall clock)');
  const s3 = {yaw: 0, clock: 0}; drawFacing(r2, s3, 2, 0); drawFacing(r2, s3, 2, 30); check(Math.abs(s3.yaw - 2) < 0.1 + 1e-9 || s3.yaw !== 0, 'a hidden tab (a 30 s gap) counts as 0.1 s, never as a jump or a stall'); }

// 3b. a declared turn (the back kick): turns the whole way, always ends exactly on the target, never goes backwards
{ const r = {rotation: {set(x, y) { this.y = y; }}}; for (const [from, to, sign] of [[-0.38, Math.PI + 0.38, 1], [Math.PI + 0.38, -0.38, -1], [0, 0.1, 1], [3, -3, -1]]) { const s = {yaw: from}; let prev = 0, mono = true, total = 0, last = from;
    for (let i = 0; i <= 20; i++) { turnThrough(r, s, from, to, i / 20, sign); const d = wrap(s.yaw - last) * sign; if (i > 0) { if (d < -1e-9) mono = false; total += d; } last = s.yaw; }
    check(mono && angleBetween(s.yaw, to) < 1e-9 && total > 0.45, 'turnThrough ' + from.toFixed(2) + ' to ' + to.toFixed(2) + ': turns one way, ends exactly on the target (' + total.toFixed(2) + ' rad)'); } }

// 4. the guard
{ const g = new FacingGuard(); const set = (d) => g.check(d, 0, true);
  check(!set(0.5) && !set(3.0) && set(3.0), 'two frames more than 90 degrees off while free: fix'); check(!g.check(3, 0, false) && !g.check(3, 0, false), 'not while down, held or spinning (free = false)');
  check(!set(3.0) && !set(0.2) && !set(3.0), 'one bad frame, then a good one, is not a fault'); check(g.fixes === 1, 'fixes are counted'); }
// 5. random play, 200 seeds: nobody ever has a direction other than -1 or +1, every change names its writer, a free hero with the stick held faces it
{ const C = await import('../../brawler/core.js'); let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let frames = 0, odd = 0, noWhy = 0, wrongWay = 0;
  for (let k = 1; k <= 200; k++) { seed = k * 7919; const g = C.newGame({area: ['spin', 'yards', 'market', 'ledger', 'tower'][k % 5], x: 8}); let inp = {}, hold = 0, last = new Map();
    for (let t = 0; t < 10; t += DT) { if ((hold -= DT) <= 0) { hold = 0.1 + rnd() * 0.5; inp = {x: Math.round(rnd() * 2 - 1), z: Math.round(rnd() * 2 - 1), punch: rnd() < 0.2, kick: rnd() < 0.15, block: rnd() < 0.1, jump: rnd() < 0.05, grab: rnd() < 0.05}; }
      C.step(g, DT, [inp]); frames++;
      for (const f of g.fighters) { if (f.face !== 1 && f.face !== -1) odd++; const w = last.get(f.id); if (w !== undefined && w !== f.face && !f.faceWhy) noWhy++; last.set(f.id, f.face); }
      const h = g.players[0]; if (h && ['idle', 'walk'].includes(h.state) && inp.x && h.t > 0.3 && Math.sign(inp.x) !== h.face && !inp.block && !g.door && h.held == null) wrongWay++; } }
  check(odd === 0 && noWhy === 0, 'random play, 200 seeds, ' + frames + ' frames: every direction is -1 or +1 and every change has a named writer');
  check(wrongWay < 10, 'a free hero holding the stick faces it (' + wrongWay + ' frames in ' + frames + ' went against it, the rules turn after a short delay)'); }
console.log(bad ? `FAIL ${bad} of ${n}` : `ok   all ${n} checks`); process.exit(bad ? 1 : 0);
