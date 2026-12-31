// The people of the lobby do not all move alike (LACKS-59): each human-shaped body gets its own walk, its own way to stand and one or two small
// habits while it stands. Recorded walking styles (anim/clips/styles/, anim/style.js) are baked once onto a body's own bones and played by a plain mixer,
// so a frame costs what it cost before. Files are fetched some seconds after the hall is up, a style's own only (about 20 KB each).
// The cute round characters keep their hops. ?style=0: everybody as before.
let Actor, loadClips, wholeStyle, styleUrl;   // the animation code comes with the styles, not with the hall
let code = null; const getCode = () => code ||= Promise.all([import('../anim/anim.js'), import('../anim/style.js')]).then(([a, s]) => { ({Actor, loadClips} = a); ({wholeStyle, styleUrl} = s); });
export const STYLE_ON = !/[?&]style=0/.test(globalThis.location?.search || '');
// style: walk and stand; k: how much of the bend in the back and neck; habits: played once now and then while standing (kids and big heads: none with a hand near the face); quick: steps faster than the recording
export const WHO = {
  mags: {style: 'strutting', k: 0.6, habits: ['h_hips', 'h_shrug'], quick: 1.35}, dez: {style: 'hands_in_pockets', k: 0.2, habits: ['h_shrug']}, wren: {style: 'elated', habits: ['h_shrug'], quick: 0.85},
  'nana-bea': {style: 'depressed', k: 0.35, habits: ['h_stretch', 'h_hips'], quick: 1.2}, butcher: {style: 'heavyset', k: 0.4, habits: ['h_hips', 'h_stretch']}, coach: {style: 'akimbo', k: 0.5, habits: ['h_watch']}, suit: {style: 'arms_folded', k: 0.4, habits: ['h_watch']},
  'show-host': {style: 'proud', habits: ['h_watch', 'h_shrug']}, 'show-hostess': {style: 'akimbo', k: 0.4, habits: ['h_sass', 'h_shrug'], quick: 1.1}, 'show-red': {style: 'elated', habits: ['h_stretch'], quick: 0.85}, 'show-blue': {style: 'hands_in_pockets', k: 0.2, habits: ['h_shrug', 'h_watch']},
};
// the hall's strollers wear a hero's body and often hold a weapon: only styles that leave the hands beside the body
export const STROLL = [{style: 'proud', habits: ['h_hips']}, {style: 'heavyset', habits: ['h_hips']}, {style: 'swing_shoulders', habits: []}];
const START = 4000;   // ms after this file ran before anything is fetched: the hall and the player come first
const born = Date.now(), lib = {}, asked = new Map(), made = new Map(), baked = new Map();
const get = (n) => { if (!asked.has(n)) asked.set(n, loadClips(styleUrl(n)).then((l) => Object.assign(lib, l))); return asked.get(n); };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

