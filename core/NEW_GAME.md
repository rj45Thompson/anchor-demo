# Starting a new game

Read this page and the "I need" table in [INDEX.md](INDEX.md). That is enough to begin.

## 1. Before the first line of code
1. One sentence: what does the player do with one thumb, and why is it fun again after a loss?
2. One finished moment first: one screen with its final look, light, sound and movement. No gray boxes. Rules and bots come after that moment is good.
3. Look up every part in INDEX.md. Write only what is special to this game: its rules, its look, its one trick.

## 2. Files
```
mygame/index.html    the page: audio/hidden.js, audio/mute.js and arcade/fit.js as script tags, then main.js
mygame/rules.js      the rules, no page and no 3D in it, fixed step, seeded random (kit/rng.js)
mygame/view.js       draws a state, decides nothing
mygame/main.js       joins input, rules, view and sound
mygame/tests/        rules played by bots in node (kit/sim.js), plus one first-visit test in a browser
```
Small game with menu, seats and results: start from `kit/demo/` and `kit/index.js`. Files over about 600 lines: split by job.

## 3. Rules every game keeps
- **Start:** first picture under 3 s, first action under 8 s on a slow phone. PLAY never waits for art; better art arrives between two moves.
- **First visit:** test with an EMPTY cache through `arcade/play.html?g=<id>` with new files delayed 2 to 3 s and no page error. A picture is used only after it has loaded.
- **Leaving:** stop the loop, the sounds and the timers, and release the 3D memory, so the next game in the same tab has room.
- **Same speed everywhere:** fixed step for rules; the picture may run at 30, 60 or 120.
- **Phone:** upright and sideways, touch areas 44 px or more, controls at least 8 px apart, nothing under a thumb that must be seen, no swipes where a tap will do.
- **Fair:** every hit gives a warning first, a careful player can avoid every hit, nobody appears out of nothing.
- **Sound:** recordings only, through `audio/sound.js`; mute and a hidden tab are really silent.
- **Look:** picture or framed buttons. No pill buttons, no gradients, no emoji as icons, no flat stand-in shapes.
- **Own:** own names, art and music; every outside file with its licence in the credits.

## 4. Done means
The rules pass with bots, the first-visit test passes in both directions, a film of real taps shows no fault, and somebody who did not build it grades it: 4.5 or more on average to go live, nothing under 4. The aim is 4.7.

## 5. Giving back
Written something a second game could use? Move it when the second game needs it, not before:
1. No game words inside, everything special passed in as options, `three` passed in and not imported.
2. The first comment line says what it does. A node test next to it. A `dispose` or `stop` if it holds anything.
3. The old address stays as a one-line forward. One tool, one game, one commit, with proof that the game is the same or better.
4. Run `node core/tools/index.mjs` and commit INDEX.md with it.
