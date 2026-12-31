// Every foe walks and stands like somebody (anim/style.js): the posture and the shoulder swing of a recorded walking style over the game's own moves.
// The rules, the speeds and the feet's timing are not touched. A blow, a hit, a fall and a jump always win: the style lets go within 0.08 s.
// ?style=0: everybody moves alike, as before.
import {loadClips} from '../anim/anim.js';
import {makeStyle, styledLegs, poseAt, styleUrl} from '../anim/style.js';
export const STYLE_ON = !/[?&]style=0/.test(globalThis.location?.search || '');
// name: the style; k: how much of it; legs: also its own steps at walking speed; guard: the arms he holds up when he squares up, from which style, how much;
// up: his head is lifted this much (nobody looks at the ground); low: his fists hang this much lower (radians at the upper arm); rest: what he does when he has to wait
// Mother Iron (crumb) has none: her arms belong to the club, and what was left did not show.
export const STYLES = {
  pigeon:  {name: 'crouched', k: 1, up: 0.22, legs: true, low: 0.55, rest: ['h_shrug']},                              // Dock Rat: a sneak, head pushed forward, hands low
  baker:   {name: 'heavyset', k: 1, up: 0.34, low: 0.45, rest: ['h_hips']},   // Butcher: a heavy man, wide shoulders, fists low
  karate:  {name: 'proud', k: 1, guard: 'swat', gk: 0.85, rest: ['taunt_come']},                  // Suit: chest out, one long arm in front
  presser: {name: 'swing_shoulders', k: 0.9, up: 0.12, guard: 'punch', gk: 0.7, rest: ['taunt_come', 'h_hips']},   // Enforcer: a bully's shoulders, both fists at the chin
  bigcoo:  {name: 'swing_shoulders', k: 1, up: 0.3, guard: 'heavyset', gk: 0.6, rest: ['taunt_come']},     // Big Cole
  auditor: {name: 'march', k: 1, low: 0.4, rest: ['h_watch']},                                            // The Auditor: upright and exact, looks at his watch
  starch:  {name: 'lean_back', k: 1, low: 0.55, rest: ['h_watch', 'h_shrug']},                   // Silas Starch: leans back, in no hurry
};
const lib = {}, asked = new Map(), ready = new Set(), made = new Map();
const get = (name) => { if (!asked.has(name)) asked.set(name, loadClips(styleUrl(name)).then((l) => Object.assign(lib, l))); return asked.get(name); };
/** Fetches one kind's style the first time such a foe is on the street; until it is here he walks as before. */
export function wantStyle(kind, clips) {
  const c = STYLES[kind]; if (!STYLE_ON || !c || c.asked) return; c.asked = true;
  Promise.all(['neutral', c.name, ...(c.guard ? [c.guard] : []), ...c.rest.filter((n) => /^h_/.test(n))].map(get)).then(() => {
    for (const n of c.rest) if (lib[n]) clips[n] = lib[n];
    if (c.legs) { const legs = styledLegs(lib, c.name, clips.walk, 'legs_' + kind); clips[legs.name] = legs; }
    if (!made.has(c.name)) made.set(c.name, makeStyle(lib, c.name, clips.walk));
    ready.add(kind);
  }).catch((e) => console.warn(`Suds & Thunder: the walking style of ${kind} did not load, he walks like everybody`, e));
}
export const styleReady = (kind) => ready.has(kind);
/** The foes' movement graph with this kind's own steps in it. */
export function graphFor(kind, graph, clips) {
  const legs = clips['legs_' + kind]; if (!legs || !STYLES[kind]?.legs) return graph;
  const g = JSON.parse(JSON.stringify(graph)); g.states.loco.samples[0] = {clip: legs.name, speed: legs.speed, duration: legs.duration}; return g;
}
const S = new Float32Array(83), ARM0 = 6, ARM1 = 13;
const toward = (x, to, dt, up, down) => { const d = to - x, s = dt / (d > 0 ? up : down); return Math.abs(d) <= s ? to : x + Math.sign(d) * s; };
function mixArm(P, j, k) { const i = 3 + j * 4, g = P[i] * S[i] + P[i + 1] * S[i + 1] + P[i + 2] * S[i + 2] + P[i + 3] * S[i + 3] < 0 ? -k : k; let l = 0;
  for (let c = 0; c < 4; c++) { P[i + c] = P[i + c] * (1 - k) + S[i + c] * g; l += P[i + c] ** 2; } l = 1 / (Math.sqrt(l) || 1); for (let c = 0; c < 4; c++) P[i + c] *= l; }
