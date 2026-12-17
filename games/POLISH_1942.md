# Résumé 1942: polish loop

RJ 2026-12-15: "keep a polish loop on resume breakout ... many obvious ai slop things. Polish it to AAA. use meshy for every
character", "the things on the planet look like shit. the planet looks shitty too. make it as good as 1942", "lets switch it
to more of a 1942 type game", "a boss fight at the end that is very cool and dramatic", "flag all ai slop as well".

One tick = the top open item. Play it in headless Chrome at 1280x720 and 412x860, look at the frames, fix, look again, commit.
Every few ticks play it as a stranger who dislikes AI games and add what is flagged. Branch h-1942, worktree D:\code\anchor-demo-h1942.

## AI slop flagged in the old game
- [x] Planet: muddy AI texture on a ball with random floating cubes and chrome hoops. Replaced by lit islands, reefs, surf, clouds.
- [x] Ground units were untextured boxes. Removed.
- [x] Camera changed itself mid-game (flyby, crawl, overhead). Fixed top-down.
- [x] A bomb crosshair followed the ship after bombs were removed.
- [x] Giant glowing hint text printed over the play.
- [x] Developer "Look" knobs panel shown to players; "1988 - 8-bit" era label.
- [x] Purple-to-blue gradient button and title; emoji as control icons.
- [x] Resume text as glowing letter cards nobody could read while playing. Now one plain card per job.
- [x] Two back buttons drawn on top of PAUSE.

## Open, in order
1. [ ] Meshy cast: sheet is generated (meshy.ai Image history, 2026-12-15 4:42 PM, 9 credits, all six characters on green). WAITS FOR RJ to OK the download. Then key out the green, cut to assets/1942/<name>.webp, add names to window.ART
2. [ ] (same sheet as 1)
3. [ ] (same sheet as 1)
3b. [x] Round world (RJ 12-15: "we can keep the round world"): the islands curve over a planet horizon
3c. [x] Theatrical camera where it does not get in the way of play (RJ 12-15): drop from orbit on START, pull back and tilt while
        the boss rises, orbit the boss as it dies. Locked top-down whenever the player can be hit
4. [x] Boss: separate wing turrets that blow off; a splash and sinking wreck at the end
5. [x] Explosions are soft orange blobs (slop): flipbook fire, smoke, debris
6. [x] Bullets are blurred dots (slop): tracers with a hard core, muzzle flash
7. [x] Ground guns float on open water: place them on land, or make those ones gunboats
8. [x] Terrain: trees, airstrips and ships (docks not done)
9. [x] Propeller discs, banking when turning, damage smoke on the player
10. [ ] Music and sound are the old space game's: find CC0 brass/drums and prop engines. WAITS FOR RJ: needs audio downloads
11. [ ] Phone: play it on a real phone (RJ). Done 12-15: the job card is one slim line under the plane
12. [x] Arcade cabinet screen, homepage card, games page and thumbnail show 1942
13. [x] Slop: after the boss dies, bullets hang frozen in the air until the end screen
14. [x] Slop: a faint rectangle shows under the boss (shadow sprite edge) while it fights
15. [x] Slop: on a phone the five hull lights stack vertically and crowd the top bar
16. [x] Slop: ships sail on up the beach; turn or fade them before they reach land
17. [x] Slop: on a phone about 1 gun in 10 sits on the waterline; inset the spawn from the coast

## Done on RJ's asks 12-15 (evening)
- [x] The resume arrives as the enemy: company name in planes that fly in from random spots and line up; years and the achievement as tank blocks that lock together into one big tank; jobs flown oldest first
- [x] Arcade cabinet renamed to 1942
18. [x] Tests: test/resume_squadron_check.mjs replaces the two Breakout checks
19. [x] Slop: the white flash when the boss goes down lasts so long it hides the crash into the sea
20. [x] Slop: airstrips spawn overlapping each other and hang out over the water; one at a time, well apart, fully on land

## Name
The game is Résumé Squadron (12-16): it must not carry another game's title. No plane, boss or sound may copy a specific game's design.

