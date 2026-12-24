# Tidewall: known bugs, worst first (burn down from the top)

Found 12-23 from RJ's play ("it said bonus and i lost my castle then I filled another and it said pick a castle") and from reading
and running the model (`node tidewall/tests/state.test.mjs --table` prints every phase change of bot campaigns).

## Fixed in this round (each has a check in tests/state.test.mjs)
1. **A new island swapped the board under the player.** After the last round on an island the game went Score -> Claim in the same
   moment: walls, cannons and the home castle vanished, "choose your home castle" came up, nothing said why. Now: Score -> ISLAND
   (3 s, the won island stays exactly as it was, banner "ISLAND 1 SAVED" with "2 CASTLES +700") -> Claim ("ISLAND 2: PICK YOUR CASTLE",
   "your castles are left behind"). `Phase.Island`, event `IslandSaved`. Check: Score never goes straight to Claim; nothing on the
   board changes during Island; the next island starts with no castle claimed.
2. **Home open, another castle walled in: the flag stayed on the open one.** claimedCastle (used by home cannons, repair help, camera,
   the castle bot, bombs) kept naming a castle the player no longer held. Now `_rehome()` at scoring moves home to the nearest castle
   the player does hold and says "NEW HOME" (`HomeMoved`). Check: a built scenario (home ring opened, second castle ringed).
3. **A bonus had no reason.** Scoring now says what it paid for: "2 CASTLES +700" under CEASE FIRE.
4. **A lost round did not say what was lost.** Now "ROUND LOST" with "WALL OPEN: CASTLE LOST - P1 HAS NO CASTLE".
5. **Claim by timer was silent** (the game picks a castle for you when time runs out): banner "CASTLE CHOSEN FOR YOU - TIME RAN OUT".

6. **A missing sound stopped the game** (12-23: the new Island phase had no music entry -> RangeError -> fatal screen at the end of every island, live for ~3 hours). Fixed twice: Island has music; `musicFor` logs and falls back instead of throwing, and every sound call in the page loop is soft (`softly()`): a sound problem is logged once and the game goes on. Tests: every phase has music; `tests/pagerun.mjs` plays a real page through island 1 -> island 2.
7. **"Pick a castle" under REPAIR** (the hint strip stayed up 1.6 s into the next phase): hold removed; every drawn frame checks the strip belongs to the phase (`window.__hintBad`, 0 in the page run).
9. "P1 HAS NO CASTLE" for one person alone: now "YOU HAVE NO CASTLE". The bonus text is the big banner for 3 s ("4 CASTLES +1143"). The bonus island says "BONUS ISLAND SAVED" (it said "ISLAND 1 SAVED" twice). BUILD & REPAIR banner is 1 s. The loading screen counts up (% and seconds) and `window.__boot` records each step.

## Open
1. (in work, held back for review) A castle lost to a hole in the wall is not SHOWN as a hole: the break should be lit where the wall opened (part 2: the water leak
   view, the piece-hole display).
2. "Hard to see what piece is missing": part 2 of the order (leak water, hole counter, help by level, ghost fits/doesn't fit).
3. Camera framing on Island and Claim (a fixed look at the whole island would be calmer).
4. Load time is still ~9 s in a headless run: graphics+models 4.3 s, sounds 0.2 s, building the first island's GPU pipelines 4.5 s (renderer.settle). The counter shows it moving; the cut needs the pipelines built in the background.
5. Touch tests done 12-24: pause opens and stops the match, hide and return, rotate, a seat dropping and rejoining: no state change found. RESUME by touch: see the next run.
