# Lab polish list

## DOING

## NEXT
- [ ] lesson-blueprint - the Blueprint machine drops you beside a graph of a game's code. It is also where Shatterbelt lives (the front page and school.py both expect the machine to open Shatterbelt beside its graph), so its lesson has to sit in front of that page without replacing it - done when a first challenge (make one box light up by jumping) can be finished and Shatterbelt is still one press away
- [ ] lab-upright-props - on an upright phone none of the coils, flasks or chalkboard is in frame, only tiles and the sign - half the players miss the lab - done when a coil or flask is visible in the 412x915 opening frame
- [ ] lab-door - the door back to the arcade is still a pink neon pane and the Blueprint dais has arcade gold rings - reads as leftover arcade - done when both belong to the lab
- [ ] ui-plates-bar - the top bar, WALK IN and WAVE are rounded CSS buttons - UI standard - done when they are iron lab plates with hover, pressed and disabled states
- [ ] school-test-flake - school.py sometimes fails once and passes on a rerun. It now prints the exception and the line. One failure was ERR_NO_BUFFER_SPACE (the PC short of sockets with many agents running) - done when the next bare desktop failure has been read and its cause fixed or named

## DONE
- [x] lab-host - RJ's mad scientist stands left of Blueprint, idling, and waves when you walk in (arcade/models/scientist-host.glb)
- [x] lab-chalkboard - the chalkboard is the Tripo rolling board, standing in the back right corner
- [x] lab-props - the Tesla coils, the benches and the flasks are the Tripo models, named in school/props.js (the chalkboard is still drawn)
- [x] vfx-swap (coils) - the Tesla coils spark with the professional effects from vfx/lib (tesla, plus a discharge every few seconds); the code-drawn arcs show only if the effects fail to load
- [x] dr-start-here, dr-next-lesson, dr-progress - the welcome card has START LESSON 1, and a finished challenge says how many of the 8 are done and offers the next lesson; school/tests/done-mark.py plays it (design review 12-16, 12/24)
- [x] lesson-done-mark - finish a lesson's challenge and its machine says FINISHED when you walk up to it; school/tests/done-mark.py plays it
- [x] readme-board-layman - the READ ME board on the wall is three plain lines
- [x] avatar-chip-upright - on an upright phone the profile button is its picture, inside its frame; arcade/tests/phone-bar.py measures it
- [x] welcome-layman - the welcome card is in plain words, with "token" explained where it appears
- [x] touch-hint - fixed with the hall's (bd249a70)
- [x] lesson-snipershot - lesson 8, One good shot (school/lessons/snipershot/): pick the cheapest telling move three times, then watch halving beat one-by-one
- [x] lesson-fly - lesson 7, Bug detective (school/lessons/fly/): find the promise with no test in three games, the last with a test that checks the wrong thing
- [x] lesson-gatefly - lesson 6, A brain made of switches (school/lessons/gatefly/): flip switches until a paddle catches the ball, three rounds
- [x] lesson-vecscope - lesson 5, The word map (school/lessons/vecscope/): put kitten, pizza and bus where they belong on a toy word map
- [x] lesson-back - every lesson has its own Back to the lab plate at the top of the page and nothing floats over the reading; lessons.py checks it
- [x] lesson-arena - lesson 4, Teach the robot (school/lessons/arena/): pick one rule in three rooms and watch the robot run it; the wall room needs the right-hand rule
- [x] lesson-engine - lesson 3, Connect the dots (school/lessons/engine/): answer three questions by snapping two facts together, pull a fact out and watch it say it does not know
- [x] lesson-headhunt - lesson 2, Where is it looking? (school/lessons/headhunt/): tap the word three times, see the real GPT-2 head that looks there, then drive any of the 144
- [x] lesson-priorgpt - lesson 1, Beat the machine (school/lessons/priorgpt/): guess Shakespeare's next word three times against real counts, make a counting machine write, then open PriorGPT
- [x] lab-look - the school was the arcade hall with other machines - now a lab: tiles, iron walls, sparking Tesla coils, bubbling flasks, cables, chalkboard, THE LAB sign; plan in LAB.md

## NEXT, SEEN IN LESSON 1
- [ ] lesson-slider-plate - the memory slider is the browser's default control - done when it is a lab gauge

## WAITING ON RJ

## FOR OTHER LANES