## NEXT (12-16, in order)
- [x] ui-images - every button is an image plate with hover and pressed states
- [x] phone-under-thumb - on a phone planes peel out sideways above the thumb rows (9.8% -> 0% of on-screen samples over 65 s) and the job tank leaves by the top
- [x] which-plane-is-me - the player is bigger (3.9), enemy fighters a little smaller, and only the player has a cyan light under it
## CURRENT DIRECTION (RJ 12-16, replaces the AAA/globe plan below)
"There's like so many bugs in Resume Squadron. Can we use the requirements loop and then let's put it back to 1942 clone for now?
... a better space fighter ... an arcade game and there was 3 players and they each had different ships ... high tech, with like high
tech tanks and stuff coming out. Let's do that and just use the meshy models for that ... the only models that are good is the plane.
The Earth is terrible."
- [x] r0 live game back to the flat top-down 1942-style version (no globe)
- [x] r1 requirements loop (18 requirements; play checks in test/resume_squadron_requirements.mjs): write the game's use cases and requirements as data, play every one of them, list every bug with a repro
- [x] r2 first pass: name shot apart before it can be read; WARNING stuck on the lost screen; plane teleporting after a pause
- [x] r2b checks for R6, R8, R9, R11 added; found and fixed: the boss close-up started with bullets still in the air
- [x] r2c whole-run check (17 jobs in order to the boss, no errors, no pile-up); fixed ground guns spawning on top of each other
- [x] r2d RJ 12-16 "I don't love how my resume is coming in ... put it like credits ... transparent text on top of a really big tank": each job is one giant Sherman (Meshy, rendered top-down) with three guns and see-through text on its deck; letter planes and word blocks are out
- [x] r2e giant tank feel: blown-off guns burn and smoke on the deck, harder as the hull weakens; hull flashes on hits (rolling tracks need art, parked)
- [x] r2f difficulty measured on a phone: 0.8 to 2.0 hull lights per job for a player who never dodges, no spike late; each new job now repairs one light so they can see the whole resume
- [x] r2g all 17 jobs' text fits its tank on a phone and is never clipped by the screen edge (check added, nothing to fix)
- [x] r2h both end screens show PDF resume, Email RJ and LinkedIn without scrolling, phone and desktop (checked)
- [x] r2i sound: hits on the giant tank are heard, victory music plays once, no music from a hidden tab (checks added)
- [x] r2j first load measured live on a slow 4G phone: START usable in 4.8 s, 316 KB; tab icon added
- [x] r3a three planes to pick from (Lightning, Fury, Hammer), each with its own guns and speed; no Earth behind the title screen
- [x] r3b measured on a phone over 36 runs each, same non-dodging player: hull lost per job 0.9 / 1.2 / 1.0 and kills per job 20.6 / 20.6 / 19.8 for Lightning / Fury / Hammer. None clearly best, all finishable with the per-job repair; no tuning needed
- [x] r3c the boss's four destructible guns sit on the guns painted on the Meshy art (check added)
- [x] r3d on a phone all four boss guns stay within reach through the whole sway (check added, nothing to fix)
- [x] r3 space version (RJ 12-16 chose Tripo): WARBIRDS / SPACE switch on the title; three space ships, drone enemies, a high-tech giant tank and a mothership boss, all Tripo models rendered from above
- [x] r3e tank guns change with the career: aimed (jobs 1-6), three-way fans (7-12), slow rings (13-17); difficulty re-measured, unchanged
- [x] r3f escort fighters wait until the job text has been up to read (check: none in the first eight seconds, all 17 jobs)
- [x] r3g full desktop run watched (title to win, 6 min, no errors); worst thing fixed: the rear tank gun sat on the company name, and hull hit flashes washed the text out (checks added for all 17 jobs)
- [x] r3h full phone run with Hammer watched (title to win, no errors); worst thing fixed: the achievement line was pale on a pale deck, now has a soft see-through shade behind it
- [x] art: airstrip and ships are Tripo models rendered top-down (from the Tripo batch session, 12-16); islands/sea art to come from them
- [x] art: sea and islands are Tripo models rendered top-down, looping, with a land mask so guns and airstrips stay on the islands (12-16)
- [ ] r3i the bug list and both full runs are clean. Next real step is r3 (space art), which waits for RJ. Until then: bugs RJ or a playthrough turns up, nothing invented
- [x] r3 space version (RJ 12-16 chose Tripo): WARBIRDS / SPACE switch on the title; three space ships, drone enemies, a high-tech giant tank and a mothership boss, all Tripo models rendered from above
- [ ] art rule (all games, passed on by the producer 12-16): no new agent-drawn art. Still code-drawn here and to be replaced with Meshy or other professional art when credits allow: terrain, explosions, bullets, tank blocks, letter discs, airstrip, ships, button plates. Bug fixes don't wait on this
Rows from the AAA plan and older are parked unless RJ brings them back.

