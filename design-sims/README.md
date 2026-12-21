# design-sims
Headless balance sims for game DESIGNS (not shipped). Node 20+, no deps.
- puzzle-ctf/sim.mjs: Glyphfront (puzzle-power CTF) using the real puzzle/panel/core.js. `node sim.mjs --mode ctf2|ctf4|koth2|koth4|turf4 --n 1000 --json [--set k=v] [--fixed a,b,c,d] [--skill]`; sweep.sh for tuning; results/ = final 1000-match runs.
- arena-modes/sim.mjs: Crater Clash (rocket duels, hook, jailbreak). `--mode duel1|ffa4|team2|hook4|jail2`.
Docs: C:/Users/r_jay/.claude/games-polish/design/{puzzle-ctf,arena-modes}/
