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
- Used by: Rim Riot, sandwall (box test). Test: `node core/motion/motion.test.mjs`. Made-up people: `bodies.js`.