// one recorded clip as a three.js clip for this body. The body must be at rest (no mixer writing on it).
function bake(T, actor, clip, up) {
  const n = clip.frames + (clip.loop ? 1 : 0), size = clip.pose.length / clip.frames, bones = actor.chain.filter((c) => c.j >= 0).map((c) => c.o), times = new Float32Array(n), q = bones.map(() => new Float32Array(n * 4)), hip = new Float32Array(n * 3);
  for (let f = 0; f < n; f++) {
    const at = (f % clip.frames) * size; actor.pose.set(clip.pose.subarray(at, at + size)); actor._writePose(); times[f] = f / clip.fps;
    bones.forEach((b, i) => { const Q = q[i], o = f * 4, r = b.quaternion, s = f && Q[o - 4] * r.x + Q[o - 3] * r.y + Q[o - 2] * r.z + Q[o - 1] * r.w < 0 ? -1 : 1; Q[o] = r.x * s; Q[o + 1] = r.y * s; Q[o + 2] = r.z * s; Q[o + 3] = r.w * s; });
    actor.hipNode.position.toArray(hip, f * 3); for (let k = 0; k < 3; k++) hip[f * 3 + k] += up[k];
  }
  const tracks = bones.map((b, i) => new T.QuaternionKeyframeTrack(b.name + '.quaternion', times, q[i])); tracks.push(new T.VectorKeyframeTrack(actor.hipNode.name + '.position', times, hip));
  for (const f of actor.fingers) tracks.push(new T.QuaternionKeyframeTrack(f.o.name + '.quaternion', [0], f.o.quaternion.toArray()));
  return new T.AnimationClip(clip.name, (n - 1) / clip.fps, tracks);
}
// how fast this very body has to travel so that its standing foot stays on its spot: the way back of the ball of the foot while it is down, the middle value over the round
// (long and short legs differ too much for the recording's number)
const toes = (actor) => ['Left', 'Right'].map((s) => { const f = actor.bones[s + 'Foot']; return f && (f.children.find((c) => c.isBone) || f); });
function footPace(T, actor, clip, group) {
  const feet = toes(actor), size = clip.pose.length / clip.frames, v = new T.Vector3(), at = [[], []]; if (!feet[0] || !feet[1]) return {speed: 0, low: null};
  for (let f = 0; f <= clip.frames; f++) { const o = (f % clip.frames) * size; actor.pose.set(clip.pose.subarray(o, o + size)); actor._writePose(); group.updateMatrixWorld(true); feet.forEach((b, i) => { b.getWorldPosition(v); at[i].push([v.x, v.y, v.z]); }); }
  const all = []; for (const r of at) { const low = Math.min(...r.map((p) => p[1])) + 0.012 * actor.size; for (let f = 1; f < r.length; f++) if (r[f][1] < low && r[f - 1][1] < low) all.push(Math.hypot(r[f][0] - r[f - 1][0], r[f][2] - r[f - 1][2]) * clip.fps); }
  all.sort((a, b) => a - b); return {speed: all.length ? all[all.length >> 1] : 0, low: Math.min(...at.flat().map((p) => p[1]))};
}

/**
 * Gives a body its style. group: what the lobby moves and turns; rest(): stops the body's own animation, puts its bones back at rest and tells how high its toes were; key: the body's name.
 * Resolves (some seconds later) to {pace, update(dt, walking, speed)} or null when the body cannot take it. pace: world units a second at which its feet do not slide.
 */
