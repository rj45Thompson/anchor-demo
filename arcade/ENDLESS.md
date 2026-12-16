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