/** One foe, one frame. p.sty holds the weights; returns the pose edit (with `next` on top of it), or next alone. */
export function styleStep(p, f, dt, {next, bend, moving, speed, waiting}) {
  const c = ready.has(p.kind) && STYLES[p.kind]; if (!c || f.team !== 1 || f.player >= 0) return next;
  const q = p.sty ||= {body: 0, arms: 0, guard: 0, walk: 0, t: (p.actor.seed || 0) % 6, rest: null, next: 1.5 + ((p.actor.seed || 0) % 3), n: Math.floor(p.actor.seed || 0)};
  const s = f.state, free = (s === 'idle' || s === 'walk') && !f.zh && p.actor.state !== 'ragdoll' && !p.actor.reacting && !(p.cheer > 0), up = free && f.guardUp, a = p.actor;
  // waiting: a small thing of his own, and only while nothing else is going on
  q.next -= dt;
  if (q.rest && (s !== 'idle' || !waiting || q.rest.leaving)) { if (!q.rest.leaving) { q.rest.out = 0.12; a.stopLayer(q.rest.name); } q.rest = null; }
  else if (!q.rest && free && s === 'idle' && waiting && q.next <= 0 && c.rest.length && !f.hold) { q.rest = a.playLayer(c.rest[q.n++ % c.rest.length], {fade: 0.22, out: 0.25, speed: 1.35}); q.next = 4 + (q.n * 2.7) % 3; }
  const body = free ? 1 : s === 'block' ? 0.5 : 0, arms = !free || f.hold || q.rest ? 0 : up ? 0 : 1, guard = up && !f.hold && !q.rest ? 1 : 0;
  q.body = toward(q.body, body, dt, 0.3, 0.08); q.arms = toward(q.arms, arms, dt, 0.35, 0.08); q.guard = toward(q.guard, guard, dt, 0.35, 0.08);
  q.walk = toward(q.walk, moving ? Math.min(1, speed / 0.9) : 0, dt, 0.25, 0.25); q.t += dt; q.run = toward(q.run || 0, moving ? Math.max(0, Math.min(1, (speed - 1.5) / 1)) : 0, dt, 0.3, 0.3);   // running: his own arms help, but the run's arms lead
  if (q.body + q.arms + q.guard < 0.01) return next;
  const st = made.get(c.name), gc = c.guard && lib[`s_${c.guard}_idle`];
  return (P) => {
    const phase = p.clip === 'box' && p.boxTr ? p.boxTr.t / p.boxTr.clip.duration : p.sm ? p.sm.phase : 0;
    if (gc && q.guard > 0.01) { poseAt(gc, q.t / gc.duration, S); for (let j = ARM0; j <= ARM1; j++) mixArm(P, j, q.guard * c.gk); }
    st.apply(P, {phase, walk: q.walk, t: q.t, body: q.body * c.k, arms: q.arms * Math.min(1, c.k) * (1 - 0.45 * q.run)});
    if (c.low && q.guard > 0.01) { bend(P, 'LeftArm', c.low, 0, 0, q.guard); bend(P, 'RightArm', c.low, 0, 0, q.guard); }
    if (c.up) bend(P, 'Head', -c.up, 0, 0, q.body);
    if (next) next(P);
  };
}
