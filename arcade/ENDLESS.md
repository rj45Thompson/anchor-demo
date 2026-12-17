# Endless arcade (RJ 12-15) - light loop, one game per tick

Rules per tick
- Games in the style of 2005 onward. Legal redistributable build if one exists (with its licence, under games/<name>/), otherwise our own original clone. No copied assets, names or code from commercial games.
- Reuse what we have so it looks good: Boss Ripper heroes via `view.showcase.showcaseHero` (see swarmbreak/index.html), bosses in void-titan/bosses/, models and sounds in tidewall/assets/. No Meshy credits without RJ.
- Cabinet: entry in arcade/room.js + picture in arcade/cabinet.js + id in the order in arcade/arcade.test.mjs. New games start `prototype: true`; drop the flag only after a polish tick makes it genuinely good.
- Test in headless system Chrome (playwright-core). Run `node arcade/arcade.test.mjs` and `node arcade/tests/layout.mjs`. Commit only your files, `env -u GIT_EXEC_PATH git`, no AI trailers, pull --rebase, push HEAD:main. Never touch anchor-demo-polish while .aaa.lock is fresh. Never use the Discord app.
- Every third tick: polish an existing prototype from the log instead of adding a game.

Queue (take the top)
1. Polish Swarmbreak: ammo/pickups, hit numbers, boss health bar, hero picker
2. Burnout Paradise (2008) style arcade racer
3. Orcs Must Die (2011) style trap defence, Tidewall models
4. Left 4 Dead (2008) style third-person run to the safe room
5. Mirror's Edge (2008) style rooftop runner

Log
- 2026-12-16 Swarmbreak (Alien Swarm 2010 style), prototype. Reused: Boss Ripper hero + knight boss, Tidewall goblin, knight and sounds.
- 2026-12-16 Neon Undertow (Geometry Wars RE2 2008 style), prototype. Reused: Tidewall sounds; canvas, no models.
- The hall wings are nearly full (16 machines + Boss Ripper). Before adding more, give places.js a second row or retire the weakest prototype.

## RJ 12-16: NO new games from this loop. Only finish Swarmbreak (near-exact 3D Smash TV, 4 players, two thumbsticks, AAA models). The queue above is parked.

Swarmbreak polish (one per tick, top first)
- [x] Smash TV rebuild: studio, four doors, 8 rooms, 2 boss rooms, weapons, prizes, 4-player pads / keys / touch
- [x] Pit-fighter thugs, knight gunners, colossus brutes, mine orbs, flash VFX on guns and kills
- [x] Floor mines
- [x] Arrows over the door to take next, and a walk-through transition between rooms (camera slides to the next studio)
- [x] Players hold visible guns (models we already have) with muzzle flash
- [x] Final boss: huge torso on a tank (Meshy, swarmbreak/models/tank.glb)
- [x] Final boss parts break off (arms, then head)
- [x] Studio crowd in stands, hosts on the side, announcer voice lines (browser speech)
- [x] Prize tally screen between rooms, per player; continue countdown on game over
- [x] Phone pass: sticks, HUD size, frame rate at 844x390 landscape
- [x] Balance: crowds, boss health and boss volleys scale with how many are playing
- [x] Online co-op for up to 4 by invite link (swarmbreak/net.js, borrowed from brawler/)
- [x] Lobby party starts Smashed TV together (no link to send)
- [x] Cabinet picture in arcade/cabinet.js matches the new game
- [x] Drop `prototype`, last. Never touch arcade/places.js. Name and tank boss stay as RJ asked unless RJ says otherwise
- [x] Tripo models in: grunt, gunner, brute, orb, mine, four prizes, gun, audience (12-16)
- [x] RJ playtest 12-16: phone camera, easier boss with tells, quiet announcer, recorded sfx, baked vfx, 8 different show sets
- [x] RJ playtest 12-16: Tripo contestants, hosts, first boss, audience, pickups
- [x] B-game pass on phone screenshots
- [x] RJ playtest 12-17: Easy / Normal / Hard (Easy on phones), hit points, health drops, longer boss tells, retry at the room you died in
- [ ] Phone: the boss can be off-screen while the camera follows the player; keep both in frame
- [x] Play-test 12-17: phone pause button, back to the arcade, no score farming, first load 15 s -> 7 s
