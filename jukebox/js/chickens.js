// Chicken noises: a missed note clucks. Many short clips cut from recorded hens (sfx/chickens.json lists each
// clip as a file and the stretch of it to play), picked at random so the joke does not wear thin: never the same
// clip twice in a row, a little pitch and volume of its own each time, and rate-limited, so a run of misses gives a
// cluck or two rather than a coop. Pure (tests/chickens.test.mjs); fileaudio.js plays what this picks.

export const MIN_GAP = 0.7;        // s between two clucks at the least
export const BURST = { window: 4, most: 3 };   // at most this many clucks in any `window` seconds
export const PITCH = [0.88, 1.18]; // playbackRate range
export const VOLUME = [0.7, 1];    // of the clip's own level

// `random` is a function returning [0, 1), so tests can fix it.
export function createChickens(clips, random = Math.random) {
  if (!Array.isArray(clips)) throw new Error("chickens: clips must be a list");
  for (const c of clips) {
    if (!c || typeof c.file !== "string" || !(c.len > 0) || !(c.at >= 0)) throw new Error(`chickens: bad clip ${JSON.stringify(c)}`);
  }
  return { clips, random, last: -1, times: [] };
}

// A miss at time `t` (seconds, any steady clock). Returns { clip, rate, gain } to play, or null when it is too soon.
export function cluck(state, t) {
  const { clips, random } = state;
  if (!clips.length) return null;
  const recent = state.times.filter((x) => t - x < BURST.window);
  if (recent.length && t - recent[recent.length - 1] < MIN_GAP) return null;
  if (recent.length >= BURST.most) return null;
  let i = Math.floor(random() * clips.length);
  if (clips.length > 1 && i === state.last) i = (i + 1 + Math.floor(random() * (clips.length - 1))) % clips.length;
  state.last = i;
  state.times = [...recent, t];
  const span = (r) => r[0] + random() * (r[1] - r[0]);
  return { clip: clips[i], index: i, rate: span(PITCH), gain: span(VOLUME) * (clips[i].gain ?? 1) };
}
