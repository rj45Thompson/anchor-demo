// The light show's brain: from what the music is doing right now (bass and treble, 0..1, read off the playing song)
// and how the players are doing, decide how bright the lasers are, how thick the fog, when the fire jets fire and
// when fireworks go up. Pure (tests/showcues.test.mjs); show.js draws what this says.
export const FIRE_GAP = 1.6;        // s between fire bursts at the least
export const WORKS_GAP = 2.5;       // s between fireworks volleys at the least
export const WORKS_BARS = 16;       // a volley on its own every this many bars

export function createCues() {
  return { t: null, avg: 0, fireAt: -Infinity, worksAt: -Infinity, bar: -1, star: false, laser: 0, fog: 0, kick: 0 };
}

// t: song time (s). Returns { laser, fog, kick, fire, works }: levels 0..1, plus fire/works true on the frame they start.
export function stepCues(c, { t, bass = 0, high = 0, bpm = 120, hype = 0, star = false, playing = true }) {
  if (c.t === null || t < c.t - 0.5) Object.assign(c, createCues(), { t });   // a new song or a restart
  const dt = Math.min(0.1, Math.max(0, t - c.t));
  c.t = t;
  const beat = 60 / (bpm > 0 ? bpm : 120);
  const pulse = Math.exp(-((((t % beat) + beat) % beat) / beat) * 4);
  // a kick is bass jumping well over its own recent average
  const hit = playing && bass > 0.25 && bass > c.avg * 1.3 + 0.06;
  c.avg += (bass - c.avg) * (1 - Math.exp(-dt * 2.5));
  c.kick = hit ? 1 : c.kick * Math.exp(-dt * 6);
  const follow = (now, target) => now + (target - now) * (1 - Math.exp(-dt * (target > now ? 14 : 3.5)));
  c.laser = follow(c.laser, playing ? Math.min(1, 0.3 + 0.55 * high + 0.35 * pulse + 0.3 * hype + (star ? 0.4 : 0)) : 0.3 + 0.2 * pulse);
  c.fog = follow(c.fog, Math.min(1, 0.35 + 0.6 * bass + 0.2 * hype));
  let fire = false, works = false;
  if (playing && t > 0) {
    const bar = Math.floor(t / (beat * 4));
    const newBar = bar !== c.bar;
    // the jets fire on a big kick, and on the downbeat of every fourth bar while the music is going
    const downbeat = newBar && bar > 0 && bar % 4 === 0 && bass > 0.25;
    if ((hit || downbeat) && t - c.fireAt >= FIRE_GAP * (star || hype > 0.6 ? 0.6 : 1)) { fire = true; c.fireAt = t; }
    const due = (newBar && bar > 0 && bar % WORKS_BARS === 0) || (star && !c.star);
    if (due && t - c.worksAt >= WORKS_GAP) { works = true; c.worksAt = t; }
    c.bar = bar;
  }
  c.star = star;
  return { laser: c.laser, fog: c.fog, kick: c.kick, fire, works };
}
