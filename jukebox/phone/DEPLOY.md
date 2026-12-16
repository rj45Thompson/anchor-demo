# Phone guitar: what the relay needs

`guitar.html`, `guitar.js` and `guitar.css` are Juke Box Legend's phone controller. They are the relay's own
controller page (pad.js, same protocol, same direct WebRTC link) with a guitar layout and skins, and they must be
served by the PhonePad relay itself: the relay refuses phone sockets from any other address (tested 12-15).

To put them live, in the relay worker (phonepad-relay.tami-play.workers.dev; its source is not in this repo):
1. Serve these three files next to pad.js (for example at /guitar.html, /guitar.js, /guitar.css).
2. When a host says `layout: "guitar"` in its hello, make the room's `join` URL and QR point at /guitar.html#CODE.
3. Deploy. Then in jukebox/app.js start PhonePad with `layout: "guitar"` (the game reads the same buttons either
   way, so nothing else changes).

Moods for the Scripted skin travel in label b16 ("mood:fc--", a letter a seat), which the current relay already
carries (labels are limited to 16 characters).

Test before deploying: `node jukebox/tests/guitarpad.browser.mjs` (answers the relay's page requests with these
files; the socket is the real relay). 16 checks on 12-15.
