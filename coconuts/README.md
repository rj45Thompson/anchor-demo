# Coconuts (working name): box test, no game yet
Things rise out of the sea in a shape; one long stroke through all of it pays most. `rules.js` has no page in it; `box.html` shows circles only; linked nowhere.
- A stroke pays 1, 3, 6, 10, 15 for 1 to 5 things, a whole shape of three or more double. It ends when the hand slows or turns back. A hand that has not stayed in one place for 0.2 s only pushes things away (`core/motion/blade.js`).
- Things can be cut from 0.2 s before the top on: on the way up people bring their hand to the start of the line. A stroke that gets fewer than two things at the top asks for 0.7 s of rest.
- Test: `node coconuts/rules.test.mjs` (about 90 s; `fast` leaves out the comparison of aiming and waving). **Its people are made up.** Whether a real child aims well enough is NOT known: `box.html` asks for one round aimed and one wild and gives both numbers to copy. Aimed must be 2 times wild (a child 1.5).
- `box.html`: camera or fingers, `?n=2` two people by touch, `?rest=300` another rest time, `?fake` made-up people. Nothing is sent.
