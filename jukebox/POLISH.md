# Juke Box Legend polish loop

One item a tick: build it, test it (unit + the browser tests it touches), put it live, tick it off. The rules that
never bend: a phone's buttons never move or change size (skins are looks only); every change keeps
`tests/couch.browser.mjs`, `tests/join.browser.mjs` and `tests/guitarpad.browser.mjs` green; the phone guitar's
files exist twice (here in phone/ and in the relay, github rj45Thompson/phonepad relay/public, worktree
D:/_phonepad-guitar) and must match.

Ideas come from RJ (12-15/16) and the lobby master's PAD_LAYOUT_IDEAS.md.

## How a tick runs
0. Read the top of C:/Users/r_jay/.claude/games-polish/jukebox-polish-loop.md first: open "From play-test" rows from the producer come before anything here.
1. Look: `node jukebox/tests/tour.browser.mjs <dir>` and READ the screenshots: TV 00-09, phone-sized game 10-12 and 14, the phone guitar 13. New problems become rows.
2. Act out one thing that happens on a real couch and is not in "Couch scenarios" below, as checks in a browser test. Screens looking right has not been what broke; this has. A failure is the next row, above everything. Add it to the list below.
3. Build the top Next row. Write its "done when" first, as one sentence a player could check. A bug row is closed only with a check that failed before the fix.
4. Check: `bash jukebox/tests/tick.sh` must end ALL GREEN. AAA gate: would the frame pass in a trailer?
5. Move the row to Done, add a Tick log line, then ship with `bash jukebox/tests/ship.sh "message"`: it pushes and waits until every changed file on the site matches. For a fix to joining or the phones, run its test again with `REAL=1`. Phone guitar files also need the relay deployed.
Every fifth tick: review the last five, fix what the loop missed or wasted time on, re-rank.

## Couch scenarios
Tested: player 1 taps frets before player 2 joins (join) · a double tap on green (join) · a phone joins mid-song (join) · reload mid-song · 5 s screen lock · tab closed and QR re-scanned mid-song · second song with no refresh · both press Play it again at once · one pauses, the other unpauses · a third person scans in on the results (all rejoin) · one tap on Stop · a stray click on Close mid-song (couch) · the TV page refreshed (rejoin) · a fifth person scans (rejoin) · both phones drop at once (rejoin) · TV 200 ms late (couch, LAG_MS=200).
Not tested yet: a phone call covers one phone for a minute (longer than the 30 s seat hold) · the laptop sleeps and wakes between songs · someone changes song or difficulty from a phone · the Wi-Fi drops the direct link but not the relay.

