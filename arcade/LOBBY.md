# The arcade lobby lane

The arcade hall (`arcade/`) is the front door of the site: every player lands here, walks the hall, meets other players, and plays
any game from its cabinet. RJ, 12-15: "You're the master of the lobby. I want the lobby to be AAA. It's where everyone comes."

**Owner:** the lobby lane (branch `h-lobbyaaa`). Other lanes: add or edit your own cabinet in `room.js` / `places.js` /
`cabinet.js` freely; send anything else in the hall (`main.js`, `lobby.js`, `profile.js`, `merge.js`, `hall.js`, `machines.js`,
`index.html`, `style.css`) to the lobby lane as a bug instead of patching it, so two writers never meet in one file.
The server side of the lobby (`void-titan/server/lobby.js`, `void-titan/net.js`) belongs to the Boss Ripper lane.

## Rules RJ set
- PC keeps the good graphics (HIGH); a phone gets a lighter picture (LOW) that runs smoothly. LOW is the default on touch screens,
  and MENU > GRAPHICS switches.
- Entering the lobby makes your profile first: a name and an avatar picked from the Meshy heroes. The avatar is only your look in
  the halls; it changes nothing in any game.

## Done (12-15)
- Profile card (`profile.js`): first visit opens CREATE YOUR PROFILE; 20 Meshy heroes with rendered portraits (`avatars/`); the hero
  swaps live in the hall and waves; the camera comes round to face it; RANDOM; keyboard, gamepad, touch; saved as `picks.avatar` + `name`;
  the top bar's portrait chip and MENU > PROFILE open it again; the hall goes online only once the profile is made.
- Phone speed: the fight's 12 far-away point lights are off while the hall is drawn (14 lights -> 2 in every shader); LOW draws no bloom;
  the hall's and cabinets' small static pieces are merged (`merge.js`): 154 draw calls a frame -> 60; the click boxes are never drawn;
  LOW repaints only nearby cabinet screens and walks one stroller. Emulated phone (Pixel 7, CPU / 4): 21 -> 29 fps.
- Fixes: name tags no longer float a body's height over heads (they read as Boss Ripper's label); the TAP FOR FULL SCREEN pill no
  longer sits on the Boss Ripper sign on a sideways phone; the chat box no longer types in spaced capitals; the school doorway is a
  see-through glowing portal (it read as a flat blue box in the foreground); a sideways phone's top strip is compact (it hid the ARCADE
  sign); a new profile starts on a random avatar (a lobby of first-timers was a crowd of Storms).

## Next
- Measure on RJ's real phone (GPU-bound there, which the emulator cannot show): if LOW still drops below ~45 fps, try a 0.8 render scale.
- Tried and dropped: instancing the repeated cabinet and prop models saved only 8 draws on LOW and drew 108k more triangles (copies off
  screen are no longer skipped). Not a win on a phone GPU.
- Profile: show other players' portraits in the party card.

## Tests
- `py -3 arcade/tests/profile.py` the profile card (offline, three screen sizes)
- `py -3 arcade/tests/online.py ws://127.0.0.1:<port>` two players with a LOCAL lobby server
  (`cd void-titan/server && npx -y wrangler@4 dev --port <port> --ip 127.0.0.1`; pick a free port, 8799 is often taken by other lanes)
- `py -3 arcade/tests/lobby.py`, `hall.py`, `school.py`, `node arcade/arcade.test.mjs`

## TICK LOG
- 12-17 play-test fixes: CLOSE in its own strip outside the game picture (checked by lobby.py), GAMES list scrolls under RESUME, arrival spot beside the School door, iPhone full-screen hint clear of ENTER, home icon 44x44 (games-list.py, layout.mjs).
- 2026-12-16 no change: front page work from another writer (39c7f117) was 19 minutes old, so the tick ended at its guard.
- 2026-12-16 the hall's controls (profile, GAMES, MENU, WAVE, the play prompt; ARCADE and INTRO in the school) are neon marquee plates from arcade/ui/, with hover, pressed and disabled states. 2048's move to the back corner was already live (d16a3e6). Checked: arcade.test.mjs, layout.mjs, profile.py, hall.py, school.py; frames at 1280x720, 915x412, 412x915. Not checked: online party buttons with a server, a real phone, fps.
  - Seen, next: the MENU and GAMES panels that open are still rounded cards; the profile card's buttons and close circle are still presets; a sideways phone's hint reads "or click the floor to walk · walk to a machine and press ·" with the key names gone; the walk stick is a purple gradient ball.
