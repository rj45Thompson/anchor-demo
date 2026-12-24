# Library trials (2026-12-24). Official npm tarballs, `npm pack --ignore-scripts`, all MIT (LICENSE read first). Nothing is in the repo. Node on this PC, so times are noisy; "x4" = multiply by 4 for the 4x-slow phone.

## three-mesh-bvh 0.10.1: TAKE (details in ../MISSING.md section 1, file bvh-dontmove-trial.mjs)
Capsule collide-and-slide on a Don't Move corridor: 16 frames in a wall without, 0 with. Spring-arm camera + sphere push-out: 367 bad frames without, 0 with (my first version without the push-out made it worse: 1393). Capsule query 24 us, ray 8 us (x4: 96 and 31).

## cannon-es 0.20.0: TAKE for scenes with piles and props, NOT for every fighter (file cannon-es-ragdoll-crates-trial.mjs)
Test: 20 crates in a pyramid + an 11-part box ragdoll with joints thrown at it, 5 s at 60 fps, floor.
- It works and is stable: no NaN, the pile stands (top crate at 1.75 m), the ragdoll comes to rest (0.04-0.13 m/s at 5 s), joint gaps under 1 cm, and two identical runs give identical positions (deterministic).
- Cost while things move: about 1.0-2.4 ms per frame here (ragdoll + pile), x4 = 4-9 ms. Spikes up to 11 ms (p99) at one step per frame, 3-5 ms with two substeps. The 20 crates alone are cheap once asleep: 26 us per step. First second after the throw is the expensive part (contacts); one 57 ms hit on the very first step is JIT warm-up.
- Ours, floor only (no crates, no other bodies): brawler/ragdoll.js 15 particles 0.13 ms (0.56 when the PC was busy), sleeps after 0.6 s so costs 0 after; anim/ Actor knockout (full skeleton + ragdoll) 0.28-0.33 ms. About 5-10 times cheaper, but they cannot touch crates, props or each other's bodies.
- Verdict: keep our two for fighters' knockdowns; use cannon-es when a body must land on, push or pile with real props (crates, barrels, bodies on bodies), few bodies at a time, allowSleep on, 2 substeps. Budget on a phone: one ragdoll + 20 crates is already 4-9 ms while moving; limit to about one ragdoll and a handful of crates.

## yuka 0.7.8: TAKE for steering pieces, NOT for "surround the hero" (file yuka-eight-foes-trial.mjs)
Test: 8 foes start bunched on one side, hero wanders at up to 2.8 m/s for 20 s. Measures: gap unevenness round the hero (0 = even), overlapping pairs, mean distance (target 1.6 m).
- plain seek (the first thing anyone writes): unevenness 2.65, 28 overlapping pairs (all stacked on one spot).
- hand-made slots (foe k aims at angle 2 pi k / 8 round the hero): unevenness 0.05, 0 overlaps, distance 1.6. 4 us a frame. Best and simplest.
- yuka seek alone: no better than plain seek (28 overlaps), and lags the hero by 1-3 m because yuka has real inertia (force-limited turning). yuka seek + separation: 0 to 1 overlaps but still uneven (2.2): separation spreads them, it does not make a ring. yuka seek + separation with fixed slots: unevenness 0.8, 0 overlaps, smooth inertial motion. About 10-20 us a frame for 8 foes (x4: 40-80 us), fine.
- Verdict: for surrounding use slots (ours); take yuka for what it does and we do not have: steering with inertia (smooth turning), separation, obstacle avoidance, path following, wander, and its state machine and goal system. The trial did not test those other pieces (obstacle avoidance, nav, FSM): they stay "untried".
