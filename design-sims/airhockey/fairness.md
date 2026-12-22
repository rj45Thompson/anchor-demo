# Air Hockey: skilled-bot fairness and frame time (12-21)

Headless core only (`node design-sims/airhockey/fairness.mjs 400`), seat 0 vs three skill-3 bots, 400 matches per row (seats rotate each match). The human-like seat sees the table late (lag), aims with noise and a speed limit, and is driven through `touchTarget` / `cameraTarget`; core.mjs is untouched.

```
skill-3 bot (reference)                                win  28.7%  lives left 0.39  points 2.07
skill-2 bot                                            win  13.5%  lives left 0.15  points 2.1
skill-1 bot                                            win   7.0%  lives left 0.09  points 2
phone finger, 90 ms lag, noise 1.5, 160 u/s            win   1.8%  lives left 0.02  points 0.84
phone finger, 150 ms lag, noise 3, 110 u/s (sloppy)    win   1.8%  lives left 0.02  points 0.75
camera hand + magnet, 150 ms lag, noise 3, 90 u/s      win   9.2%  lives left 0.13  points 1.45
camera hand, no magnet, same hand                      win   1.0%  lives left 0.01  points 0.86
```

Reading: even a skill-1 bot only wins 7% against three skill-3 bots (an equal seat is 25%), so the table is hard for any weaker seat. A phone finger (1.8%) is CRUSHED (< 8%): worse than a skill-1 bot. The camera hand with the magnet (9.2%) clears 8% but only just; the same hand without the magnet wins 1%.

Recommendations (core.mjs not changed): (1) in a match with humans, seat bots at skill 1-2 (the page already seats skill 1-2 bots, so human games are not 3 x skill-3); keep skill 3 for attract mode only. (2) If skill-3 bots must stay, give touch seats the assist paddle (`assist: true`, r x 1.25) and the camera-style magnet at a lower pull (0.6) so a finger reaches ~10%. (3) Re-run this script after any bot or magnet change.

## Frame time (tests/frametime.py, CDP CPU throttle 4x, 412x915 DPR 2)

| run | median ms | p95 ms |
|---|---|---|
| phone 412x915 dpr2 tier0 throttle4.0x | 17.5 | 34.6 |
| phone 412x915 dpr2 tier1 throttle4.0x | 34.9 | 52.9 |
| phone 412x915 dpr2 tier2 throttle4.0x | 34.8 | 52.0 |
| phone 412x915 dpr2 tier0 no throttle | 17.5 | 18.2 |
| phone 412x915 dpr2 tier1 no throttle | 17.5 | 18.1 |
| phone 412x915 dpr2 tier2 no throttle | 17.4 | 18.1 |
| pc 1280x720 tier1 no throttle | 17.5 | 18.1 |
| pc 1280x720 tier2 no throttle | 17.5 | 18.1 |
| phone AUTO from tier2 throttle4.0x (final tier) | 17.9 | 52.5 |
