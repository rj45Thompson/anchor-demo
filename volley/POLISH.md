# Saltwater Slam: polish list

Procedure: `C:/Users/r_jay/.claude/games-polish/volley-build-loop.md`. Design: `DESIGN.md`.

## NEXT
1. WAITING on an AAA source: the sea cubes and court lines are still code-built in world.js.
2. WAITING on an AAA source: the arcade cabinet picture and the confetti are still drawn in code.

## DONE
- Slices 1-4 (6bb7e72): bump/set/spike with shadow and landing ring, 2-on-2 with scoring and serves, super slam, blocks, dives.
- Slices 5-7 (6aa4072): team pick and the Saltwater Cup, couch 2 players, music, teammates keep personal space.
- RJ's voxel redo: Meshy voxel kids rigged and posed, voxel beach and crowd, scrolling camera, scoreboard behind the net, POINT card, floatier passes.
- Upright phone camera (623854bc): higher and closer, the court fills the middle of the screen.
- Two more voxel kids (ginger with glasses, blonde with pigtails); each team fields its own pair of the four.
- Hint line moved to the sand at the bottom on wide screens, off the scoreboard.
- The ball has an ink outline.
- Phone landscape buoys are smaller and see-through until touched.
- The cabinet's attract picture shows the voxel kids.
- A venue per cup round: beach, city rooftop, pier at sunset, night boardwalk (rounds 4 and 5).
- Serve aim cue: a ring where the serve will land, or an edge arrow when that spot is off screen.
- Super slams fly in slow motion with the camera dropped low until they are met or land.
- Touch team picker: first tap shows the team's stats, second tap picks it.
- MINE!: press hit early on your teammate's ball and it becomes yours for that flight.
- three.js is served from volley/vendor/; nothing loads from another host.
- Cup difficulty smoothed (opponent skills .32 .42 .44 .52 .70), measured with tests/cup.mjs.
- The light seams on the kids' shirts and shorts are gone (no mipmaps on their skins; there was no normal map in use).
- The team picker shows each team's two kids in its colours.
- Win screen: the winning two kids come up to the camera and dance either side of the result.
- The sea has its own colours per venue: warm at sunset, deep blue at night.
- While your toss is up the camera pulls back so the serve aim ring is on screen (wide screens).
- Models download alongside the UI art instead of after it.
- play.py plays a whole match to 15 and taps REMATCH; the game retries a dropped download instead of refusing to start.
- On wide screens the POINT card drops into the top corner, clear of the court.
- Crowd voices: an ohhh when a ball lands out, a roar on a super slam.
- A waiting teammate steps out of line with the other, so one kid no longer hides behind the other.
- NEW TEAM asks before throwing away a half-won cup.
- Winning the cup brings the champion kids up dancing under confetti.
- Upright phone: each match opens on the whole court, then closes in to the serve.
- The full-screen reminder keeps off the title logo on both phone orientations.
- Sound effects are professional recordings (hits, sand, dives, jumps, crowd cheers, UI click), credited in sfx/CREDITS.md.
- A versus card before each cup match: the round, the venue and both pairs of kids.
- The ladder shows each opponent pair, with beaten teams struck through.
- A lost match gives one line of advice, picked from what the player did in it.
- Online 2v2 design written up in volley/ONLINE.md.
- PLAY WITH A FRIEND: host a game, a friend joins by 4-letter code as your teammate.
- Online versus by room code: HOST: VERSUS puts the friend on the other team.
- Online with four players: HOST: FOUR PLAYERS, up to three friends by the same code, a kid each.
- Design review (15/24), top three fixed: a serve clock, a missed swing costs a moment so mashing loses, and FIRST TO 15 / GAME POINT under the score.
- All sound is recorded: effects with 2 to 6 takes each, the crowd, the sea, and both music tracks. Nothing synthesised.
- Hits, digs, dives, landings and super slams use effects baked from the professional VFX packs; the code-drawn particles are gone.
- The ball is a real volleyball model (Tripo, SS-01), re-centred and sized to the ball the rules use.
- The crowd is the Tripo voxel spectator, simplified and drawn about a hundred times in different clothes; the net and posts are the Tripo model.
- The crowd is a mix of both Tripo spectators, man and woman, each in different clothes.
- The scoreboard frame, bleachers, palm trees and parasols are the Tripo models. The batch's boy and girl players were not used: they are adult-proportioned, and the look RJ chose is the big-headed kids.
- Rooftop skyscrapers, boardwalk lamp posts, the cooler and the seagulls are the Tripo models. That is every 3D model on the list.
- Logo, menu planks, panels, touch buttons, joystick and pause are professional art from the Tripo batch; the script that drew the old ones is gone. The bitmap font is unchanged.
- Painted sky and real sand, from the pictures agent. Sea cubes and court lines are still code-built.
- Painted sponsor boards, from the pictures agent.
- Play-test 12-17 fixes: your kid stays on screen, the server holds the ball in their hands, the joystick fades when your kid is behind it, and the POINT! sign keeps clear of pause.

