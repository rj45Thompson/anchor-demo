// How a hero stands when nobody is near, by place, with a small thing of his own every few seconds; bent over when little health is left. And the clock of a blow: slow load, fast strike, a moment in the hit, quick way back.
// Only the drawing: the rules, the moment of the hit and the feet are not touched. The recordings are the small files of anim/clips/styles, fetched when first wanted.   ?stand=0: as before
import {loadClips} from '../anim/anim.js';
import {styleUrl} from '../anim/style.js';
const OFF = /[?&]stand=0/.test(globalThis.location?.search || ''), NEAR = 5.5;
const AT = {spin: 'akimbo', yards: 'arms_folded', market: 'neutral', ledger: 'hands_in_pockets', tower: 'proud', oddshop: 'hands_in_pockets', laundry: 'akimbo'}, NEXT = {akimbo: 'neutral', arms_folded: 'akimbo', neutral: 'hands_in_pockets', hands_in_pockets: 'arms_folded', proud: 'akimbo'};
const HABITS = ['h_stretch', 'h_watch', 'h_shrug'], asked = new Set();
function want(name, clips) {
  if (asked.has(name)) return; asked.add(name);
  loadClips(styleUrl(name)).then((l) => Object.assign(clips, l)).catch((e) => console.warn(`Suds & Thunder: the stance ${name} did not load`, e));
}
/** True while the hero stands in his own way (then nothing else moves him). p: the drawn body, f: the fighter, g: the game. */
export function standStep(p, f, g, dt, maxHp) {
  if (OFF || f.player < 0 || !g || g.versus) return false;
  const a = p.actor, S = p.stand ||= {calm: 0, t: 0, n: 0, clip: null, habit: null};
  const name = AT[g.area] && (f.player ? NEXT[AT[g.area]] : AT[g.area]); if (!name) return false;
  want(name, a.clips); for (const h of HABITS) want(h, a.clips);
  const still = f.state === 'idle' && !f.hold && f.held == null && !a.reacting && !(p.cheer > 0) && Math.hypot(f.vx, f.vz) < 0.3 && !g.door;
  if (!still || g.fighters.some((o) => o.team !== f.team && !o.away && o.state !== 'ko' && Math.abs(o.x - f.x) < NEAR)) { S.calm = 0; S.clip = S.habit = null; return false; }
  S.calm += dt; if (S.calm < 0.45) return false;
  const low = f.hp < maxHp * 0.3, idle = `s_${name}_idle`, go = (c, o) => { if (a.layered) a.stopLayer(); p.guard = null; S.clip = c; p.clip = 'stand'; if (p.sm) p.sm.state = null; return a.play(c, o); };
  if (low && a.clips.r_gut_h) {   // bent over his middle, breathing hard
    if (S.clip !== 'r_gut_h') { S.tr = go('r_gut_h', {from: 0.445, speed: 0, fade: 0.4}); S.habit = null; }
    S.tr.t = 0.445 + 0.035 * Math.sin(S.calm * 3.4); return true;
  }
  if (S.habit && S.habit.t < S.habit.clip.duration - 0.25) return true;
  if (S.habit) { S.habit = null; S.t = 0; }
  if (!a.clips[idle]) return false;
  if (S.clip !== idle) go(idle, {fade: 0.4, from: S.calm % 1});
  S.t += dt;
  if (S.t > 5 + S.n % 3) { const h = HABITS[(S.n++ + f.player) % HABITS.length]; S.t = 0; if (a.clips[h]) S.habit = go(h, {fade: 0.35}); }
  return true;
}
/** The clock of a blow. Start it with the track that plays, then call blowClock every frame before the body moves. */
export function blowStart(tr, f, hitAt) { const c = tr?.clip.contact; if (OFF || c == null) return null; const hit = hitAt - f.t; return {tr, from: tr.t, contact: c, t0: f.t, hit, was: tr.speed, load: hit > 0.13 && f.move !== 'jumpkick', p: f.player >= 0 ? 1.7 : 1.45}; }
export function blowClock(q, f, dt) {
  if (!q || dt <= 0) return;
  const u = (f.t - q.t0) / q.hit;
  if (u < 1) { if (!q.load) return; const k = u < 0.35 ? 0.5 * u : 0.175 + 0.825 * Math.pow((u - 0.35) / 0.65, q.p), to = q.from + (q.contact - q.from) * k; q.tr.windup = 1; q.tr.speed = Math.max(0, to - q.tr.t) / dt; }
  else { if (q.tr.t < q.contact) { q.tr.t = q.contact; } q.tr.windup = 1; q.tr.speed = f.t - q.t0 - q.hit < 0.055 ? 0.45 : 1.4; }
}
