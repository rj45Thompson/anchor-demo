// The lobby's own characters (RJ 12-24: "way more characters to choose from. Cute ones too"). They are only a look in the halls and have nothing to do
// with Void Titan's heroes (ROSTER): numbers from CHAR0 up, in this order for ever, because saves keep the number. New ones go at the end.
// Everything is loaded only when somebody wears it. A character without movements of its own takes chars/moves.glb (same 65 bones).
import {WHO, withStyle} from './walkstyle.js';   // the human-shaped ones walk and stand in their own way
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
  {id: 'cat', n: 'Cat', group: 'CUTE', col: '#ffb46a', file: './play3d/models/prize-cat', move: 'hop'},
  {id: 'duck', n: 'Duck', group: 'CUTE', col: '#ffd84a', file: './play3d/models/prize-duck', move: 'hop'},
  {id: 'dino', n: 'Dino', group: 'CUTE', col: '#6fd08a', file: './play3d/models/prize-dino', move: 'hop'},
  {id: 'cubby', n: 'Cubby', group: 'CUTE', col: '#c98a5a', file: './play3d/models/prize-bear', move: 'hop'},
  {id: 'axolotl', n: 'Axolotl', group: 'CUTE', col: '#8fe0b8', file: './chars/axolotl', move: 'hop'},
  {id: 'octopus', n: 'Octopus', group: 'CUTE', col: '#b98aff', file: './chars/octopus', move: 'slide'},
  {id: 'mole', n: 'Mole', group: 'SILLY', col: '#b98a6a', file: '../whomp/models/mole-normal', move: 'hop'},
  {id: 'miner', n: 'Miner Mole', group: 'SILLY', col: '#ffc23a', file: './chars/miner', move: 'hop'},
  {id: 'goldie', n: 'Gold Mole', group: 'SILLY', col: '#ffd23f', file: '../whomp/models/mole-golden', move: 'hop'},
  {id: 'ghost', n: 'Ghost', group: 'SILLY', col: '#d8e6ff', file: './play3d/models/prize-ghost', move: 'float'},
  {id: 'robot', n: 'Robot', group: 'SILLY', col: '#7fc8ff', file: './play3d/models/prize-robot', move: 'hop', stiff: 0.45},
  {id: 'puff', n: 'Puff', group: 'SILLY', col: '#a06be0', file: '../ogtd/assets/models/monsters/puff', move: 'float'},
  {id: 'blobbo', n: 'Blobbo', group: 'SILLY', col: '#ff9a3a', file: '../ogtd/assets/models/monsters/low/blobbo', move: 'hop'},
  {id: 'shellback', n: 'Shelly', group: 'SILLY', col: '#4a90ff', file: '../ogtd/assets/models/monsters/low/shellback', move: 'crawl', yaw: -Math.PI / 2},
  {id: 'zippit', n: 'Zippit', group: 'SILLY', col: '#ffb03a', file: '../ogtd/assets/models/monsters/low/zippit', move: 'hop'},
  // cast-1 (arcade/chars/new/CAST1_ROWS.js, 12-29): appended at the end, saved numbers never move. runner-green and runner-red last.
  {id: 'mags', n: 'Mags', group: 'SUDS CREW', col: '#c94a4a', file: './chars/new/mags', wide: 0.5},
  {id: 'dez', n: 'Dez', group: 'SUDS CREW', col: '#c0722b', file: './chars/new/dez', wide: 0.5},
  {id: 'wren', n: 'Wren', group: 'SUDS CREW', col: '#e0a030', file: './chars/new/wren', wide: 0.5},
  {id: 'nana-bea', n: 'Nana Bea', group: 'SUDS CREW', col: '#8a7aa0', file: './chars/new/nana-bea', wide: 0.5},
  {id: 'butcher', n: 'Butcher', group: 'SUDS CREW', col: '#9a8a70', file: './chars/new/butcher', wide: 0.5},
  {id: 'coach', n: 'Coach', group: 'SUDS CREW', col: '#d0d0d0', file: './chars/new/coach', wide: 0.5},
  {id: 'suit', n: 'Suit', group: 'SUDS CREW', col: '#556', file: './chars/new/suit', wide: 0.5},
  {id: 'show-host', n: 'Host', group: 'SHOW PEOPLE', col: '#d4af37', file: './chars/new/show-host'},
  {id: 'show-hostess', n: 'Hostess', group: 'SHOW PEOPLE', col: '#b0308a', file: './chars/new/show-hostess'},
  {id: 'show-red', n: 'Contestant Red', group: 'SHOW PEOPLE', col: '#e03030', file: './chars/new/show-red'},
  {id: 'show-blue', n: 'Contestant Blue', group: 'SHOW PEOPLE', col: '#3a6ae0', file: './chars/new/show-blue'},
  {id: 'runner-blue', n: 'Blue Runner', group: 'CUTE', col: '#3a8ae8', file: '../party/shared/models/lo/runner-blue'},
  {id: 'runner-yellow', n: 'Yellow Runner', group: 'CUTE', col: '#f0c83a', file: '../party/shared/models/lo/runner-yellow'},
  {id: 'runner-green', n: 'Green Runner', group: 'CUTE', col: '#6ac83a', file: '../party/shared/models/lo/runner-green'},
  {id: 'runner-red', n: 'Red Runner', group: 'CUTE', col: '#e84a3a', file: '../party/shared/models/lo/runner-red'},
];
export const TOY_ORDER = ['usagi', 'neko', 'kitsune', 'tanuki', 'sprout-red', 'teddy', 'bunny', 'foxcat', 'frog', 'runner-red', 'runner-blue', 'runner-green', 'runner-yellow'];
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
export function transfer(T, SK, from, onto, k, wide = 0) {   // wide: raised arms go this far outward (radians), past a big square head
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

// A body without bones: it hops, crawls, slides or floats as a whole. The pivot is on the floor; what gets flatter gets wider by as much.
// hop: crouch, off the floor, down with a squash; it turns only in the air. Stopping in mid-air ends the hop first. A small shadow stays on the floor.
const HOP = 0.46, GROUND = 0.3;
function soft(T, m, row, width) {
  const group = new T.Group(), body = new T.Group(), soul = row.move, give = row.stiff || 1; body.add(m); group.add(body);
  const shade = new T.Mesh(new T.CircleGeometry(width * 0.46, 24), new T.MeshBasicMaterial({color: 0x05030e, transparent: true, opacity: 0.38, depthWrite: false})); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.025; group.add(shade);
  let t = Math.random() * 9, ph = 0, on = false, joy = 0, face = null, go = 0;
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  return {group, update(dt, _t, run) {
    t += dt; go += ((run ? 1 : 0) - go) * Math.min(1, dt * 9); joy = Math.max(0, joy - dt);
    const want = group.rotation.y; if (face === null) face = want;
    let y = 0, tall = 1 + Math.sin(t * 2.6) * 0.018 * give, long = 1, lean = 0, roll = Math.sin(t * 1.3) * 0.02 * (1 - go), spin = 0, turn = 10; const off = Math.abs(near(want - face));
    if (soul === 'hop') {
      if (!on && (run || joy > 0 || off > 0.25)) { on = true; ph = 0; }
      if (on) {
        ph += dt / (joy > 0 ? HOP * 1.25 : HOP); const high = joy > 0 ? 0.95 : run ? 0.42 : 0.2;
        if (ph >= 1) { ph -= 1; if (!run && joy <= 0 && off < 0.25) { on = false; ph = 0; } }
        if (on && ph < GROUND) { const k = Math.sin(ph / GROUND * Math.PI); tall = 1 - 0.2 * k * give; turn = 0; }   // on the floor: down and up again
        else if (on) { const k = (ph - GROUND) / (1 - GROUND); y = 4 * k * (1 - k) * high; tall = 1 + 0.1 * Math.abs(1 - 2 * k) * Math.sin(k * Math.PI) * 2 * give; lean = run ? 0.13 * Math.cos(k * Math.PI) : 0; turn = 16; if (joy > 0) spin = k * k * (3 - 2 * k) * Math.PI * 2; }
      }
    } else if (soul === 'float') { y = 0.28 + Math.sin(t * 2.1) * 0.09 + (joy > 0 ? Math.sin(joy * 5) ** 2 * 0.5 : 0); lean = 0.2 * go; spin = joy > 0 ? joy * Math.PI * 2 / 1.1 : 0; }
    else { const w = Math.sin(t * (soul === 'crawl' ? 9 : 6)) * go; long = 1 + 0.09 * w; tall *= 1 - 0.07 * w; if (soul === 'crawl') roll += Math.sin(t * 4.5) * 0.07 * go; else lean = 0.08 * go; if (joy > 0) { tall = 1 + 0.16 * Math.sin(joy * 11); roll = Math.sin(joy * 8) * 0.14; } }
    face += near(want - face) * Math.min(1, dt * turn);
    const wide = 1 / Math.sqrt(tall); body.position.y = y; body.scale.set(wide / Math.sqrt(long), tall, wide * long); body.rotation.set(lean, near(face - want) + spin, roll); const k = Math.max(0.5, 1 - y * 0.55); shade.scale.setScalar(k * wide); shade.material.opacity = 0.38 * k;
  }, emote() { joy = soul === 'hop' ? HOP * 1.25 * 2 - 0.02 : 1.1; if (soul === 'hop') { on = true; ph = 0; } }, strike() { this.emote(); }, flinch() {}, dispose() { shade.geometry.dispose(); shade.material.dispose(); }};
}

// the same handle as view.js showcaseHero: {group, update(dt, t, run), emote, strike, flinch, dispose}
export async function loadChar(V, c) {
  const row = charOf(c), [[T, SK], src] = await Promise.all([lib(), once(V, row.file)]);
  if (row.move) {
    const m = new T.Group(), inner = src.scene.clone(true); inner.rotation.y += row.yaw || 0; m.add(inner); m.updateMatrixWorld(true);   // yaw: a model that does not look forward m.traverse((n) => { if (n.isMesh) { n.material = n.material.clone(); n.frustumCulled = false; n.castShadow = true; } });
    const b = new T.Box3().setFromObject(m, true), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), k = Math.min(H * 0.9 / (b.max.y - b.min.y), 2.3 / w); m.scale.multiplyScalar(k); m.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k);
    return soft(T, m, row, w * k);
  }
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
  const h = {group, update(dt, t, run) { if (left > 0 && !run) left -= dt; else { left = 0; to(run ? acts.run : acts.idle); } mixer.update(dt); }, emote: cheer, strike: cheer, flinch() {}, dispose() { mixer.stopAllAction(); }};
  return withStyle(T, h, WHO[row.id], row.id, () => { mixer.stopAllAction(); left = 0; cur = acts.idle; cur.reset().setEffectiveWeight(1).play(); });
}
