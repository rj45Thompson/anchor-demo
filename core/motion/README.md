# core/motion: movements out of body poses
A player notices: the ball leaves at the throw, not a moment later; a child counts as much as an adult; nobody becomes somebody else after crossing.
- Poses come from `gameui/camsetup.js` (`PoseHub`); `new Motion({ kinds, n, lock })`, then `for (const e of m.read(hub, now))` every screen frame. `e.phase === 'peak'` is the moment that counts.
- `swing` `slash` `smash` `throw` `roll` `punch` (hands) · `lean` `step` `jump` `squat` `still` (body) · `zones: [{ id, x, y, r, with }]` for reach and block · `poses: [{ id, l, r, ll, rl, lean }]` and `poseMatch()` for copying a pose.
- Everything in the person's own shoulder widths. `strength` 0..1; `speed` in shoulder widths a second for a game's own curve. `m.at(who, 'rh', now)` draws a hand up to 80 ms ahead.
- Only ask for the kinds the game uses: a slash also looks like a swing or a throw. Hands: least speeds can be set (`min: { throw: 4.5 }`); under 5 a hand going to the hair counts too.
- A camera gives 15 to 30 pictures a second, the screen 60: use `read()` (or `hub.frames`), never feed the same pose twice. `new FakeSource(script, 4 / 3, 30)` behaves like a camera.
- Needs the hips for squat and jump at their best, shoulders are enough; sitting players: hands, lean, reach, still.
- Not measured with real people yet: `core/motion/look.html` shows skeleton and events (open it on the phone; the picture stays there). The camera's own delay comes on top of the numbers of the test.
- `poseOf(p)` gives a body in degrees limb by limb, `apart`, `mirrored`; `tester.js` is the copyable line of our test pages.
- `plane.js`: `new Plane({ w, y0, y1, shoulder }).read(m, who, now)` puts both hands on a play field; a comfortable reach of the own arm covers all of it, corners too, hanging arms are at the bottom edge.
- `armsup`: both arms up, once each time; the lower hand counts, one hand reaching high does nothing. `min: { armsup: 0.7 }` = arm lengths above the shoulders.
- `blade.js`: strokes that cut (sharp only after a rest, the drawn line is the cutting line), `crosses()` for things that move; use this and not the `slash` event when the whole stroke counts.
- `boxpage.js` + `tester.js`: a test page in a few lines: canvas, camera or fingers, made-up people, big words, a line to copy.
- `jump` and `squat` take a lower bar too, one a person: `min: { jump: [0.2, 0.14] }`, may be changed while running; `bow: true` counts a bow of the upper body as a squat.
- Used by: Rim Riot, sandwall, coconuts and tow (box tests), beach keeper (branch). Tests: `node core/motion/motion.test.mjs`, `plane.test.mjs`. Made-up people: `bodies.js`.
