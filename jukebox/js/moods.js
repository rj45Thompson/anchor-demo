// The phone guitar's "Scripted" skin: what mood each player's pad wears, from how they are playing. In order of
// priority: trippy under star power; melt for a moment when a run of 10 or more breaks; chicken on a run of misses
// (3 of the last 5 notes); fire on a hot streak (25 in a row); else the stage. A mood holds a few seconds so the pad
// does not flicker. Pure (tests/moods.test.mjs).
export const STREAK = 25, MISS_RUN = 3, OF = 5, MELT_RUN = 10;
export const HOLD = { fire: 1.5, chicken: 4, melt: 2 };

const fresh = () => ({ recent: [], run: 0, mood: "stage", until: 0 });
// After a press or a missed gem for `seat` at song time t: ok = caught it.
export function noteResult(moods, seat, ok, t) {
  const s = moods.seats.get(seat) || fresh();
  moods.seats.set(seat, s);
  s.recent = [...s.recent, ok].slice(-OF);
  if (ok) { s.run += 1; return s.mood; }
  const broke = s.run >= MELT_RUN;
  s.run = 0;
  if (broke) { s.mood = "melt"; s.until = t + HOLD.melt; }
  else if (s.recent.filter((x) => !x).length >= MISS_RUN) { s.mood = "chicken"; s.until = t + HOLD.chicken; s.recent = []; }
  return s.mood;
}
export function createMoods() { return { seats: new Map() }; }
// Each player's mood at t, from the play state ({ combo, starUntil } per seat).
export function moodAt(moods, seat, player, t) {
  const s = moods.seats.get(seat) || fresh();
  moods.seats.set(seat, s);
  if (player && player.starUntil > t) return "trippy";            // star power wins while it lasts, then back
  if (s.mood === "melt" && t <= s.until) return s.mood;
  if (player && player.combo >= STREAK) { s.mood = "fire"; s.until = t + HOLD.fire; }      // a hot streak beats the chicken
  else if (s.mood === "chicken" && t <= s.until) return s.mood;
  else if (t > s.until) s.mood = "stage";
  return s.mood;
}
// The label PhonePad carries to every phone (the relay takes at most 16 characters): "mood:" and a letter per phone
// seat, 1 to 4 in order: s stage, f fire, c chicken, m melt, t trippy, - nobody there. "mood:fc--" = player 1 on
// fire, 2 chicken.
export const MOOD_LETTER = { stage: "s", fire: "f", chicken: "c", melt: "m", trippy: "t" };
export function moodLabel(map) {
  let out = "mood:";
  for (let seat = 1; seat <= 4; seat++) out += map.has(seat) ? MOOD_LETTER[map.get(seat)] || "s" : "-";
  return out;
}

// The beat, for the phones' pulse (label b15): the tempo and where in the beat the song is at song time t (what
// the room sees, so the TV delay is already taken off t), as "bpm:174@345" (345 ms into the beat). "bpm:0" = still.
export function beatLabel(bpm, t) {
  if (!(bpm > 0) || !Number.isFinite(t)) return "bpm:0";
  const beat = 60 / bpm;
  const into = ((t % beat) + beat) % beat;
  return `bpm:${Math.round(bpm)}@${Math.round(into * 1000)}`;
}
// The phone's side: parse it back. Null for a still pad.
export function readBeat(text) {
  const m = /^bpm:(\d{1,3})@(\d{1,4})$/.exec(String(text || ""));
  if (!m || !(Number(m[1]) > 0)) return null;
  return { beatMs: 60000 / Number(m[1]), intoMs: Number(m[2]) };
}
