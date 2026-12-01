// The band: who plays which character, how each one keeps time with the song, and how
// their lights answer the player behind them.
// Pure functions, no browser APIs (tests/band.test.mjs). stage3d.js draws what this decides.
import { LANE_COLORS } from "./input.js";
import { MAX_MULTIPLIER, multiplierFor } from "./scoring.js";

// Guitar seats take these characters in seat order. The singer goes to whoever sings,
// and the drummer belongs to the band: it plays for everyone and nobody steers it.
export const GUITAR_PARTS = ["guitar", "bass", "keys"];
export const PARTS = ["guitar", "bass", "keys", "singer", "drums"];

// Each character's light colour. The three guitar parts borrow lane colours so a
// player's character glows like the frets; the singer gets a colour no lane uses.
export const PART_COLORS = {
  guitar: LANE_COLORS[4],     // orange
  bass: LANE_COLORS[3],       // blue
  keys: LANE_COLORS[0],       // green
  singer: [1.0, 0.32, 0.82],  // magenta
  drums: [0.85, 0.88, 1.0],   // cool white
};
export const STAR_COLOR = [1.0, 0.82, 0.3];

// How bright a character's light sits with nobody on it, and with a player on a 1x combo.
export const BACKING_ENERGY = 0.3;
export const PLAYER_FLOOR = 0.45;
// How long a hit or a miss shows in the light, in seconds.
export const FLASH_SECONDS = 0.28;

// Assigns `seats` (the game's active seats: { id, role, name }, in seat order) to the
// characters. Returns every part with the seat on it or null, and the guitar seats that
// found no character, so the page can say so instead of dropping them quietly.
export function castBand(seats) {
  const cast = Object.fromEntries(PARTS.map((p) => [p, null]));
  const unplaced = [];
  let next = 0;
  for (const s of seats) {
    if (s.role === "vocals") {
      if (cast.singer) throw new Error(`two singers: seats ${cast.singer.id} and ${s.id}`);
      cast.singer = { id: s.id, name: s.name };
    } else if (s.role === "guitar") {
      // A seat that picked bass or drums gets that character if it is free.
      if (s.part && s.part !== "guitar" && PARTS.includes(s.part) && !cast[s.part]) {
        cast[s.part] = { id: s.id, name: s.name };
        continue;
      }
      while (next < GUITAR_PARTS.length && cast[GUITAR_PARTS[next]]) next++;
      if (next < GUITAR_PARTS.length) cast[GUITAR_PARTS[next++]] = { id: s.id, name: s.name };
      else unplaced.push({ id: s.id, name: s.name });
    } else {
      throw new Error(`seat ${s.id}: role must be guitar or vocals, got ${s.role}`);
    }
  }
  return { cast, unplaced };
}

// Where in its clip a character's loop should be at song time `now`. The loop is
// stretched to the whole number of beats nearest its own length, then locked to the
// song clock, so every character lands its downbeat on the song's beat, every frame,
// with no drift to build up.
export function loopClock(now, bpm, clipSeconds) {
  if (!(bpm > 0)) throw new Error(`bpm must be above 0, got ${bpm}`);
  if (!(clipSeconds > 0)) throw new Error(`clip length must be above 0, got ${clipSeconds}`);
  const beat = 60 / bpm;
  const beats = Math.max(1, Math.round(clipSeconds / beat));
  const loop = beats * beat;
  const phase = (((now % loop) + loop) % loop) / loop;
  return { beats, loop, speed: clipSeconds / loop, time: phase * clipSeconds };
}

// 1 on each beat, falling away before the next. `sharpness` is how fast it falls, per beat.
export function beatPulse(now, bpm, sharpness = 4) {
  const beat = 60 / bpm;
  const since = ((now % beat) + beat) % beat;
  return Math.exp((-sharpness * since) / beat);
}

// The light on one character. `seat` is the scoring seat on it, or null for a
// character nobody plays.
//   energy  0..1, how hard the light burns: the combo multiplier, all the way under star power
//   hit     0..1, a flash in the part's colour on a caught note, fading over FLASH_SECONDS
//   miss    0..1, the same for a miss, which the stage shows as a red dip
//   star    star power is running on this seat
export function lightFor(seat, now) {
  if (!seat) return { energy: BACKING_ENERGY, hit: 0, miss: 0, star: false };
  const star = seat.starUntil > now;
  const climb = (multiplierFor(seat.combo) - 1) / (MAX_MULTIPLIER - 1);
  const energy = star ? 1 : PLAYER_FLOOR + (1 - PLAYER_FLOOR) * climb;
  const age = now - seat.lastVerdictAt;
  const fresh = seat.lastVerdict !== null && age >= 0 && age < FLASH_SECONDS ? 1 - age / FLASH_SECONDS : 0;
  return {
    energy,
    hit: seat.lastVerdict && seat.lastVerdict !== "miss" ? fresh : 0,
    miss: seat.lastVerdict === "miss" ? fresh : 0,
    star,
  };
}

// The colour a light shows: its part's colour, gold under star power, pulled toward red
// by a miss.
export function lightColor(part, light) {
  const base = light.star ? STAR_COLOR : PART_COLORS[part];
  if (!base) throw new Error(`no colour for part ${part}`);
  const m = light.miss;
  return [base[0] * (1 - m) + 1.0 * m, base[1] * (1 - m) + 0.12 * m, base[2] * (1 - m) + 0.16 * m];
}
