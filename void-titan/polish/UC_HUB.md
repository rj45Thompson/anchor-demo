# UC-HUB: the player drops into the hub and reaches every menu by walking

The owner, 2026-12-10: *"Every menu item should be on the lobby that you walk around."* *"Redo all the menus, there are tons
that should be on that walk around lobby ... most games you drop into a multiplayer lobby that has menu access in 3s, walk
around."* And: *"the shop model that was cool ancient is gone"*: the 3D armory and its brass keeper (shop3d.js) only showed on
the between-boss shop, and the menu redo hid where to find them.

Genre reference only (sports-game neighbourhood hubs, MMO towns). No other game's names, layout or art are copied. The hub is
the Rift Walk that lobby.js already draws (a stone ring over the Void with the Rift Gate on its far side), with eleven stations
added round it.

## Use case

**Actor:** a player on a desktop (keyboard, mouse or gamepad) or a phone (touch).
**Goal:** be playing, or in a menu, within 3 s of opening the page, with no column of buttons.
**Supporting actor:** the lobby server (server/lobby.js, the Lobby Durable Object), when it can be reached.

1. The player opens the page. A short title card shows the logo, the save line (level, title, coins, bosses, or NEW GAME) and one
   prompt: PRESS ANY KEY on a desktop, TAP TO PLAY on a touch screen. A returning player's prompt reads CONTINUE (`#bContinue`),
   a new player's reads PLAY (`#bEnter`). The save is loaded by save.js before the card shows.
   Within 3 s of the press the player's hero stands in the hub. A returning player has their last hero (`save.picks.lobbyHero`,
   else `save.picks.hero`). A new player gets the first hero of the roster that is not locked.
   - 1b. First visit: the title flight (cinema.js, about 17 s) plays first. A press skips it to the card, the same as before. The
     next press drops into the hub.
2. The hub shows STATIONS as places, each with a 3D landmark and a floating label (hubstations.js holds the list):
   | station | where | what it opens |
   |---|---|---|
   | Armory | north-east rim | the real armory and keeper models (shop/armory.glb, shop/keeper.glb) stand in the hub; walking in opens the shop scene, which sells a LOADOUT for the next fight for wallet coins (UC-SBF32 5) |
   | Boss Gate | north, the Rift Gate | a sheet: FIGHT SOLO (with two CPU heroes, then boss select) and QUICK PLAY ONLINE |
   | Party Board | north-west rim | a sheet: CREATE ROOM, JOIN ROOM with a code, COUCH 2 PLAYERS |
   | The Pit | west rim, the betting booth (shop/bets.glb) with its bookie | a sheet: BET ON YOUR NEXT FIGHT and the COIN GAMES (UC-SBF32 1 and 4); no bets card pops up before a fight any more |
   | Training Grounds | east rim, the training yard (shop/trainer.glb) with its coach | a sheet: SPAR (the training room) and THE TRAINER (UC-SBF32 6) |
   | Hero Mirror | south-east rim | hero select; the hub hero changes |
   | Notice Pillar | west rim, south of the Pit | the 3D board of today's fastest kills; the action opens the PROFILE card (level, stats, BACK UP and RESTORE of the save) |
   | Theatre | east rim, south of Training | a sheet: WATCH INTRO and CREDITS |
   | Workshop | south-west rim, with the mod of the day | the MODS screen and MOD CHAT |
   | Versus Arena | south rim, nearest the camera | the TEAM VERSUS setup card (versus.ui.js), registered with `hub.registerVersus`; a versus match comes back out of this door |
   | Settings Shrine | the centre seal | the settings card: gore, sound, sound test, controls |
   Other players walk round live when the lobby server can be reached, with their name tags, waves, invites and the party panel
   exactly as lobby.js had them.
