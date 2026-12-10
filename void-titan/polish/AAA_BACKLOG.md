# Final Boss Hunter - AAA backlog (burned down by the AAA loop, AAA_LOOP.md)

Each tick takes the top unchecked NEXT item, checks it is not already done, builds it, verifies it, ships it live, then adds at least
three new ideas. Format: `- [ ] id - what - why it matters to a player - done when (what you can see or measure)`.

DOING: (none)

## NEXT (ranked: player impact x confidence / cost)
- [ ] agent-webgpu - (helper DONE 12-10: WebGPU 2x SLOWER on CPU, do not move; C++ particle loop works but only ~6% of a frame, the flat-array JS ?fxsoa gets most of it; switch ?fxsoa on by default? RJ's call) C++/WASM + WebGPU performance study on branch webgpu-perf (D:/code/anchor-demo-webgpu): merge and ship what its numbers justify
- [ ] chainsaw-after - Follow-ups seen while building the saw: (1) Titan and Blade hold a weapon that is part of their model, so it stays in the hand beside the saw; (2) the loops' mp3 copies (Safari) carry encoder padding, so the loop seam on Safari is unmeasured; (3) CPUs never buy the saw (CPU_BUY unchanged on purpose: balance untested); (4) at full spin for 8 s the lens covers up to ~25 % of the screen and much of the boss behind your hero - playtest whether boss tells stay readable - each one a frame or a measurement
- [ ] mob-models - Minions are stick figures in void ink (this tick); give grunts and shield-bearers Meshy models of their own (credits pre-approved), rigged with the clip CDN like the heroes - they should look like the boss's brood, not spare heroes - frames of a wave with the models - ROUTE (12-10 tick): the Meshy MCP tools have no MESHY_API_KEY, so use HERO_UPGRADE.md PROVEN RECIPE (CC0 community model -> Rig -> Animate -> Download, in RJ's signed-in Chrome); needs a whole tick, one browser
- [ ] own-sounds - Every new sound today is an old recording at a new pitch (from + rate): cut real heavy swings, thumps and UI cues from the Sonniss library with their own sources - pitched copies of the same take repeat - BANK has no from: entries left except deliberate ones
- [ ] voices-more - More voice recordings: the Sonniss GDC 2019 bundle has only 8 voice files (2 men, 2 women, 1 child), so each gender has 1 take per kind and men have no victory line: find licensed fight-vocal packs (other Sonniss GDC years, CC0 packs with the licence recorded) for 3+ takes per kind per gender - one take per kind repeats quickly - BANK n >= 3 for every vo_ key, sources in SOURCES.md
- [ ] heavy-clips - Heavy attacks reuse the light swing clip, only slower: give heavy its own wind-up clip from the Meshy clip CDN (a big overhead or a spinning strike) - the weight should be visible before it lands - a 3-frame heavy strip differs from the light one
- [ ] cpu-plats - CPU heroes use platforms on purpose: hop up to dodge a floor wave or shockwave instead of only jumping in place - CPU allies look smart and survive longer - CPU platform time rises above 2 % and 2-CPU win times hold (sim numbers)
- [ ] dmg-numbers - Merge rapid small damage numbers into one rolling counter per source; cap on screen; crits bigger - numbers pile into noise over the boss - frame count of numbers on screen halves in a 5-hero fight
- [ ] anti-platform - Each boss gets one answer to the new platforms (a sweep at platform height, a slam that shakes heroes off, a beam along a platform) - platforms made floor attacks easy to dodge forever - CPU 2-hero win times stay within the pre-platform band (sim.test numbers) and a frame shows the new attack
- [ ] plat-feel - Landing on a platform: a small dust puff and sound; a platform shadow on the walkway; drop-through shows a short flicker - landing reads as solid - frames show the puff and the shadow
- [ ] results-screen - After a win: per-hero damage, healing, saves, deaths, combo count, an MVP card, a grade (S-D) - gives the fight a payoff and a reason to replay - the end screen shows the stats from the sim's own counters
- [ ] combo-meter - Team combo meter: specials from different heroes within 2 s chain into a named combo with a bonus (SHATTER, OVERLOAD already exist as reactions - surface and reward them) - co-op is the game's best idea; make it visible - a combo banner and a bonus in the log when two heroes chain
- [ ] boss-finisher - The killing blow: slow-mo already exists; add the boss breaking apart into the void with the stage reacting, then the win sting - the biggest moment of every fight - a 4-frame strip of the kill
- [ ] phase-events - Phase changes are events: roar, the stage reacts (sky shift, walkway cracks or platforms move), a new attack unlocks with a name card - fights feel flat between start and kill - frames at each phase change show the stage change
- [ ] gfx-presets - Settings: graphics Low / Medium / High (resolution cap, god rays, shadows, particle cap, blood amount) with Auto as default - weak machines get a real choice - each preset measurably changes frame cost (phone_fps numbers per preset)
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
- [ ] weak-points - Glowing weak spots on the boss (crown gem, core, hand) take double damage while lit; breaking one staggers it (carried from the old list) - gives aim and timing a reward - sim test for double damage; frame shows the lit spot
- [ ] lance-window - Knight low lance: check the jump window (~0.3 s) and widen to ~0.45 s if still narrow (old list) - the most-failed attack in CPU runs - sim numbers before/after
- [ ] colossus-sig-rate - Void Colossus: fewer back-to-back signature attacks in phases 1-2 (old list; check first) - early phases feel unfair - attack log over 3 fights
- [ ] clone-heads - Sovereign's Void Clones look like copies of its head, not orbs (old list; check first) - reads as the boss's power - frame
- [ ] gravwell-visual - Gravity Well: swirling vortex decal and particles pulled inward (old list; check first) - the pull is invisible - frame
- [ ] collapse-flicker - Collapse pillars get their own beam meshes so they never share the 4 fx beam slots (old list; check first) - beams flicker mid-attack - frames
- [ ] stick-look - Doodle and Sketch: ink-outline look, Sketch holds a pencil (old list; check first) - the two stick heroes look unfinished beside the Meshy heroes - frame
- [ ] light-rig - Per-stage key/rim/bounce check and attack light (lasers tint the walkway, supers flash) (old list; not verified) - mood - frames per stage
- [ ] ui-slick - Animated screen transitions, button motion and sound, number count-ups (old list; not verified) - cheap-feeling menus - a menu recording
- [ ] portrait-light - Hero-select portraits framed by bounding box with a rim light (old list; not verified) - small dark portraits - hero select frame
- [ ] title-heroes - Resting title screen: the four intro heroes stay on the walkway in idle under the Colossus - the title after the intro is empty - frame of the resting title

