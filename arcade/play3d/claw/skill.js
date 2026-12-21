// The claw's skill grab (BURNDOWN 33): pure rules, no DOM, so node tests them (arcade/tests/claw-skill.mjs).
// Phase A, MASH: press the button over and over to fill the grip-power meter; it leaks when you stop. The level to reach (TARGET) rises with the prize's weight.
// Phase B, WHEEL: a needle circles a dial; press while it is inside the sweet-spot arc to lock the grip. The arc is narrower for heavier prizes, narrowest for the secret one.
// Fake tokens only (the caller spends one through coins.js per try); no money anywhere.
export const GAIN = 0.09, DECAY = 0.24;       // one press adds GAIN; the meter leaks DECAY per second (6 presses/s nets +0.30/s)
export const MASH_TIME = 6, ARM = 0.7, WHEEL_TIME = 6;   // seconds: to fill the meter, before the needle starts (ignores the mashing that is still going), to lock the wheel
export const SECRET_ID = 'secret-prize';
// how hard a prize is: the meter level it needs, the arc width (fraction of the dial) and the needle speed (dial turns per second)
export function difficulty(prize) {
  const secret = !!prize && (prize.id === SECRET_ID || prize.shiny === true), w = secret ? 5.5 : Math.max(1, Math.min(5, (prize && prize.weight) || 2));
  const target = secret ? 0.8 : 0.3 + 0.075 * w;
  const width = secret ? 0.1 : 0.36 - 0.04 * w;
  const speed = secret ? 0.9 : 0.7 + 0.04 * w;
  return {secret, weight: w, target, width, speed};
}
// the seeded stream the zone position comes from (so a test can replay a try exactly)
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// distance between two dial positions (turns), the short way round
export const dist = (a, b) => { const d = Math.abs(((a - b) % 1 + 1) % 1); return Math.min(d, 1 - d); };
export const inZone = (needle, zone) => dist(needle, zone.center) <= zone.width / 2 + 1e-9;
export function createSkill(prize, seed = 1) {
  const d = difficulty(prize), rand = rng(seed);
  const s = {
    prize, d, phase: 'mash', result: null, level: 0, target: d.target, t: 0, presses: 0, peak: 0,
    needle: 0, zone: {center: 0.2 + 0.6 * rand(), width: d.width}, armed: false, pt: 0,
    press() {
      if (s.result) return s.phase;
      s.presses++;
      if (s.phase === 'mash') { s.level = Math.min(1, s.level + GAIN); s.peak = Math.max(s.peak, s.level); if (s.level >= s.target) { s.phase = 'wheel'; s.pt = 0; s.armed = false; } }
      else if (s.phase === 'wheel' && s.armed) { s.phase = inZone(s.needle, s.zone) ? 'win' : 'lose'; s.result = s.phase === 'win' ? 'win' : 'miss'; }
      return s.phase;
    },
    tick(dt) {
      if (s.result) return;
      s.t += dt;
      if (s.phase === 'mash') {
        s.level = Math.max(0, s.level - DECAY * dt);
        if (s.t >= MASH_TIME) { s.phase = 'lose'; s.result = 'weak'; }
      } else if (s.phase === 'wheel') {
        s.pt += dt;
        if (!s.armed) { if (s.pt >= ARM) { s.armed = true; s.pt = 0; s.needle = 0; } return; }
        s.needle = (s.needle + d.speed * dt) % 1;
        if (s.pt >= WHEEL_TIME) { s.phase = 'lose'; s.result = 'miss'; }
      }
    },
    // how long (s) the needle is inside the arc on each lap: the room a human has
    window: () => d.width / d.speed,
  };
  return s;
}
