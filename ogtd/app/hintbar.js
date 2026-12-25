// The bottom line "Tap the grass to build a tower" is for the empty first screen. It goes as soon as anything else says it (a tower, a sheet, a window)
// and while the leak hint ("It got through - build on the ring") is up. Tested in tests/labels.test.mjs.
// The Send button, two lines: the gold it pays, and (from wave 3, when calling early has a price) the price in red BEFORE the tap. No bonus: plain "Send".
export const callButtonHtml = (bonus, pen) => (bonus > 0 ? (pen ? `<b>+${bonus} gold</b><span class="price">enemies +${Math.round(pen * 100)} %</span>` : `Send now<b>+${bonus} gold</b>`) : 'Send');
export const bottomHintHidden = (g, ui) => g.towers.length > 0 || !!ui.sel || !!ui.modal || !!ui.armed || g.phase === 'lost' || !!ui.leakHint;
