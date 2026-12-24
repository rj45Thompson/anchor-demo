# core/loading
One call gives a game a loading screen with a real percent. See loading.js header. Numbers and rules: model.js (tested: `node --test core/loading`).
Rules: percent from real steps (bytes, models, first drawing), never backwards, 100 only after `ready()` (the game answers to a tap), "STILL WORKING" with a moving block if a step stalls 4 s, errors in plain words + TRY AGAIN, optional short film (still first, video later, never on data saver / weak phone / reduced motion / a fast second visit).
Wire-up per game: steps = [{id:'files',weight:6},{id:'models',weight:3},{id:'first',weight:1}]; `await L.fetch('files',[...urls])`; `L.done('models')`; after the first frame is drawn and input works: `L.ready()`.
Look: pass the game's own font, colours and plate picture (nine-slice) in `look`; no emoji, gradients or pill buttons.

- look.plateSlice (number, default 52), look.plateWidth (css length, default 12px), look.barHeight (css length, default max(44px,7vmin)) tune the plate bar; the fill sits inside the plate borders.
