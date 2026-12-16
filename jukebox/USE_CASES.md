# Juke Box Legend: use cases

Requirements link to the steps below, and code links to steps (`// STEP B3` style notes
in the source name the step a piece of code serves).

## UC-B: The band plays with you (the 3D stage)

**Actor:** the players on the couch (phones on the frets, one singer on the microphone).
**Goal:** see a real band on stage, playing with them, that answers how they play.

| Step | What happens | What you can see |
|---|---|---|
| B1 | The page loads. | The band plays behind the join screen in time with the song's tempo, dimly lit. |
| B2 | Players take seats and the song starts. | The first guitar seat is the guitarist (front right), the second the bassist (front left), the third the keys robot (right stage); the singer seat is the singer (mid left). Each played character wears its player's name and holds its instrument: the bass is placed in the bassist's own two hands (js/instrument.js). The drummer sits at the drum kit on its riser. |
| B2c | The song has a written drum part. | The drummer's sticks land on the snare, hi-hat, toms and cymbals on those hits, and the right foot works the kick pedal (js/drumplan.js, js/drummer.js). With no written part, a plain rock beat at the song's tempo. |
| B3 | The song runs. | Every character's loop lands on the song's beat, every frame, with no drift (band.js `loopClock`). Lights pulse on the beat. |
| B4 | A player builds a combo. | Their character's light climbs with the multiplier; a caught note flashes it in their colour. |
| B5 | A player misses. | Their light dips red for a moment. |
| B6 | A player spends star power. | Their light goes gold at full strength until it runs out. |
| B7 | The page credits the artists. | "The band's 3D models" lists every model, its author and its licence (models/credits.json). |

**Alternate paths**

- B2a: a fourth (or fifth) guitar seat joins. It plays without a character, and the join screen says so in words; nobody is dropped quietly.
- B1a: three.js or a model cannot load. The song plays without the band and the page says why (`#bandnote`).
- B3a: a browser without WebGPU draws the highway with WebGL 2; the band layer follows: WebGPU with the highway, WebGL 2 with it.

- B1b: a browser with no graphics acceleration, or a machine too slow even with bloom, shadows and crowd shed, gets the flat highway and the page says so.
- B2d: a phone held upright cannot see the side decks: the band moves to a high riser at the back.

**Constraints the steps rely on**

