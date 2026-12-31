# core/first: the first minute
A player notices: nobody has to read. One hand shows the one gesture, the game gives a new player more time until the first success, and the hand comes back when somebody keeps failing.
- `First`: `start()` each round, `touch()`, `win()`, `miss('why')`, `tick(dt)`. `show`: draw the hand now. `slow(near)`: how fast the game's clock should run (0.5 to 1), only before the first success and for 9 s a round at the most. `why`: the reason that keeps coming (three times), for one short order. Somebody who has succeeded once is remembered (`key`) and sees the hand only in trouble.
- `Hand`: `show({ kind: 'tap' | 'hold' | 'drag' | 'stroke' | 'two', at | path, apart }, dt)` or `show(null)`. Page pixels, the finger's tip is at the place. Two small pictures, no touches taken.
- It changes no rule and no score table: a game multiplies its own `dt` and draws the hand where its next chance is. In a game against people leave `slow` out.
- Straight into play: `core/loading` shows the first picture, one tap starts; what a new player must know comes while they play, not before.
- In a game with one button let a touch anywhere press it (`party/main.js`).
- Used by Coconuts, Beach Keeper, the party games. Test: `node core/first/first.test.mjs`.