- 2026-12-16 UPGRADE TICK (5th of the two lists). Read the ticks so far: the plates were visible wins, and small broken things seen on a phone stayed on the list for hours because no test looked. Fixed the oldest one (on a sideways phone the walking hint named no keys: "press · menu"; touch screens now get their own sentence, hall and school) and added arcade/tests/touch-hint.py so it stays fixed. Loop file: broken-on-a-phone rows outrank restyling, rows needing new art wait for professional art. Checked: touch-hint.py, arcade.test.mjs, layout.mjs, hall.py, school.py; a sideways frame read. Not checked: a real phone.
- 2026-12-16 design review (16/24) and its top three, all in the GAMES list: a line under each name saying what the game is, 2048 under Back room, and Play again for the last game played. Checked: arcade.test.mjs, layout.mjs, hall.py, school.py, tests/games-list.py. Not checked: a real phone.
- 2026-12-16 Tripo decor: the school door in the hall has its modelled frame (arcade/decor/). The neon wall piece is not fitted: it renders as a smudged pink block and needs regenerating. Checked: a desktop frame, arcade.test.mjs, layout.mjs, hall.py, school.py. Not checked: a real phone.
- 2026-12-16 the neon wall piece (re-rolled) hangs on the hall's back wall. The re-rolled neon cabinet waits for its phone LOD. Checked: a desktop frame, arcade.test.mjs, layout.mjs, hall.py, school.py. Not checked: a real phone.
- 2026-12-16 Tripo hockey table, retro cabinet and neon cabinet are in, each with a PC and a phone model (the neon cabinet's screen and name board were moved to fit it). The new hockey table has no overhead light bar. Checked: a desktop frame, arcade.test.mjs, layout.mjs, hall.py, school.py. Not checked: frame rate on a real phone.
- 2026-12-16 the bigger hall (RJ: "make a new lobby from tripo bigger more space for games. They are very crowded"): machines 3.25 m apart instead of 1.66, in zones with neon names (FEATURED, PARTY, NEW GAMES, CLASSICS, BACK ROOM with 2048 and out-of-order), a camera that shows the room from the middle and follows to the wings, Boss Ripper on the Tripo champion dais. Zones and places: places.js. The walk area stays inside the live server's bounds; the school is unchanged. Checked: arcade.test.mjs, layout.mjs (new spacing check), hall.py, profile.py, lobby.py, school.py, games-list.py; keys at 1280x720, touch stick at 412x915 and 915x412. Not checked: a real phone, two players online.
- 2026-12-17 the zones are dressed with the Tripo pieces (`dressing.js`, PC files in decor/, phone files in decor/low/, loaded after the machines): throne gate behind Boss Ripper, 3 zone pillars, lighting trusses over the rows, token machine, hologram, game shelf, vending machines, back-room frame round 2048, parts clutter, and along the front the booth, prize wheel, couch and prize counter. Left out: the entrance arch (with this camera it covers the player or fills the bottom of the view) and a 4th pillar (it stood over the BACK ROOM sign). Checked: frames at 1280x720 and 412x915, arcade.test.mjs, layout.mjs, hall.py, lobby.py, school.py, games-list.py. Not checked: a real phone, two players online.
- 2026-12-19 OG Tower Defense is back: cabinet in NEW GAMES (its own screenshot on the screen, arcade/cabinet.js pic()), PITCH line, front-page card and Games list row (thumbs/ogtd.jpg). arcade.test.mjs's cabinet list updated for the new count. Still missing (RJ 12-19, usage stop line hit): Don't Move (severance/), index cards for bomber, brawler, volley, dday, undertow, swarmbreak, dragrace, emberreach, doommods.
- 2026-12-19 later: Don't Move (severance/) has a cabinet in NEW GAMES (its title screen as the screen, thumbs/severance.jpg), pitch, card and list row. The hall row now holds 11 a side (places.js: first spot 3.2 m from Boss Ripper, 3.21 m between machines, MAX_BACK 11, wall pad 2.2) because 21 machines no longer fit ten a side inside the live server's walk bounds; layout.mjs untouched. Front-page cards and list rows added for bomber, brawler, volley, dday, undertow, swarmbreak, dragrace, emberreach, doommods (each with its own screenshot in thumbs/). arcade.test.mjs's cabinet order list got severance. Checked: arcade.test.mjs, layout.mjs, hall.py, lobby.py, school.py, games-list.py, phone-bar.py, each game's page loads (200, no console errors), index images all load. Not checked: a real phone.
- 2026-12-19 Whomp Hollow (whomp/) has a cabinet in PARTY (zone field; the NEW GAMES side of the hall is full at 11, widening is blocked by the 3.2 m spacing test) (its title screen as the screen, thumbs/whomp.jpg), pitch saying it uses the camera and video stays on the device, card and list row. arcade.test.mjs cabinet order list updated for the new count.
- 2026-12-19: BURNDOWN 28d satire token machine: walk up to the change machine on the back wall, FEED THE MACHINE (E / tap): bill goes in and is pushed out twice, NO REAL MONEY HERE lights, plaque joke, 3 fake tokens paid (localStorage anchor-arcade-tokens-v1, 20 s cooldown, same tokens the claw machine will use). arcade/coins.js, arcade/tests/coins.mjs; sounds are the bank's recordings.
- 2026-12-19: coin popup legibility (coins.js only, no new art): NO REAL MONEY HERE is light cream on a dark panel with a red frame, 2 big lines; the display shows the bill status and TOKENS n live; the empty tray is now a labelled TOKEN TRAY the tokens land in. Checked at 1280x720, 412x915, 915x412 (for-rj/coin-popup-fixed-*.png).
- 2026-12-19: BURNDOWN 28e claw tension game: walking up to a hall claw machine offers PLAY CLAW (1 token) (main.js play()/prompt()), which opens clawgame.js in its own window: LEFT/RIGHT buttons, GRIP slider, DROP; rules in claw.js (no DOM, tests/claw.mjs: sweet-spot band moves tighter with prize weight, too loose = SLIP, too tight = FAIL, spends 1 token of anchor-arcade-tokens-v1, no tokens points at the change machine); the old free 3D claw is one button away (PLAY THE FREE 3D CLAW). Prizes are ONE swap list, clawprizes.js (id/name/weight/model); the 8 Tripo prize models (decor/prize-*.glb) are named there, the 2D window draws the same-named decor/prize-*.png renders (made from the glb with three in headless Chrome, 256 px, RoomEnvironment light; pizza from above). The coin popup now draws decor/bill-feeder.png (bill-feeder.glb) in place of the flat shapes. Job 28f secret prize + unlock logic is in claw.js; its UI/star marker follows.
- 2026-12-19: BURNDOWN 28f secret prize: the ninth prize SECRET STAR (secret-prize.glb in clawprizes.js SECRET, gold trophy render with a metal material in decor/secret-prize.png): a clean grab has a 3% chance (+3% per failed try since the last win, cap 45%) to turn out to be it; winning shows UNLOCKED and saves {secretPrize:true} in localStorage anchor-arcade-unlocks-v1; the visible unlock is a star before the player's name on the top-bar plate (profile.js chip(), updated live by the arcade-unlock event). Tested in tests/claw.mjs.
- 2026-12-19: BURNDOWN 28c hoops token game: walking up to the HOOPS machine in the hall offers PLAY HOOPS (1 token) (main.js play()/prompt()), which opens hoopsgame.js: AIM slider, hold SHOOT to swing the power meter, let go inside the green band; 5 balls, swish 3 / make 2, 3 in a row pays 1 token back, all 5 pays 3 (fake tokens, anchor-arcade-tokens-v1; best score anchor-arcade-hoops-best-v1). Rules in hoops.js (no DOM, tests/hoops.mjs); the hoop and ball are the Tripo models (decor/basketball-hoop.glb/.png, basketball.glb/.png, rendered like the claw prizes); the free 3D hoops stay one button away. Checked at 1280x720, 412x915, 915x412; pictures in games-polish/for-rj/hoops-*.png