## Next
- [ ] The help card talks about keys 1 to 5 even when two phones are already joined. With phones in, say what a phone player does.
- [ ] The keyboard player is cut off behind the mode list at TV size. Move them or the list so all five players are in view.
- [ ] On a 740 px wide phone the Credits button is cut in half by the right edge of the top bar. Fit it or move it.
- [ ] Results: the "You - Medium / Stopped at" card is a thin rounded CSS box between art plates. Give it the panel plate.
- [ ] Results, one player: their row lights winner-green even on 0 points after stopping at 0:00. Only light a row for someone who beat somebody or finished the song.
- [ ] Play and its two arrows, the biggest buttons in the game, are still flat rounded CSS. Put them on the go / btn plates.
- [ ] The mode list on the left is six flat rounded boxes. Give it slot / slot-on plates, keeping each mode's colour as a stripe.
- [ ] Nothing on the menu says how long a song is before you commit a couch to it. Show the length beside the song name (Megasong, 3:44).
- [ ] The singer stands right behind the bassist's guitar neck on the menu and reads as one tangled figure; move one of them so all five band members have their own silhouette.
- [ ] Menu top bar mixes a metal Back plate and a metal How to play with flat pink and blue pills for part and difficulty; give the part and difficulty switches the slot / slot-on plates.
- [ ] The pink lane glow on the menu runs off the left edge of the runway and past the green catcher; keep it inside the rails.
- [ ] Two-player count-in: the 3-2-1 is one digit sitting on the split line, belonging to neither player. Draw it centred over each highway.
- [ ] A tie still lights Player 1's results row green, as if they won. On a tie, light both rows the same.
- [ ] The arcade Back button stays top-left over the pause screen, where one click leaves both players' game without asking. Hide it while paused, as it is while playing.
- [ ] The moon over the stage has two dark blotches and reads as a floating skull or ping-pong ball mid-song. Give it soft craters and a halo, or lose it.
- [ ] The orange "YOU" tag over your player is a flat rounded pill, the look the UI standard rules out. Use a slot-on plate.
- [ ] The singer is the only one up there with nothing to play: no mic stand. Add a stand with a mic at their spot.
- [ ] Tripo props, one per tick, each only if it looks better in the frame: the chrome bridge bar for the hit line (no dependency, try first), drumsticks and the drum throne for the drummer. band_keys.glb goes with the band swap. All in tripo-out/jukebox/.
- [ ] First ~3 s of loading is a black void behind the menu. Show a dimmed still of the stage until the 3D stage is up. (QA 12-16)
- [ ] Phone guitar: the top line says "Room CQAL - direct", which means nothing to a player. Say "Player 1, your highway is on the left" (right for Player 2).
- [ ] Count-in, two players: nothing says who is on which side. Put "Player 1, you're left" / "Player 2, you're right" over each highway for the 3 seconds.
- [ ] Pause on the couch: the only hint is "Esc or P to pause and resume". With phones in, say "Start or red on a phone to resume".
- [ ] Main menu at 1280x720: the Band party card is taller than its space, so "Who's playing" and the joined seats are cut off. Fit it (or scroll with a visible edge).
- [ ] Main menu at 1280x720: the info card hides the guitarist on every screen. Narrow or move it so the whole band shows.
- [ ] The song and TV-delay pickers are raw browser dropdowns. Replace with in-game plate lists a phone can step through.
- [ ] Funny on the phone: sunglasses on every fret at a 25 streak (off at the next miss); after 5 misses in a row the pad "faints" (X eyes, tilts, BOING back) - art only.
- [ ] Funny on the TV: rotating heckle captions in a corner on a miss run; a fake star review after a bad song ("played with mittens"); a high-five when both players hit the same note.
- [ ] Layouts per part: bass (4 fat frets), drums (two thumb arcs + a kick strip), keys, kids (2 halves). Picked from the player's part before the song; the game reads the same lanes.
- [ ] Song-mood scripting: each bundled song gets a mood (heavy, psychedelic, disco, chill), and Scripted picks that skin family for it.
- [ ] Hype pad for whoever sits out: clap on the beat to fill the crowd meter.
- [ ] On a phone playing by itself the top bar still offers "TV delay", which means nothing there. Hide it on touch devices.
- [ ] Phone, setup: "THE WHOLE BAND" wraps to two lines and its tile's text sits lower than the other two. Keep it on one line.
- [ ] Results, one player: the grade card is still an old rounded box above the new plates. Put it on the panel plate.
- [ ] Phone guitar: fret boxes, Star Power, Pause and the skin picker are still rounded CSS. Plates in the game's style, positions unchanged (UI standard, part e).
- [ ] Per-phone latency check: if one player's hits keep landing late, offer that player alone a 10-second tap test (the TV delay is shared, phone lag is not).
- [ ] Split screen: nothing on a highway itself says whose it is. Tint each player's rails in their card's colour (blue left, pink right).
- [ ] Split screen: the new score plates lost the players' colours. Name in blue for Player 1 and pink for Player 2 (with the rails tint row).
- [ ] The name tag over your character ("YOU") is still an orange pill. Small plate in the game's style.
- [ ] A streak has no moment until 25. Make the multiplier punch (scale up and settle) each time it goes up, on that player's plate.
- [ ] Count-in: the song title is in a system font with a pink gradient and the artist line under it is too dim to read. Title in the game's face, artist legible.
- [ ] Count-in, two players: the big number sits on the divider between the two highways. Put a count over each highway.
- [ ] Menu on the TV: the room code under the QR is small and dim; someone typing it in from the couch cannot read it. Big and bright.
- [ ] Menu at 1280x720: the keys robot is hidden behind the mode list on the left. Keep the whole band visible.
- [ ] Menu at 1280x720: the info card's top edge runs into the Set up and Credits buttons. Start it below the top bar.
- [ ] UI standard (parked until last by the producer's order; RJ 12-16, C:/Users/r_jay/.claude/games-polish/UI_STANDARD.md): buttons and panels become images made for this game (a stage / amp-and-chrome look; normal, hover, pressed, disabled, 9-slice), no rounded CSS buttons, pills, gradient presets, emoji icons or blur panels. One control set per tick, before/after frames on TV and phone, in this order: (a) the setup wizard [done tick 4], (b) main menu and top bar, (c) pause and results, (d) score cards, (e) the phone guitar's frets, star, pause and skin picker (positions stay put). Plates can be drawn here as bitmaps; no Meshy credits needed.

- [ ] After a TV refresh the setup wizard opens again although both phones are already in. If players are already joined, open on the menu with them listed.
- [ ] A phone left in a room whose TV was closed for good waits a minute saying "The TV is reloading...". Give it a "Leave" button.
- [ ] The relay holds a dropped phone's seat for 30 s; a phone call often lasts longer. Hold seats for the length of a song at least (5 min) for kept rooms.

- [ ] The green fret catcher's cap reads pale next to the other four at 1280x720. Push the green so all five are equally strong.
- [ ] A player who isn't pressing anything gets a red miss flash on every note, so the screen edge stays red for the whole song. After 3 misses in a row with no presses, stop flashing for that player.
- [ ] The notes are now the plainest thing on the highway beside the new catchers. No Tripo gem is coming (three tries failed): improve the built gem (chrome rim and cap material to match the catchers).

- [ ] Phone menu: the five mode buttons still cover the keys robot and a quarter of the stage. Narrower, or a single "Mode" plate that opens them.
- [ ] Phone menu: tapping How to play opens the card with the Close button still bottom-right, far from the card. Put Close on the card.
- [ ] Menu catchers: with nothing playing the five new catchers all sit dark. Light them one after another on the beat so the menu feels live.

## Done
- 12-17 tick 28: once a song has been played, the TV menu keeps its help behind a How to play button, so the guitarist and the rest of the band are in view. New check in menu.browser.mjs (failed before).
- 12-17 tick 27: Back no longer covers the Credits sheet, and the Band party card stops above the Play row on a small phone. menu.browser.mjs is fully green and now part of tick.sh.
- 12-17 tick 26: the menu at TV size. The top bar wraps to two lines there and the mode list and help card sat on top of it; they now start below it. That menu.browser.mjs check passes.
- 12-17 play-test fixes (from the producer): Back no longer sits over the singing screen's Stop or over a paused song; Stop asks first for one player too (a demo still stops at once); the whole join code shows on a landscape phone in Band party and Set up > Two of us; player 1 is "You" again after a demo. Each is a check in join.browser.mjs.
- 12-17 tick 23: new Tripo keyboard player. The robot had no skeleton, so js/keyist.js keeps its keyboard, stands the new player behind it and reaches their hands to the keys on the beat. New couch check.
- 12-17 tick 22: new Tripo drummer at the kit. The stick and kick-pedal reach (drummer.js) now runs on the new body itself, so the sticks are in their own hands. New couch check.
- 12-17 tick 21: new Tripo bassist on stage, same puppet as the guitarist. New checks: the bassist is the new model (couch), and both phones dropping at once come back as the same two players (rejoin).
- 12-16 tick 19: new Tripo guitarist on stage, fretting and strumming in time. js/puppet.js copies the old model's animated pose onto the new rig every frame, so the existing clip and guitar are reused. New couch check; tick.sh ALL GREEN on a quiet machine.
- 12-16 tick 18: on a phone held sideways the help card waits behind a How to play button and the TV-delay picker is gone, so the stage and band show. Two checks failed before, pass after; "a fifth person scans in" tested (told the game is full). tick.sh ALL GREEN.
- 12-16 (not done, on purpose): the Tripo guitar neck has six strings and its own fret wires, against our five lanes and beat-timed fret lines. It would make notes harder to read, so the built fretboard stays.
- 12-16 tick 17: the five fret catchers are the Tripo model, cap recoloured per lane at load, lighting and sinking on a press, on both highways. New couch-test check that the model is what is drawn; 60 fps split; tick.sh ALL GREEN.
- 12-16 tick 16: refreshing the TV page no longer kills the phones. The relay has opt-in kept rooms (60 s, reclaimed with a key; other games unchanged) and the game asks for one. Relay e2e ALL PASS with 7 new checks; rejoin test reloads the TV and plays on with the same two phones.
- 12-16 tick 14: Stop asks "End for both?" before ending a song with more than one player. Couch-test check failed before, passes after; "a third person scans in on the results" tested (works: three highways next song). tick.sh ALL GREEN.
- 12-16 tick 13: Back and the arcade's Close are put away while a song plays (one stray click used to end it for both) and return on pause, results and menus. Couch-test check failed before, passes after; "both hit Play it again at once" tested (already one song). tick.sh ALL GREEN.
- 12-16 tick 12: score and streak are big, on a plate beside each player's highway, off the stage sign (TV and landscape phone). New check failed before (34 px at the top), passes after; couch scenario "one pauses, the other unpauses" added to the rejoin test (already worked). tick.sh ALL GREEN.
- 12-16 tick 11: hit feel. A hit buzzes the phone and flashes the fret pressed; a miss buzzes longer, flashes the pad red and flashes that player's half of the TV. Flashes are opacity-only (a first version repainted shadows and dropped taps). guitarpad 25 (new checks for both), rematch added to the rejoin test (second song, no refresh: works), tick.sh ALL GREEN.
- 12-16 tick 9: couch reliability. A phone whose tab was closed and re-scanned mid-song came back as Player 3, locked out of the song (seat token was per tab). Token is now per phone. New rejoin.browser.mjs (reload, 5 s screen lock, close and re-scan), in tick.sh; failed before, passes after.
- 12-16 tick 8: two-player results name the winner big with the margin, or "It's a tie!"; stats cut to accuracy and best streak at couch size; rows and buttons on amp plates; "Back to the menu". New unit suite + a couch-test check; tick.sh ALL GREEN.
- 12-16 tick 7: on a landscape phone the full-screen offer covered the setup's title and BACK overlapped the panel. The offer now waits until setup closes and the panel keeps right of BACK. New check in the join test failed before, passes after; tick.sh ALL GREEN.
- 12-16 tick 6: Pause, Stop and the pause menu are amp plates (green Resume), readable on the TV and a landscape phone. tick.sh ALL GREEN incl. a new plate check in the join test; before/after frames read.
- 12-16 tick 4: UI standard (a), the setup wizard: chrome amp plates (ui/*.png, 9-slice) for its card, buttons (normal, hover, pressed, disabled), Next, the seat rows and the QR box; no blur, no rounded corners. join 14/14 (new plate check), guitarpad 23/23, couch 30/30; before/after frames read.
- 12-16 (RJ: "there's just a black sky", lasers, fog, fire, fireworks with the sound, crowd): night sky with moon and stars, lasers off the truss on the treble, fog on the bass, fire jets on kicks and every 4th downbeat, fireworks every 16 bars and on star power, all drawn in code (js/show.js, cues in js/showcues.js). Crowd is now a few hundred flat lit silhouettes (js/crowd.js). 57 fps split screen. Unity Asset Store skyboxes/VFX from a private project not usable on a public site.
- 12-16 tick 3: the setup's first screen was unreadable (dark text on a dark "Just me", grey captions on light blue): its choice buttons shared the class "big" with the solid call-to-action button. Renamed; join test now measures contrast (all 5.9:1 or better). join 13/13, guitarpad 23/23, couch 30/30.
- 12-16 tick 2: beat pulse. The game sends each phone the tempo and where it is in the beat, as the room sees it (TV delay taken off), from the count-in on (label b15 "bpm:174@345", every 6 s and on mood changes); the neck's edge glows on every beat in the skin's colour and stays in step without restarts; still after the song. guitarpad 23/23 (both pads at 174 bpm, 1 restart each), couch 30/30, join 12/12.
- 12-16 tick 1: Melt (a broken run of 10+, 2 s of sagging, dripping gems on the cooled lava picture) and Trippy (star power: a turning colour wheel, wobbling gems) skins, in Scripted and the dropdown; a burst in the fret's colour under the thumb on every press. guitarpad 20/20, couch 30/30, join 12/12.

## Waiting on RJ
- "All models from Meshy" rule (12-16): the five band members are Sketchfab CC-BY models and the crowd is flat art drawn in code. Replacing the band with Meshy models (rigged and animated) spends Meshy credits, so it needs an OK and a budget first.
- More Meshy art for new skins (Kaleidoscope, Dance floor, Neon grid, Lava lamp): about 3 credits each.

## Tick log
- 12-16 tick 1: Melt + Trippy skins, thumb bursts. guitarpad 20, couch 30, join 12. Live.
- 12-16 tick 2: beat pulse on the phone from the game's tempo. guitarpad 23, couch 30, join 12. Live.
- 12-16 tick 3: first screen readable again (class clash), contrast check added. guitarpad 23, couch 30, join 13; before/after screenshots read. Phone unchanged, no relay deploy.
- 12-16 tick 4: setup wizard converted to image plates (UI standard, part a). guitarpad 23, couch 30, join 14. Phone unchanged, no relay deploy.
- 12-16 tick 5 (upgrade): the loop never looked at phone screens and its screenshot script lived in a temp folder. Added tests/tour.browser.mjs (13 screens, TV + landscape phone) and tests/tick.sh (every gate in one command, one retry for a single flaky red), wrote "How a tick runs" at the top, re-ranked Next. First tour found the full-screen prompt covering the setup title on a phone.
- 12-16 tick 6: Pause/Stop/pause menu to image plates. tick.sh green, tour before/after. Phone guitar unchanged, no relay deploy.
- 12-16 tick 7: phone setup no longer covered by the full-screen offer or BACK. tick.sh green (join 16), tour read. Phone guitar unchanged, no relay deploy.
- 12-16 tick 8: winner screen for two players. tick.sh green, results frame read at 1920x1080. Not checked: the phone-size results screen. No relay deploy.
- 12-16 tick 9: mid-song rejoin fixed (re-scan kept giving Player 3). Order for what follows is the producer's, which RJ asked for: hit feel, score and streak, landscape-phone menu, loading still, menu plates last. Not tested on a real iPhone.
- 12-16 tick 10 (upgrade): last five found the worst bugs by acting out couch scenarios, not by looking, and the loop had never looked at the phone guitar or phone results. Tour now shoots both (13, 14); "act out one untested couch scenario" is step 2 of every tick; REAL=1 re-check for join/phone fixes. Three rows added from the new frames.
- 12-16 tick 11: hit and miss feedback on phone and TV; couch scenario tested: a second song without refreshing (already worked, now a check). Not felt on a real phone; iPhone Safari cannot vibrate, so there it is the flash only.
- 12-16 tick 12: big score/streak by each highway; pause-by-one, resume-by-the-other tested. tour frames read at 1280x720 and 915x412. Not checked: 3-4 player split, upright phone. No relay deploy.
- 12-16 tick 13: no accidental exit mid-song. Couch scenario: simultaneous rematch press. No relay deploy.
- 12-16 tick 14: two-press Stop for multiplayer; couch scenario: late scan on the results. Next re-ranked, TV-refresh first. No relay deploy.
- 12-16 tick 15 (upgrade): each tick was hand-typing push-and-verify and spot-checking one file; tested couch scenarios were not written down. Added tests/ship.sh (push, then wait until every changed served file matches live) and a "Couch scenarios" tested / not-tested list that step 2 draws from. No game changes.
- 12-16 tick 16: TV refresh keeps the room and both players. Relay deployed (backward compatible), rejoin test extended. Not checked: a refresh in the middle of a running song resumes the song (it does not; the song restarts from the menu).
- 12-16 tick 17: Tripo fret catchers fitted. First gate run went red across the board for a reason that did not reproduce (each test passed alone and the full gate passed on the rerun). No relay deploy.
- 12-16 tick 18: landscape-phone menu; couch scenario: fifth person scans. Tripo neck looked at and declined with reason. No relay deploy.
- 12-16 tick 19: guitarist swapped to the Tripo player via puppet.js. The gate was red twice from machine load (A/B: it froze worse without the change), green once the CPU was free. No relay deploy.
- 12-16 tick 20 (upgrade): the two repeat time-wasters in ticks 15-19 were red gates from a pinned CPU (other agents) and pushes bouncing off other games' pushes. tick.sh now waits for the CPU before each browser test; ship.sh rebases and retries a refused push up to five times. No game changes.
- 12-17 tick 21: bassist swapped to the Tripo player; acted out both phones dropping at once and made it a rejoin check. 3 new rows from the menu screenshot. No relay deploy.
- 12-17 tick 22: drummer swapped to the Tripo player, sticks and pedal reach on the new rig. 3 new rows from the two-player screens. No relay deploy.
- 12-17 tick 23: keyboard player swapped to the Tripo player (hands by IK, no clip needed). 3 new rows from the mid-song screen. No relay deploy.
- 12-17 tick 24: the five play-test findings from the producer (exits, Stop confirm, join code on a phone, the Autoplay name), failing checks first. No relay deploy.
- 12-17 tick 25 (upgrade): the producer found 5 bugs in solo, singing and exit flows that this gate never touched, while two tests for solo and the menu sat unrun for want of a playwright path. Revived both: solo play (game.browser.mjs) is now in tick.sh; the menu one found 4 real layout bugs, now the top 3 rows, and joins the gate when green. Procedure now starts from the producer's play-test rows. No game changes.
- 12-17 tick 26: menu columns follow the top bar's real height (the TV-size overlap the revived menu test found). 3 new rows from the TV menu. No relay deploy.
- 12-17 tick 27: last two menu-test bugs (Credits under Back, Band party over Play); the menu test joins the gate. 3 new rows from the phone menu and results. No relay deploy.
- 12-17 tick 28: help card off the band after a first song, check written first. 3 new rows from the TV menu. No relay deploy.