- The stage is drawn in 3D under a see-through flat canvas (the singer's pitch band). Nothing in the venue stands over the fretboard (`stage.intrusions()`).
- Band models are CC-BY from Sketchfab; venue models (main stage, drum kit, amps, crowd) are CC0 from Meshy's community. All are listed in models/credits.json.

**Checks:** `node jukebox/tests/band.test.mjs`, `node jukebox/tests/drummer.test.mjs` (rules), `node jukebox/tests/band.browser.mjs` (in a browser).

## UC-C: Couch night (two phones, two highways)

**Actor:** two to four people on a couch, the game on a laptop streamed to the TV.
**Goal:** each scans the code with a phone and plays on a highway of their own.

| Step | What happens | What you can see |
|---|---|---|
| C1 | The laptop opens the arcade at the Juke Box Legend cabinet (`arcade/?at=jukebox`) and presses E (or PLAY). | The game opens over the arcade; the Band party card shows a QR code and a 4-letter room code. |
| C2 | Each phone scans the code (or opens the relay's page and types the code). | The phone says "Player 1" / "Player 2" and shows its buttons, each captioned with its fret: A GREEN, B RED, Y YELLOW, X BLUE (the phone's own button colours), RB/RT ORANGE, LB/LT STAR. The seat list on the TV gains a row per phone. |
| C3 | The laptop presses "Start the band". | The screen splits down the middle: a full highway per player, the stage behind each, a score card over each with the player's name. |
| C4 | The players press the buttons of the gems' colours. | Each highway clears only its own player's gems; sparks, Early/Late words and streak callouts appear over that player's road; a missed gem stays on that road only. |
| C5 | The song ends (or Stop). | The results list both players. |

**Alternate paths**

- C2a: the relay cannot be reached. The card says phones are offline; the keyboard and the demo still work.
- C3a: a player is set to Sing. The pitch band needs the whole screen, so everyone shares one highway (the lead guitar's), as before.
- C3b: `?split=off` keeps everyone on one shared highway.
- C4a: a tap shorter than a frame (down and up between two frames) still counts: presses are latched as they arrive (`latchPresses` in js/input.js).
- C4b: the TV shows the game late (the screen is cast to it). Everyone presses late by the same amount. The TV delay picker in the top bar (or `?delay=<ms>`, kept on this computer) judges every press that much earlier; after a song whose presses landed consistently late (or early), the results say by how much and offer "Set TV delay to N ms" (js/tvdelay.js: the median of each press's distance to the nearest gem in its lane).
- C3c: Start pressed before the 3D stage has loaded: the button says "Setting up the stage..." and the song waits for it (building it mid-song froze the page for seconds).

- C0: the setup wizard is the first screen (js/wizard.js): who's playing (just me / two of us / the band), everyone's controller in (phones by the QR, a gamepad on the computer by pressing any button, or the keyboard; each seat shown joined), where the picture is (this screen, or cast to a TV: a ten-flash tap check sets the TV delay, `calibrate` in js/tvdelay.js), then the song. "Set up" in the top bar opens it again; `?wizard=off` skips it.
- C6: every menu works from a phone or gamepad (js/padnav.js): the stick or d-pad moves a yellow ring tagged with whose pad moved it, A presses, B goes back, Start pauses and resumes.
- C7: a miss clucks: a random chicken clip from sfx/chickens.json, never the same twice running, its own pitch and volume, at most one per 0.7 s and three per 4 s (js/chickens.js).

**Where it lives:** the split in `app.js` (`app.split`, `drawSplit`, `splitViews`) and `js/stage3d.js` (`draw(..., split)`: one viewport per player, bloom left out); the button map and its labels in `js/input.js` (`LANE_BUTTONS`, `PAD_LABELS`).

**Checks:** `node jukebox/tests/input.test.mjs` (the map, the labels, the tap latch), `node jukebox/tests/tvdelay.test.mjs` (19 checks) and `node jukebox/tests/couch.browser.mjs` (25 checks; `LAG_MS=200` plays a TV 200 ms late, with `TV_DELAY_MS=200` corrected: the arcade cabinet, the QR and code, two real phones on the real relay pressing the real buttons, two highways, each player's own gems, the frame rate, the results). It needs the network and Chrome; see its header.

## UC-Y: Play along to YouTube Music

**Actor:** the players. **Goal:** play and sing along to any song playing in YouTube Music.

| Step | What happens | What you can see |
|---|---|---|
| Y1 | The game opens a small YouTube Music window beside itself; a player picks a song there. | The song plays, silent in that window once Y2 is done. |
| Y2 | A player shares that window's audio with the game (one browser prompt, "share tab audio"). | The line under the highway says it is listening, then that it hears the song; with no sound after 5 s it asks whether the song is playing and the tab's sound was shared. |
| Y3 | The game hears the music, delays it by the highway's lead time and plays it. | Gems arrive on the beat of what you hear. |
| Y4 | Guitar players catch gems. | Scores, combos and the band answer as in UC-B. |
| Y5 | The singer sings. | The game scores their pitch against the melody it hears in the song. |
| Y6 | Lyrics. | Shown by YouTube Music in its own window. The game never copies or shows lyrics itself. |

**Alternate paths**

- Y2a: the browser cannot share tab audio (Firefox, Safari). The game says so, and the built-in songs still play.
- Y3a: the song is too quiet or too sparse to chart. The game says so (after 6 s of sound with no note in it) rather than inventing notes.

**Where each step lives:** Y1 and Y2 `app.js` (`openYouTube`, `playYouTube`), Y2 and Y3
`js/capture.js` (the share, the 3 s DelayNode, the song clock) and `js/tap.worklet.js`
(samples off the audio thread), Y3 and Y5 `js/live.js` (the charter), Y6 the note under
the highway.

**Checks:** `node jukebox/tests/live.test.mjs` (35 checks on synthesized music: every
note found within 30 ms and nothing else, lanes follow the melody, sustains, chords on
accents, tempo, the singer's notes, the end of the song, chunking does not change the
chart) and `node jukebox/tests/live.browser.mjs` (18 checks in Chromium with a stand-in
shared tab: charted live, every gem catchable, scored, tempo taken by the highway and
the band, ends by itself).

**Known limits, stated up front:**
- YouTube Music refuses to load inside another page, so the "little browser" is a
  window of its own.
- Gems made from audio on the fly are not as tight as a hand-written chart.
- The singer's line is the steadiest pitch in the mix. In a full band that is usually
  the voice, but a held instrument note can land in it too (the browser test's plucks
  added four notes to its two sung ones).
- Only measured on synthesized music. A real song from a real YouTube Music tab has not
  been played through it yet; that is the first thing to try.

## Feel (stage polish)
- F1: a hit throws sparks and a ring in the lane's colour; a miss shows a red ring and shakes the camera.
- F2: the camera breathes on the beat and punches in on the lead player's hits.
- F3: a new multiplier flashes across the hit line, star power sends a gold wave down the fretboard, turns gems gold and tints the screen edges; both, and 25/50/100+ streaks and a lost streak of 20+, get a callout.
- F4: the fretboard, rails, domed gems and receptors are lit 3D objects (js/track3d.js).
- F5: a crowd of CC0 fans on the ground round the decks bounces on the beat and jumps higher as the combo climbs.
**Checks:** `node jukebox/tests/scene.test.mjs` (the flat fallback renderer), `node jukebox/tests/band.browser.mjs`.

## Anyone can play (solo, phones, demo, levels)
- S1: with nobody joined, Start reads "Play solo" and starts one player on the keyboard; nothing starts before the renderer is ready.
- S2: on a touch screen the five circles are the frets (tap the nearest circle, lower half of the screen).
- S3: "Watch a demo" plays the song itself, a touch human (js/demo.js), at any level.
- S4: Easy / Medium / Hard: Easy and Medium are thinned from the written chart (3 lanes single notes 0.6 s apart / 4 lanes, two-note chords, 0.3 s apart); the choice is remembered, and each level keeps its own personal best.
- S5: a phone held upright gets its own camera, so all five lanes fit and the road fills the screen; a phone on its side keeps the words off the hit line.
- S6: when the phone relay is down, the join screen says so in one calm line and hides the QR code.
**Checks:** `node jukebox/tests/demo.test.mjs`, `node jukebox/tests/difficulty.test.mjs`.
- S7: Esc or P, the Pause button, or leaving the tab pauses: the audio clock is suspended, so song time freezes exactly; Resume, Restart and Quit to results. A shared-tab song cannot pause.

## The menu and singing
- M1: the first screen has one button per mode down the left (two rows of three on an upright phone), a card saying what it does, and one big button that starts it. Arrow keys, the arrows or a swipe step through; Enter starts.
- M2: Sing starts one player on this device's microphone. With only a voice playing, the guitar lanes give way to a big karaoke pitch track across the road (SING_PANEL): rails, a guide every two semitones, notes coming in from the right, a bright now-line, and the voice's marker on it.
**Checks:** `node jukebox/tests/menu.browser.mjs` (four screen sizes: nothing overlaps or leaves the screen, no dead button).

## Song Road (your own music)
- R1: "Song Road" on the menu, or a song file dropped anywhere on the page: the browser decodes it on the device (never uploaded), js/songfile.js runs the live charter over the whole song (halved sample rate: a 4-minute song in ~2.5 s) for notes on its own beats and its tempo, and js/roadmap.js reads loudness, bass and treble every 50 ms.
- R2: the road follows the music the way Audiosurf's does: quiet parts climb, loud parts descend, a sudden surge plunges, the treble/bass balance leans it into gentle curves. The whole world bends with it (Scene.bend cuts long pieces so they follow the hills); the camera looks up a climb and down a drop and leans a little into curves.
- R3: either side, low-poly hills stand for moments of the song and are as high as its bass then; the decks, drum kit and crowd stand aside, the guitarist and bassist ride along.
- R4: an altitude strip shows the whole song's road, the part ridden lit, and where you are.
- R5: all three levels, pause, results and "ride again" work on your song.
**Checks:** `node jukebox/tests/road.test.mjs`, `node jukebox/tests/songfile.test.mjs`; in a browser, a structured test song is read in ~2-3 s at its real tempo and its intro climbs, its drop plunges and its breakdown climbs again.
- R6: three songs come with the game (songs/music/, licences and sources in songs/music/credits.json, listed in the page's credits): Megasong (CC0), Black Rock and Classic Fuzz Rock (CC BY 4.0). One click on the Song Road card rides one.
- R7: dense, distorted music with few sharp attacks gets notes on its own beat grid wherever it is loud and the charter left a gap (songfile.js fillBeats), so a wall of guitars still plays like a song.

## Pick your part
- P1: Guitar, Bass, Drums or Vocals, picked up top and remembered (js/parts.js). The part decides which chart comes down the lanes and which character on stage is you (castBand honours a seat's part); Vocals is the singing mode.
- P2: the built-in songs are real recordings, charted once (tools/chart_recordings.py). Their bass and drums, like a song file's, are heard in the recording: every hit is named by which bands jumped against their own loudest hits (lows a kick, mids a snare, highs alone a hat, highs with a big kick a crash, low-mids alone a tom), and the bass is its low onsets with their pitch (autocorrelation at an eighth of the rate), laid out by the bass line's shape.
- P3: drums thin by pads, not lanes: Easy kick and snare, Medium adds hi-hat and crash, Hard the kit. The pads' names sit under the circles.
- P4: an instrumental song still has a line to sing: its lead melody moved into a singing range (songfile.js vocalsFromMelody).
**Checks:** `node jukebox/tests/parts.test.mjs`; in a browser each part plays with its own chart and character.

## Synced lyrics
- L1: every lyric word is timed (js/lyrics.js): from a word-stamped .lrc as given, otherwise on the singer's notes when they line up one to one, otherwise shared out over the line by word length.
- L2: a singer's line held on one note a line becomes one note per word with a small tune around the line's pitch, so each word is sung on its own.
- L3: the karaoke line lights each word as it is due, a fill sweeping through the one being sung, with the next line underneath; on the big singer's band each note carries its word (labels that would overlap wait for room).
- L4: Song Road takes a synced-lyrics .lrc file (a button on its card, or dropped with the song): line stamps, several stamps on a line, enhanced word stamps and [offset:].
- L5: the small singer's band is only drawn when someone is singing.
**Checks:** `node jukebox/tests/lyrics.test.mjs`; in a browser the karaoke line and the words on the band follow the song, and a word-stamped .lrc lights on its stamps.

## Adding a recording

No recording is made up: a song without one is left out (band game) or says "(no recording yet)" (Duet).

- **Duet song:** put the file at the path its chart names (`songs/duet/*.json`, `recording.file`, under songs/duet/audio/), open `?mode=duet&tap`, sing through pressing "Tap: line starts now", and paste the printed `sync` pairs into the chart. It plays once `sync` is not empty; its `credit` then shows.
- **Band song:** put the file in songs/music/, fill in its entry in songs/music/credits.json (author, page, licence) and remove `"waiting": true`. Its notes are written from the audio in the browser (`"charted": false`), so it needs no sync points.

## UC-D: Duet Night

**Actor:** one or two singers. **Goal:** sing a song everybody knows, see your own voice against it, and score together.

| Step | What happens | What you can see |
|---|---|---|
| D1 | A singer picks Duet Night on the menu (or follows an old Duet Night link, `?mode=duet`). | Two singers on stage, a song and mode picker, and the song's first notes waiting on the lane. |
| D2 | Start singing. The browser asks for the microphone. | "MIC ON" and a level meter over the lane. |
| D3 | The singer sings. | A large dot on the now line at the pitch being sung, with the note's name and "up" or "down" to the target; green on target. |
| D4 | Lines go by. | The words light syllable by syllable; whose turn it is shows above the lane; score, combo and hype climb. |
| D5 | The song ends. | Stars, score and each singer's share on pitch. |

**Alternate paths**

- D2a: the microphone is blocked or missing. A plain message over the lane says so and what to do.
- D3a: nothing is heard for three seconds, or sound with no clear note. The page says which.
- D1a: the song has no recording yet. It is sung unaccompanied after a one-bar count-in.

**Songs** (songs/duet/, made by tools/make_duet_songs.py): charts in beats. A chart names its recording and says where
beats fall in it; `?tap` turns taps on each line start into those anchors.

**Checks:** `node jukebox/tests/duet.test.mjs`; `py jukebox/tests/duet_check.py` (headless Chrome with a fake microphone,
844 x 390, direct and from the arcade cabinet).