## HELPERS (Sonnet agents, each on its own branch; the loop does NOT take these - the session that started them merges)
- [ ] [h-tree] optimization-tree - RJ 12-10 "go over every branch for the optimization ... every requirement has a requirements chain, up and down, every possible solution ... find the most optimized path": OPTIMIZATION_TREE.md from R9.2 up (why) and down (every pass and object group measured), every candidate fix priced (ms saved, hours, risk), the best path by ms per hour, the top 2-3 look-neutral steps implemented with before/after numbers - the speed question answered with measurements, including whether a C++/Rust WebGPU renderer is worth it
- [ ] [h-sound] sound-mix - With voices, heavies, thumps and combo cues all new today, the mix needs a pass: measure loudness per event class in a 5-hero fight (Web Audio analyser on the buses) and make sure voices sit above hits and the boss below specials - nobody has listened yet; louder layers can bury the counters' tells - a per-class loudness table before/after
- [ ] [h-sound] sound-test-page - A sound test in the pause menu (or a dev URL flag) that plays every BANK key with its name - lets RJ listen to every sound in one place, which no one has done - the page lists and plays all keys
- [ ] [h-sound] voice-jump - Jump and land efforts (short breaths) per gender once voices-more has takes - movement feels silent - events heard on jump/land
- [ ] [h-sound] music - A music bed per stage (Web Audio, procedural or a CC0 track with its licence recorded), ducked under effects, intensity up in the last phase, honours mute - silence between hits makes it feel unfinished - the audio graph shows the music node; mute works; a listen note says what it sounds like
- [ ] [h-sound] rumble - Gamepad rumble on heavy hits and when your own hero is hurt (Gamepad API vibrationActuator), strength from the same hold values as hit-stop - pad players feel the hits - a pad test logs the pulses; no pad = nothing
- [ ] [h-hud] hud-contrast - On the Gilded Seraph white sky the top-left hero names and bars and the gold boss title are close to unreadable (this tick's frame): a soft dark backing behind the hero list and the boss title, on every stage - you read your health and the boss name at a glance - frames on Seraph and Colossus skies, names readable
- [ ] [h-hud] caption-lane - Boss lines ("Behold my lance...", Knight frame this tick) are drawn over the walkway where the heroes stand: keep captions in a lane above the HUD buttons with a dark band, or lift them when a hero is under them - the story text should not cover the fight - a Knight frame with the caption clear of the heroes
- [ ] [h-hud] banner-plate - Attack banners' second line (e.g. DEVOUR "it drains you to heal...") is hard to read on bright red and white skies (seen this tick): a soft dark plate behind banner text - the counter hint is the most useful text in the fight - frames on the Vharaxis and Seraph skies
- [ ] [h-hud] hud-cards - The top-left hero bars are tiny at 1280x640 (seen in every frame this tick): hero cards with portrait, HP, mana and level, bigger for local players - you cannot read your own health mid-fight - frame at 1280x640 and phone size
- [ ] [h-hud] tags-clutter - Name tags: smaller, fade for CPU heroes, never overlap - tags cover the boss in crowded frames - no overlapping tags in a 5-hero frame
- [ ] [h-scene] gore-occlude - On the Void Sovereign this tick a dark-red blood mass covered the left third of the walkway and every hero in it (check.py frame 13:13): thin or fade airborne blood and pooled splats that sit in front of a hero, keep the volume off to the sides - you must never lose your hero behind gore - the same Sovereign moment shows every hero
- [ ] [h-scene] blood-read - Blood drops in the air read as big round red balloons (seen in this tick's platform frames, Vharaxis and Colossus): stretch each drop along its velocity, smaller in flight, splat on landing - gore should read as spray, not confetti - a frame where airborne blood is streaks
- [ ] [h-scene] giant-shape - A huge flat yellow-green figure covered the heroes in one 5-hero Vharaxis frame (before shot, 10:30 tick): find which effect or super draws it that big and cap it - a screen-filling sprite hides the fight - the same moment shows a normal-size effect
- [ ] [h-scene] plat-occlude - Heroes walking under a platform vanish behind its front face (seen this tick: the Vharaxis middle platform hid two heroes): fade the slab to see-through while a hero is under or behind it - you must never lose a hero behind scenery - a frame with a hero under a platform shows the hero
- [ ] [h-scene] spark-shapes - Crisp hit sparks of our own: a sharp 4-8 point starburst mesh plus speed lines at the contact point, sized by weight, 3-5 frames long (the pack bursts read soft at this camera distance, seen this tick: the heavy burst is a white blob) - fighting-game hits are read from the spark shape - light/medium/heavy strip shows three distinct spark shapes
- [ ] [h-scene] ice-basic - Frost's ice basic hit is too small (known): pick a bigger owned Hovl/Piloto ice effect and scale it - one of the most-used hits looks weak - side-by-side frames, new reads at least as big as the fire hit
- [ ] [h-learn] tutorial - First fight only: short on-screen prompts (move, jump, drop, hit, special, revive a friend) that disappear once done - new players do not know drop, revive or combos - a fresh profile shows the prompts in order; a returning one does not
- [ ] [h-learn] move-list - A move list in the pause menu for the hero you play: light, medium, heavy, the three specials, target combos (light > medium > heavy), drop, double jump - nothing in the game tells you the new buttons exist beyond one help line - the pause menu shows the list per hero
- [ ] [h-learn] training - A training room: a passive dummy boss, on-screen input history and frame data (startup / active / recovery per light, medium, heavy) - fighting-game players learn their hero there; RJ wants controls to feel right, this is how players feel them - the room loads from the title; the input display shows each press
- [ ] [h-learn] mob-banner-hint - First wave of a run: a one-line hint over the first shield-bearer ("break the guard with light hits") - the rule is new and only the Brood banner says it - the hint shows once per profile
- [ ] [h-bug] phone-loss-error - menu_flow at phone size (800x400) FAILS on the solo loss paths: two page errors inside three.js checkMaterialsReady ("Cannot read properties of undefined (reading 'isReady')"), seen this tick when the --phone walk ran by accident; the desktop walk passes - a page error on phones can freeze a defeat screen - `menu_flow.py --phone` PASS
- [x] [h-lobby] portal-gate - The swirling portal at the back of the hub is the biggest thing on screen and does nothing (seen in this tick's lobby frames): walking a party leader into it starts FIND MATCH (a short "Searching..." ring on the portal), walking out cancels - the hub's main verb becomes a place, not a panel button - two-page lobby run: leader walks in, queue starts; walks out, cancels
- [x] [h-lobby] lobby-name-pencil - The name field in the top strip looks like a gold button ("SHOT" in spaced caps, seen this tick): give it a pencil icon and a plain input look so it reads as "your name, tap to change" - nobody will find where to set their name - phone and desktop frames
- [x] [h-lobby] lobby-camera-phone - At 800x400 the camera sits so close the ring fills one side and the hero stands at the edge (seen this tick): pull the camera back on narrow screens - you can't see who is near you - phone frame with the whole hub
- [x] [h-lobby] lobby-run-anim - Walking in the lobby by stick is full speed at any push; walk speed by stick distance (slow at a light push, run at full) like the analog fight stick - fine positioning near another player to invite - stick at 30% moves slower (measured)
- [x] [h-lobby] lobby-life - The hub is empty when alone (seen this tick: 2/16 here, a bare ring): idle CPU heroes sparring at the edge, a leaderboard of today's fastest kills on a pillar, the next mod of the day by the gate - a lobby should feel alive even at 3 am - frame with one player
- [ ] [h-progress] level-ring - The ring styles that levels unlock (progress.js RINGS: double at 5, spiked 10, flame 15, void 20, gold 30) are not drawn yet: draw them under your hero (own-hero-read ring) - a reward you can't see isn't one - frames of each ring style
- [ ] [h-progress] xp-bar - The end card says "+233 XP" but shows no bar (seen this tick): an animated XP bar that fills, rolls over on a level-up with a short sting - the payoff moment - a 3-frame strip of the bar
- [ ] [h-progress] profile-card - A profile panel from the title (level, title, wins, fights, bosses beaten, team moves) - the progress exists but you can only see one line of it - a frame of the panel
- [ ] [h-perf] fxsoa-default - The perf helper measured the flat-array particle path (?fxsoa) at ~0.55 ms a frame saved with identical output; make it the default (RJ's call was asked; it is a pure speed change) - cheaper frames - phone_fps before/after, fx output identical
- [ ] [h-perf] numbers-stack - Damage numbers landing on the same spot in the same frame print over each other ("6838" was 68 and 38, seen this tick): offset or merge same-frame numbers - misread damage - a DUO STRIKE frame shows both numbers apart
- [ ] [h-perf] tag-numbers - Damage numbers draw over your own name tag (seen this tick on the phone frame: "Ste18" - Storm's tag under an 18) - numbers should float above the tags or skip the tag area - a frame with both readable
- [ ] [h-combat] counter-hit - Counter-hit: a heavy that lands while the boss is winding up an attack pays 1.5x, a COUNTER banner and a longer hold - rewards reading the boss, a genre staple - sim test for the window; a frame of the banner
- [ ] [h-combat] cpu-duo - CPU allies never aim for DUO STRIKE: when a teammate (player or CPU) starts a heavy within reach, a CPU with a heavy ready joins within 0.4 s - a solo player with CPU allies should still see the team moves - DUO STRIKE count per CPU fight > 0 in sim runs
- [ ] [h-combat] boss-hitreact - The boss barely reacts to a heavy (seen this tick: the Champion's pose is identical across light, medium and heavy): a short flinch on its rig (head snap, shoulder recoil) scaled by weight, never interrupting its attack - hits must move what they hit - a heavy strip shows the flinch
- [ ] [h-combat] team-hud - Teamwork is invisible until it fires: a small shared "team meter" on the HUD that fills on DUO STRIKES, juggles, revives and guard breaks and, when full, lets anyone trigger a team super (all heroes' supers off cooldown for 5 s) - gives co-op a goal to build toward - sim test for the meter; a HUD frame

## WAITING ON RJ
- [ ] accounts - RJ 12-10 "Add Gmail login optional to save progress": optional Google sign-in (Google Identity Services, ID token verified on the Worker), progress saved server-side (unlocks, bosses beaten, player level, settings) keyed by the Google account id; play without signing in still works with local saves - progress survives a new browser - a test account round-trip on a local Worker; the client id and Worker secret are RJ's to create (WAITING ON RJ step written down) - BLOCKED ON: a Google OAuth client id (Google Cloud console) for the site origin
- [ ] mods-key - Switch the MOD CHAT on: deploy void-titan/mods-relay (npx wrangler deploy), put the ANTHROPIC_API_KEY secret on it, then set <meta name="mods-relay"> to its URL (steps in void-titan/MODS.md). Moderation of shared mods is also his call.
- [x] name - RJ decided 12-10: BossRipperPro Community game builder (see rename)

## BLOCKED

## PARKED

## DONE
- [x] lint-more - the inline-comment gate walks every .js/.mjs under void-titan (48 files, was the top folder only: server/, mods-relay/ and the tests were never read) and also catches a lone call after a comment; real code was clean; planted lines in server/worker.js and mods-relay/src/rules.js caught, restored - 13d42cb
- [x] lobby-buttons-phone - phone lobby: party panel folds to its title + one row (tap PARTY for members, search line stays), small bar and top strip, touch words in the hint, no key hints on touch; panels 26.5% -> 14% of 800x400 (polish/out/lobby-buttons-phone, tools/shot_lobby_phone.py) - 11b8956
- [x] lobby-phone - touch stick in the lobby; measured: drag right moves +x, release stops - 8715154
- [x] player-levels - XP per fight on the end card, level-ups with new titles, level on the title card, team-move counter in the sim (tested) - 5c8597c
- [x] agent-lobby - merged + Worker deployed with the Lobby class: live two-page test 105 steps PASS, live lobby screenshot read - b957dbc
- [x] agent-mods - merged: mods.js schema/validator, applyMod (sim + room server), MODS screen + MOD CHAT, 5 built-ins, shared mods; relay code in mods-relay/ - 3d1aa5f
- [x] agent-chainsaw - merged: saw upgrade + screen blood + BLOOD_PRIOR_ART.md; gates green, Off leaves the lens clean - 264dec7
- [x] chainsaw - RJ 12-10: "chainsaw upgrade which is very loud cool wind up like a gatling and super blood spray that covers the screen and drops down the user's view port. As bloody as possible" - BUILT on branch `chainsaw` (not merged: RJ's call): shop item 'saw' (420 g); HOLD light revs it, the cut ramps 3.5 -> 14 ticks/s over 2.4 s (measured 51 / 90 / 116 / 126 damage/s by stage vs a 67/s light jab), coasts down over 1.2 s; engine + whine loops rise in pitch with the rev (Sonniss cuts, sfx/SOURCES.md); procedural saw on the hero; a blood stream out of the cut; lens blood (screenblood.js) on your big close hits that runs down in drips and dries, capped, with your hero's window cleared; Blood Off = none. Evidence: polish/tools/shot_saw.py frames + lens.json, sim.saw.test.mjs, phone_fps.py lens A/B; prior art in polish/BLOOD_PRIOR_ART.md
- [x] real-ragdoll - hit-driven throw, reach limits, platform floors, minion ragdolls (blackout 8 fights 0 black) - f5fcd48
- [x] requirements-list - REQUIREMENTS.md + the light loop on RJ's 12-10 words: 8 rules, 0 proven faults, planted fault proven; spec_check got a JavaScript analyser (.opus-tools 68e32126) - 9db1953
- [x] rename - BossRipperPro / Community Game Builder on the title card, page, share text, end and pause cards, story, site card and nav - d0b7f8b; plus numbers hidden over cards - d3e505b
- [x] mob-shields - shields face the camera with a pale rim, guard pips (in front of the platforms), a shard burst on guard break - c437c0d
- [x] team-roles - DUO STRIKE, JUGGLE x2, TEAM REVIVE (sim.team.test.mjs, mutants caught); fixed mid-fight joiners frozen by held:{} - 1558cb4
- [x] minions - Brood waves (grunts + shield-bearers), guards block heavies within 4, light/medium break guards, stun, grunts telegraph, ranged clears, CPUs split roles; sim.mobs.test.mjs - 744ff75
- [x] sfx-more - sounds for level-up, drop-through, target-combo cancel, Blink, Bubble and Rally stars (tests assert combo and drop are heard) - 2d2823f
- [x] inline-comment-gate - lint.test.mjs refuses code after an inline comment; proven on the f9f1efd sim - 132efb4
- [x] voices-mf - hero voices by gender (read from story.json pronouns, test cross-checks) with a pitch per hero: heavy shout, super, hurt, down, female victory laugh; fixes hero damage numbers lost in f9f1efd - f3bc8f8
- [x] impact-sf - sparks scale by weight, white impact burst on medium/heavy, longer boss flash on heavy, body thump sound under each hit, hero-hit hold - f9f1efd
- [x] lmh-attacks + controls-feel - light/medium/heavy (F/R/E, pad X/LB/LT, touch LIGHT/MED/HVY), target combos on contact, 0.15 s buffer, local hero drawn without smoothing lag, run/idle blend .18 -> .1 s, CPUs use medium/heavy - 71a875a
- [x] own-hero-read - a ring on the floor under each local hero: dark outline, hero colour, white line; follows platforms - 3304a06
- [x] hit-stop - heavy impacts hold the view for the sim's own hold time, one per 0.6 s at most; sim never pauses - 5bafac9
- [x] reconcile-old - the old overnight list (backlog.json) reconciled: 27 built, 25 carried here - 5bafac9
- [x] title-intro-story - the title intro tells the story in five captions with the hero crew landing and the Colossus rising; WATCH INTRO button - e280361
- [x] perf-pass - no per-frame recompiles, god rays every other frame, cheaper particles, one-pass glows, automatic resolution on slow machines - 792f2fd
- [x] platforms - platform stages per boss, drop-through, CPU handling, tests - 284e68a

## TICK LOG
- 2026-12-10 | loop created | list seeded with 27 ideas |
- 2026-12-10 10:22 | reconcile-old + hit-stop | shipped | 5bafac9 | +4 ideas (blood-read, hud-cards, rumble, cpu-plats) |
- 2026-12-10 10:29 | own-hero-read | shipped | 3304a06 | +3 ideas (plat-occlude, giant-shape, banner-plate) |
- 2026-12-10 10:38 | controls-feel + lmh-attacks (RJ asks) | shipped | 71a875a | +4 ideas (training, move-list, tag-numbers, heavy-clips) + 2 from RJ (minions, team-roles) |
- 2026-12-10 10:43 | impact-sf (RJ ask) | shipped | f9f1efd | +3 ideas (spark-shapes, boss-hitreact, counter-hit) |
- 2026-12-10 10:56 | voices-mf (RJ ask) | shipped | f3bc8f8 | +3 ideas (voices-more, voice-jump, inline-comment-gate); found + fixed a live regression from f9f1efd (hero damage numbers) |
- 2026-12-10 10:57 | inline-comment-gate | shipped | 132efb4 | +0 (a guard) |
- 2026-12-10 11:01 | sfx-more (RJ ask) | shipped | 2d2823f | +3 ideas (sound-mix, own-sounds, sound-test-page) |
- 2026-12-10 11:08 | minions (RJ ask) | shipped | 744ff75 | +3 ideas (mob-models, mob-shields, mob-banner-hint) |
- 2026-12-10 11:14 | team-roles (RJ ask) | shipped | 1558cb4 | +3 ideas (team-hud, cpu-duo, numbers-stack); found + fixed frozen drop-in heroes |
- 2026-12-10 11:22 | mob-shields | shipped | c437c0d | +9 RJ asks (rename, real-ragdoll, accounts, player-levels, requirements-list, 4 helper agents) |
- 2026-12-10 11:30 | rename (RJ) + card-number fix | shipped | d0b7f8b d3e505b | found by menu_flow (flaky victory-card number, pre-existing) |
- 2026-12-10 11:51 | real-ragdoll + requirements-list | shipped | f5fcd48 9db1953 | +2 (levels-wire, lint-more); fixed 2 live slips found by the perf helper and the widened gate |
- 2026-12-10 11:59 | merge chainsaw helper | shipped | 264dec7 | lint caught the helper's swallowed counter |
- 2026-12-10 12:04 | merge mods helper | shipped | 3d1aa5f | sfx_check taught the modded-special call |
- 2026-12-10 12:12 | merge lobby helper + Worker deploy | shipped | b957dbc | +3 ideas (lobby-phone, lobby-life, fxsoa-default) |
- 2026-12-10 12:20 | player-levels (RJ ask) | shipped | 5c8597c | +3 ideas (level-ring, xp-bar, profile-card) |
- 2026-12-10 12:30 | lobby-phone | shipped | 8715154 | +3 ideas; accounts moved to WAITING ON RJ (client id) |
- 2026-12-10 12:55 | lobby-buttons-phone | shipped | 11b8956 | +3 ideas (phone-loss-error, portal-gate, lobby-name-pencil); lobby flow PASS on a local room server
- 2026-12-10 13:15 | token saving + helpers | set up | | code_index.py + gate_cache.py in the loop; 18 items to 5 Sonnet helpers |
- 2026-12-10 13:30 | lint-more | shipped | 13d42cb | +3 ideas (gore-occlude, hud-contrast, caption-lane); gate test-only, nothing visible to look at; stage frames read for ideas |
- 2026-12-10 13:20 | parallel batch 2 | started | | 20 more items to h-sound, h-hud, h-scene, h-learn; optimization tree to h-tree |