export async function giveStyle(T, group, who, key, rest, alive = () => true) {
  if (!STYLE_ON || !who) return null;
  try {
    await nap(Math.max(0, START - (Date.now() - born))); if (!alive()) return null;
    await getCode(); await Promise.all(['neutral', 'plain', who.style, ...who.habits].map(get)); if (!alive()) return null;
    const sk = who.style + ' ' + (who.k ?? 1);
    if (!made.has(sk)) { made.set(sk, wholeStyle(lib, who.style, lib.walk, lib.stand, who.k ?? 1)); await nap(30); if (!alive()) return null; }
    const st = made.get(sk), kk = key + ' ' + sk;
    const yaw = group.rotation.y; group.rotation.y = 0; const own = rest(); group.updateMatrixWorld(true);   // own: how high its toes are when it stands in its old way
    let clips = baked.get(kk); const actor = new Actor(T, group, lib, {life: false, turn: false, fists: 0.35, seed: 1});
    if (!clips) {
      // a body with short or bent legs is lifted (or let down) until its toes are where they were in its old way of standing
      const p = actor.hipNode.parent, up = (low) => { if (low === null || !isFinite(own)) return [0, 0, 0]; p.updateWorldMatrix(true, false); return p.worldToLocal(new T.Vector3(0, own - low, 0)).sub(p.worldToLocal(new T.Vector3())).toArray(); };
      const m = footPace(T, actor, st.walk, group), on = up(footPace(T, actor, st.idle, group).low);
      clips = {pace: m.speed || st.walk.speed * actor.size / 0.84, walk: bake(T, actor, st.walk, up(m.low)), idle: bake(T, actor, st.idle, on)}; for (const h of who.habits) clips[h] = bake(T, actor, lib[h], on); baked.set(kk, clips); }
    group.rotation.y = yaw; const {pace, ...takes} = clips;
    const mixer = new T.AnimationMixer(group), act = {}; for (const [k, c] of Object.entries(takes)) { act[k] = mixer.clipAction(c); if (/^h_/.test(k)) act[k].setLoop(T.LoopOnce, 1); }
    let cur = act.idle, left = 0, next = 3 + Math.random() * 6, n = Math.floor(Math.random() * 9);
    const to = (a, fade = 0.28) => { if (a === cur) return; a.reset().setEffectiveWeight(1).fadeIn(fade).play(); cur.fadeOut(fade); cur = a; };
    return {pace: pace * (who.quick || 1), mixer,
      update(dt, walking, speed) {
        if (walking) { left = 0; to(act.walk); act.walk.setEffectiveTimeScale(speed / pace); }
        else if (left > 0) { left -= dt; if (left <= 0) to(act.idle, 0.4); }
        else { to(act.idle); next -= dt; if (next <= 0 && who.habits.length) { const h = who.habits[n++ % who.habits.length]; to(act[h], 0.4); left = clips[h].duration - 0.4; next = 7 + Math.random() * 9; } }
        mixer.update(dt);
      },
      habit() { next = 0; },
      off() { mixer.stopAllAction(); next = 7 + Math.random() * 9; left = 0; }, on() { cur = act.idle; cur.reset().setEffectiveWeight(1).play(); },
      dispose() { mixer.stopAllAction(); }};
  } catch (e) { console.warn('lobby: no walking style for ' + key, e); return null; }
}

/**
 * h: a body of the lobby ({group, update(dt, t, run), emote, ...}). Gives it back with the style on top: update takes the speed too (world units a second);
 * a full run (a player at the stick) and a wave stay the body's own movements unless always is set. Every change of hands is eased over a quarter of a second.
 */
export function withStyle(T, h, who, key, rest, {always = false, ready = () => {}} = {}) {
  if (!STYLE_ON || !who) return h;
  let S = null, on = false, busy = 0, ease = 0, dead = false; const from = new Map(), EASE = 0.25;
  const hold = () => { h.group.traverse((o) => { if (o.isBone) { const q = from.get(o); if (q) q.copy(o.quaternion); else from.set(o, o.quaternion.clone()); } }); ease = EASE; };
  const standing = () => { for (let i = 0; i < 5; i++) h.update(0.2, 0, false); h.group.updateMatrixWorld(true); const v = new T.Vector3(); let y = Infinity; h.group.traverse((o) => { if (o.isBone && /(Left|Right)Foot$/.test(o.name)) y = Math.min(y, (o.children.find((c) => c.isBone) || o).getWorldPosition(v).y); }); return y; };
  giveStyle(T, h.group, who, key, () => { hold(); const low = standing(); rest(); return low; }, () => !dead).then((s) => { S = s; if (s) ready(s); });
  return {...h, get styled() { return S; },
    update(dt, t, run, speed) {
      busy = Math.max(0, busy - dt); const want = !!S && (always || busy <= 0 && (!run || speed > 0 && speed < S.pace * 1.8));
      if (want !== on) { hold(); on = want; if (on) S.on(); else S.off(); }
      if (on) S.update(dt, run, speed || S.pace); else h.update(dt, t, run);
      if (ease > 0) { ease -= dt; const k = Math.max(0, ease / EASE), e = k * k * (3 - 2 * k); for (const [b, q] of from) b.quaternion.slerp(q, e); }
    },
    emote() { if (S && always) { S.habit(); return; } busy = 2.4; h.emote && h.emote(); }, strike() { busy = 2.4; h.strike && h.strike(); }, flinch() { h.flinch && h.flinch(); },
    dispose() { dead = true; if (S) S.dispose(); h.dispose && h.dispose(); }};
}
