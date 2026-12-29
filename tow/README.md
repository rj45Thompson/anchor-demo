# Tow (working name): box test, no game yet
A boat pulls you, you jump, duck and stand left or right; a friend on the boat does every move with you, whoever copies him is right. `rules.js` has no page in it; `box.html` shows boxes and a stick friend; linked nowhere.
- A jump counts from 0.9 s before the thing (first 20 s; later 0.35 s) to 0.25 s after it, a duck the same while the person is down. Hopping again within 1.05 s lifts nobody. The knees bent before and after a jump are no duck.
- The friend gets ready 2.2 s before, jumps himself 0.65 s before, ducks 0.9 s, steps 1 s before. As soon as somebody jumped at his bent knees he bends them only 0.15 s before his own jump.
- Two practice moves measure each person: the bar is half of what they showed, between 0.14 and 0.24 (jump) and 0.22 and 0.42 (duck) shoulder widths. Bowing is a duck too (`bow: true` in core/motion). Who does nothing is shown it once more.
- QUIET FEET (both arms up = jump) by the button, `?quiet`, or by itself after three missed jumps.
- A fall takes 1.5 s and the streak; what comes meanwhile does not count. Five in a row: gold water, double points. Two gates choose the calm or the wild way. At 55 s the ramp throws everybody, higher with a jump and a long streak.
- One person: 15 things (calm) to 19 (wild) and the ramp. Two: 14, only logs and beams, no coins, no gates.
- For a picture: `R.t`, `R.things` (kind, T, side, res, worth), `R.friend()`, `R.P[i]` (x, jumps, ducks, streak, down, air, metres), `R.gold(i)`, `R.fallen(i)`; events pass, fall (why), late, coin, way, quiet, again, learnt, fly, over.
- Test: `node tow/rules.test.mjs` (`red` = only the rules). **Its people are made up**; whether a child copies the friend is what `box.html` is for: 20 things over two rounds, 80 % in the second half. Nothing is sent; COPY gives one line.
