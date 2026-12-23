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

## Waiting on RJ
RJ 12-16: "You decide the okay finish them all polished": the producer decides these now. Decided 12-16:
1. New arcade lobby: live (closed).
2. Tidewall: one loop (the scheduled tidewall-polish-loop); the two old sessions stay idle.
3. Every game's polish loop may ship live without asking, after its tests and a live-file check.
4. Games with no agent: covered by the all-games reviewer's loop (Drag Race, Minebot, Star Fighter / Astro Miner, classics, lobby / school / front page).
5. Meshy credits for Bakudan Bash: spent, models live (closed).
6. Résumé game (branch h-1942): yes to the Meshy sprite download, CC0 sounds and going live, AFTER it gets an original name ("1942" and "Galaga" are other games' titles). Its own session is back on it with a loop.
7. Boss Ripper's week queue: Boss Ripper's own files only, now that every game has its own loop.
8. (Worked around 12-16: the small-games session now runs Lobby + Drag Race, Minebot, Star Fighter and the classic games in turn.) The scheduled Minebot, Star Fighter and classic-game loops stop at a permission prompt 5 seconds into their first run (they start in the app's default mode). RJ: approve one run of each in the app, or set the tasks to Auto mode (Edit on the task's page).
Still RJ's own: playing on a real iPhone (Juke Box, the Résumé game).

## Polish loops (RJ 12-16: "make sure that all the agents are running at least one polish loop")
One loop per game, run by the agent already on it; written procedures in C:/Users/r_jay/.claude/games-polish/. Every 5th tick a loop improves itself.
Boss Ripper: scheduled aaa-game-loop. Tidewall: scheduled tidewall-polish-loop. Bakudan Bash and Juke Box Legend: their own sessions' timers (Juke Box confirmed 12-16: hourly at :17, two ticks shipped: Melt/Trippy skins, beat pulse; it also deploys the relay's guitar page, with RJ's OK).
Lobby + Drag Race, Minebot, Star Fighter / Astro Miner and the classic games: the small-games session (12-16), one game per hourly tick. The producer loop plays one live game per tick and sends findings to its agent. Résumé Squadron: LIVE 12-16 with the six Meshy planes (producer downloaded and cut the sheet on RJ's direct yes); its own session loops on it (sounds next). All loops: Sonnet, medium effort (RJ 12-16). Swarmbreak (new 12-16, notes kept privately): no loop yet.
The producer's half-hourly check wakes a quiet loop, or starts a session for one that cannot be woken.

## UI standard (RJ 12-16, every game)
"we're not using any AI presets because they're very visible ... that rounded corner button is quite an AI thing to do. So let's just use
images for all the buttons and make it look very polished in every minor detail." Image buttons and panels per game, no pill buttons,
gradient presets, emoji icons or blur panels. In every loop's procedure (C:/Users/r_jay/.claude/games-polish/UI_STANDARD.md).

Producer QA rotation (one live game per producer tick, findings sent to its agent): 12-16 Résumé Squadron (phone), Bakudan Bash (PC + phone), Juke Box Legend (PC + landscape phone), Boss Ripper (PC). Next: Tidewall.

Meshy (12-16): RJ OK'd a batch; Meshy's Agent page made 7 models in parallel in ~2 min for 228 credits (D-Day B-17 + 3 fighters; Tidewall serpent, kite, treasure), shrunk 50 MB -> 0.3-1.4 MB, handed to D-Day and Tidewall. Pool: 371 credits, shared: games ask the producer first.

School -> Mad Scientist Lab (RJ 12-16): an original mad-scientist host, every lesson in plain words for teens (why it's cool, a tiny first challenge, how it works, examples, go-deeper links), its own never-ending loop. Procedure: C:/Users/r_jay/.claude/games-polish/school-lab-loop.md. Run by the small-games session from 12-16, alternating with its rotation.

Arcade hall (producer, 12-16 d16a3e6): the hall had overflowed (Tidewall and Résumé Squadron stood past the floor, unreachable); now a third back place each side, 2048 in the corner by the door (RJ's ask), D-Day's cabinet. The hall is EXACTLY FULL (9 a side): the next new cabinet needs a bigger hall (the walk depth is tied to the Boss Ripper server's STREET.z1, so plan it with that lane).

## The board (12-16)
| Game | Owner lane | AAA gate now | DOING / next | Blocked on |
|---|---|---|---|---|
| Arcade lobby (the front door) | lobby lane (this session), `arcade/LOBBY.md` | LIVE 12-16: profile card with 20 Meshy avatars, phone LOW speed-ups (154 -> 60 draws), fixes; live check PC + phone, 0 errors | next: real-phone fps check, party card portraits, front-page cards for Bakudan Bash, Résumé Galaga, Minebot | - |
| Boss Ripper (Final Boss Hunter) | AAA game loop (scheduled, nonstop), `void-titan/polish/AAA_BACKLOG.md` | closest to AAA; 30+ visual faults queued | RJ 12-16 FIRST: (1) bring back Boss Ripper's own front menu, made better, working with the shared arcade lobby; (2) chain attacks / combos for every hero (genre mechanic, original moves); both in the loop's standing prompt. Earlier: minion-popping bug FIXED (4911d91); then: stray red blob on CPU Titan, ledge over own hero, own name tag unreadable, flaky sim test | - |
| Tidewall | Tidewall AAA polish loop (2 loops, see Q2) | art and modes in progress | cannon and walk modes; moss and boulders | RJ: one loop (Q2) |
| Résumé Galaga | Résumé Galaga session | being rebuilt to AAA (Meshy ship and power-up pod) | Meshy models in, box tanks removed | its session is waiting on RJ's answer (12-16 03:20) |
| Bakudan Bash | Bakudan Bash lane, `bomber/POLISH.md` | online + couch work; all 7 Meshy models live (loop 15); draw calls 522 -> 122 | explosion depth, phone layout, online waiting/reconnect states | - |
| Drag Race | small-games session (rotation) | shifting fix LIVE 12-16 (3295472, files match the site): quick shift by default, PERFECT judged in time (was a 100 ms window), GOOD grade, a kick + green flash on a perfect shift; played by hand on PC and phone | next: load-failure message (LOAD_FAILURE_NOTE.md) | - |
| Juke Box Legend | Juke Box Legend lane ("Tonight I want to play Guitar Hero with my wife", branch `h-jukebox`) | LIVE 12-16: couch split-screen, TV delay, setup wizard, menus by phone/gamepad (blue/yellow step on the phone guitar), phone guitar v1 with Meshy skin art (Stage/Fire/Chicken, relay), real chicken clucks (17 public-domain clips) | DOING: final skin CSS (lane), then the producer redeploys the relay; after: more layouts and moods (PAD_LAYOUT_IDEAS.md), melt/trippy skins | - |
| Program an AI to Mine an Asteroid (Minebot) | none | playable, home-made look | AAA gate review; front-page card | owner (Q4) |
| Star Fighter / Broke Astro Miner | Boss Ripper's week queue reviewing it (12-16: three fixes) | online play, recorded sound | AAA gate review | owner (Q4) |
| Doom, Doom Mods, Quake, Tyrian, Jazz Jackrabbit, One Must Fall (2048 is not polished; RJ 12-16: moving to a back corner of the hall) | Boss Ripper's week queue (12-16: clear start screens on phones, plain no-signal message) | run in the arcade; Doom has online HOST/JOIN | the gate applies to the wrapper: loading, controls on touch, BACK, sound settings | owner (Q4) |
| D-Day (NEW 12-16) | the dday session (started 12-16, Sonnet medium; procedure games-polish/dday-build-loop.md) | LIVE slices 1-3 (100535a turrets + formation at dawn; 52ddd56 fighter waves, hits, kills; 7216f12 dials, time to target, barrel heat, crew calls); Meshy B-17 + 3 fighters handed over 12-16; a one-run gunner demo, PC only | slices: turret view + formation; fighter waves; gauges + crew calls; flak + bomb-run ending; Meshy models; sound | - |
| Suds & Thunder (NEW 12-16, original brawler-RPG in the River City Ransom genre) | the brawler session (started 12-16; procedure games-polish/brawler-build-loop.md) | LIVE slices 1-6 (167318c): moves and throwing, shops and food, four gang bosses, the whole town to the ending, 2-player couch, slice 7 (6cf7667) landmarks, impact stars, music; played on PC and phone; now polishing | slices: one street + one enemy; move set; coins, shops, stats; gangs + bosses; town; couch; art/sound | - |
| Saltwater Slam (NEW 12-16, original 2-on-2 beach volleyball) | the volley session (started 12-16; procedure games-polish/volley-build-loop.md) | LIVE slices 1-7 (6aa4072): 3D 2-on-2, super spikes, blocks, dives, team pick + 5-round Saltwater Cup, couch 2P (together or versus), original music; play test on PC, phone, upright | slices: court + bump; set/spike + shadow; 2-on-2 + scoring; super spike; teams + tournament; couch; art/sound | - |
| School room | lobby lane (shares the hall's code) | works; profile chip added | - | - |

## Other agents in the "Resume Games Multiplayer couch lobby" group that are not a game
- **AAA review and polish of all games**: reviewer. Rule: it files bugs to owners and only edits a game with no owner, one at a time.
- **Coins session** ("make the coins more ..."): Boss Ripper's coins; folds into Boss Ripper's lane.
- **TNT Games Discord + LinkedIn/Facebook posts**: posting; posts wait for RJ's OK on the exact text.
- **"Was surfing tiles caves master"**: private-project work, not a game here; it is in this group by mistake.
- Not games and not run from here: the Ratchet / GGA Kaggle lanes, private-project work, and SniperShot (see below).

## Front page (the page outside the games)
All 91 links work (12-16 check; WHITEPAPER.html is built from WHITEPAPER.md by Pages). Missing: a card for Bakudan Bash, Résumé
Galaga and Minebot (they are only reachable through the arcade). Owner: lobby lane, after Q1.
