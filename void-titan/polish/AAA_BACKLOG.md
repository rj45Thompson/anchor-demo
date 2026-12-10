# Final Boss Hunter - AAA backlog (burned down by the AAA loop, AAA_LOOP.md)

Each tick takes the top unchecked NEXT item, checks it is not already done, builds it, verifies it, ships it live, then adds at least
three new ideas. Format: `- [ ] id - what - why it matters to a player - done when (what you can see or measure)`.

DOING: (none)

## NEXT (ranked: player impact x confidence / cost)
- [ ] reconcile-old - Walk polish/backlog.json (the old overnight list, 41 "open"): mark what the game already has, carry real gaps here - the old list's statuses are stale (blood, god rays, title intro are built) - backlog.json items all say done/dropped/moved with a reason
- [ ] hit-stop - 40-80 ms hit-stop on heavy hits and super finishers, scaled by damage, view-only (the sim never pauses) - hits feel weightless without it; every AAA action game has it - frames around a 100+ hit show the hold; online stays in step
- [ ] own-hero-read - Your own hero is always easy to find: a coloured ground ring + a thin rim light on the local player(s) only - in a 5-hero fight with blood and effects you lose yourself (seen in every check.py frame) - a 5-hero Extra-blood frame where each local hero is found at a glance
- [ ] dmg-numbers - Merge rapid small damage numbers into one rolling counter per source; cap on screen; crits bigger - numbers pile into noise over the boss - frame count of numbers on screen halves in a 5-hero fight
- [ ] anti-platform - Each boss gets one answer to the new platforms (a sweep at platform height, a slam that shakes heroes off, a beam along a platform) - platforms made floor attacks easy to dodge forever - CPU 2-hero win times stay within the pre-platform band (sim.test numbers) and a frame shows the new attack
- [ ] plat-feel - Landing on a platform: a small dust puff and sound; a platform shadow on the walkway; drop-through shows a short flicker - landing reads as solid - frames show the puff and the shadow
- [ ] ice-basic - Frost's ice basic hit is too small (known): pick a bigger owned Hovl/Piloto ice effect and scale it - one of the most-used hits looks weak - side-by-side frames, new reads at least as big as the fire hit
- [ ] results-screen - After a win: per-hero damage, healing, saves, deaths, combo count, an MVP card, a grade (S-D) - gives the fight a payoff and a reason to replay - the end screen shows the stats from the sim's own counters
- [ ] combo-meter - Team combo meter: specials from different heroes within 2 s chain into a named combo with a bonus (SHATTER, OVERLOAD already exist as reactions - surface and reward them) - co-op is the game's best idea; make it visible - a combo banner and a bonus in the log when two heroes chain
- [ ] boss-finisher - The killing blow: slow-mo already exists; add the boss breaking apart into the void with the stage reacting, then the win sting - the biggest moment of every fight - a 4-frame strip of the kill
- [ ] phase-events - Phase changes are events: roar, the stage reacts (sky shift, walkway cracks or platforms move), a new attack unlocks with a name card - fights feel flat between start and kill - frames at each phase change show the stage change
- [ ] music - A music bed per stage (Web Audio, procedural or a CC0 track with its licence recorded), ducked under effects, intensity up in the last phase, honours mute - silence between hits makes it feel unfinished - the audio graph shows the music node; mute works; a listen note says what it sounds like
- [ ] tutorial - First fight only: short on-screen prompts (move, jump, drop, hit, special, revive a friend) that disappear once done - new players do not know drop, revive or combos - a fresh profile shows the prompts in order; a returning one does not
- [ ] gfx-presets - Settings: graphics Low / Medium / High (resolution cap, god rays, shadows, particle cap, blood amount) with Auto as default - weak machines get a real choice - each preset measurably changes frame cost (phone_fps numbers per preset)
- [ ] tags-clutter - Name tags: smaller, fade for CPU heroes, never overlap - tags cover the boss in crowded frames - no overlapping tags in a 5-hero frame
- [ ] shadow-link - The one-time ~0.3 s shadow-depth shader link on first hero select (known): warm it ahead - the last screen-change hitch - stall.py title->hero under 0.3 s every run
- [ ] grab-fingers - The Grab hand's fingers are not posed around the held hero (known) - the grab looks like a flat palm - a frame of a grab shows fingers closed round the hero
- [ ] revive-moment - Reviving: the helper channels a visible beam, the downed hero's ragdoll rises to its feet - revive is the main co-op verb and it is invisible - a 3-frame strip of a revive
- [ ] parry - Parry: an attack timed into a telegraphed hit reflects it with a flash and a sound (genre mechanic, original look) - skill expression for good players - sim test: a timed hit inside the window reflects, outside does not
- [ ] boss-barks - Boss voice: a roar layer plus a caption line on phase change, low HP and when a hero goes down (lines from story.json) - bosses are characters in the story but silent - captions appear at those moments
- [ ] arena-hazards - One hazard per stage that matches its set (braziers, falling bells, healing light pillars, lava cracks), telegraphed - stages are backdrops, not places - each stage frame shows its hazard working
- [ ] modifiers - Run modifiers at boss select (double specials, low gravity, glass cannon, all-CPU allies) - replay value - picking one changes the sim (test) and shows on the HUD
- [ ] pad-prompts - Button prompts follow the device in use (keyboard keys, gamepad buttons, touch) on the HUD and in the tutorial - mixed prompts look cheap - a gamepad press switches every prompt
- [ ] a11y - Accessibility: screen shake slider, flash reduce, bigger captions, colour-safe telegraphs - more people can play it - each setting changes the frame it should
- [ ] load-bar - First-load progress bar over the title with a loading tip from story.json - the first load is long and silent - a throttled load shows the bar moving
- [ ] spectate-down - When downed online, the camera eases to follow the hero who can revive you - downed players stare at a ragdoll - frame of a downed player's view
- [ ] title-heroes - Resting title screen: the four intro heroes stay on the walkway in idle under the Colossus - the title after the intro is empty - frame of the resting title

## WAITING ON RJ
- [ ] name - New name before buying the domain: finalbossfight.com is taken; Final Final Boss (finalfinalboss.com free on 12-10) is proposed - his call

## BLOCKED

## PARKED

## DONE
- [x] title-intro-story - the title intro tells the story in five captions with the hero crew landing and the Colossus rising; WATCH INTRO button - e280361
- [x] perf-pass - no per-frame recompiles, god rays every other frame, cheaper particles, one-pass glows, automatic resolution on slow machines - 792f2fd
- [x] platforms - platform stages per boss, drop-through, CPU handling, tests - 284e68a

## TICK LOG
- 2026-12-10 | loop created | list seeded with 27 ideas |
