# Drag Race: loads that fail say nothing (found 2026-12-15, not fixed here)

Use case: a player opens the drag race; if loading fails or WebGPU is missing, they are told why, never left on a stuck screen.

Measured on the live page (Chrome, 844x390):
1. A car file that fails to download (all .glb requests aborted): the screen stays on "Rolling the car to the strip..." for good, no message, no retry. `startDrag` in `houseofcars/app.js` only calls `reportError` on failure.
2. No WebGPU (navigator.gpu hidden): runs on WebGL 2 with no lower-quality warning. `#gpunote` shows only on the lot, not in `?drag=only`.
3. No WebGPU and no WebGL 2: already shows "This page needs WebGPU or WebGL 2". Fine.

Wanted: (1) a plain error with a Try again button; (2) the same lower-quality note on the strip.
`dragstory/` embeds this strip, so it has the same gaps.
