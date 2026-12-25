// The lobby's own characters (RJ 12-24: "way more characters to choose from. Cute ones too"). They are only a look in the halls and have nothing to do
// with Void Titan's heroes (ROSTER): numbers from CHAR0 up, in this order for ever, because saves keep the number. New ones go at the end.
// Everything is loaded only when somebody wears it. A character without movements of its own takes chars/moves.glb (same 65 bones).
export const CHAR0 = 100;
export const CHARS = [
  {id: 'sprout-red', n: 'Tomato', group: 'CUTE', col: '#ff5a4a', file: '../party/shared/models/lo/sprout-red'},
  {id: 'sprout-yellow', n: 'Lemon', group: 'CUTE', col: '#ffd23f', file: '../party/shared/models/lo/sprout-yellow'},
  {id: 'sprout-green', n: 'Olive', group: 'CUTE', col: '#9bd13c', file: '../party/shared/models/lo/sprout-green'},
  {id: 'sprout-blue', n: 'Berry', group: 'CUTE', col: '#4aa8ff', file: '../party/shared/models/lo/sprout-blue'},
  {id: 'bunny', n: 'Bunny', group: 'CUTE', col: '#ff9ec4', file: './chars/bunny'},
  {id: 'foxcat', n: 'Foxcat', group: 'CUTE', col: '#ffa04a', file: './chars/foxcat'},
  {id: 'teddy', n: 'Teddy', group: 'CUTE', col: '#c98a4a', file: './chars/teddy'},
  {id: 'frog', n: 'Frog', group: 'CUTE', col: '#6fcf4a', file: './chars/frog'},
  {id: 'usagi', n: 'Usagi', group: 'CUTE', col: '#f4e6f0', file: '../bomber/models/usagi'},
  {id: 'neko', n: 'Neko', group: 'CUTE', col: '#ffd98a', file: '../bomber/models/neko'},
  {id: 'kitsune', n: 'Kitsune', group: 'CUTE', col: '#ff7a3a', file: '../bomber/models/kitsune'},
  {id: 'tanuki', n: 'Tanuki', group: 'CUTE', col: '#b9824f', file: '../bomber/models/tanuki'},
  {id: 'max', n: 'Max', group: 'KIDS', col: '#3aa86a', file: './chars/max', wide: 0.75},
  {id: 'ruby', n: 'Ruby', group: 'KIDS', col: '#e0596a', file: './chars/ruby', wide: 0.75},
  {id: 'finn', n: 'Finn', group: 'KIDS', col: '#ff9a3a', file: './chars/finn', wide: 0.75},
  {id: 'daisy', n: 'Daisy', group: 'KIDS', col: '#ffd86a', file: './chars/daisy', wide: 0.75},
];
export const isChar = (c) => Number.isInteger(c) && c >= CHAR0 && c < CHAR0 + CHARS.length;
export const charOf = (c) => isChar(c) ? CHARS[c - CHAR0] : null;
export const charImg = (c) => new URL('./avatars/' + charOf(c).id + '.webp', import.meta.url).href;

// Online: the server knows only Void Titan's numbers (0..21) and hands on the facing angle untouched. So a new character travels as whole extra turns in
// that angle: turning by full circles changes nothing for a page that does not know them, and that page shows the hero number sent beside it.
export const TURN = Math.PI * 2;
export const FALLBACK = 4;   // Aegis: what an old page shows
// the angle keeps clear of straight back (3.14), where rounding would tip it into the next turn
export const packFace = (f, c) => { const a = Math.atan2(Math.sin(f), Math.cos(f)); return isChar(c) ? Math.max(-3.1, Math.min(3.1, a)) + TURN * (c - CHAR0 + 1) : a; };
export const unpackFace = (f, ch) => { const k = Math.round(f / TURN); return k >= 1 && k <= CHARS.length ? {f: f - k * TURN, ch: CHAR0 + k - 1} : {f, ch}; };

const H = 2.35;   // Void Titan's heroes are 2.9 tall here, these are the small round ones
let kit = null; const files = new Map();
const lib = () => kit || (kit = Promise.all([import('three'), import('three/addons/utils/SkeletonUtils.js')]));
const once = (V, file) => { if (!files.has(file)) files.set(file, V.loader.loadAsync(new URL(file + '.glb', import.meta.url).href).catch((e) => { files.delete(file); throw e; })); return files.get(file); };

