// pad-items-surge: which actions a standard gamepad is pressing (main.js pollPads). One place for the bindings and the names
// the Settings help prints. Buttons: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 12-15 d-pad up, down, left, right.
// d-pad up calls TEAM SURGE. RT held, then X / Y / B / A, uses item 1 / 2 / 3 / 4 instead of the button's own action.

const ITEM_MOD = 7, ITEM_BUTTONS = [2, 3, 1, 0], SURGE = 12;
export const PAD_HELP = {itemMod: 'RT', items: ['X', 'Y', 'B', 'A'], surge: 'D-pad up'};

// mem: one object per pad, kept by the caller. A button is an item from the moment it goes down under RT until it is released,
// so letting go of RT first fires nothing extra, and a button already held when RT goes down keeps its own action.
export function padActions(pressed, axes, mem) {
  const down = mem.down || (mem.down = new Set()), chord = mem.chord || (mem.chord = new Set());
  for (const n of ITEM_BUTTONS) {
    if (!pressed(n)) { down.delete(n); chord.delete(n); continue; }
    if (!down.has(n) && pressed(ITEM_MOD)) chord.add(n);
    down.add(n);
  }
  const face = (n) => pressed(n) && !chord.has(n);
  const out = {l: axes[0] < -.4 || pressed(14), r: axes[0] > .4 || pressed(15), u: face(0), d: axes[1] > .6 || pressed(13),
    a: face(2), m: pressed(4), hv: pressed(6), s0: face(3), s1: face(1), s2: pressed(5), ts: pressed(SURGE)};
  ITEM_BUTTONS.forEach((n, i) => { out['i' + i] = chord.has(n); });
  return out;
}
