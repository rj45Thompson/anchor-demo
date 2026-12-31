# Coconuts
Things rise out of the sea in a shape; one long stroke through all of it pays most. `rules.js` decides (no page in it), `modes.js` says what is played, `view.js` draws, `play.js` joins them, `menu.js` is the first page; `box.html` is the old box test with circles only.

## What is played (modes.js)
- LADDER: ten stages, each brings one new thing (coin crate, pufferfish, jellyfish, melon = two in a line, the whale, treasure, ice = slow clock, the giant melon that every stroke hits, gold nut = double). Three stars: a share of all coconuts, a larger share, a goal of the stage. MINUTE: the old minute. TWO: the same coconuts, one player after the other. TODAY: one wish a day. 30 stars buy six colours of water.
- EASY (a first visit): a hand cuts from 20 % further off, things hang 0.3 s longer, 0.11 s of rest is enough, a finger is led at most 0.14 m towards the line (`lead`, touch only). Every lost try gives a little more, twice at the most.
- `rules.js` only learned options for this; without them the old rounds are the same to the last event (40 seeds, one and two people, upright and sideways). Stage plans are fixed (seed 700 + 31 a stage), so everybody learns the same stage.
- Between two shapes single coconuts come (`fill`): never two seconds without a thing in the air.
- Quick hands never wait: when everything in the air is cut and nothing comes for 0.7 s, one coconut more flies up (`busy`; it counts, but never past the number on the sign).
- Tests: `node coconuts/modes.test.mjs`; by real touches `node coconuts/tests/modes.browser.mjs [out] [port|land|both] [clumsy|good] [1,6,minute,...]`. Sounds of the stages: `python coconuts/tools/make_sound.py` (own, rendered).

## The rules
- A stroke pays 1, 3, 6, 10, 15 for 1 to 5 things, a whole shape of three or more double. It ends when the hand slows or turns back. A hand that has not stayed in one place for 0.2 s only pushes things away, for 1 point each (the same thing again after 1.1 s at the earliest) (`core/motion/blade.js`); so somebody who only waves gets about a quarter of an aimed adult's points.
- Things can be cut from 0.2 s before the top on: on the way up people bring their hand to the start of the line. A stroke that gets fewer than two things at the top asks for 0.7 s of rest.
- Test: `node coconuts/rules.test.mjs` (3 minutes; `fast` leaves out the comparison of aiming and waving). **Its people are made up.** Whether a real child aims well enough is NOT known: `box.html` asks for one round aimed and one wild and gives both numbers to copy. Aimed must be 2 times wild (a child 1.5).
- `box.html`: camera or fingers, `?n=2` two people by touch, `?rest=300` another rest time, `?fake` made-up people. Nothing is sent.

## Upright (`new Round({ tall: true })`, one person)
A phone held upright has little width, so shapes stand steep (`tallShape`, numbers in `TALL`): 3 or 4 things on a line, the giant shape is an arch of 5 big ones, never two shapes at a time, a jellyfish at least one coconut away from everything and gone 0.25 s after the top. Things are bigger in the picture, so a hand cuts from a little further off. Sideways nothing of this counts (59 seeds played by an aimer and a waver, one and two people: same as before to the last digit).

Average points of 20 rounds, made-up people through the made-up camera:

| | aimed | wild waving (best speed from 1.5/s) | strikes anywhere but rests |
|---|---|---|---|
| adult, 30 pictures a second | 424 | 90 (aimed is 4.7 times) | 57 |
| child, 30 | 196 | 91 (2.2 times) | 57 |
| adult, 15 and rough | 334 | 80 (4.2 times) | 53 |
| child, 15 and rough | 132 | 80 (1.7 times) | 50 |

Two equal players on the same 200 rounds, one after the other: 105 to 94, 323 points each. Sideways the same people get 503 / 220 / 366 / 158 aimed, so best scores of the two ways up do not compare.

## State for the picture (read only; do not change rules.js)
Metres on the field: x -1.5..1.5, y 0.1..2 up; times in seconds of `R.t`, points of a stroke in ms (`R.t * 1000`). `const P = R.place(q, R.t * 1000)` gives [x, y] of a thing now.
- `R.things[]`: `type` nut | crate | coin | mine | puff | chest | gold · `who` · `S` (its shape) · angle `q.turn + q.spin * R.t` (radians) · `push` null or `{ t, d }` (knocked away at t) · `R.ripe(q)` can be cut now (before: draw it wet or dim) · puff: round and spiky once `R.t > q.S.top` · chest: `hits.length` of 3 cuts · gold: `hit` = time this person cut it · coin: from `t0`, sinks 2 s. `gone` = do not draw.
- `R.shapes[]`: `kind` row | arc | steps | zigzag | chest | gold · `pts` · `line` (best line) · `t` start, `top` stands still, `hang` how long · `from` side it comes from · `giant`. `R.giant` = the last giant shape or null.
- `R.blades[who][0 left | 1 right]`: `s` the stroke now or null: `pts` [[x, y, ms], ...], `sharp` true = bright ribbon, false = thin dull one, `len` (draw from 0.2 on), `got` things cut by it; `fit(ms)` = hand is rested, show it on the hand. A stroke is `done` up to 0.12 s after it stopped. `R.at[who][hand]` = hand place or null.
- `R.halves[]` for 1 s after a cut: `type`, `x`, `y`, `line` (angle of the cut, radians), `turn` (angle of the thing then), `t`.
- `R.wave` 0..3, `R.calm` true = nothing in the air, `R.score[who]`, `R.streak[who]`, ink while `R.t - R.ink[who] < INK`, `R.missed[who]` = `{ S, line, got }` for the end.
- Events of `R.update(dt)`: wave, shape, cut, push (splash, `p` points), stroke (`n`, `p`, `all` = whole shape), air, coin, mine, prick, chest, gold, over (`score`, `missed`).

## The first minute (play.js, touch only; rules.js knows nothing of it)
- Until somebody has drawn two lines (`core/first`, remembered on the phone): their strokes need no rest before them, the clock runs at half speed while a shape stands (9 s a round at the most), a finger shows the line (it runs beside the drops, never over the things). Afterwards all this is gone for good; three failures in a row bring the finger back, and three dull strokes or missed shapes one short order.
- Until their first line of three (that round only) the shapes of the first wave stand on one steep line over the middle of the sand (`layOut`), where a stroke from below goes by itself, and their finger is led at most 0.45 m (upright 0.3 m) sideways onto it (`led`). Points as always.
- Hits go through `core/punch`: still picture, shake, number (+1 for a push, X3 +12 for a line), buzz.
