# Test entry URLs (for graders and tests; nothing is saved: best score and prize vault are untouched)

Base: the game's page, e.g. `.../swarmbreak/`

| What | URL query |
|---|---|
| Room N of the season, straight in (no menu click) | `?room=2` (N is 1-based; also `?mode=arena` or `?mode=rush`) |
| Room 2 and its audience vote right away | `?mode=arena&room=2&votes=1&clear=1` (Wave 2 is cleared at once and the 8 s vote opens; walk to the green door to see the winner's twist in Wave 3). In the season, votes only open after room 1 (`?room=1&votes=1&clear=1`) because room 3 is a prize room, room 5 a boss and room 6 a bonus room: a vote never opens next to those. |
| The first heavy enemy (brutes) | `?room=4` (Prime Time: 3 brutes, sprinters, drones) |
| The Champion boss | `?room=5` (Sweeps Week) or `?mode=rush&room=1` |
| The Tank boss | `?mode=rush&room=3` or `?room=10` (Series Finale) |
| A prize room | `?room=3` |
| Quick 2-room match that ends by itself (~30 s) | `?short=1` |

`votes=1` is ignored online. `seed=N` makes the vote's cards repeatable.
