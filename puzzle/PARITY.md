# Genre parity (mechanics only: no ROMs, videos, sprites or names copied)

Sources are public pages read on 2026-12-21. Where no source gives a number the row is UNKNOWN, not guessed. StrategyWiki returned 403 and the PlayStation manual PDF could not be read, so frame-level data is still missing. A second search pass for frame timings, rise-speed tables, counter-gems-per-damage and the power-gem bonus found no numbers either, so those rows stay UNKNOWN and are tuned by feel; to close those rows a person with the original needs to time it.

## Rules table

| Game | Rule | Status | Source |
|---|---|---|---|
| Panel | Combo of 4/5/6 sends 1 block 3/4/5 wide x1 | MATCH | https://paneponattack.com/panel-de-pon-vs-mode-how-attacks-garbage-work/ |
| Panel | Chain x2/x3/x4 sends 6 wide x1/2/3 | MATCH: x2 by a played-out board, x3/x4/x5 by setting the board state directly (a block that fell from a clear is in the match at chain K-1); a fully played-out 3-chain ladder has not been built | https://paneponattack.com/panel-de-pon-vs-mode-how-attacks-garbage-work/ |
| Panel | Combo = more than 3 panels cleared at once | MATCH | https://pixelquest.gg/guides/panel-de-pon/ |
| Panel | Combos above 6 panels, chains above x4: garbage size | UNKNOWN (not in the sources; ours caps combo width at 6, chain height = chain-1) | https://paneponattack.com/panel-de-pon-vs-mode-how-attacks-garbage-work/ |
| Panel | Clearing next to garbage turns its bottom row into panels, rest shrinks | MATCH | https://paneponattack.com/panel-de-pon-vs-mode-how-attacks-garbage-work/ |
| Panel | Stack pauses briefly after a combo/chain | MATCH in kind (ours pauses while anything is clearing/falling); duration UNKNOWN | https://pixelquest.gg/guides/panel-de-pon/ |
| Panel | Swap horizontal only, panel may swap with empty space | MATCH | https://pixelquest.gg/guides/panel-de-pon/ |
| Panel | Stack reaching the top ends the game | MATCH | https://pixelquest.gg/guides/panel-de-pon/ |
| Panel | Raise button speeds the stack | MATCH | https://pixelquest.gg/guides/panel-de-pon/ |
| Panel | Swap/flash/pop/fall frame timings, rise speed table, stop-time numbers | UNKNOWN (no public number found; ours are our own: clear 36 ticks, hover 8) | https://pixelquest.gg/guides/panel-de-pon/ |
| Fight | Board 6 wide x 12 tall; pieces enter at the 4th column | MATCH (was DIFFERS: we spawned in column 3; fixed) | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Four gem colours | MATCH | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Counter gems start at 5, -1 per piece dropped, normal at 0 | MATCH | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Counter gem removed by a crash gem that clears a normal gem; counters touching that crash gem go too | MATCH (was DIFFERS: we removed counters touching any cleared gem; fixed) | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Power gem: 2x2 or bigger same colour merges; clearing one sends more | MATCH in kind; bonus amount UNKNOWN (ours: extra per gem past 3 in the rectangle) | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Crash gem clears all connected same colour; chains | MATCH | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Diamond every 25th piece clears the colour it lands on, about half damage | MATCH (was DIFFERS: no diamond; added) | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Incoming attacks are cancelled by your own clears, excess goes back (sousai) | MATCH | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Counter gems sent per damage; fall speed per level; gravity timing after clears | UNKNOWN (no number in readable sources) | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Fighter specials are cosmetic | MATCH (ours are cosmetic spells) | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |
| Fight | Lose when the pit fills to the spawn column | MATCH | https://en.wikipedia.org/wiki/Super_Puzzle_Fighter_II_Turbo |

## Side by side: reference rule vs our core, run by `node puzzle/parity.mjs`

| Game | Scenario | Reference | Our core | Pass |
|---|---|---|---|---|
| Panel | combo of 4 | 1 block 3x1 | 1 block 3x1 | yes |
| Panel | combo of 5 | 1 block 4x1 | 1 block 4x1 | yes |
| Panel | combo of 6 | 1 block 5x1 | 1 block 5x1 | yes |
| Panel | chain x2 | 1 block 6x1 | 1 block 6x1 | yes |
| Panel | chain x3 (state set directly) | 1 block 6x3 (our rule: a chain pays clearly more than single pops) | 1 block 6x3, chain 3 | yes |
| Panel | chain x4 (state set directly) | 1 block 6x6 (our rule: a chain pays clearly more than single pops) | 1 block 6x6, chain 4 | yes |
| Panel | chain x5 (state set directly) | 1 block 6x10 (our rule: a chain pays clearly more than single pops) | 1 block 6x10, chain 5 | yes |
| Panel | clear touching a 6x2 garbage | bottom row becomes panels, block shrinks to 6x1 | 6 panels, rest 6x1 | yes |
| Panel | garbage drop | falls in from the top of the field | top row garbage: true | yes |
| Panel | swap panel with empty space | allowed, horizontal only | swap ok=true, moved to col 1 | yes |
| Panel | stack reaches the top | game over | alive=false | yes |
| Fight | crash gem touching same colour | clears the whole connected colour group | cleared 4 of 4 | yes |
| Fight | 2x2 power gem then crash | merges into one power gem; clear sends bonus damage | merged=true, n=5, dmg=9 (plain count 5) | yes |
| Fight | crash gem chain reaction | falling gems set off a second crash (chain 2) | max chain 2 | yes |
| Fight | counter gem countdown | starts at 5, -1 per piece, normal gem at 0 | 5 > 4 > 3 > 2 > 1 > 0; kind now n | yes |
| Fight | diamond gem | clears the colour it lands on, half the counter gems | cleared 2, dmg 1 | yes |
| Fight | spawn position | 4th column of 6 | column 4 | yes |
