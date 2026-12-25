// The bottom line "Tap the grass to build a tower" is for the empty first screen. It goes as soon as anything else says it (a tower, a sheet, a window)
// and while the leak hint ("It got through - build on the ring") is up. Tested in tests/labels.test.mjs.
export const bottomHintHidden = (g, ui) => g.towers.length > 0 || !!ui.sel || !!ui.modal || !!ui.armed || g.phase === 'lost' || !!ui.leakHint;