## AAA plan (RJ 12-16: "This is my resume. This one has to be like one of the best." Nonstop, push live, Meshy up to 150 credits)
- [x] a1 3D: small round planet, perspective camera, 3D aircraft (models shared with dday/, made with Meshy), real barrel roll, B-17 boss, orbiting death camera
- [x] a2 ground tanks: a Meshy rocket Sherman (44 credits of the 150) rides over the horizon and fires homing missiles that can be shot down
- [x] a3 ball-turret mini game: before jobs 5 and 11, 22 s in the belly gun of a B-17, mouse, keys or thumb; 10 down repairs one hull light
- [x] a4 flak: from job 2, red rings mark bursts aimed where you are; a second to get out or roll
- [x] a5 radar: from job 3 a beam sweeps the sky; hold C or FLY LOW to pass under it, be seen and fighters scramble
- [x] a6 theatrical camera: banking flyby as each job forms up (dropped while anything dangerous is in the air), push-in on a roll, victory orbit of the player
- [ ] a7 end boss redesign: four engines catch fire in turn, breaks in half, falls to the planet
- [ ] a8 sound and music: engines, guns, brass (credited CC0 already in the repo first)
- [ ] a9 panels and cards to the image UI standard; phone pass; performance on a phone

Older rows below; do them when they still apply to the 3D game.
- [ ] globe - fly over a smaller round world you can see curving away, not a flat scroll (RJ, passed on by the games producer 12-16)
- [ ] ground-tanks-missiles - tanks on the ground that fire missiles at you (same source; Meshy art for them waits for his OK on credits)
- [ ] flak-dodge - a FLAK button or event: bursts you have to dodge (same source)
- [ ] radar-fly-low - radar coverage you slip under by flying low (same source)
- [ ] first-wave-phone - 3 of 5 lives gone in 18 s with plain dragging; measure wave 1 on touch and ease it
- [ ] favicon - one 404 on every load
- [ ] ui-panels - the menu card, pause card, end card and job card are still soft rounded CSS boxes; give them the same riveted frame
- [ ] name-planes-hidden - the letter discs on the name planes are so big the Meshy plane under them is invisible; paint the letter on the wing or shrink the disc
- [ ] art-size - with the Meshy art in, the planes draw much smaller and thinner than the stand-ins did; player and fighters should read at a glance
- [ ] boss-guns-doubled - the boss art has its own painted guns and the four destructible turrets sit on top as shiny discs; line them up with the painted mounts
- [ ] sound - music and engines are still the space game's; use credited CC0 sounds already in the repo first

## FOR OTHER LANES
- the shared BACK button (arcade) is still a rounded purple preset button

## WAITING ON RJ
- OK in this session to spend Meshy credits (up to 150) on models
- OK in this session to merge h-1942 and push the finished fixes
- OK in this session to run the loop nonstop
- Sound starts off (site default). QA suggests START should turn music on; that is his call
- Play a round on a real phone

## TICK LOG
- 2026-12-16 image buttons: all buttons on riveted plates; checked menu and play at 1280x720 and 412x860, 18 checks pass. Not checked: hover and pressed by eye on a real device. Branch only.
- 2026-12-16 phone-under-thumb: merged main first (f243ece), planes level off and peel sideways on a phone; measured 9.8% -> 0.0% in the thumb rows, 18 checks pass. Not checked: a real phone. Branch only.
- 2026-12-16 which-plane-is-me: bigger player with a cyan light, smaller fighters; looked at 1280x720 and 412x860 mid-wave, 18 checks pass. Branch only.
