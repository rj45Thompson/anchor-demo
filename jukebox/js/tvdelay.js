// TV delay: when the game is cast to a TV, the picture (and often the sound) reaches the room late, so every
// player presses late by the same amount and the hit windows (45 ms for a perfect) turn good hits into misses.
// The game then judges every press `delay` seconds earlier than it arrives. After a song it offers a value,
// from where the presses actually landed. Pure (tests/tvdelay.test.mjs).

export const DELAY_CHOICES = [0, 50, 100, 150, 200, 250, 300, 400];   // ms, the picker's steps
export const MAX_DELAY_MS = 500;
const REACH = 0.6;           // s: a press is matched to the nearest gem in its lane this close
const MIN_PRESSES = 8;       // fewer and the median says little
const WORTH_MS = 35;         // nearer than this to zero and the delay is already right

// How far the nearest gem in `lane` was from a press at `t` (gem.t - t: below zero = the press was late), or null
// when no gem in that lane is within REACH. `gems` are sorted by time.
export function pressOffset(gems, lane, t) {
  let best = null;
  for (const g of gems) {
    if (g.t - t > REACH) break;
    if (g.lane !== lane || t - g.t > REACH) continue;
    if (best === null || Math.abs(g.t - t) < Math.abs(best)) best = g.t - t;
  }
  return best;
}

export function clampDelayMs(ms) {
  const n = Number(ms);
  return Number.isFinite(n) ? Math.max(0, Math.min(MAX_DELAY_MS, Math.round(n))) : 0;
}

// From the offsets of a song's presses and the delay it was played with (ms): how late the presses landed (ms,
// the median, below zero = early) and the delay that would centre them, rounded to 10 ms; null when there are too
// few presses or they are already centred.
export function suggestDelay(offsets, currentMs) {
  if (!offsets || offsets.length < MIN_PRESSES) return null;
  const sorted = [...offsets].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const lateMs = Math.round(-median * 1000);
  if (Math.abs(lateMs) < WORTH_MS) return null;
  const suggestMs = clampDelayMs(Math.round((currentMs + lateMs) / 10) * 10);
  if (suggestMs === clampDelayMs(currentMs)) return null;
  return { lateMs, suggestMs };
}

// The setup wizard's check: a ring flashes (and clicks) every beat, and the players press when they see it on the
// TV. Each press counts against the latest beat before it, if it came within `CAL_WINDOW` of it; the median of
// those delays is the TV delay. `taps` and `beats` are times in seconds on one clock. Null with fewer than
// CAL_MIN usable presses.
export const CAL_WINDOW = 0.65;
export const CAL_MIN = 5;
export function calibrate(taps, beats) {
  const sorted = [...beats].sort((a, b) => a - b);
  const lags = [];
  for (const t of taps) {
    let beat = null;
    for (const b of sorted) if (b <= t + 0.08) beat = b; else break;   // a hair early still counts for that beat
    if (beat !== null && t - beat <= CAL_WINDOW) lags.push(t - beat);
  }
  if (lags.length < CAL_MIN) return null;
  lags.sort((a, b) => a - b);
  const mid = lags.length >> 1;
  const median = lags.length % 2 ? lags[mid] : (lags[mid - 1] + lags[mid]) / 2;
  return { ms: clampDelayMs(Math.round((median * 1000) / 10) * 10), used: lags.length };
}
