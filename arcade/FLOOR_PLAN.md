# The one big floor: inventory and plan (lobby redo, RJ 12-29)
Picture: `C:/Users/r_jay/.claude/games-polish/shots/lobby-big/floor-plan.png` (made by `node arcade/tests/floor-plan.mjs` from arcade/floor.js, so it cannot drift).
Data: `arcade/floor.js` (areas, game -> area, world <-> server map), checked by `arcade/tests/floor.mjs`.

## IN (53 playable things, each in exactly one area)
- 36 cabinets of arcade/room.js (Starfighter is BROKEN there, an external page: it stands in the Garage), 4 floor machines of play3d/list.js (claw, skee ball, whack, hoops), 10 school games of school.js, plus 3 that were never linked: BEACH KEEPER (beachkeeper/), COCONUTS (coconuts/), CHORD TRAINER (guitar/).
- Party Games holds ~24 minigames inside its one cabinet (party/games); Hurdle and Coin Rain also have their own cabinet.

## MISSING from room.js / school.js and now added (3)
beachkeeper (Beach Terrace), coconuts (Beach Terrace), guitar = Chord Trainer (Stage). Need cabinets/screens in phase 2 (a SCREENS entry each in arcade/cabinet.js; today the layout test only knows the 36).

## LEFT OUT, and why
- test boxes: sandwall, tow. Private or family pages: sega (ROM room), houseofcars, houseofcars-demo (retired, "Drag Race has moved"), games/tami-ropes, join, phonepad (phone helper pages).
- resumes: games/RJ_Thompson_Resume*.pdf, games/build_resume*.py (the Resume Squadron game is IN as BREAKOUT).
- tools / portfolio pages, not games: harness, proof, u2ue, teach, gga, memsentinel, options-bot (an options trading bot), casement, dragstory (a story page), vfx, kit, camkit.
- moved stubs ("This page moved"): karaoke (-> Juke Box Legend), solar, void-titan-duel.
- older duplicates: dragcars (older Drag Race page), kitgames/sumo and kitgames/tower (the 2D versions; the 3D ones are IN), top-level arena, headhunt, gatefly, priorgpt, vecscope, snipershot, minebot (the same games as the Lab's cabinets), games/starfighter.html (the Starfighter cabinet's own page).
- room shells that the floor replaces: camera/, partyroom/, puzzle/, quake/, school/ (their games are IN; the pages stay for old links).
- shatterbelt/index.html is the game Blueprint shows beside its code (BLUEPRINT is IN).

## The plan (world metres, one walkable floor, no page change)
MAIN HALL x -39..39 (built). BEACH TERRACE x 39..99, z -12..26 (built in phase 1). CAMERA DECK south of the beach. PUZZLE GARDEN, LAB and GARAGE south of the hall. DARK ALLEY and RETRO CORNER west. STAGE south. Every game's area is in arcade/floor.js.
Server: world 174 x 58 m maps to the live street (|x| <= 36, z -5.4..6.5) by arcade/floor.js toServer/toWorld (one affine map per axis, round trip tested); nothing on the server changes.

## Update (producer 12-29)
- games/2048 is CAIRN (the old stone-stacking 2048 fork, still playable; the corner cabinet TIDE PALS replaced it): now IN, Puzzle Garden, listed in FIND A GAME.
- games/resume-arkanoid.html is titled "Resume Squadron" and is the one the BREAKOUT cabinet opens. I found no separate plane-shooter squadron page in tracked files (games/assets/squadron holds models only): if a second game exists, give me its path.
- arcade/tests/inventory.mjs fails if any folder with an index.html is in neither IN nor LEFT OUT (it already caught `vfx`, now left out: effects library page).

Correction: the inventory test checks 66 pages (folders with an index.html, plus games/* and two named pages). Each is matched to IN by 37 folder keys (several cabinets share a folder) or to LEFT OUT by 40 listed entries; some LEFT OUT entries are folders without an index.html and some are counted by folder, so 37 + 40 is not 66. Games: 54 (with Cairn; Resume Squadron and Breakout are one game, one cabinet).
