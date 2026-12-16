// Driving the menus with a phone or a gamepad: the stick (or d-pad) moves a visible focus between the buttons on
// screen, A presses the focused one, B goes back, Start pauses. These are the pure parts (tests/padnav.test.mjs):
// which button lies in a direction, and when a held stick repeats. app.js reads the pads and does the DOM.

export const A = 0, B = 1, X = 2, Y = 3, START = 9;
// The phone guitar has no stick: there, blue (X) steps to the next button and yellow (Y) to the one before.
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DPAD = { up: 12, down: 13, left: 14, right: 15 };
const DEAD = 0.55;               // stick past this is a direction
export const REPEAT = { first: 0.38, then: 0.13 };   // s: a held direction steps again after these

// The direction a pad is pushing, or null. `axes` and `buttons` are a Gamepad's (or plain numbers/booleans).
export function padDirection(axes = [], buttons = []) {
  const down = (i) => { const b = buttons[i]; return !!(b && (b === true || b.pressed || b.value > 0.5)); };
  for (const [name, i] of Object.entries(DPAD)) if (down(i)) return name;
  const x = Number(axes[0]) || 0, y = Number(axes[1]) || 0;
  if (Math.max(Math.abs(x), Math.abs(y)) < DEAD) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : (y > 0 ? "down" : "up");
}

// The box (of `boxes`: {x, y, w, h}) to move to from `from` going `dir`, as an index, or -1. Prefers what is
// straight ahead: the distance to it that way, plus how far off to the side it is (three times over when the two
// do not overlap across the direction at all).
export function nextInDirection(boxes, from, dir) {
  const [dx, dy] = DIRS[dir];
  const cx = from.x + from.w / 2, cy = from.y + from.h / 2;
  let best = -1, bestScore = Infinity;
  boxes.forEach((b, i) => {
    const bx = b.x + b.w / 2, by = b.y + b.h / 2;
    // only what starts beyond this box's edge on that side (a little overlap allowed)
    const along = dx > 0 ? b.x - (from.x + from.w) : dx < 0 ? from.x - (b.x + b.w) : dy > 0 ? b.y - (from.y + from.h) : from.y - (b.y + b.h);
    if (along < -6) return;
    // how far apart the two boxes are across the direction (0 when they overlap that way)
    const gap = dx ? Math.max(0, Math.max(b.y, from.y) - Math.min(b.y + b.h, from.y + from.h))
      : Math.max(0, Math.max(b.x, from.x) - Math.min(b.x + b.w, from.x + from.w));
    const side = dx ? Math.abs(by - cy) : Math.abs(bx - cx);
    const score = along + 3 * gap + 0.4 * side;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

// Turns a held direction into steps: one at once, then repeats while it is held. Feed it each poll.
export function createRepeater() { return { dir: null, next: 0 }; }
export function stepDirection(r, dir, now) {
  if (dir !== r.dir) { r.dir = dir; r.next = now + REPEAT.first; return dir; }
  if (dir && now >= r.next) { r.next = now + REPEAT.then; return dir; }
  return null;
}

// The next (+1) or previous (-1) of `count` items from index `at` (-1 = none yet), wrapping round.
export function stepOrder(at, count, by) {
  if (!count) return -1;
  if (at < 0) return by > 0 ? 0 : count - 1;
  return (((at + by) % count) + count) % count;
}
