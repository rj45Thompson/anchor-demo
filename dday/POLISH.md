# D-DAY: build and polish list

- 2026-12-31, out of respect for the families: no real man flies, speaks or dies in the mission any more. Ship (Cold Supper) and ten men are made up; Sizzle and her ten men stand on a page of record after it (#story), without an invented word. The recording "Okay, Vin, you've got it" is gone (it speaks a real crewman's name); that call is text only. A on a controller goes to the true story first, then flies again. Checks: dday.test.mjs, tests/padonly.py. games-polish/burndown-tools/ddblack.mjs still looks for the old names.

- 2026-12-17 evening, RJ: the real mission is "a real run. Like a horror film. Not a glory one. One of death. Watch your friends die." Done (with the real crew until 12-31, see above): Schweinfurt, 14 Oct 1943 (js/mission.js), opener cards, photo + friend (fictional), two-minute run, STAY IN FORMATION, roll of the dead; friendly-fire ending (js/traitor.js); crew intercom (js/chatter.js); kill cam (js/killcam.js); under-fire sound (js/panic.js). No invented words in a real man's mouth; no fact without a row in SOURCES.md. Checks: games-polish/burndown-tools/ddblack.mjs, ddsound.mjs, ddguns.mjs, camsight.mjs.

- 2026-12-17, RJ: "For d day CNA we get text from an actual bomber run on a day with a certain real plane.  Real history with clips." Done: title > Real mission (js/mission.js), Memphis Belle, 17 May 1943, Lorient. No line, time or quote goes in without a row in dday/SOURCES.md; the film is labelled as not from that day. Check: games-polish/burndown-tools/ddmission.mjs.

- 2026-12-17, RJ: "I don't like D-day reticle I want a 3d real one" and "whatever used in [Il-] 2, I want that." Done: the sight is an object on the mount (js/sight.js), reticle worked out per pixel on the tilted glass from the guns' line (collimated). No flat reticle or flat lead ring; lead is a faint mark in the glass. Lamp night/day/dim in Pause and on B. Check: games-polish/burndown-tools/camsight.mjs.

Live: https://rj45thompson.github.io/anchor-demo/dday/

## NEXT

1. 2. 2. 3. Turned down in first person, needs a new model: ball turret interior (Tripo DD: melted chrome sheets, blocks most of the view in every orientation).

Turned down in first person, needs a new model: top turret dome (Tripo: the glazing is solid tan, only a slot of sky is visible).

Turned down in first person, needs a new model: tail gunner glazing (Tripo: an outside shell, solid from the seat, no view out in any orientation).

## WAITING ON RJ

Needs an ear: play a run with sound on and say if the guns, engines, explosions or music are too loud or too quiet.

No usable source found yet (owned library searched 2026-12-16): cloud deck and water textures, smoke and fire, machine-gun and aircraft-engine recordings.

Needs two phones in hand (RJ or anyone): open the game on a PC, TWO GUNNERS, scan with both phones, play a run. Aim feel, fire on the right button, a phone that sleeps and comes back.

Meshy credits (the producer holds them for another game first; about 270 asked, in this order):
- Replace with Meshy: the B-24 Liberator (nine in the sky, still code-built).
- Replace with Meshy: the P-51D Mustang (code-built).
- Replace with Meshy: the P-38 Lightning (code-built).
- Replace with Meshy: the Spitfire Mk IX (code-built).
- Replace with Meshy: the twin .50 Browning mount, the closest model to the player for the whole game (code-built).
- Replace with Meshy: the three turret interiors (ball frame, top dome, tail glazing), which are bars and rings in code.
- Replace with Meshy: the falling bomb (a capsule in code).


Also code-generated and seen by the player, waiting for a professional source (no new homemade versions):
- Overcast and sea (procedural shaders): need CC0 cloud and water textures.
- Smoke, fire, flak bursts, explosions, muzzle flash and tracers (drawn sprites).
- UI plates and buttons (drawn by script) and the instrument dials (drawn on a canvas).
- Markings and invasion stripes (drawn decals).
- Engine, gun and radio sound and the march (synthesised; no usable machine gun or aircraft engine recording in the owned library as of 2026-12-16).

## FOR OTHER LANES

- arcade/fit.js draws a rounded pill "TAP FOR FULL SCREEN" over every game on a phone, including this one's PC ONLY card (UI standard: no pill buttons).

## DONE

- 2026-12-17 gun jams, at RJ's word: overheated barrels jam the mount until it is cleared on a clutch and gear lever (Shift or right mouse for the clutch; S, D, S or the mouse for the lever), with the 1943 malfunction-range film and "It's fucking jammed!" over a real crewman's shout.
- Cutscenes (js/cine.js), at RJ's word: a 10 s intro from the title (past the formation, onto our top turret with the gunner in it under a glass dome, round behind him and into the first-person view), a 1 s camera move between guns on 1/2/3, the dive into the storm, the reveal over the city, the first fighter followed down, and the formation turning for home before the report. The battle is frozen under them, any click or key skips, two-gunner mode gets only the intro, `?nocine` turns them off.
- Night raid, part 2: the run goes down through the overcast in a lightning storm and comes out over a dark city of lights (NASA night photograph), with searchlights that hunt for the ship, flak that lights the dark, a rumble and thunder, and the load burning on the city at the drop. All of it driven by the run clock (js/journey.js).
- Newsreel: MAN THE GUNS plays 22 s of real combat film first (Memphis Belle, 1944, National Archives, public domain: flak, fighters, a B-17 spinning down), skipped by a click, Space, Enter or Esc; the clock holds, FLY IT AGAIN goes straight in, `?noclip` turns it off.
- Night raid, part 1: a photographed night sky with stars, the Milky Way and a low moon over a moonlit overcast; aircraft lit by the moon; title and copy moved to 5/6 June 1944.
- Slice 1: the three turrets with swivelling twin guns, ring sight, tracers, overheating; dawn sky, overcast and sea; the combat box with six Allied types; PC ONLY card on phones; arcade cabinet.
- Slice 2: seven fighter waves (Bf 109G, Fw 190A) with attack runs and break-offs, hits, smoke, kills that fall and explode, an arrow to the nearest bandit, kills and airframe in the readout.
- Slice 3: instrument panel (altimeter, airspeed, azimuth and elevation dials, rounds, time to target, kills, airframe, barrel heat) and crew calls on the interphone (waves, kills by type, damage, navigator, bombardier).
- Slice 5: modelled B-17 (ours and the box), P-47, Bf 109 and Fw 190, lit by a sky environment map; the ball turret moved down to hang under the new belly.
- Slice 4: flak over the coast that thickens to the target, airframe damage and defeat, the bomb drop seen from outside, victory, and an after action report.
- Slice 6: sound and music, synthesised in the page: four engines, the .50s, flak by distance, explosions, hit pings, the interphone click and a slow march on the title and report; M or the title plate mutes.
- Perforated cooling jackets on the .50s.
- Overheating lights the barrels through their jackets and leaves the receivers dark.
- Browning receivers with feed covers, worn edges, rivets, charging handles and ammo chutes.
- The sun's glare held down: aircraft and guns stay readable looking into it.
- Turning props are a faint blur that strengthens toward the blade tips.
- Gun cut-out: a mount will not fire while its sight line runs into our own airframe.
- Distant bandits glint, so they can be found before they open fire.
- A red wash on the edge of the screen that hits on our ship come from, for fighters and near flak.
- National markings on the modelled aircraft: US stars, invasion stripes on the P-47, the straight cross on the 109 and 190, tails plain.
- The drop is filmed: the stick stringing out under our ship, then fire lighting the cloud from below as it lands.
- Battle damage on our ship: an engine trails oil smoke at 40% damage, catches fire at 70%, and three are trailing by the end.
- When the sky is clear a plate offers NEXT CONTACT (N, or Y on a pad), which skips to just before the next wave; the flak cannot be skipped.
- The prop blur sits on each modelled propeller's hub, found from the model itself.
- PC only, with a RUN IT ANYWAY plate for anyone who wants to try it on a phone: drag to aim, a FIRE plate, a PAUSE plate. (RJ: "let them in run anyway if they want")
- Gun camera: a telephoto picture of the fighter being aimed at or hit, which follows him down; the combat box flown tighter and the gunner's lens longer, so aircraft are seen big. (RJ: "those planes only look good close up ... we need a camera that's going to make it look good")
- Explosions, flak bursts and the bombs landing play recorded CC0 blasts in place of generated noise.
- The bandit arrow's label sits on a dark plate.
- The station name sits on its own plate, clear of the window frames.
- The position plates moved up, clear of the left gun.
- Two gunners, playable: a TWO GUNNERS plate opens a room with a QR code, phones join as the top and tail gunners (mouse fills an empty seat), split screen on the big screen, kills credited per gunner in the report.
- AAA list 22, first part: the sky is a photographed dawn (Poly Haven, CC0) lighting the aircraft too; the drawn cloud puffs are gone.
- Each half of the split screen has its own arrow to the nearest bandit that gunner cannot see.
- Phones buzz: the gunner's own phone on a kill, both when the ship is hit.
- The two-gunner QR card sits over the flyaround of the formation.
- Either gunner can drop into the ball turret (Change gun on the phone, Q with the mouse), one at a time; two kills close together are called as a double.
- A volume plate on the title: quiet, normal, loud, remembered.
- The title holds our B-17 in the clear half of the screen, right of the menu.
- In split screen the guns sit inward, whole in each half.
- In split screen the interphone plate sits at the bottom, above the ammo plates.
- Design review (16/24), top three: the run opens by saying how to win; the first bandits come at five seconds; a clear sky runs on to the next contact by itself after nine seconds.
- Squadmates go down: fighters turn onto bombers in the box and flak hits them; a hit ship smokes, burns, falls out of formation with her chutes counted on the interphone or blows up in place, six to a run and faster over the coast, picked from where a gunner is looking; the report counts Bombers lost. (RJ: "you should see your squad mates take damage and die ... as scary as we can")
- Friendly fire: rounds hit our own bombers and escorts. A few get "Check your fire!"; keep on and she smokes, burns, comes over into our ship and the run is lost, filmed, with YOU SHOT DOWN YOUR OWN on the report (and which gunner, in two-gunner mode).
- Tracers that show (they had never rendered: three r175 freezes instance matrices at 1000 instances or fewer), the static propellers cut off the modelled aircraft, and a start-up check that uploads pictures as pixels when the browser blocks GPU image copies (black sky and black aircraft in Brave).
- Age gate: the first thing on a new device is YOU MUST BE 18 OR OVER TO PLAY, naming strong language and war violence, with I AM 18 OR OVER and LEAVE plates; nothing of the game runs or shows until it is answered (since 2026-12-26 the files START waits for are fetched while the question is up) and the answer is remembered. (RJ: "you have to be over 18 to play")
- Loading film: while the game loads, 5.75 s of real Memphis Belle footage (1944, public domain) loops muted, a B-17 crewman smoking beside his bomber; SKIP or Space drops it, and a film that will not play is dropped by itself. (RJ: "show a guy smoking, like right before, while it's loading")
- Being hit is seen and felt: each burst punches holes of light into the turret frame on the side the fire came from, with sparks, a jolt of the sight as big as the hit, and a buzz in a phone. (RJ: "When you get shot, there's no feeling")
- More smoke: baked puffs where rounds strike a fighter, a string of them behind him as he is hit and as he goes down, and a baked fireball when he blows up. (RJ: "Maybe we could put some more puffs of smoke")
- Distant fighters glint now and then: a half-second flash off the canopy every few seconds (about a tenth of the time), and the exhaust glow is faint at range so they stay hard to find. (RJ: "maybe the odd glint where the plane is")
- Orders: a small plate of real briefing film (Memphis Belle, 1944, public domain) pops up with an officer giving the order, at the start of the run, when the flak begins and on the bomb run; it takes no input and leaves by itself (js/officer.js). (RJ: "I want a pop up an old officer giving orders")
- Recorded sound: metal strikes when our rounds hit, bullets through our own skin with a thump (panned to the side the fire comes from, and after a near flak burst), the .50s in eight takes over wartime film audio of waist guns, B-17 engines from the Memphis Belle soundtrack, flak, and loops of wind, airframe rattle, radio hiss and distant flak (`sound/`, rebuilt by `sound/recipe.py` and `sound/loops.py`).
- Crew voices and the right gun, at RJ's word: interphone lines in the crew's own recorded voices from the Memphis Belle film (clock calls only for a fighter who is really there, kills, chutes, a ship going down, an engine alight), through a headset (mic clicks, 300-3000 Hz, compression, static); when no fighter can be reached from the mount manned, a call names the gun and its plate lights, with a Roger on arrival; swearing on the call plates; the white glow over the ball turret's sight (the cabin lamp mirrored in its glass) is gone.
- The Spitfires are a modelled Mk IX (Tripo) in place of the code-built one.
- The stick that falls at the drop is a modelled 500 lb bomb (Tripo).
- The Liberators in the formation are a modelled B-24 (Tripo).
- Crews bailing out of a lost bomber are modelled airmen under parachutes (Tripo).
- The real gunsights, at RJ's word: Sperry K-4 in the top and ball turrets (stadia bars that close on the fighter as it nears) and the N-8 ring and dot in the tail, both as lamp light on reflector glass.
- The storm: from about 100 s the run goes into rain that streams past on the slipstream and runs aft over the turret glass, murk that takes the bomber beside you and gives her back, forked and sheet lightning that silhouettes the formation and the fighters, with recorded thunder arriving after the time sound takes to get there, rain on the aluminium and buffeting; showers again over the city. In the murk only close fighters (and any who are shooting) are boxed, a flash shows them all, and it never flashes more than three times a second (js/weather.js, js/storm.js). (RJ: "it's going to be lightning, rain. You know, you can't see anything")
- Play-test 12-17: the goal card clears the crew calls, gun buttons are thumb-sized on a phone, the fighter label stays on screen in portrait, and a phone is told "Tap to skip".
- In the intro the gunner tips with his guns, hands on the grips.
- Propellers off every modelled aircraft, at RJ's word: the cut now uses engine positions measured off each file.
- Enemy fighters readable at every range (RJ): their skins give more light, the exhaust glow stays a warm point and grows with range, they are drawn up to 2.4x at distance so they never shrink below about half a degree, and the red markers are larger and pulse (quicker as he closes).

## TICK LOG

- 2026-12-16: slice 1 built and shipped. Checked: rules test, play.py (all three mounts, overheat, pause, both phone sizes), frames read. Not checked: a real mouse under pointer lock, a gamepad.
- 2026-12-16: slice 2 built and shipped. Checked: rules test for waves, hits and kills; play.py shoots down a fighter; frames read. Not checked: difficulty with a human hand on the mouse.
- 2026-12-16: slice 3 built and shipped. Checked: rules test for instruments and calls, play.py, frames read (panel narrowed once it covered a gun). Not checked: the panel on screens wider or narrower than 1280.
- 2026-12-16: slice 5 shipped ahead of 4, the models having arrived. Checked: each model's nose direction in a close frame, all three turret views, rules test, play.py at 59 fps. Not checked: load time on a slow connection (3 MB of models).
- 2026-12-16: slice 4 built and shipped. Checked: rules test (flak, both endings, a gunner who never fires loses, a good one wins), play.py to both results screens, frames read. Not checked: a full six minutes by hand.
- 2026-12-16: slice 6 built and shipped. Checked: play.py hears the engines, mutes and unmutes, and counts every sound firing during a run. Not checked: how the mix sounds to an ear.
- 2026-12-16: gun barrels redone and the overheat glow confined to them. Checked: play.py, cold and overheated frames read. Not checked: the ball position's barrels up close while zoomed.
- 2026-12-16: same ship: the orange receiver row closed by the barrel work, seen in the overheated frame.
- 2026-12-16: receivers modelled. Checked: play.py, top turret frame read. Not checked: a 4:3 window.
- 2026-12-16: glare reduced. Checked: play.py, the same into-the-sun frame before and after. Not checked: the sea glint from the ball.
- 2026-12-16: prop discs redone. Checked: play.py, the title frame read. Not checked: a prop seen edge on.
- 2026-12-16: cut-out added. Checked: play.py fires at the fin (no rounds leave) and above it (they do). Not checked: every wing angle from the ball.
- 2026-12-16: canopy glint on distant bandits. Checked: play.py, a contact frame read. Not checked: a glint against the sun.
- 2026-12-16: damage direction wash. Checked: play.py waits for it under fire, frame read. Not checked: fire from two sides at once.
- 2026-12-16: UPGRADE TICK. The last five changes were all things a player sees, but three log lines in the first ten left the mouse and other window sizes unchecked. play.py now drags and fires with a real mouse and checks the HUD for overlap at 1280x1024, 1920x1080 and 1024x640; the record and ship steps are scripts in tests/; NEXT re-ranked with insignia, the bomb drop shot and damage marks first. Procedure file updated.
- 2026-12-16: markings projected onto the four models. Checked: play.py, each aircraft in a close frame. Not checked: the undersides from the ball.
- 2026-12-16: bomb drop shot redone; a flaky wave reset in play.py fixed. Checked: play.py stops at three moments of the drop, frames read. Not checked: the shot with the ship badly damaged.
- 2026-12-16: ship.sh waited forever on a dotfile Pages never serves; it now skips dotfiles.
- 2026-12-16: engine smoke and fire by damage. Checked: rules test, play.py, a ball turret frame at 78% damage. Not checked: the same from the tail.
- 2026-12-16: skip the quiet. Checked: rules test, play.py presses N and lands before wave two, frame read. Not checked: the gamepad button.
- 2026-12-16: prop hubs; rows waiting on Meshy credits moved to WAITING ON RJ. Checked: play.py, each aircraft in a close frame. Not checked: the baked blades still do not turn (needs models without props).
- 2026-12-16: run it anyway, at RJ's word. Checked: play.py at both phone sizes taps through, drags, fires and pauses; frames read. Not checked: a real phone.
- 2026-12-16: gun camera and a tighter box, at RJ's word. Checked: play.py, hit and kill frames read. Not checked: with a human aiming.
- 2026-12-16: owned-asset search: usable for explosions and flak (swapped in); nothing usable yet for the aircraft, guns, engines or smoke. Checked: play.py counts the clips playing. Not checked: how they sound to an ear.
- 2026-12-16: arrow label plate. Checked: play.py, frame read.
- 2026-12-16: station name plate. Checked: play.py, tail frame read.
- 2026-12-16: position plates moved. Checked: play.py HUD overlap at three sizes, frame read.
- 2026-12-16: two gunners, first playable. Checked: play.py with stand-in pads (each phone drives only its own gun, report credits both), split frame read. Not checked: real phones.
- 2026-12-16: photographed sky. Checked: play.py, title and all three turret frames read. Not checked: the overcast and sea are still shaders.
- 2026-12-16: UPGRADE TICK. The last five all changed what a player sees. Time was lost to one-call play+ship runs cut off mid-wait, and a row that needs real phones sat at the top of NEXT. Procedure: play.py and ship.sh are separate calls, and a row that needs a person goes to WAITING ON RJ at once. NEXT re-ranked.
- 2026-12-16: split-screen arrows. Checked: play.py with a bandit astern (arrow for the top gunner only), frame read. Not checked: real phones.
- 2026-12-16: phone buzz. Checked: play.py on stand-in pads. Not checked: a real phone's motor; the phone page does not name its gun yet (that page belongs to the relay).
- 2026-12-16: room backdrop. Checked: play.py, frame read.
- 2026-12-16: ball for either gunner and the double-kill call. Checked: rules test, play.py on stand-in pads, split frame read. Not checked: real phones.
- 2026-12-16: volume step. Checked: play.py steps and reloads, landscape phone title read. Not checked: how the three levels sound.
- 2026-12-16: title framing. Checked: play.py, frame read.
- 2026-12-16: split gun spacing. Checked: play.py, frame read.
- 2026-12-16: split interphone position. Checked: play.py, frame read.
- 2026-12-16: design review run on the live build and its top three built. Checked: rules test, play.py, frame read. Not checked: whether a person wants a second run.
- 2026-12-16: squadmate losses and friendly fire, at RJ's word. Checked: rules test (losses spread, strafing, clock jumps, every friendly-fire threshold), play.py (a loss to flak, an explosion, the report count, warning then death solo and with stand-in pads), frames of both read. Not checked: how the new sounds hit an ear, whether a person shoots one of ours by accident too easily.
- 2026-12-16: RJ's ask for a real, scary WWII clip before the run. Checked: rules test, play.py with newsreel checks (plays, clock held, key and click skip, lock after, film missing). Not checked: Esc by a real keyboard under pointer lock.
- 2026-12-16: night raid part 1 (RJ: night, stars, scary). Checked: rules test, play.py, frames of title and all three turrets. Not checked: a phone in hand.
- 2026-12-16: tracers, propellers off, Brave fix. Checked: full play.py, frames read, the black-sky bug reproduced with image copies stubbed out and seen fixed on WebGPU. Not checked: on the machine and Brave profile where it was reported.
- 2026-12-16 age gate. Checked: play.py green (shows, nothing loads before it, remembered, LEAVE to the arcade, phone gate then PC ONLY card), frames read at 1280x720 and 915x412. Not checked: a real phone.
- 2026-12-16: night raid part 2, the journey. Checked: rules test (journey phases, no steps, altimeter), play.py, frames at stars, cloud, break-out, city from each turret and the drop. Not checked: the rumble and thunder by ear, frame rate on a weak GPU, a phone in hand.
- 2026-12-16 loading film. Checked: play.py green (plays muted and looping, hands over to the title, SKIP before the game is ready, film missing), frame read. Not checked: a slow real connection.
- 2026-12-16 hit feel, smoke, glint. Checked: play.py green, with frames read for holes on the correct side, a smoke puff drawn by WebGPU and a glint at 1.5 km on and off; vibration checked with a stub on both phone sizes. Not checked: vibration in a real hand (iPhone Safari has no vibration), frame rate on a weaker GPU.
- 2026-12-16: recorded sound effects and ambience, at RJ's word (no feeling when shot; weird sound on a hit). Checked: rules test, play.py (all takes and loops decode, loops run, hits on them and on us fire, mute, volume), waveforms and spectrograms of the takes. Not checked: how any of it sounds to an ear, the pan on headphones, a phone.
- 2026-12-16: crew voices, switch-gun calls, swearing, ball glass. Checked: rules test (reach, call spacing, clip matches clock and height), play.py (top, ball and tail calls with their plates, a nine o'clock recording played, pause, mute), ball frames with fighters below read before the glass fix and one after, every recording read back by whisper. Not checked: how any of it sounds to an ear. Piper voices for swearing were tried and not shipped (they read calmly, an octave under the crew's shouting).
- 2026-12-16: Tripo Spitfire in; Tripo .50 tried in first person and turned down (reads as a chrome blaster). Checked: close frames, play.py.
- 2026-12-16: Tripo bomb in. Checked: the drop shot read, play.py. Not checked: which end is the nose up close.
- 2026-12-16: Tripo B-24 in (second roll). Checked: close frames for shape and heading, play.py. P-51, P-38 and the .50 need an image to start from.
- 2026-12-16: Tripo parachutist in. Checked: a frame with three in the air, play.py.
- 2026-12-17: tick stood down: another writer is in dday right now (d7cfee6c, cloud deck). Ball turret interior not tried yet.
- 2026-12-17: Tripo ball interior tried in six orientations and turned down; the current ball frame stays. Checked: first-person frames. Nothing shipped.
- 2026-12-17: K-4 and N-8 sights. Checked: frames from all three seats with a 109 at 110 m and 270 m, play.py.
- 2026-12-17: the storm, at RJ's word. Checked: rules test (weather curve, flash rate, thunder delay, box range), play.py, WebGPU frames read at 92-327 s from each turret including mid-fork and mid-sheet flash, about 57 fps in headless Chrome on this PC. Not checked: how the rain and thunder sound to an ear, frame rate on a weaker GPU, the split screen (no water on its glass), a phone.
- 2026-12-17 gun jams and the clutch mini game. Checked: rules test, play.py green on main with the storm and gunsights in (jam, film, line, fumble, clear by keys, mouse and gamepad, two-gunner pad, two fingers on both phone sizes, guns fire again), frames read. Not checked: how it sounds to an ear, a real gamepad, a real phone.
- 2026-12-17: cutscenes. Checked: rules test, play.py green (intro plays with the battle held and skips, state identical after a mid-run segue, gun change, city + click skip, first kill, turn for home before the report), frames of all six read plus the gunner close. Not checked: a gamepad skip, Esc by a real keyboard, frame rate on a weaker GPU.
- 2026-12-17: the four play-test rows. Checked: play.py incl. button height at both phone sizes. Not checked: a real phone.
- 2026-12-17: gunner's hands. Checked: three intro frames read, play.py.
- 2026-12-17: Tripo top dome tried in six orientations and turned down (opaque glazing). Nothing shipped.
- 2026-12-17: Tripo tail glazing tried in six orientations and turned down. Nothing shipped; NEXT is empty.
- 2026-12-17: props off all six modelled types. Checked: front and top views of each, play.py.

## MESHY CREDITS

None from this game's 300. The four aircraft were made by the producer's session: 120 credits from the shared pool.
- 2026-12-26 guard raid only: a jam comes of nine seconds of holding FIRE, never by bursts, never in the first 40 seconds; the barrels glow and hiss from 60 % heat. FIRE turns into CLUTCH and pulses, one line at it, no plate; 0.8 s clears it, and the crew does it after 4.5 s for who does nothing. RJ's clutch and lever stay in the older raid (?waves) and the real mission. Checks: dday.test.mjs, tests/guardjam.py, tests/guard.mjs (hold: a player who never lets go).
- 2026-12-26 guard raid: 1.5 s on an empty or jammed gun and the gun to take glows with an arrow, SWITCH GUN. The end card's last line is now shots that hit, 1 in N. On a first visit START no longer waits for the gunner's own mount, the rain and murk (0.2-0.4 s sooner here). A piece whose shader is still being built is left out of the picture instead of throwing: a returning player who tapped START at once got two errors and lost frames, live too (tests/comeback.py). Not checked: a real phone, the grader's start time.
- 2026-12-26 the opening newsreel: its source line ends before the Skip button (the button lay on it on phones). tests/reelcap.py at 390x780, 360x640, 844x390, 667x375 and 1280x720. Not checked: a real phone.
- 2026-12-28 (RJ: the propellers stand still) the blades came off every model but the far ones ('#far' was not looked up), and most of the formation is drawn with those. They are off everywhere now, the hub is measured again without them, and every aeroplane has turning ones: one mesh a ship, a soft disc with three faint blades (planes.js, propMat, propTurn). tests/props.py. Seen, not touched: the full B-17 model has a fifth engine cowling near one wing tip. Not checked: a real phone.
