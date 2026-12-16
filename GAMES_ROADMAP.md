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
1. (closed 12-16) The new arcade lobby is live (profile on entry, phone speed, fixes, merged with the week queue's lobby fixes).
2. Tidewall has TWO loops running on it at once ("Tidewall AAA polish loop" and "Tidewall polish loop (one item per run)"). Keep one?
3. Which lanes may push to the live site without asking each time? (Today: Boss Ripper's AAA loop and Bakudan Bash do; the rest ask.)
4. Lanes with no owner (Drag Race, Minebot, the classics, Star Fighter / Broke Astro Miner): start owners for them, or
   let the all-games review lane carry them one at a time?
5. (closed 12-16) Bakudan Bash Meshy models 2-7 are done and live, about 38 credits each; about 845 credits left.
6. The Résumé Galaga session is waiting on your answer (open it from the sidebar).
7. Boss Ripper's week queue keeps fixing other lanes' games (lobby, Juke Box, Drag Race, Résumé Breakout, Tidewall), still after being asked to stop at 07:27 UTC. Allow it to polish games whose lane is idle, or keep it to Boss Ripper only?

## Polish loops (RJ 12-16: "make sure that all the agents are running at least one polish loop")
One loop per game, run by the agent already on it; written procedures in C:/Users/r_jay/.claude/games-polish/. Every 5th tick a loop improves itself.
Boss Ripper: scheduled aaa-game-loop. Tidewall: scheduled tidewall-polish-loop. Bakudan Bash and Juke Box Legend: their own sessions' timers (Juke Box confirmed 12-16: hourly at :17, two ticks shipped: Melt/Trippy skins, beat pulse; it also deploys the relay's guitar page, with RJ's OK).
Drag Race, Minebot, Star Fighter / Astro Miner, the classic-game wrappers, the arcade lobby / school / front page and the Résumé games: the
all-games reviewer session's timer, one game per tick. The scheduled copies (*-polish-loop) are paused so no game has two writers.
The producer's half-hourly check wakes a quiet loop, or starts a session for one that cannot be woken.

## The board (12-16)
| Game | Owner lane | AAA gate now | DOING / next | Blocked on |
|---|---|---|---|---|
| Arcade lobby (the front door) | lobby lane (this session), `arcade/LOBBY.md` | LIVE 12-16: profile card with 20 Meshy avatars, phone LOW speed-ups (154 -> 60 draws), fixes; live check PC + phone, 0 errors | next: real-phone fps check, party card portraits, front-page cards for Bakudan Bash, Résumé Galaga, Minebot | - |
| Boss Ripper (Final Boss Hunter) | AAA game loop (scheduled, nonstop), `void-titan/polish/AAA_BACKLOG.md` | closest to AAA; 30+ visual faults queued | RJ 12-16 FIRST: (1) bring back Boss Ripper's own front menu, made better, working with the shared arcade lobby; (2) chain attacks / combos for every hero (genre mechanic, original moves); both in the loop's standing prompt. Earlier: minion-popping bug FIXED (4911d91); then: stray red blob on CPU Titan, ledge over own hero, own name tag unreadable, flaky sim test | - |
| Tidewall | Tidewall AAA polish loop (2 loops, see Q2) | art and modes in progress | cannon and walk modes; moss and boulders | RJ: one loop (Q2) |
| Résumé Galaga | Résumé Galaga session | being rebuilt to AAA (Meshy ship and power-up pod) | Meshy models in, box tanks removed | its session is waiting on RJ's answer (12-16 03:20) |
| Bakudan Bash | Bakudan Bash lane, `bomber/POLISH.md` | online + couch work; all 7 Meshy models live (loop 15); draw calls 522 -> 122 | explosion depth, phone layout, online waiting/reconnect states | - |
| Drag Race | producer / lobby lane (12-16, RJ: "the shifting is horrible... make it fun") | shifting fixed on `h-dragfun` 0cd2584: quick shift by default, PERFECT judged in time (was a 100 ms window), GOOD grade, a kick + green flash on a perfect shift; played by hand on PC and phone | next: load-failure message (LOAD_FAILURE_NOTE.md) | going live (push to main) |
| Juke Box Legend | Juke Box Legend lane ("Tonight I want to play Guitar Hero with my wife", branch `h-jukebox`) | LIVE 12-16: couch split-screen, TV delay, setup wizard, menus by phone/gamepad (blue/yellow step on the phone guitar), phone guitar v1 with Meshy skin art (Stage/Fire/Chicken, relay), real chicken clucks (17 public-domain clips) | DOING: final skin CSS (lane), then the producer redeploys the relay; after: more layouts and moods (PAD_LAYOUT_IDEAS.md), melt/trippy skins | - |
| Program an AI to Mine an Asteroid (Minebot) | none | playable, home-made look | AAA gate review; front-page card | owner (Q4) |
| Star Fighter / Broke Astro Miner | Boss Ripper's week queue reviewing it (12-16: three fixes) | online play, recorded sound | AAA gate review | owner (Q4) |
| Doom, Doom Mods, Quake, 2048, Tyrian, Jazz Jackrabbit, One Must Fall | Boss Ripper's week queue (12-16: clear start screens on phones, plain no-signal message) | run in the arcade; Doom has online HOST/JOIN | the gate applies to the wrapper: loading, controls on touch, BACK, sound settings | owner (Q4) |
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
