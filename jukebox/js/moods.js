// The phone guitar's "Scripted" skin: what mood each player's pad wears, from how they are playing. Fire on a hot
// streak (25 in a row) or under star power; chicken on a run of misses (3 of the last 5 notes); else the stage. A
// mood holds a few seconds so the pad does not flicker. Pure (tests/moods.test.mjs).
export const STREAK = 25, MISS_RUN = 3, OF = 5, HOLD = { fire: 1.5, chicken: 4 };

export function createMoods() { return { seats: new Map() }; }
// After a press or a missed gem for `seat` at song time t: ok = caught it.
export function noteResult(moods, seat, ok, t) {
  const s = moods.seats.get(seat) || { recent: [], mood: "stage", until: 0 };
  s.recent = [...s.recent, ok].slice(-OF);
  moods.seats.set(seat, s);
  if (s.recent.filter((x) => !x).length >= MISS_RUN) { s.mood = "chicken"; s.until = t + HOLD.chicken; s.recent = []; }
  return s.mood;
}
// Each player's mood at t, from the play state ({ combo, starUntil } per seat).
export function moodAt(moods, seat, player, t) {
  const s = moods.seats.get(seat) || { recent: [], mood: "stage", until: 0 };
  moods.seats.set(seat, s);
  const hot = player && (player.combo >= STREAK || player.starUntil > t);
  if (hot) { s.mood = "fire"; s.until = t + HOLD.fire; }
  else if (t > s.until) s.mood = "stage";
  return s.mood;
}
// The label PhonePad carries to every phone (the relay takes at most 16 characters): "mood:" and a letter per phone
// seat, 1 to 4 in order: s stage, f fire, c chicken, - nobody there. "mood:fc--" = player 1 on fire, 2 chicken.
export const MOOD_LETTER = { stage: "s", fire: "f", chicken: "c" };
export function moodLabel(map) {
  let out = "mood:";
  for (let seat = 1; seat <= 4; seat++) out += map.has(seat) ? MOOD_LETTER[map.get(seat)] || "s" : "-";
  return out;
}
