// The bottom line "Tap the grass to build a tower" is for the empty first screen. It goes as soon as anything else says it (a tower, a sheet, a window)
// and while the leak hint ("It got through - build on the ring") is up. Tested in tests/labels.test.mjs.
// The Send button, two lines: "SEND NOW" with a coin and the gold it pays, and under it (from wave 3, when calling early has a price) the price in red BEFORE the tap. The coin is the sheet's coin picture (View.styleCoins). No bonus: plain "Send".
export const callButtonHtml = (bonus, pen) => (bonus > 0 ? `<b>Send now <i class="coin"></i>+${bonus}</b>` + (pen ? `<span class="price">enemies +${Math.round(pen * 100)} %</span>` : '<span class="calm">no risk yet</span>') : 'Send');
export const bottomHintHidden = (g, ui) => g.towers.length > 0 || !!ui.sel || !!ui.modal || !!ui.armed || g.phase === 'lost' || !!ui.leakHint;
