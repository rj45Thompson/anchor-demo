# CORE inventory: what we already have, per job (24 Dec 2026)

How this was made: every .js/.mjs/.html file on main was read for its imports (`from`, `import()`, `<script src>`), so "imported by" is
the real count of files that load it, not a guess from a name. Sizes are bytes on main. "Words in the code" (mute, hidden tab, duck, loop, seed)
are counts of those words in the file, so they say "has something about it", not "works". Tests: only the ones found by name.
The table per job lists every version; the verdict says which one is the best base. Nothing here is moved yet.

## SOUND (21 files, 187 KB, 12 different engines for "play a sound")
| file | KB | imported by | what it is | mute | hidden tab | duck | loops | tests |
|---|---|---|---|---|---|---|---|---|
| audio/sound.js | 12.8 | 13 files (Tower 3D, Tide Pals, party, puzzle words, rimriot, swarmbreak, minebot, dragstory, volley, severance...) | class `Sound`: named events with several recorded takes, 3D position (`at`), loops with fade, duck, `suspend`, `setEnabled`, `probe`, own sfx.json + make_sfx.py | 5 | 2 | 1 | 14 | audio/ has docs and per-game packs; no node test found |
| void-titan/sfx.js | 21.3 | 14 files (void-titan + arcade) | bank with classes (voice, hit, boss, music...), per-class trim and ducking, ogg/mp3 pick | 5 | 0 | 13 | 12 | void-titan/sound.test.mjs, soundtest.js, a sound-variety check |
| void-titan/music.js, soundtrack.js | 3.8 + 2.9 | 4 + 2 | music stages with gain and filter by intensity | 5 | 0 | 1 | 1 | in the same tests |
| tidewall/app/sound.js + soundbank.js | 22.6 + 27.9 | 1 + 3 | player with voice limits (3 per tick, eviction by rank), crossfade 1 s, buses (music/fx/ambience), settings object, retries on download | 11 | 1 | 12 | 12 | tidewall/tests |
| ogtd/app/sound.js | 10.9 | 6 | module with exported `muted`, `toggleMute`, duck on big hits, own synthesised heartbeat loop | 14 | 0 | 6 | 4 | ogtd/tests/audio_hidden.py, sounds_variants.py |
| houseofcars/audio.js | 17.9 | 1 | engine sound driven by speed and gear, mute saved | 7 | 0 | 3 | 5 | none |
| dday/js/sound.js | 17.7 | 1 | `makeSound(store)`, mute saved | 7 | 0 | 0 | 24 | none |
| brawler/audio.js | 8.9 | 1 | unlock, mute toggle, zone ambience, low-hp warning | 8 | 2 | 0 | 6 | none |
| severance/js/audio.js | 6.9 | 1 | extends `Sound` (audio/sound.js) with 3D cues and speech | 0 | 0 | 4 | 1 | severance/tests/audio.browser.mjs |
| shatterbelt/audio.js | 5.5 | 1 | own `Sound` class (second one with that name), picks ogg or mp3 | 7 | 0 | 0 | 1 | none |
| bomber/audio.js | 4.2 | 2 | music duck while the game plays, sound/music toggles saved | 0 | 1 | 3 | 1 | bomber/tests |
| games/quake/sound.js, jukebox/js/audio.js, guitar/js/synth.js, volley/audio.js, minebot/audio.js, dragstory/audio.js, gameui/sfx.js | 1-3 each | 1-2 | small wrappers; volley, minebot and dragstory are thin layers on audio/sound.js; gameui/sfx.js is 15 lines of beeps and is imported by nobody | | | | | |
Facts that matter:
- Only 13 of about 20 sound modules share the engine in audio/sound.js; the rest are copies of the same job (unlock the audio context, keep a mute flag in localStorage, pick ogg or mp3, duck the music).
- Only 3 files mention the hidden tab (audio/sound.js, brawler, bomber/minebot/dragstory one each). Sound that keeps playing when the tab is hidden is one of the faults that keep coming back.
- Mute is stored under a different localStorage key in each game (slam.sound, bakudan.sfx, minebot.sound, nightquarter.sound ...), so there is no one setting.
- Ducking exists in 7 forms; voice limiting only in Tidewall; class trim and class ducking only in Void Titan.
VERDICT: base = audio/sound.js (shared by most games already, 3D positions, loops with fade, suspend, probe). Take INTO it from the others:
Void Titan's classes with trim and ducking, Tidewall's voice limit and buses and download retry, Dday/Houseofcars' saved mute (one key for all), a hidden-tab rule,
"variations without repeats" (already has takes; check no back-to-back repeat). Needs: a node test (none today) and a README for RJ.

