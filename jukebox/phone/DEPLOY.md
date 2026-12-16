# Phone guitar: what the relay needs

`guitar.html`, `guitar.js` and `guitar.css` are Juke Box Legend's phone controller. They are the relay's own
controller page (pad.js, same protocol, same direct WebRTC link) with a guitar layout and skins, and they must be
served by the PhonePad relay itself: the relay refuses phone sockets from any other address (tested 12-15).

The relay side is done on branch `jukebox-guitar` of github.com/rj45Thompson/phonepad (worktree
D:/_phonepad-guitar): public/guitar.* are copies of these files, and a host saying `layout: "guitar"` gets a join
link and QR at /guitar#CODE. Deploy it from relay/ with `npx wrangler deploy -c wrangler.deploy.jsonc` (that
config, with the game origins, is in D:/_phonepad/relay and not in git). The game already asks for "guitar" and
falls back to the plain pad on a relay that does not know it.

Moods for the Scripted skin travel in label b16 ("mood:fc--", a letter a seat), which the current relay already
carries (labels are limited to 16 characters).

Tests: `node jukebox/tests/guitarpad.browser.mjs` (the deployed relay, its page requests answered with these files),
or with `LOCAL_RELAY=http://127.0.0.1:8861` against the relay branch under `npx wrangler dev --port 8861 --ip
127.0.0.1 --var HOST_ORIGINS:http://127.0.0.1:8861` (nothing substituted). 17/17 on 12-15.
