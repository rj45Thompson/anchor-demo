# UC-JUMP: a jump that feels like other platformers (RJ 12-12: "just follow another game", "it's related to animation as well, find prior art")

Actor: a player jumping. Goal: a jump that reads right and animates right.
1. Player presses up: the hero leaves the ground at 12.2 and rises under gravity 30 in REAL time (it ran on the 0.48 world clock, so every jump was in slow motion next to the full-speed walk). Outcome: about 0.8 s in the air, apex 2.4-2.6 (low platforms reachable, the 2.6 tops still need the double jump).
2. Brief float at the top (|vy| < 1.5, gravity 14), then a heavy fall (gravity 48): the shape platformers use (quick up, short hang, faster down).
3. The jump clip is POSED by vertical speed instead of played on a clock (prior art: velocity-driven jump states in Unreal and Unity locomotion graphs): vy +12 = clip start, 0 = middle, -15 = end. Outcome: take-off, apex and fall always match the arc, the pose never freezes at the clip's end mid-air.
4. A knockback (fling) still moves on the world clock.
Tests: sim.pace.test.mjs (UC-JUMP); the CPU tests are now seeded (sim.moba seeds 106/109/116, sim.team fixed draws).
Lives in: sim.js JUMP_*, updHero `vd`; view.js animate() jump block.

## Siblings (RJ 12-12: "in that line of thinking fix every sibling")
The class: something drawn or moved on a clock other than the one the sim advances it on.
5. Swing, roll, shot, cast and flinch clips are posed by their action's progress (a.t / a.dur, hurt timer for the flinch), like the jump, so the strike frame lands when the sim does and the pose never ends early and freezes (the action clock is 0.8, the mixer real time).
6. A dash's travel runs on the action clock like a swing's lunge (it was left on the slowed world clock, then jumped to real time with the walk fix).
Checked and fine: run cycle (matched to ground speed), boss and minion bodies (posed from sim state), knockback (world clock on purpose).
