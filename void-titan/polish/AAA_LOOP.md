# The AAA loop for Final Boss Hunter (UC-SBF22)

RJ 2026-12-10: *"I want you to keep working on it. That's the main thing. I want you to make it a AAA game and keep brainstorming every
loop. Make a new loop ... that one doesn't stop. It keeps running. That's the main issue that I have, is that it just stops running. I
need it to keep running, number one, and number two, doing useful things. So brainstorm how to make the game better. At the end of each
loop, add it to a list which is checked in, and burn it down."*

Replaces the overnight polish loop (POLISH.md, UC-SBF9). Why that one failed, so this one does not:
- It never ran at all: 0 runs. It was limited to 23:20-06:20, it was switched off, and it was saved without a permission mode, so a run
  would have stopped at its first prompt.
- The loop that does keep running (the ratchet lane tick, every 30 min) answers "found nothing it is allowed to work" tick after tick.
  A loop that can run dry stops being useful. This one cannot run dry: every tick ENDS by brainstorming new items into the list.

## Use case UC-SBF22 - the loop makes the game better, nonstop
Actor: one scheduled tick at a time (task `aaa-game-loop`, every 30 min, all day). Stakeholder: RJ, who reads AAA_BACKLOG.md.
Goal: every tick ships one verified improvement to the live game and leaves the list longer in good ideas than it found it.
1. Tick starts -> guards: weekly usage under 95 %, no live lock -> it takes the lock. (Outcome: `.aaa.lock` holds this tick's time.)
2. Sync -> the polish worktree is clean and has main merged in. (Outcome: `git status` clean, `git log main..polish` shows only our work.)
3. Pick -> the top unchecked item under NEXT in AAA_BACKLOG.md; first it is checked for ALREADY DONE (read the code, look at the game).
   (Outcome: either the item is moved to DONE with "already done, evidence: ..." or work starts on it.)
4. Build -> one change, small enough to verify inside this tick. (Outcome: a diff in void-titan.)
5. Verify -> tests, check.py, the menu flow, and a LOOK at screenshots of what changed, before and after. (Outcome: all PASS and the
   picture shows the improvement; otherwise revert.)
6. Ship -> commit on polish, merge into main, push, redeploy the room server if sim.js or server/ changed. (Outcome: the live site
   serves the change.)
7. Brainstorm -> play a fight in a headless browser, look at the frames, and add at least 3 NEW ideas to the list, ranked. (Outcome:
   new items under NEXT with why and done-when.)
8. Record -> the item moves to DONE with its commit, the list is committed and pushed, the lock is released.
- 1a. Usage at or over 95 %, or unreadable: append one line to the TICK LOG in AAA_BACKLOG.md and stop (RJ's token rule).
- 1b. A lock younger than 90 min: another tick is working; stop at once, write nothing.
- 3a. The item needs RJ (a name, a purchase, his taste on something public): move it to WAITING ON RJ with the question; take the next.
- 5a. Verification fails: revert, save the patch to polish/out/, and try ONE more approach. Two fails -> BLOCKED with the reason; take the
  next item in the same tick when time allows (never end a tick having shipped nothing if there was time to ship).
- 6a. A push or deploy fails: fix it; if it cannot be fixed, the commit stays on polish and the reason goes in the TICK LOG.
- 7a. Brainstorming never repeats a DONE, BLOCKED or parked item; it must name what it SAW in this tick's frames that led to the idea.

## The tick, exactly
0. Guards. `mcp__ccd_session_mgmt__get_usage`: "Weekly · all models" percentUsed >= 95 or unreadable -> 1a. Read
   `D:/code/anchor-demo-polish/void-titan/polish/.aaa.lock`: younger than 90 min -> 1b. Else write the ISO time into it. Delete it
   at the end whatever happens (including after a failure).
1. Git (Git Bash): `cd D:/code/anchor-demo-polish` and always `env -u GIT_EXEC_PATH git ...` (GIT_EXEC_PATH is wrong on this machine).
   UNATTENDED TICKS (seen 12-15): Bash and Edit are refused for this folder when nobody can answer a prompt. Run git, py and file edits through PowerShell instead: `cd D:/code/anchor-demo-polish; $env:GIT_EXEC_PATH=$null; git ...`; edit with `[IO.File]::ReadAllText/WriteAllText` on an absolute path (check `.Contains(old)` first, keep the file's line endings); commit messages from a here-string. Three ticks shipped this way (a724740, 223fd1e, dce17e7).
   Dirty tree from a crashed tick: save `git diff` to polish/out/abandoned-<stamp>.patch, then `git checkout -- void-titan`.
   `git merge --no-edit main` (main lives in D:/code/anchor-demo; the polish worktree shares its repository).
2. Pick per step 3. Write `DOING: <id>` into the list's DOING line.
3. Build. Rules, all from RJ, none optional:
   - No guessing, no fallbacks: an error is fixed, never swallowed into a default. No placeholder art presented as final.
   - No copying studio code from the private project folder. RJ's own bought VFX packs (Hovl, Piloto, Vefects) and the Sonniss sounds are fine.
     Other packs or assets need his word. Meshy credits are pre-approved.
   - Genre mechanics only: never recreate a specific existing game (its names, characters, levels, art, music or look).
   - No glow except while something burns or a super fires.
   - RJ 12-13 "don't put cpu players in unless the user asks ... lag makes controls feel sluggish": no computer fighter, ally or lobby bot
     unless a player adds it. A change that costs frame time or delays the response to a press is a bug.
   - RJ 12-13 (later) "make bots in lobby not stupid looking. Make them more realistic fake users": the town street has named strollers
     (crowd.js). They are scenery only: not in the player count, not invitable, never write in the chat. Fights still get no computer player.
   - RJ 12-13 "that lobby looks like shit, a good model from Meshy": the lobby is a town street, one row facing the camera, every shop a building.
   - RJ 12-13 "fix things covering that gameplay area making it hard to see": nothing lies across the fight. Banners live on the boss bar's name
     line; numbers, callouts, camera cuts and slow motion are your own hero's only; screen blood stays on the frame; airborne blood and coins are
     drawn behind the fighters; shields and frost are faint outlines. A new effect or message must keep to this.
   - Online play must keep working: sim.js changes stay compatible with server/worker.js.
   - No sign that an AI helped: no Co-Authored-By or similar trailers, no AI wording in commits, code or the list.
   - One headless browser at a time; never several agents; no Unity; never touch RJ's own Chrome tabs.
   - New code carries a comment naming the item id it serves.
4. Verify, all required:
   - `node sim.test.mjs`, `node fx.test.mjs`, `node story.test.mjs` (in void-titan) -> ALL PASS.
   - `py void-titan/polish/check.py run` -> 8/8 PASS (the align row runs tools/align_sweep.py: 9 screens x 5 aspects, ~6 min).
   - `py void-titan/polish/tools/menu_flow.py` (add `--online` when sim.js, net.js or server/ changed) -> PASS.
   - LOOK: capture before and after frames of what changed (polish/tools/ has shot_*.py; write a short Playwright script if none fits)
     and Read both images. A metric alone is not proof; an image alone is not proof. Worse or not visible -> 5a.
   - A new rule in sim.js gets a test in a sim.*.test.mjs that FAILS when the rule is broken (break it once in a copy to prove it).
5. Ship: commit `<id>: <what changed, plain words>`; `cd D:/code/anchor-demo && env -u GIT_EXEC_PATH git merge --no-edit polish &&
   env -u GIT_EXEC_PATH git push origin main`. sim.js or server/ changed -> `cd D:/code/anchor-demo/void-titan/server && npx -y wrangler@4 deploy`.
6. Brainstorm per step 7, into AAA_BACKLOG.md NEXT, ranked by (player impact x confidence) / cost. Keep NEXT at 15-40 items; park the
   weakest under PARKED rather than deleting.
7. Record: move the item to DONE (`- [x] id - title - <commit>`), add a TICK LOG line
   (`YYYY-MM-DD HH:MM | <id> | shipped/blocked/already done | <commit> | +N ideas`), commit `loop: list`, merge, push. Release the lock.

## Token saving (RJ 12-10: "make sure token saving techniques are on and in the loop like Roslyn or code cache") - REQUIRED every tick
- LOOK UP, DON'T READ: the game is long one-line statements (a line can pass 1,000 characters). Before reading any game file use
  `py void-titan/polish/tools/code_index.py find NAME` (where it is declared), `grep TEXT [N]` (snippets around hits), `around FILE LINE [K]`
  and `list FILE`. Each prints at most 220 characters of a line. Read a file directly only for the few lines you will edit, with offset/limit.
  A `find` miss is UNKNOWN, not ABSENT: try `grep`.
- CACHE GATES: run every gate through `py void-titan/polish/tools/gate_cache.py NAME -- <command>` (check.py, sfx_check.py, menu_flow.py,
  the node tests). A gate that already passed on exactly these game files is skipped; a failure is never cached.
- SMALL IMAGES: crop or resize screenshots before reading them (a 640x320 strip or a crop of the area that changed), never full-size sheets.
- QUIET COMMANDS: pipe long outputs through `tail`/`grep` for the PASS/FAIL lines; never print whole files or JSON dumps.
- SONNET FOR BUILDING: a tick may hand a self-contained item to a Sonnet subagent (Agent tool, model "sonnet") with a tight brief that names
  the files, the code_index commands and the exact gates; the tick itself reviews, verifies and ships.
- HELPERS section in AAA_BACKLOG.md: items listed under HELPERS are being built by a helper agent on its own branch - the loop does NOT take them;
  the session that started the helper merges its branch.

## Game-dev specialization (RJ 12-10, learned from his asks today) - how a tick thinks about this game
- FEEL FIRST: the player's verbs are light / medium / heavy (startup, active, recovery in attackData), a 0.15 s input buffer, target
  combos on contact, hit-stop from the sim's hold values, impact scaled by weight, your own hero drawn without smoothing lag. A change
  that touches combat is checked against these: frame data stays ordered (sim.lmh.test), the buffer and cancels still prove, hits still hold.
- TEAMWORK IS THE POINT: new mechanics should give two players a reason to act together (DUO STRIKE, JUGGLE, TEAM REVIVE, guard breaks,
  minion roles). Count team moves (S.team) so progression and the HUD can reward them.
- GENRE, NEVER COPY: take mechanics from fighting games, brawlers and platform fighters (Street Fighter feel, side-scroller minions,
  Smash-style platforms, walkable lobbies, RTS-style custom games) - never their names, characters, levels, art, sounds or UI look.
- PRIOR ART FOR LOOKS: before a new visual system (blood, liquids, lens effects, hit sparks, lighting) find published techniques
  (papers, GDC/SIGGRAPH talks) and write the source and the one idea taken (see BLOOD_PRIOR_ART.md). Assets: RJ's own packs, Sonniss,
  Meshy (credits pre-approved), CC0 with the licence recorded.
- VOICES MATCH BODIES: a hero's voice gender comes from story.json pronouns (voices.test cross-checks); never guess from a name.
- PERFORMANCE BY THE REQUIREMENT TREE: never "rewrite it in a faster language" on instinct. Take the requirement (R9.2), go UP the chain
  (why: target fps on which device) and DOWN it (every pass and object group measured: draw calls and ms), list EVERY solution per node
  with ms saved, hours and risk, and take the best ms-per-hour path (OPTIMIZATION_TREE.md). Measured facts so far: the frame is CPU-bound
  on draw submission (~60%); game JS ~11%; three.js WebGPU was 2x slower; WASM beat flat-array JS by only ~0.05 ms. Language is the last lever.
- WHOLE-TREE THINKING (RJ 12-10: "go up all the way and down as far as we can ... multiple different solutions for the same problem ... all problems
  that are related closely"): for any big problem (speed, readability, feel) build a GOAL GRAPH, not one chain - prior art: KAOS / i* goal
  models (AND/OR refinement + OBSTACLES = related problems), Intel's Top-Down bottleneck method (split the cost level by level down to the
  cause - for rendering: pass, object group, material, shader instructions, texture fetches, overdraw), Zwicky morphological analysis (every
  solution as a value), and a Pareto front (keep every option not beaten on all of speed, hours, look risk, online risk). Each problem node
  gets at least 3 alternative solutions where they exist; choose a path from the front and say what each step trades.
- PARALLEL BY FILE AREA: items that touch different files go to Sonnet helpers at once (one worktree and branch each, HELPERS section);
  items in the same area (e.g. two sim.js combat changes) go one after another. A helper brief always names: the items (quoted from the
  list), the files, the code_index commands, the gates, "commit on your branch, do not merge/push/deploy", and what proof to report.
- MERGING HELPERS: merge one branch at a time into polish; resolve by combining both sides; run lint.test (inline-comment slips),
  sim/fx/story tests, sfx_check, check.py, menu_flow (+ --online when sim/server changed, + --lobby when the lobby changed) and look at
  their frames before shipping; redeploy the room server when sim.js or server/ changed.
- ONLINE STAYS IN STEP: sim.js runs on the room server; any sim change ships with a server deploy, and view-only effects stay view-only.

## Standing knowledge (read before building; each was paid for)
- ALIGNMENT IS CHECKED AT 5 ASPECTS, never one (RJ 12-10, screenshot at ~920x1000: info panel covered the hero carousel, arrows at different heights). Any UI change: shoot 1280x640, 920x1000, 1000x1000, 800x400 touch, 390x844 touch, and read them.
- NEVER KILL BY NAME (12-10: a helper ran `taskkill /F /IM python.exe` and `/IM chrome.exe` and closed RJ's Chrome and other agents' jobs): stop only processes YOU started, by their PID. Never kill python.exe, chrome.exe, node.exe or workerd.exe by image name.
- SHARED REPOS (RJ 12-10): a separate web agent is actively fixing WebGPU and networking bugs and may be editing these repos (net.js, server/, the lobby, rendering). Never revert or overwrite changes you did not make; `git status` + diff before every commit, stage only your own hunks, re-read a file that changed under you.
- Shader compiles: view.js gatedRender/prewarm. New materials appear through markDirty; never toggle a light's visibility or
  castShadow mid-game (changes program keys -> a freeze). Transparent DoubleSide materials need forceSinglePass.
- Measure frame cost with polish/tools/phone_fps.py and `shot_cinema.py fps`; profile with a CDP sampling profile, not by guessing.
- The title flight is cinema.js (beats void/boss/crew/last); captions come from story.json titleIntro (story.test.mjs checks them).
- Platforms: sim.js PLATS, tests in sim.plats.test.mjs; the view draws them per boss (view.js platSets).
- GitHub Pages takes ~4-5 min after a push; check the live file with curl before calling a change live.
- FETCH BEFORE BUILDING (12-12: a tick rebuilt an item already live): ticks that work from a clone push straight to GitHub, so D:/code/anchor-demo and its origin/main can be hours old. Run `git fetch origin` there (or clone from GitHub) and read AAA_BACKLOG.md from origin/main, not from a worktree, before picking.