## INPUT (touch, gamepad, keys: 15 files, 96 KB)
| file | KB | imported by | note |
|---|---|---|---|
| tidewall/app/input.js | 29.5 | 1 | the largest; own touch and key handling |
| dragrace/touch.js | 14.6 | 1 (houseofcars) | steering touch |
| tidewall/app/controls.js | 9.1 | 1 | |
| jukebox/js/input.js + padnav.js | 7.6 + 3.2 | 5 + 2 | keyboard/pad navigation of menus |
| kit/input.js | 5.6 | 2 | modes tap/drag/stick/pad; tested (kit/input.test.mjs, input.browser.mjs) |
| kit/pad.js | 5.3 | 3 | stick + six buttons + chord; tested (pad.test.mjs, pad.browser.mjs) |
| shatterbelt/input.js, houseofcars/gamepad.js, void-titan/pad.js, gameui/touch.js | 4.7 / 4.1 / 1.4 / 2.2 | 1 / 1 / 3 / 8 | gameui/touch.js is the most imported (8 files) |
VERDICT: base = kit/input.js + kit/pad.js (only ones with node and browser tests). gameui/touch.js has the most users (8) but is 2 KB: fold it in as a mode.
Missing: the lost-button safety (repeat every change with a running number; host holds a press one frame; tested with 5 % and 15 % loss) and the facing rule. See MISSING.md.

## CAMERA (7 files, 84 KB)
tidewall/render/camera.js 30.4 KB (1 user), gameui/camsetup.js 22.6 KB (7 users: air hockey, grab night, rimriot, ringroll, whomp...), void-titan/camera.js 12 KB (2),
severance/js/camera.js 6.9 KB + camtutor.js 6.2 KB (1 each), houseofcars/camera_rig.js 4.3 KB (1), camkit/camkit.js 2 KB (11 users: air hockey, bomber, brawler, dday, party, severance...).
Two tiny shared ones (camkit 11 users, camsetup 7 users) and four big private ones. No camera has a wall check (clipping): see MISSING.md "noclip".
VERDICT: base = camkit (most users, smallest) for follow/shake, camsetup for the phone portrait/landscape fit; the private ones keep what is special until someone shows the same look with the shared one.

## EFFECTS (11 files, 129 KB)
void-titan/fx.js 32.3 KB (1) + fxkernel 5.2 + fxtune 2.3; severance/js/fx.js 27.1 KB (1); houseofcars/fx.js 23.5 + effects.js 6.2 (1 each); tidewall/render/fx.js 20.4 KB (2) + fxscale;
vfx/lib/fx.js 3.3 KB (10 users: arcade, bomber, brawler, dday, houseofcars, minebot...: THREE passed as an argument, so it works on r128, 0.175 and 0.182); kit/juice.js 2.7 KB (1: Wobble Tower, Sumo).
VERDICT: base = vfx/lib/fx.js (10 users, version-proof). Four large private effects files (about 100 KB) each re-do bursts, trails, flashes: compare them one by one before moving.

## RAGDOLL (3 files, 32 KB)
void-titan/ragdoll.js 20.1 KB (4 users), brawler/ragdoll.js 4.8 KB (2), blueprint/city/rag.js 7.3 KB (1). No tests found. Three different solvers.

## ONLINE (13 files, 111 KB)
houseofcars/online_core.js 37 KB + online.js 15.7 KB; ogtd/mp/online.js 26.2 KB + seats.js + net.js; games/dos/netplay.js; brawler/net.js; volley/net.js; void-titan/net.js (2 users);
swarmbreak/net.js (imported by nobody); bomber/net.js; puzzle/words/net.js; gameui/relay-url.js (17 users, 0.3 KB: the shared relay address).
The only shared piece is the relay address. Each game has its own connect/seat code (8 versions). The join panel being built for the family page is the first shared one.

## LOADING (3 files)
core/loading/loading.js 6.8 KB (already in core, 0 importers yet: new), houseofcars/loading.js 23.7 KB, dday/js/loading.js 3.9 KB.

## SAVES (2 files)
void-titan/save.js 18 KB (13 users) + progress.js 4.4 KB; everything else saves with its own localStorage keys (see sound).

## What is NOT a job of its own yet (to look at next)
UI panels (gameui/, kit/ui.js, tower3d/ui, sumo ui), ladder (kit/ladder.js only), voxel meshes (kit/voxel.js), 3D beach world (kit/stage3d.js), cloth (core/cloth, young),
blocks/breakables (Astro), clipping (nothing today), tests/replay tools (kit/sim.js, kit/short.js, repo-index).

## Next
1. SOUND is the first tool: base audio/sound.js, pilot Wobble Tower (already on it) then one large game. 2. core/README.md + core/MISSING.md from this file and CORE_GITHUB.md.
Open points where I am not sure: the word counts above do not prove behaviour; "no test found" means none by name; effects and camera need a side-by-side picture comparison before a verdict.