## TICK LOG
- 12-17 play-test fixes: PriorGPT and Knowledge Engine open inside the lesson with Back to the lesson, START LESSON 1 marks the welcome card seen, lesson 1 closing line after its chart, 19 MB said on the button, asteroid marquee reads ASTEROID MINER. PriorGPT's own first card still says scroll and W A S D on a phone (priorgpt/index.html, another lane).
- 2026-12-16 LAB.md plan + the lab look (school/lab.js, guarded by ROOM === 'school'). Checked: layout.mjs, arcade.test.mjs, school.py; frames at 1280x720, 915x412 and 412x915. Not checked: fps on a throttled phone, a real phone.
- 2026-12-16 lesson 1, Beat the machine; the PriorGPT machine opens it. Checked: school/tests/priorgpt.py at 1280x720, 915x412 and 412x915 (all three guesses, the writer, links), school.py, layout.mjs, arcade.test.mjs; frames read. Not checked: a real phone, a real teenager.
- 2026-12-16 lesson 2, Where is it looking?; the Head Hunt machine opens it. Checked: school/tests/headhunt.py at three sizes, school.py, layout.mjs, arcade.test.mjs; an upright frame read. Not checked: a real phone.
- 2026-12-16 lesson 3, Connect the dots; the Knowledge Engine machine opens it. Checked: school/tests/engine.py at three sizes, school.py, layout.mjs, arcade.test.mjs; an upright frame read. Not checked: a real phone.
- 2026-12-16 UPGRADE TICK. Read the four ticks so far: each changed something a player sees; what was missed was caught late (a button visible before answering, the BACK chip over text). Added school/tests/lessons.py (every lesson whole, linked and tested), a LESSON TICKS section to the loop file, and moved lesson-back up to second.
- 2026-12-16 lesson 4, Teach the robot; the Agent Arena machine opens it. Checked: school/tests/arena.py at three sizes (each room's wrong rule sticks, right rule finishes), lessons.py, school.py, layout.mjs, arcade.test.mjs; an upright frame read. Not checked: a real phone.
- 2026-12-16 lesson-back. Checked: lessons.py, all four lesson play scripts, school.py, layout.mjs, arcade.test.mjs; the plate pressed by itself (lands in the lab) and an upright frame read. Not checked: a real phone.
- 2026-12-16 lesson 5, The word map; the VecScope machine opens it (lesson 5 moved ahead of Blueprint, whose machine must keep opening Shatterbelt). Checked: school/tests/vecscope.py at three sizes, lessons.py, school.py, layout.mjs, arcade.test.mjs; an upright frame read. Not checked: a real phone.
- 2026-12-16 lesson 6, A brain made of switches; the Gate Fly machine opens it. Checked: school/tests/gatefly.py at three sizes, lessons.py, school.py, layout.mjs, arcade.test.mjs; an upright frame read. Not checked: a real phone.
- 2026-12-16 lesson 7, Bug detective; the Loop Fly machine opens it. Checked: school/tests/fly.py at three sizes, lessons.py, school.py, layout.mjs, arcade.test.mjs; an upright frame read. Not checked: a real phone.
- 2026-12-16 lesson 8, One good shot; the Snipershot machine opens it. Eight of nine machines now open a lesson (Blueprint is left). Checked: school/tests/snipershot.py at three sizes, lessons.py, school.py, layout.mjs, arcade.test.mjs; an upright frame read. Not checked: a real phone.
- 2026-12-16 welcome-layman. Checked: school.py (includes the card's word count and fit at three sizes), layout.mjs, arcade.test.mjs; the upright card read full size. Not checked: a real phone, a real teenager.
- 2026-12-16 avatar-chip-upright. Checked: phone-bar.py (failed before: 30 px picture in a 27 px button), school.py, layout.mjs, arcade.test.mjs; the bar's frame read. Not checked: a real phone.
- 2026-12-16 readme-board-layman. Checked: layout.mjs, arcade.test.mjs, school.py; the board read close up at 1280x720. Not checked: a real phone.
- 2026-12-16 UPGRADE TICK (15th). Read the last five: lessons are done bar Blueprint, the rest were small phone and wording fixes, each shipped with what proves it. The one thing wasting time is school.py failing with an empty message and being rerun blind, so a failure now prints the exception and the line. Loop file: a red run is read before it is rerun. Checked: school.py, layout.mjs, arcade.test.mjs.
- 2026-12-16 lesson-done-mark. Checked: done-mark.py, engine.py, lessons.py, school.py, layout.mjs, arcade.test.mjs. Not checked: a phone, a real device.
- 2026-12-16 design review (12/24) and its top three, one path through the lab. Checked: done-mark.py, engine.py, lessons.py, school.py, layout.mjs, arcade.test.mjs. Not checked: a phone tap on the new buttons, a real teenager.
- 2026-12-16 vfx-swap on the coils. Checked: frames at three sizes without errors, school.py, layout.mjs, arcade.test.mjs, hall.py. Not checked: flask smoke and machine glow (not done), phone frame rate.
- 2026-12-16 slots for the Tripo props: school/props.js names a .glb per prop (coil, flask, bench, chalkboard) and that prop is the model; all null today, so nothing looks different. Checked: school.py, layout.mjs, arcade.test.mjs, hall.py, and a trial run with an existing model in the coil slot (loaded, no errors). Not checked: the real models' size and facing.
- 2026-12-16 Tripo props fitted. Checked: frames at three sizes without errors (desktop read full size), school.py, layout.mjs, arcade.test.mjs, hall.py. Not checked: frame rate on a real phone.
- 2026-12-16 Tripo chalkboard fitted; every lab prop is a real model now. Checked: frames at three sizes without errors, school.py, layout.mjs, arcade.test.mjs, hall.py. Not checked: a real phone.
- 2026-12-16 the scientist host. Checked: frames at three sizes without errors, school.py, layout.mjs, arcade.test.mjs, hall.py. Not checked: a real phone's frame rate. Not built yet: saying a line about the machine you are nearest.
