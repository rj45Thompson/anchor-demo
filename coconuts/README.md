# Coconuts (working name): box test, no game yet
Things rise out of the sea in a shape; one long stroke through all of it pays most. `rules.js` has no page in it; `box.html` shows circles only; linked nowhere.
- A stroke pays 1, 3, 6, 10, 15 for 1 to 5 things, a whole shape of three or more double. It ends when the hand slows or turns back. A hand that has not stayed in one place for 0.2 s only pushes things away, for 1 point each (the same thing again after 1.1 s at the earliest) (`core/motion/blade.js`); so somebody who only waves gets about a quarter of an aimed adult's points.
- Things can be cut from 0.2 s before the top on: on the way up people bring their hand to the start of the line. A stroke that gets fewer than two things at the top asks for 0.7 s of rest.
- Test: `node coconuts/rules.test.mjs` (about 90 s; `fast` leaves out the comparison of aiming and waving). **Its people are made up.** Whether a real child aims well enough is NOT known: `box.html` asks for one round aimed and one wild and gives both numbers to copy. Aimed must be 2 times wild (a child 1.5).
- `box.html`: camera or fingers, `?n=2` two people by touch, `?rest=300` another rest time, `?fake` made-up people. Nothing is sent.

## State for the picture (read only; do not change rules.js)
Metres on the field: x -1.5..1.5, y 0.1..2 up; times in seconds of `R.t`, points of a stroke in ms (`R.t * 1000`). `const P = R.place(q, R.t * 1000)` gives [x, y] of a thing now.
- `R.things[]`: `type` nut | crate | coin | mine | puff | chest | gold · `who` · `S` (its shape) · angle `q.turn + q.spin * R.t` (radians) · `push` null or `{ t, d }` (knocked away at t) · `R.ripe(q)` can be cut now (before: draw it wet or dim) · puff: round and spiky once `R.t > q.S.top` · chest: `hits.length` of 3 cuts · gold: `hit` = time this person cut it · coin: from `t0`, sinks 2 s. `gone` = do not draw.
- `R.shapes[]`: `kind` row | arc | steps | zigzag | chest | gold · `pts` · `line` (best line) · `t` start, `top` stands still, `hang` how long · `from` side it comes from · `giant`. `R.giant` = the last giant shape or null.
- `R.blades[who][0 left | 1 right]`: `s` the stroke now or null: `pts` [[x, y, ms], ...], `sharp` true = bright ribbon, false = thin dull one, `len` (draw from 0.2 on), `got` things cut by it; `fit(ms)` = hand is rested, show it on the hand. A stroke is `done` up to 0.12 s after it stopped. `R.at[who][hand]` = hand place or null.
- `R.halves[]` for 1 s after a cut: `type`, `x`, `y`, `line` (angle of the cut, radians), `turn` (angle of the thing then), `t`.
- `R.wave` 0..3, `R.calm` true = nothing in the air, `R.score[who]`, `R.streak[who]`, ink while `R.t - R.ink[who] < INK`, `R.missed[who]` = `{ S, line, got }` for the end.
- Events of `R.update(dt)`: wave, shape, cut, push (splash, `p` points), stroke (`n`, `p`, `all` = whole shape), air, coin, mine, prick, chest, gold, over (`score`, `missed`).