// A movement of one body on another, by direction in space: the skeletons share their bones' names but not their axes (Bakudan's are turned by 90 degrees),
// so each bone gets the turn the other one makes away from its rest pose, after its limb was laid in the other's rest direction. Body and head lean
// only LEAN of the way in the run. The hips go up and down in this body's size and stay on the spot otherwise: the lobby moves the body.
const LEAN = 0.4, FPS = 24, baked = new Map(), LIMB = {LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot'};
function transfer(T, SK, from, onto, k, wide = 0) {   // wide: raised arms go this far outward (radians), past a big square head
  const A = SK.clone(from.scene), B = SK.clone(onto.scene), clip = from.animations.find((a) => a.name === k), short = (n) => n.name.replace(/^mixamorig:?/, '');
  const bones = (o) => { const m = {}; o.updateMatrixWorld(true); o.traverse((n) => { if (/^mixamorig/.test(n.name)) m[short(n)] = n; }); return m; }, a = bones(A), b = bones(B), Q = (n) => n.getWorldQuaternion(new T.Quaternion()), X = (n) => n.getWorldPosition(new T.Vector3());
  const names = Object.keys(b).filter((n) => a[n]), restA = {}, restB = {}, lay = {};
  for (const n of names) { restA[n] = Q(a[n]).invert(); restB[n] = Q(b[n]); const c = LIMB[n]; lay[n] = new T.Quaternion(); if (c && a[c] && b[c]) lay[n].setFromUnitVectors(X(b[c]).sub(X(b[n])).normalize(), X(a[c]).sub(X(a[n])).normalize()); }
  const hA = X(a.Hips), hB = X(b.Hips), size = hB.y / (hA.y || 1), up = b.Hips.parent.getWorldQuaternion(new T.Quaternion()).invert(), scale = b.Hips.parent.getWorldScale(new T.Vector3()).y || 1, home = b.Hips.position.clone();
  const mx = new T.AnimationMixer(A), N = Math.max(2, Math.round(clip.duration * FPS)), times = [], q = Object.fromEntries(names.map((n) => [n, []])), pos = []; mx.clipAction(clip).play();
  for (let i = 0; i <= N; i++) {
    const t = clip.duration * i / N; times.push(t); mx.setTime(Math.min(t, clip.duration - 1e-4)); A.updateMatrixWorld(true);
    for (const n of names) {   // parents come before their children in a traverse
      const d = Q(a[n]).multiply(restA[n]); if (k === 'run' && /Hips|Spine|Neck|Head/.test(n)) d.slerp(new T.Quaternion(), 1 - LEAN);
      const s = wide && /^(Left|Right)(Arm|ForeArm|Hand)$/.exec(n); if (s) { const y = X(a[s[1] + 'ForeArm']).sub(X(a[s[1] + 'Arm'])).normalize().y; if (y > 0) d.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), (s[1] === 'Left' ? -1 : 1) * wide * y)); }
      const w = d.multiply(lay[n]).multiply(restB[n]); b[n].quaternion.copy(Q(b[n].parent).invert().multiply(w)); b[n].updateMatrixWorld(true); const L = b[n].quaternion, old = q[n]; if (old.length && old[old.length - 4] * L.x + old[old.length - 3] * L.y + old[old.length - 2] * L.z + old[old.length - 1] * L.w < 0) L.set(-L.x, -L.y, -L.z, -L.w); old.push(L.x, L.y, L.z, L.w);
    }
    const v = new T.Vector3(0, (X(a.Hips).y - hA.y) * size / scale, 0).applyQuaternion(up).add(home); pos.push(v.x, v.y, v.z);
  }
  mx.stopAllAction();
  return new T.AnimationClip(k, clip.duration, [...names.map((n) => new T.QuaternionKeyframeTrack(b[n].name + '.quaternion', times, q[n])), new T.VectorKeyframeTrack(b.Hips.name + '.position', times, pos)]);
}

// the same handle as view.js showcaseHero: {group, update(dt, t, run), emote, strike, flinch, dispose}
export async function loadChar(V, c) {
  const row = charOf(c), [[T, SK], src] = await Promise.all([lib(), once(V, row.file)]);
  const own = (k) => src.animations.find((a) => a.name === k), moves = own('idle') && own('run') && own('cheer') ? null : await once(V, './chars/moves');
  const m = SK.clone(src.scene), group = new T.Group(); group.add(m); m.updateMatrixWorld(true);
  m.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); n.frustumCulled = false; n.castShadow = true; } });
  const mixer = new T.AnimationMixer(m), acts = {};
  for (const k of ['idle', 'run', 'cheer']) {
    let clip = own(k); const key = row.file + ' ' + k;
    if (!clip || k === 'run') { if (!baked.has(key)) baked.set(key, transfer(T, SK, clip ? src : moves, src, k, row.wide)); clip = baked.get(key); }   // the run always: it leaned too far forward for these big heads
    acts[k] = mixer.clipAction(clip);
  }
  acts.idle.play(); mixer.update(0); m.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(m, true), k = H / (b.max.y - b.min.y); m.scale.multiplyScalar(k); m.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k);
  let cur = acts.idle, left = 0;
  const to = (a) => { if (a === cur) return; a.reset().setEffectiveWeight(1).fadeIn(0.15).play(); cur.fadeOut(0.15); cur = a; };
  const cheer = () => { acts.cheer.setLoop(T.LoopOnce, 1); acts.cheer.clampWhenFinished = true; to(acts.cheer); acts.cheer.reset().play(); left = Math.min(2.5, acts.cheer.getClip().duration); };
  return {group, update(dt, t, run) { if (left > 0 && !run) left -= dt; else { left = 0; to(run ? acts.run : acts.idle); } mixer.update(dt); }, emote: cheer, strike: cheer, flinch() {}, dispose() { mixer.stopAllAction(); }};
}
