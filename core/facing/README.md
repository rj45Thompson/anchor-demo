# core/facing: a fighter can never be stuck backwards

Need: a left/right fighter whose rules direction and drawn direction can never disagree for good.

- `face.js`: `face(f, dir, why)` is the ONLY writer of `f.face` (-1 or +1, `f.faceWhy` says who). `measuredYaw(points)` reads the drawn direction from the hip and shoulder bones. `FacingGuard` says "fix" after 2 frames more than 90 degrees off while free.
- `draw.js`: `drawFacing(root, state, targetYaw, nowSeconds)` is the ONLY place that turns the root: it sets the whole rotation (`rotation.set(0, yaw, 0)`, never adds), with ONE smoothing (95% in 0.12 s on the wall clock). `snapFacing` sets it right at once.
- `facing.test.mjs`: real Actor + bones: every get-up angle both sides two sizes (the old write is wrong at 71 of 144), the writer scan (fails if any brawler/ line assigns `.face`), the smoothing, the guard, 200 seeds of random play.
- Use in a game: import `face` for every direction write; call `drawFacing` once per drawn frame; after the pose is written, feed `FacingGuard.check(measuredYaw(bones), drawnYaw, free)` and on true call `snapFacing` and log.
- Why it exists: three.js reads a pure turn quaternion as Euler x=180, z=180 beyond 90 degrees; writing only `rotation.y` on top drew the body mirrored (Suds & Thunder, 12-28).
