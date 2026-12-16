# Games roadmap and burndown (the one board)

RJ, 12-16: "I said many things and many are half done or blocked because I have too many things going on at once, so I need a
management system." This file is that system. One board, one owner per game, one queue of what waits on RJ.

## How it runs (prior art: a Kanban board with WIP limits, a game studio's milestone gates, and a producer)
- **One board.** This file is the only list of what is being built for the games. Each lane's own list (`void-titan/polish/AAA_BACKLOG.md`,
  `bomber/POLISH.md`, `arcade/LOBBY.md`, ...) holds its detail; the line here says where it stands.
- **One owner per game (a lane).** Only the owner edits that game's files. Everyone else files a bug to the owner. Two loops on one game
  is not allowed (it is how merges broke before).
- **WIP limit 1 per lane.** A lane finishes or parks one item before it starts the next. Nothing is "half done": it is DOING, DONE, or
  PARKED with the reason.
- **AAA gate (definition of done for a game).** A game is AAA when every box below is true, checked on a PC and on a phone:
  1. Loads in under 5 s on a phone, never stuck on a loading screen, and says why if it fails.
  2. Holds 60 fps on PC, 30+ on a mid phone (LOW graphics where needed).
  3. Title, pause, settings (sound, graphics), game over / win, and BACK to the arcade all work with mouse, touch, keys and gamepad.
  4. Real art (Meshy models or finished 2D), recorded sound and music, no placeholder boxes, no stand-in text.
  5. Multiplayer the way the game wants it (online through the lobby, couch, or both), or a stated reason it has none.
  6. Its cabinet in the arcade and a card on the front page, with a thumbnail.
  7. A test that plays it end to end and passes.
- **The producer (this chat).** RJ talks to one session. It sweeps every lane, updates this board, nudges stalled lanes, and batches the
  questions only RJ can answer into the queue below, so he answers them once instead of being asked in ten places.
- **Publishing** (push to main = the live site) waits for RJ's OK unless he has said a lane may ship on its own.

## Waiting on RJ (answer these and the board moves)
1. Put the new arcade lobby live (profile on entry, phone speed, fixes)? Branch `h-lobbyaaa`, all lobby tests pass.
2. Tidewall has TWO loops running on it at once ("Tidewall AAA polish loop" and "Tidewall polish loop (one item per run)"). Keep one?
3. Which lanes may push to the live site without asking each time? (Today: Boss Ripper's AAA loop and Bakudan Bash do; the rest ask.)
4. Lanes with no owner (Drag Race, Minebot, the classics, Star Fighter / Broke Astro Miner): start owners for them, or
   let the all-games review lane carry them one at a time?
5. (closed 12-16) Bakudan Bash Meshy models 2-7 are done and live, about 38 credits each; about 845 credits left.
6. The Résumé Galaga session is waiting on your answer (open it from the sidebar).

## The board (12-16)
| Game | Owner lane | AAA gate now | DOING / next | Blocked on |
|---|---|---|---|---|
| Arcade lobby (the front door) | lobby lane (this session), `arcade/LOBBY.md` | 1-3 yes; 5 online parties work; 6 n/a | Profile + phone speed done on `h-lobbyaaa`; next: real-phone fps check, party card portraits, front-page cards for every game | RJ: go live (Q1); collision 12-16: Boss Ripper's week queue pushed 3 arcade fixes to main (e33673e, 2af675f, 3a485bc), so h-lobbyaaa now conflicts in main.js, style.css, machines.js; the lobby lane folds them in before going live |
| Boss Ripper (Final Boss Hunter) | AAA game loop (scheduled, nonstop), `void-titan/polish/AAA_BACKLOG.md` | closest to AAA; 30+ visual faults queued | top: stray red blob on CPU Titan, ledge over own hero, own name tag unreadable, flaky sim test | - |
| Tidewall | Tidewall AAA polish loop (2 loops, see Q2) | art and modes in progress | cannon and walk modes; moss and boulders | RJ: one loop (Q2) |
| Résumé Galaga | Résumé Galaga session | being rebuilt to AAA (Meshy ship and power-up pod) | Meshy models in, box tanks removed | its session is waiting on RJ's answer (12-16 03:20) |
| Bakudan Bash | Bakudan Bash lane, `bomber/POLISH.md` | online + couch work; all 7 Meshy models live (loop 15); draw calls 522 -> 122 | explosion depth, phone layout, online waiting/reconnect states | - |
| Drag Race | none | loads that fail hang with no message (`dragrace/LOAD_FAILURE_NOTE.md`) | error + Try again; low-quality note on the strip | owner (Q4) |
| Juke Box Legend | Juke Box Legend lane ("Tonight I want to play Guitar Hero with my wife", branch `h-jukebox`) | LIVE (main 8fd321f): couch split-screen, 2-4 phone guitars, phone frets fixed, TV delay setting for casting, Start waits for the stage; live couch test 25/25, 58 fps; RJ emailed the link | DOING (RJ 12-16, full go): a setup wizard as the first screen (solo / two head to head / co-op, then screen: this one or cast to the TV with delay, and controllers: phone, gamepad, keys); the phone pad and gamepads drive every menu, not only the highway; random chicken noises (varied, never grating); a custom phone guitar pad with Meshy art baked to static images; try a real iPhone; one test-only commit waits on `h-jukebox` | 5-fret screen needs a relay worker deploy (RJ) |
| Program an AI to Mine an Asteroid (Minebot) | none | playable, home-made look | AAA gate review; front-page card | owner (Q4) |
| Star Fighter / Broke Astro Miner | none named (repo `starfighter`, active today) | online play, recorded sound | AAA gate review | owner (Q4) |
| Doom, Doom Mods, Quake, 2048, Tyrian, Jazz Jackrabbit, One Must Fall | none (ports) | run in the arcade; Doom has online HOST/JOIN | the gate applies to the wrapper: loading, controls on touch, BACK, sound settings | owner (Q4) |
| School room | lobby lane (shares the hall's code) | works; profile chip added | - | - |

## Other agents in the "Resume Games Multiplayer couch lobby" group that are not a game
- **AAA review and polish of all games**: reviewer. Rule: it files bugs to owners and only edits a game with no owner, one at a time.
- **Coins session** ("make the coins more ..."): Boss Ripper's coins; folds into Boss Ripper's lane.
- **TNT Games Discord + LinkedIn/Facebook posts**: posting; posts wait for RJ's OK on the exact text.
- **"Was surfing tiles caves master"**: Tami work, not a game here; it is in this group by mistake.
- Not games and not run from here: the Ratchet / GGA Kaggle lanes, Tami work, and SniperShot (see below).

## Front page (the page outside the games)
All 91 links work (12-16 check; WHITEPAPER.html is built from WHITEPAPER.md by Pages). Missing: a card for Bakudan Bash, Résumé
Galaga and Minebot (they are only reachable through the arcade). Owner: lobby lane, after Q1.
