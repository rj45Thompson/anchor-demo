# Grab Night

A claw machine you play for fun: no coins, no tries to buy, no luck draw. The rules decide every grab from where the claw stands and how calmly you carry.

- `core.js` the claw, the toys, the made-up people (pure, seeded, fixed step). `camhand.js` one hand in front of the camera. `modes.js` ten nights, rush, two claws, today's wish, the shelf.
- `view.js` the picture (the arcade's own cabinet, claw, prizes and hall), `friends.js` the faces on the signs, `menu.js` the first page, `play.js` the page.
- Touch: slide over a toy, let go, then drag it slowly to the lit corner. Camera: the higher hand leads the claw, a quick drop sends it down. The body tracker does not see fingers, so closing the hand cannot work the claw.
- Tests: `node grabnight/core.test.mjs`, `node grabnight/modes.test.mjs`, `PW=... node grabnight/tests/modes.browser.mjs out both clumsy`.
- The lobby's own claw machine is `arcade/play3d/claw` and shares nothing with this page but the models.

Places: modes.js PLACE says where each night is (the arcade, or market.js: the night market, or station.js: the train platform). V.place(name) moves the machine; the people of the hall come along. Market: nights 4 to 6, 10 and TWO. Station: nights 7 to 9 and RUSH. TODAY goes round all three. A new place gets its own file like station.js and a line in view.js PLACES.

Faces: window.js is the window in the back wall of the case. mood.js decides (glad, joy, sorry, hope; the friend ducks, the watchman looks in while his torch is on), mood.test.mjs tries it on all ten nights. view.js PAINT: the machine has a coat of its own in every place. modes.js EASY2: the second star on EASY.
