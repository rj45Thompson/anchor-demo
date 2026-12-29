# core/leave: leaving a game gives everything back
A player notices: a family can go from game to game in one tab all evening; Back and Forward never show a dead black picture.
- `leaving({ renderer, sounds, stop, back })`: on `pagehide` (also when the game's frame is removed or loaded anew) stops the loop, closes the sound, frees the graphics context at once. When the browser brings the page back it is loaded afresh, or `back()` builds it again.
- `out.raf(frame)` instead of `requestAnimationFrame(frame)`; `out.add(fn)` for a timer, worker, socket or camera.
- `freeTree(object, { keep, pictures })`: for PLAY AGAIN, frees what one round made; `keep` protects shared shapes.
- Not for a page that must survive in the back/forward store with a round in progress: give `back`, or save first in an earlier `pagehide` listener.
- Used by: Ring Roll, Whomp Hollow, Rim Riot, Air Hockey, Grab Night, the hall machines (`arcade/play3d/common.js`), Wobble Tower. Test: `node core/leave/leave.test.mjs`.
