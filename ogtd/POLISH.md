# OG Tower Defense: running list

Live: https://rj45thompson.github.io/anchor-demo/ogtd/

## How to check it
- Rules: `node --test ogtd/tests/*.test.mjs` (no browser needed; `rules/` has no rendering in it).
- Play: serve the repo root over http and open `/ogtd/`. `window.__ogtd` exposes the game for scripted play.
- `app/build.js` says what the release contains.
- Two players: `ogtd/together.html` (code in `mp/`, match rules in `rules/match.js`). End to end with two phones on the real relay: `PW=<folder with node_modules/playwright-core> node ogtd/tests/couch.browser.mjs` (add `REAL=1` for the live site).

## Done
- [x] Step 2, first playable: one road, Watchtower + its six element upgrades, waves 1-10, gold, 2% interest (locked by leaks), 50 lives, element picks and guardians, touch and PC.

## Next
- [x] Step 3: all 144 tower states with their specials (one test per family), damage/armour table, all 55 waves, endless boss waves, difficulties, 30-wave game, shuffled / rush / random rules.
- [x] Step 4: maze field. Towers are 2x2 walls, the road can never be closed, seven checkpoints, road length shown before you build, flyers on waves 8, 16, 24, 32, 40, 48 (our choice of waves).
- [ ] Optional gem-round maze mode (place five, keep one) is not built.
- [x] Step 5a: couch. Big screen shows a QR, two phones join over the PhonePad relay, each with their own lane (race: same waves, first to clear starts the next countdown). A phone that locks, reloads or is closed and scanned again gets its player back.
- [x] Step 5b: versus with sending (MP-04..MP-09): maze lanes, 65 gold, 25 lives, income 20 every 10 s, the source's first 12 enemies with their costs, incomes, unlock times and stock; a leak steals a life. Ours, not the source's: towers cost a fifth, enemy health is the source's x70, an element pick every 90 s. Higher tiers and the finishers are not in.
- [x] Step 5c: online by 4-letter room code (`online.html`), two devices, race or versus. The host's device runs the match; a friend who drops gets their lane back and the match waits for them. Test: `tests/online.browser.mjs`, same arguments as the couch test.

## Co-op, 1 to 4 players (2026-12-22)
- [x] `coop.html` (code `mp/coop.js`, rules `rules/coop.js`): up to four players on ONE shared map. Linked from the solo title, the 2-player lobby and the arcade card text.
- Decision: **one shared coin pool**, shared lives, elements, picks and wave clock (one castle, so one purse); per player are the colour, the numbered square, who built which tower (coloured ring under it) and the end-screen counts. Anyone may build, upgrade or sell any tower. Ours: each extra player adds 75 starting gold and 1 element pick.
- Solo is one seat and nothing else: no bots, no CPU players (rules test CO-01/CO-02, browser test).
- Seats: keys + mouse + touch share one seat at the screen (arrows/WASD, Enter, R, E, X, T, N, Esc; tap to move, tap again to build; edge buttons); each gamepad is a seat (press A in the lobby); phones join as pads over the PhonePad relay (`mp/phones.js` now takes a player count, 2 for the couch match, 4 here). A gamepad or phone alone replaces the waiting default seat.
- Tests: `node --test ogtd/tests/coop.test.mjs` (pure multi-seat rules); `py -3 ogtd/tests/coop_play.py` (headless Chrome, 1 seat and 4 seats through real key, mouse and fake-gamepad input); `py -3 ogtd/tests/coop_phone.py` (390x844 and 844x390, 1 and 4 seats, lobby and play: buttons >= 44 px, nothing off screen, no overlaps, text fits, board clear of the HUD).
- Existing tests: no test encoded one-or-two players in a way the change broke. The couch/online match tests keep their two-lane assumption on purpose (race and versus are still two players); the only single-player wording was the arcade card text "1 or 2 players", now "1 to 4 players, co-op", and the solo title's "2 players" button, now "Race or versus for 2" next to "Co-op, 1 to 4 players".
- [ ] Not checked on real hardware: a real phone through the live relay as a co-op controller (4 at once), a physical gamepad, real touch. The relay may hold a closed tab's seat for a while, which could block a fifth phone from replacing it.
- [ ] Co-op has no save/continue, no online (4-letter room code) variant, and the "hold a spot" / "choose who to help" tower specials pick for themselves, as in the 2-player game.

## New models in (Tripo)
- [x] All 144 tower states use Tripo models (pair and trio tiers 2-3 stand on a plinth), plus the six guardians, spawn portal, arrow, building scaffold and scenery. Only the board and early enemies load up front; the rest load when first needed (`LAZY` in `render/scene.js`). Models were shrunk with gltf-transform (512 px textures).
- [x] Regen, Healer, Mechanical, Time-lapse and the Boss have their own rigged models, walking on `anim/` mocap.
- [x] Enemies ragdoll when killed (6 at once, 4 on a phone, bosses and guardians always); flyers tumble.

## Waiting for Meshy credits (borrowing an owned model until then)
| Needs | Borrowing now |
|---|---|
| Element Watchtowers x6 (retexture) | `tower.glb` tinted |
| Element Drum Cannons x6 (retexture) | `cannon.glb` tinted |
| Single-element towers, 24 stages | cannon, tower, oak or a Kenney obelisk, tinted, with element props |
| 15 pair and 20 trio tower families, PRISM tower | owned body per family, tinted, one prop per element in the recipe |
| Six element guardians | knight or bloated, big, tinted |
| Spawn portal | Kenney stone ring |
| Arrow projectile | Kenney log, thinned |
| UI icons: six elements, coin, heart, essence | element shapes as text glyphs |
| Hit, splash and death effects (professional pack) | expanding range rings drawn as UI |

## Noticed while playing
- [ ] Two players: no person has played a whole match yet; versus prices and enemy health are a first guess.
- [ ] Two players on phones as controllers: the phone shows the relay's plain gamepad with our labels. Its own picture of the towers and prices would need a page on the relay (a relay deploy).
- [ ] Two players: "hold a spot" and "choose who to help" for the few towers that have them are solo only; in two-player games those towers pick for themselves.
- [ ] Online: if the host's device locks or its tab is in the background the match stops until it is back; a host reload ends the match. Some mobile networks may need a TURN server.
- [ ] The four undead-style enemies are horror models next to a cute castle. Owner to look before building the roster on them.
- [ ] 300 skinned enemies at once drops to about 20 fps on PC; needs instanced animation.
- [ ] Healers heal their neighbours when they fall (that is what the source does; the requirement text says "periodically"). Owner can say which.
- [ ] Balance has not been played by a person yet. A simple scripted player reaches wave 39 on Normal; the full 55 has only been run with extra gold.
- [ ] Sound is Ogg only; check it on an iPhone and add AAC if it is silent there.
- [ ] "Challenge" rule (creep abilities from a separate table) is not built.
