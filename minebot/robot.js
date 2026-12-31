// The robot's character: what it feels, as a pose and a voice. Pure logic (no DOM, no three.js), so node can test it.
// play(name) starts an act, tick(dt) returns the pose of this frame, view3d.js puts it on the model, index.html plays the voice.
const mix = (a, b, u) => a + (b - a) * u, soft = (u) => u * u * (3 - 2 * u);
// a value over time: [seconds, value] in order, softly from one to the next
export const curve = (t, ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return mix(ks[i - 1][1], ks[i][1], soft((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]))); return ks[ks.length - 1][1]; };
// a jump: crouch, up, down, land. u 0..1 of the whole thing; h = how high
const hop = (o, u, h) => { if (u <= 0 || u >= 1) return; if (u < 0.28) { o.sy *= 1 - 0.17 * Math.sin(u / 0.28 * Math.PI); return; } if (u < 0.75) { const a = (u - 0.28) / 0.47; o.y += h * 4 * a * (1 - a); o.sy *= 1 + 0.12 * Math.abs(Math.sin(a * 6.283)); return; } o.sy *= 1 - 0.18 * Math.sin((u - 0.75) / 0.25 * Math.PI); };
// y metres up, sy height (squash), pitch nose up, roll, yaw, flip = turns backwards, lids: how far each half shell covers the eye (half each = shut), pup = size of the pupil, gaze [side, up], face = how far it turns to the player, sign over its head
export const REST = {y: 0, sy: 1, pitch: 0, roll: 0, yaw: 0, flip: 0, lidU: null, lidL: null, pup: null, gx: 0, gy: 0, gw: 0, face: 0, lamp: null, sign: '', arms: 0};
export const HELLO = 4.6;
// acts the picture comes nearer for
export const NEAR = new Set(['beg', 'pat', 'tickle', 'wow', 'cheer', 'hi']);
/* act: how long, how important (a bigger one takes over), what it looks like, what it says (seconds, phrase) */
export const ACTS = {
  // the first time you meet: it sleeps, one eye opens, it looks about, it sees you
  hello: {d: HELLO, p: 9, say: [[0.55, 'servo'], [1.1, 'yawn'], [2.0, 'hm'], [2.55, 'hm2'], [3.05, 'oh'], [3.65, 'hello']], f(o, t) {
    o.face = 1; o.gw = 1; const w = curve(t, [[0, 0.76], [0.6, 0.76], [1.25, 0.94], [1.6, 0.9], [1.85, 1.05], [2, 1]]); o.sy = w; o.pitch = curve(t, [[0, -0.2], [0.6, -0.2], [1.3, 0.1], [1.9, 0]]);
    o.lidU = curve(t, [[0, 0.54], [0.7, 0.54], [1.0, 0.36], [1.25, 0.4], [1.42, 0.54], [1.6, 0.54], [1.74, 0]]); o.lidL = curve(t, [[0, 0.52], [0.7, 0.52], [1.0, 0.36], [1.25, 0.4], [1.42, 0.52], [1.6, 0.52], [1.74, 0]]); o.pup = curve(t, [[0, 0.7], [1.7, 0.7], [1.85, 0.45], [2.9, 0.7], [3.05, 0.4], [3.3, 1.5]]);
    o.lamp = t < 0.6 ? 0 : t < 1.25 ? (Math.sin(t * 47) > 0.1 ? 1 : 0) : 1; o.gx = curve(t, [[1.85, 0], [2.02, -0.85], [2.42, -0.85], [2.58, 0.85], [2.9, 0.85], [3.05, 0]]); o.gy = curve(t, [[2.9, 0], [3.05, 0.3]]); o.yaw = curve(t, [[1.95, 0], [2.15, 0.35], [2.45, 0.35], [2.7, -0.35], [2.92, -0.35], [3.06, 0]]); o.roll = curve(t, [[3.3, 0], [3.5, 0.16], [3.75, 0]]);
    hop(o, (t - 3.0) / 0.42, 0.2); hop(o, (t - 3.65) / 0.36, 0.34); hop(o, (t - 4.0) / 0.36, 0.34); if (t > 3.65) o.lidL = 0.32; if (t > 3.02 && t < 3.6) o.sign = 'bang'; }},
  hi: {d: 1.0, p: 9, say: [[0.1, 'hello']], f(o, t) { o.face = 1; o.gw = 1; o.gy = 0.25; o.pup = 1.3; o.lidL = 0.3; hop(o, (t - 0.1) / 0.4, 0.34); hop(o, (t - 0.5) / 0.4, 0.34); }},
  // a rock is dug out: a little hop of its own
  crack: {d: 0.5, p: 1, say: [[0.02, 'yep']], f(o, t) { o.pup = 1.25; hop(o, t / 0.5, 0.26); o.roll = 0.14 * Math.sin(t / 0.5 * 6.283); }},
  // a new kind of ore: it cannot believe it
  wow: {d: 1.5, p: 3, say: [[0.05, 'oh'], [0.7, 'wow']], f(o, t) { o.face = 0.6; o.gw = 0.7; o.gy = 0.1; o.lidU = 0; o.lidL = 0; o.pup = curve(t, [[0, 0.45], [0.3, 0.45], [0.6, 1.7]]); o.pitch = curve(t, [[0, 0], [0.15, 0.24], [0.6, 0.2], [0.8, 0]]); hop(o, (t - 0.7) / 0.38, 0.4); hop(o, (t - 1.08) / 0.38, 0.4); }},
  // something of yours was built: looks up at you, nods twice
  nod: {d: 0.95, p: 2, say: [[0.12, 'yes']], f(o, t) { o.face = 0.9; o.gw = 1; o.gy = 0.2; o.lidL = 0.34; o.pup = 1.15; o.pitch = -0.24 * Math.max(0, Math.sin(t / 0.95 * 12.566)); o.sy = 1 - 0.07 * Math.max(0, Math.sin(t / 0.95 * 12.566)); }},
  // it brought the first ore home and waits to be praised, for as long as it takes
  beg: {d: 1e9, p: 2, say: [[0.1, 'please']], loop: 2.4, f(o, t) { const u = t % 1.2; o.face = 1; o.gw = 1; o.gy = 0.32; o.lidU = 0; o.lidL = 0.12; o.pup = 1.5; o.roll = 0.13 * Math.sin(t * 5.24); if (u < 0.36) hop(o, u / 0.36, 0.16); o.sign = 'heart'; }},
  // praised: one somersault for joy
  pat: {d: 1.75, p: 8, say: [[0.02, 'giggle'], [0.62, 'joy']], hearts: 1, f(o, t) { o.face = 1; o.gw = 1; o.gy = 0.2; o.lidL = 0.42; o.pup = 1.4; if (t < 0.3) o.roll = 0.2 * Math.sin(t / 0.3 * 12.566); hop(o, (t - 0.25) / 0.85, 1.0); o.flip = curve(t, [[0.42, 0], [0.92, 1]]); if (o.flip >= 1) o.flip = 0; hop(o, (t - 1.15) / 0.36, 0.22); }},
  // patted again and again it only giggles
  tickle: {d: 0.8, p: 7, say: [[0.01, 'giggle']], hearts: 1, f(o, t) { o.face = 1; o.gw = 1; o.gy = 0.2; o.lidU = 0.12; o.lidL = 0.5; o.pup = 1.1; o.roll = 0.22 * Math.sin(t * 24) * (1 - t / 0.8); hop(o, t / 0.8, 0.22); }},
  // they are coming: it jumps, looks at them, looks at you
  fright: {d: 1.35, p: 6, say: [[0.02, 'eek']], f(o, t) { o.lidU = 0; o.lidL = 0; o.pup = 0.38; o.sign = 'bang'; hop(o, t / 0.4, 0.5); o.face = curve(t, [[0, 0.2], [0.7, 0.2], [0.85, 1]]); if (t > 0.4) { o.roll = 0.035 * Math.sin(t * 75); o.sy = 0.93; } o.gw = t > 0.8 ? 1 : 0; o.gy = 0.3; }},
  // the wave is beaten: a dance
  cheer: {d: 2.3, p: 5, say: [[0.05, 'joy'], [1.0, 'hello'], [1.6, 'joy']], hearts: 0, f(o, t) { o.face = 1; o.gw = 1; o.gy = 0.15; o.lidL = 0.4; o.pup = 1.3; hop(o, t / 0.42, 0.45); hop(o, (t - 0.42) / 0.42, 0.45); o.yaw = curve(t, [[0.9, 0], [1.5, 6.2832]]) % 6.2832; if (t > 0.9 && t < 1.5) o.y += 0.12; o.roll = t > 1.5 && t < 2.1 ? 0.24 * Math.sin((t - 1.5) * 15.7) : 0; hop(o, (t - 1.9) / 0.4, 0.4); }},
};
/* the voice: [seconds, speed, loudness, sound] of one syllable after another */
export const VOICE = {
  servo: [[0, 1, 1, 'bot_hum']], yawn: [[0, 0.72, 0.8, 'bot_dn']], hm: [[0, 0.94, 0.7]], hm2: [[0, 1.06, 0.7, 'bot_up']], oh: [[0, 1.5, 1.1, 'bot_up']], hello: [[0, 1, 1], [0.14, 1.26, 1], [0.28, 1.5, 1.1, 'bot_up']], yep: [[0, 1.26, 0.55, 'bot_up']], yes: [[0, 1.12, 0.8], [0.16, 1.4, 0.9]],
  wow: [[0, 1.2, 1], [0.1, 1.42, 1], [0.2, 1.6, 1], [0.32, 1.78, 1, 'bot_up']], please: [[0, 1.33, 0.7], [0.18, 1.12, 0.7], [0.36, 1.33, 0.8, 'bot_up']], giggle: [[0, 1.6, 0.8], [0.08, 1.8, 0.8], [0.16, 1.6, 0.8], [0.24, 1.8, 0.8]], joy: [[0, 1.26, 1], [0.1, 1.5, 1], [0.2, 1.68, 1], [0.34, 2, 1.1, 'bot_up']], eek: [[0, 1.9, 1.1, 'bot_dn'], [0.16, 1.5, 1, 'bot_dn']],
};
export function createRobot(speak = () => {}) {
  let cur = null, t = 0, said = 0, loop = 0, wait = null, last = -9, clock = 0; const pose = {...REST};
  const api = {
    get act() { return cur; }, get time() { return t; }, pose,
    // starts an act unless a more important one runs; a small one is not played more often than every 1.6 s
    play(n, later = 0) { if (later) { wait = [n, later]; return true; } const a = ACTS[n]; if (cur && ACTS[cur].p > a.p) return false; if (a.p <= 1 && clock - last < 1.6) return false; last = clock; cur = n; t = said = loop = 0; return true; },
    stop(n) { if (!n || cur === n) cur = null; if (!n) wait = null; },
    tick(dt) {
      clock += dt; if (wait && (wait[1] -= dt) <= 0) { const n = wait[0]; wait = null; api.play(n); }
      Object.assign(pose, REST); if (!cur) return pose; const a = ACTS[cur]; t += dt; if (t >= a.d) { cur = null; return pose; }
      const u = a.loop ? t % a.loop : t; if (a.loop && u < loop) said = 0; loop = u; while (said < a.say.length && a.say[said][0] <= u) speak(a.say[said++][1]);
      a.f(pose, t); return pose;
    },
  };
  return api;
}
