// how much picture a device gets: starts from a guess, times the real frames, steps down or up a level at a time, and remembers the phone. No imports, no DOM: the game applies the level.
//   const q = createQuality({levels: 5, key: 'mygame-quality', store: localStorage, start: firstLevel(5)});   // level 0 is the best picture
//   in the frame loop, with the milliseconds since the last frame:  const l = q.frame(ms, playing); if (l !== shown) apply(shown = l);
// What it knows that a plain average does not:
// - one stutter (a shader, a model arriving) is no slow phone: the slowest few frames of a window are left out, and two slow windows in a row are needed for the first step down
// - a 60 Hz screen never shows a frame faster than 16.7 ms, so "faster than 60" can never be the sign for a step up: a steady rhythm for eight seconds is, and the step up is a try.
//   A level the device fell from is not tried again in this visit, and on the next visit only after three times the wait, so the picture does not pump
// - when even the lowest level is no faster than the first, pixels are not what costs (a slow processor, a phone in power saving at 30 frames): the picture is given back
export const DEFAULTS = {slow: 21, steady: 18.2, frames: 45, windowMs: 900, settleMs: 1000, climbS: 8, climbMax: 240, days: 14};

// where to begin on a device that was never here. Only a phone that says itself that it is small starts lower (Android tells its memory, an iPhone does not and starts at the top)
export function firstLevel(levels, {memory, cores} = typeof navigator === 'undefined' ? {} : {memory: navigator.deviceMemory, cores: navigator.hardwareConcurrency}) {
  if (!memory) return 0;
  const weak = memory <= 2 ? 0.5 : memory <= 4 && cores <= 4 ? 0.34 : 0;
  return Math.round((levels - 1) * weak);
}

export function createQuality(options = {}) {
  const o = {levels: 3, start: 0, key: '', sig: '', store: null, on: true, now: () => Date.now(), ...DEFAULTS, ...options}, last = o.levels - 1;
  const inside = (l) => Math.max(0, Math.min(last, Math.round(l) || 0));
  let level = inside(o.start), win = [], sum = 0, bad = 0, good = 0, warm = o.settleMs, was = false, long = false, held = 0, seen = 0;
  let top = null, given = null, freed = false, block = 0, rest = 30;   // top: {level, ms} at the first step down; given: giving the picture back, {ms} of the lowest level; freed: pixels are not what costs here; block, rest: seconds before either is looked at again
  const wait = Array(o.levels).fill(o.climbS), failed = new Set();   // wait: seconds of steady play before a level is tried; failed: fell from it in this visit
  if (o.on && o.key && o.store) try {   // damaged, old or from another screen: as if it were the first visit
    const s = JSON.parse(o.store.getItem(o.key));
    if (s && s.sig === o.sig && Number.isInteger(s.level) && s.level >= 0 && s.level <= last && o.now() - s.at < o.days * 864e5 && o.now() >= s.at) {
      level = s.level; freed = s.freed === true; if (Array.isArray(s.wait)) s.wait.forEach((w, i) => { if (i <= last && w >= o.climbS && w <= o.climbMax) wait[i] = w; });
    }
  } catch {}
  const save = () => { if (o.key && o.store) try { o.store.setItem(o.key, JSON.stringify({level, sig: o.sig, at: o.now(), wait, freed})); } catch {} };
  const clear = () => { win = []; sum = 0; };
  const go = (l) => { level = l; good = held = seen = 0; warm = 150; clear(); };   // the first frames of a new size are its own cost
  function judge(ms) {
    if (given) {   // the full picture again, in one jump and looked at once. (A step at a time, starting over at every wobble, it changed 37 times in 82 s of a real recording)
      if (ms > given.ms * 1.25) { given = null; block = Math.max(60, block * 2); go(last); save(); return; }   // so pixels do cost here: the fight had only grown heavier on the way down
      given = null; freed = true; top = {level, ms}; failed.clear(); save(); return;
    }
    if (freed) {   // much slower than then, and it was left alone for a good while: worth another look
      if (ms > top?.ms * 1.5 && held > rest) { freed = false; top = null; bad = 1; rest *= 2; } else { top ||= {level, ms}; if (ms > o.slow) return; }
    }
    if (ms > o.slow) {
      good = 0;
      if (level === last) { if (top && top.level < last && ms > top.ms * 0.93 && held >= block) { given = {ms}; go(top.level); } return; }
      if (++bad < (top ? 1 : 2)) return;
      top ||= {level, ms}; bad = 0; wait[level] = Math.min(o.climbMax, wait[level] * 3); failed.add(level);
      go(inside(level + (ms > o.slow * 1.6 ? 2 : 1))); save(); return;
    }
    bad = 0;
    if (ms > o.steady) { good = 0; return; }
    if (level > 0 && !failed.has(level - 1) && good >= wait[level - 1]) { go(level - 1); top = null; }
  }
  return {
    // ms since the last frame; playing: false in menus, films and pauses (nothing is measured there). Gives the level to show
    frame(ms, playing = true) {
      if (!o.on || !(ms > 0)) return level;
      if (!playing) { was = false; bad = 0; clear(); return level; }
      if (!was) { was = true; warm = o.settleMs; }
      if (ms > 400) { if (!long) { long = true; return level; } ms = 400; } else long = false;   // one long gap: a load, another app. Two in a row: really that slow
      if (warm > 0) { warm -= ms; return level; }
      win.push(ms); sum += ms;
      if (win.length < o.frames && (sum < o.windowMs || win.length < 8)) return level;
      const w = win.sort((a, b) => a - b), n = w.length - Math.max(1, Math.floor(w.length * 0.06)), mean = w.slice(0, n).reduce((s, x) => s + x, 0) / n, s = sum / 1000;
      clear(); good += s; held += s; seen = mean;
      if (held > 20 && held - s <= 20) save();   // it held for a while: that is this phone's level
      judge(mean); return level;
    },
    get level() { return level; },
    state: () => ({level, ms: +seen.toFixed(1), freed, wait: [...wait], failed: [...failed]}),
    force(l) { o.on = false; level = inside(l); },
    forget() { try { o.store?.removeItem(o.key); } catch {} },
  };
}