3. The player walks to a station. Within reach, a prompt shows ("E  ARMORY" on a desktop, a big ARMORY button on a touch screen).
   Pressing it opens that existing screen over the hub. Closing it (BACK, Esc or the pad's B) returns the player to the same spot
   in the hub, not to the title.
   - 3c. Clicking or tapping a station's building or its label walks the hero there by itself, then enters it. A key, the stick or
     a click on the floor on the way takes the walk back.
   - 3d. Entering plays a short walk-in: the camera leans to the station's door, then a quick fade into that station's screen. It
     takes under 0.6 s in all (0.3 s lean and fade, 0.1 s fade up, on the wall clock, plus the new screen's first frame), and pressing again (key, click, tap or the pad's A) skips it.
   - 3e. Leaving plays the reverse: the hero stands just outside the same door, facing the plaza, and the camera leans back out
     while the hub fades up (0.45 s, skippable the same way).
   The owner, on this step: "you walk to the shop and click and then it enters the shop, for example, or training". The genre
   (fighting-game lobbies) is the reference only.
4. After a fight (victory, defeat, run complete), the end card's main (first) button reads BACK TO LOBBY and puts the player at the
   Boss Gate (UC-SBF32 2). LEAVE in boss select and LEAVE TO LOBBY in the pause menu do the same. The run choices that exist today (retry, choose
   another boss, change hero, next boss, new run) stay as they are.
5. Esc, the pad's Start, or the MENU button in the hub's corner opens a small pause sheet with RESUME and QUIT TO TITLE only
   (UC-SBF32 3: settings open only at the Settings Shrine).

**Alternates**
- 1a. The lobby server cannot be reached, or the page runs offline: the hub still loads, solo, with a small OFFLINE chip. Every
  local station works. Online buttons (QUICK PLAY, CREATE ROOM, JOIN ROOM) are greyed with the reason under them. The hub drops
  to offline on its own if the link is lost.
  - 1a-test. Under automation (`navigator.webdriver`, every Playwright tool) the hub never dials the production lobby. It goes
    online only when the page has `?server=ws://127.0.0.1:<port>` (net.js accepts only localhost there), so a test reaches a
    local stand-in or nothing. `?offline` forces the offline hub for anyone.
- 2a. A deep link still bypasses the hub so the gates keep working: `?room=CODE` opens the hero picker for that room, `?mod=` opens
  the mod, `?soundtest` opens the sound test. Tools that start a fight by script (`__sbf.startLocal`, check.py) never press
  the title, so the hub never opens under them. (There is no `?scene=` or `?boss=` in this code; check.py's `&b=` is ignored by
  the game and its fights are started by script.)
- 3a. Phone: a virtual stick (`#lStick`) plus one big action button (`#hubAct`, at least 64 px). The station prompt is a tap
  target of at least 44 px. Labels stay readable at 390x844 and 800x400.
- 3b. Gamepad: the left stick walks, A uses the station in reach, Start opens the pause sheet, B closes a sheet.
- 4a. A fight that came from a lobby match returns to the hub at the Boss Gate too, and the hub dials the lobby again.

## Where each step lives (code comments say `// UC-HUB n`)

| step | files |
|---|---|
| 1, 1b | index.html (`#title` card), hub.js (`titlePress`, `enter`), main.js (`home`) |
| 2 | hubstations.js (the list and the landmarks), hub3d.js (the armory and keeper in the hub), lobby.js (hub layout of the pillar and the mod sign) |
| 3, 3a-3e | hub.js (reach, prompt, `#hubAct`, the pad, `goStation`/`pick`, the walk-in `open`/`stepAnim` and walk-out `onShow`), hubstations.js (the pick columns), lobby.js (`setPad`, `walkTo`, `place`, `setFocus`) |
| 4, 4a | main.js (`toMenu` -> `home('gate')`), menus.js (BACK TO HUB label) |
| 5 | hub.js (`#hubpause`), index.html |
| 1a | hub.js (`netMode`), lobby.js (`enterLocal`, `goOnline`, `onLost`) |

## Gates

- `py polish/tools/menu_flow.py` and `--phone`: title, hub, every station and back, fight, back to hub at the Boss Gate.
- `py polish/tools/menu_chain.py`: every transition of that walk, frame by frame.
- `py polish/tools/hub_tour.py`: the hub and each station at 1280x640, 390x844 and 800x400 touch; the press-to-hub time.
