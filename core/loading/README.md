# core/loading
One call gives a game a loading screen with a real percent. See loading.js header. Numbers and rules: model.js (tested: `node --test core/loading`).
Rules: percent from real steps (bytes, models, first drawing), never backwards, 100 only after `ready()` (the game answers to a tap), "STILL WORKING" with a moving block if a step stalls 4 s, errors in plain words + TRY AGAIN, optional short film (still first, video later, never on data saver / weak phone / reduced motion / a fast second visit).
Wire-up per game: steps = [{id:'files',weight:6},{id:'models',weight:3},{id:'first',weight:1}]; `await L.fetch('files',[...urls])`; `L.done('models')`; after the first frame is drawn and input works: `L.ready()`.
Look: pass the game's own font, colours and plate picture (nine-slice) in `look`; no emoji, gradients or pill buttons.

- look.plateSlice (number, default 52), look.plateWidth (css length, default 12px), look.barHeight (css length, default max(44px,7vmin)) tune the plate bar; the fill sits inside the plate borders.

## First paint before any script (every game)
A bar made by JS appears only after the module scripts arrive (Party: 4.3-4.7 s of nothing at 4x CPU / 4 Mbps / 100 ms). Put a plain HTML+CSS placeholder in index.html itself, no script:

    <div id="boot" style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0b2a3a;color:#fffae8;font:900 max(44px,10vmin) 'YourFont',system-ui,sans-serif">LOADING</div>

The game removes it right after `Loading.show(...)` (`document.getElementById('boot')?.remove()`). Measured: visible at 0.63 s instead of 4.5 s. Measure with `games-polish/loadtime.mjs` at 4x CPU, 4 Mbps, 100 ms.
