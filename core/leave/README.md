# core/leave: leaving a game gives everything back
A player notices: a family can go from game to game in one tab all evening; Back and Forward never show a dead black picture.
- `leaving({ renderer, sounds, stop })`: gone for good (`pagehide` without `persisted`, also when the game's frame is removed or loaded anew): the loop stops, the sound closes (`Sound.dispose()` where it exists), the graphics context is freed at once. Put aside by Back or Forward (`persisted`): only paused, the round goes on at the return.
- Loaded afresh only if the graphics were lost meanwhile, or a page that was gone is seen again.
- `out.raf(frame)` instead of `requestAnimationFrame(frame)`; `out.add(fn)` for a timer, worker, socket or camera.
- `freeTree(object, { keep, pictures })`: for PLAY AGAIN, frees what one round made; `keep` protects shared shapes.
- Used by: Ring Roll, Whomp Hollow, Rim Riot, Air Hockey, Grab Night, the hall machines (`arcade/play3d/common.js`), Wobble Tower. Test: `node core/leave/leave.test.mjs`.