## WAITING ON RJ

## FOR OTHER LANES
- Lobby lane: front-page card and `thumbs/` picture for Saltwater Slam (`/volley/`).

## MESHY
12-16, 282 of about 300 credits:
- 194: 6 images at 9 (two muscle drafts, one flat draft, voxel boy, voxel girl with a ball, voxel girl clean) and 4 image-to-3D at 35 (two unused); remesh and rigging 0.
- 88: ginger boy and blonde girl, one image (9) and one image-to-3D (35) each. Account balance after: 283.
- About 18 left for this game. Credits are shared by all games: tell the games producer before any spend.

## TICK LOG
- 2026-12-16 tick 1: upright phone camera raised and zoomed. Checked: unit tests, play.py on PC, phone and upright, before and after frames. Not checked: a real phone. Skipped row 1 (new kids) because it spends shared Meshy credits and waits for the producer.
- 2026-12-16 tick 2: two more voxel kids, a different pair per team (producer OK for 88 credits). Checked: unit tests, play.py on PC, phone and upright, frames of three teams with the new kids. Not checked: a real phone.
- 2026-12-16 tick 3: hint off the scoreboard. Checked: unit tests, play.py on three sizes, serve frames on PC and phone landscape. Not checked: a real phone.
- 2026-12-16 tick 4: ink outline on the ball. Checked: unit tests, play.py on three sizes, rally frames on PC and phone. Not checked: a real phone.
- 2026-12-16 tick 5: buoys see-through on landscape phones. Checked: unit tests, play.py on three sizes, serve frame. Not checked: a real phone.
- 2026-12-16 tick 6: cabinet picture redrawn. Checked: unit tests, arcade tests, the picture rendered in Chrome. Not checked: the cabinet inside the 3D hall.
- 2026-12-16 tick 7: four venues for the cup. Checked: unit tests, play.py on three sizes, a frame of each venue and the round to venue mapping for all five rounds. Not checked: frame rate on a real phone.
- 2026-12-16 tick 8: serve aim cue. Checked: unit tests (a clean serve lands on the ring, three stick positions), play.py on three sizes, a toss frame on PC. Not checked: aiming with a real gamepad.
- 2026-12-16 tick 9: super slam slow motion with a low camera. Checked: unit tests, play.py on three sizes, a forced super slam frame on PC. Not checked: the same on a phone screen.
- 2026-12-16 tick 10: two-tap team picker on touch. Checked: unit tests, play.py on three sizes, which now asserts the first tap does not pick. Not checked: a real phone.
- 2026-12-16 tick 11: call for the ball. Checked: unit tests (the call takes the ball and lasts one flight), play.py on three sizes. Not checked: how it feels with a real gamepad.
- 2026-12-16 tick 12: three.js vendored (0.182, MIT). Checked: unit tests, play.py on three sizes including a new no-outside-requests check, a rally frame. Live load before: 2.0 to 3.5 s on PC. Not checked: load on a phone network.
- 2026-12-16 tick 13: cup difficulty tuned by simulation, 200 matches a round: a weak player wins 94/84/52/30/3%, a good one 100/100/97/96/62% (before: 94/73/11/3/0 and 100/100/78/53/19). Checked: unit tests, play.py on three sizes. Not checked: a person playing a whole cup.
- 2026-12-16 tick 14: skin seams fixed. Checked: unit tests, play.py on three sizes, before and after close-ups at 2x. Not checked: a real phone.
- 2026-12-16 tick 15: kids in the team picker. Checked: unit tests, play.py on three sizes, picker frames on phone landscape and upright. Not checked: a real phone.
- 2026-12-16 tick 16: win celebration. Checked: unit tests, play.py on three sizes, before and after frames of the result screen on PC, phone landscape and upright. Not checked: a match played all the way to 15, a real phone.
- 2026-12-16 tick 17: sea colours per venue. Checked: unit tests, play.py on three sizes, a frame of each venue. Not checked: a real phone.
- 2026-12-16 tick 18: camera eases to the aim ring. Checked: unit tests, play.py on three sizes, a toss frame on PC. Not checked: player 2 serving in versus (that camera already shows the whole court).
- 2026-12-16 tick 19: models and UI art load in parallel (smaller change than the listed lazy load). Checked: unit tests, play.py on three sizes, live load timed before and after. Not checked: a phone network.
- 2026-12-16 tick 20: UPGRADE tick. Read the last five: each shipped something visible; what the loop missed was that its repeated load timeouts were a real bug (one dropped request stopped the game from booting). Fixed with three tries per file, added a dropped-request check and a whole-match check to play.py, and added both lessons plus the push-race and Pages-lag notes to the procedure file.
- 2026-12-16 tick 21: POINT card to the corner. Checked: unit tests, full play.py, a point frame on PC. Not checked: a real phone.
- 2026-12-16 tick 22: crowd ohhh and roar. Checked: unit tests, full play.py, both effects play in a real audio context without errors. Not checked: how they sound to an ear.
- 2026-12-16 tick 23: teammates spread in depth. Checked: unit tests including two new ones for the spacing, full play.py. Not checked: by eye over a whole match.
- 2026-12-16 tick 24: found by playing the whole cup on an upright phone; ten rows added from that run (including online 2v2 in three steps). Fixed the one-tap cup deletion, with a new check in play.py. Checked: unit tests, full play.py. Not checked: a real phone.
- 2026-12-16 tick 25: champion screen. Checked: unit tests, full play.py, the whole cup played through on an upright phone with a frame of the champion screen. Not checked: a real phone.
- 2026-12-16 tick 26: opening shot on upright phones. Checked: unit tests, full play.py, three frames through the move. Not checked: a real phone.
- 2026-12-16 tick 27: full-screen pill moved. Checked: unit tests, full play.py, title frames on phone landscape and upright. Not checked: a real phone.
- 2026-12-16 tick 28: recorded sound effects from the asset index replace the synthesised ones. Checked: unit tests, full play.py including a new check that all 11 clips download and decode. Not checked: how the mix sounds to an ear, iPhone audio.
- 2026-12-16 tick 29: versus card. Checked: unit tests, full play.py, the card on phone landscape and upright. Not checked: skipping it with a real gamepad.
- 2026-12-16 tick 30: portraits on the ladder. Checked: unit tests, full play.py, the ladder on phone landscape and upright with two rounds won. Not checked: a real phone.
- 2026-12-16 tick 31: advice after a loss. Checked: unit tests including four for which advice is picked, full play.py, the loss screen on PC and both phone orientations. Not checked: a real phone.
- 2026-12-16 tick 32: online design from reading Juke Box Legend and Suds & Thunder. Checked: nothing to run, document only.
- 2026-12-16 tick 33: online co-op by room code. Checked: unit tests, full play.py, tests/online.py (two pages: join, friend input, score and result sync, rematch, leaving). Not checked: two real phones on different networks.
- 2026-12-16 tick 34: online versus. Checked: unit tests, full play.py, tests/online.py including a versus match end to end. Not checked: two real phones.
- 2026-12-16 tick 35: four-player online. Checked: unit tests, full play.py, tests/online.py with three friends, a fifth refused and one leaving. Not checked: four real phones.
- 2026-12-16 tick 36: design review and its top 3. Checked: unit tests, full play.py, tests/online.py, tests/masher.mjs (masher wins went from 28% to 0%), a game-point frame. Not checked: how the whiff feels to a person.
- 2026-12-16 tick 37: audio agent's sound row: every sound cut from licensed recordings with variance, music and sea ambience included, played by the shared audio/sound.js. Checked: unit tests, full play.py with a new check that nothing synthesises sound and every moment plays one. Not checked: how it sounds to an ear, iPhone audio.
- 2026-12-16 tick 38: vfx row: dust, sparks, stars and a small explosion from vfx/lib, in the 3D scene. No splash: the ball never reaches the sea. Checked: unit tests, full play.py with a new check that effects load and fire, four frames. Not checked: frame rate on a real phone.
- 2026-12-16 tick 39: Tripo volleyball fitted in place of the code-built sphere. Checked: unit tests, full play.py, a frame on the court. Not checked: a real phone.
- 2026-12-16 tick 40: Tripo spectator and net fitted. Checked: unit tests, full play.py, frames on the court. Not checked: frame rate on a real phone.
- 2026-12-16 tick 41: second Tripo spectator mixed into the crowd. Checked: unit tests, full play.py, a frame on the court. Not checked: frame rate on a real phone.
- 2026-12-16 tick 42: Tripo props fitted (scoreboard frame, bleachers, palms, parasols); kept the existing kids. Checked: unit tests, full play.py, a frame on the court. Not checked: frame rate on a real phone.
- 2026-12-16 tick 43: last Tripo scenery fitted. Checked: unit tests, full play.py, a frame of each of the four venues. Not checked: frame rate on a real phone.
- 2026-12-16 tick 44: UI art from the batch fitted. Checked: unit tests, full play.py, title and menus on PC, controls and pause on phone landscape, title upright. Not checked: a real phone.
- 2026-12-16 tick 45: checked the pictures agent's sand and sky on the live game: four venue frames and the full play.py against the live site, all passing.
- 2026-12-16 tick 46: checked the pictures agent's sponsor boards on the live game: four venue frames and the full play.py against the live site, all passing.
- 2026-12-16 tick 47: four play-test findings fixed, each with a check in play.py on phone landscape and upright. Checked: unit tests, full play.py, a serve frame. Not checked: a real phone.
- 2026-12-31 first minute: hits go through `core/punch` (stop, shake, buzz only for the kid you hold, +1 at the ball), `core/first` slows the clock while the ring closes (9 s a match at the most, until 8 own hits, remembered on the phone) and shows a finger on the red buoy when a press is right. `ease.js` helps in a first solo match only: the kid runs to the ring, an early press waits for the ball, nobody pressed = the kid plays it (first 6 hits), all of it fades after 14 own hits. core.js is untouched. Checked: ease.test.mjs (clumsy robot 0 of 11 before, 8 after, a good player wins as often as before), masher.mjs. Not checked: a real phone.
- 2026-12-31 camera (L22): `camera.js` keeps your kid, the ball and its landing place in the picture. The flight is known at the hit, so the picture moves once per hit (soft springs, no running after the ball) and the lens opens only as far as needed. In `camera.test.mjs` (12 matches per shape) super slams included, the ball is inside 98 % of the rally or more in both shapes (before 43 % and 62 %), the kid 99.8 % or more. Price: the kid is about a fifth smaller sideways (132 to 105 px) and in the widest upright moments 39 px instead of 67. On a phone the super slam's push-in and dive are smaller (`DIVE`): at full size they threw the ball out of the picture. Open: the landing ring in the first 0.4 s after a hit upright, mate and player overlapping at the net.
- 2026-12-31 upright, when the wide picture makes your kid smaller than about 54 px: a bigger YOU arrow and a gold ring at the feet (`drawYou`).
- 2026-12-31 L20/L22: the first-match help (`ease.js`) stays until the first match is won, is back in full when you are 3 points behind, and is off for hands that leave the game alone (an untouched phone won every match before). The mate keeps 2.1 m along the court from you (`lane` in core.js). Sideways the landing ring stays higher, buoys and stick fade over it, no ball under PAUSE. After a match a mashing thumb no longer presses the result buttons. Checked: unit tests, six whole matches with a clumsy robot in both phone shapes. Not checked: a real phone.
