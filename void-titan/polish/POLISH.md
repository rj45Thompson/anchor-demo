# Overnight polish loop for Stickman Boss Fight (UC-SBF9)

RJ 2026-12-09: *"build a loop that's sort of like the light loop that continually tries to improve it to AAA quality so I can run
it overnight and just keep slowly brainstorming new ideas and mostly polishing the game to get it ready for a demo"*.

## Use case UC-SBF9
Actor: RJ (before bed / in the morning); supporting actor: one scheduled loop tick at a time.
Goal: by morning, a `polish` branch with small verified improvements and a report RJ reads in minutes. Live site and `main` untouched.
1. Tick starts -> usage guard: weekly all-models >= 95 %, or the lock is held -> it stops and logs why.
2. Measure -> `py void-titan/polish/check.py run` writes polish/out/<stamp>/ (scorecard.json + a shot per boss).
3. Pick ONE item -> a red check first; else the top `open` backlog item; every 4th tick a brainstorm instead (3-5 new `idea` items, nothing built).
4. Change -> one small change in D:/code/anchor-demo-polish (branch `polish`), void-titan only.
5. Re-measure and LOOK -> check.py all PASS and every touched area's screenshot Read and compared with the one before; worse = revert.
6. Commit -> one commit on `polish`, backlog updated, a section appended to polish/NIGHT_<date>.md.
- 3a. A hero item follows polish/HERO_UPGRADE.md (Meshy credits are pre-approved by RJ).
- 5a. A change to sim.js or server/ is marked `needs_deploy: yes`; the loop never deploys, never pushes, never merges.
- 5b. Verification fails twice on one item -> status `blocked` with the reason and the rejected patch in polish/out/.

## The tick, exactly
0. `mcp__ccd_session_mgmt__get_usage`: if "Weekly · all models" percentUsed >= 95, or the usage can't be read, append one line to
   the night report and STOP. Read polish/.tick.lock: if it exists and is younger than 75 min, STOP (another tick is running).
   Otherwise write the lock (ISO time). Delete it at the end, whatever happens.
1. `cd D:/code/anchor-demo-polish`. Use `env -u GIT_EXEC_PATH git ...` in Git Bash (GIT_EXEC_PATH is wrong on this machine).
   If the tree is dirty (a crashed tick), save `git diff` to polish/out/abandoned-<stamp>.patch, then `git checkout -- void-titan`.
   If `main` has new commits, `git merge --no-edit main`; on a conflict, `git merge --abort`, log it, STOP.
2. Run check.py (before). Keep the scorecard path.
3. Pick (polish/state.json holds the tick counter; create it if missing).
4. Make the change. Rules, all from RJ:
   - No guessing, no fallbacks: an error is fixed, never swallowed into a default. No placeholder art presented as final.
   - No glow except while something is burning or a super fires. Keep the camera framing and controls as they are unless the item is about them.
   - Online play must keep working: sim.js changes stay compatible with server/worker.js; mark needs_deploy.
   - No sign that an AI helped: no Co-Authored-By or similar trailers, no AI wording in commits or code comments.
   - One browser at a time; never several agents; no Unity, nothing in the private project folder.
   - Write the use-case step the change serves in a comment next to new code (UC-SBF* / the backlog id).
5. Run check.py (after). Required: all PASS. Then Read the after screenshots of what you touched and the matching before ones,
   and for anything check.py can't see (an animation, a sound, a UI moment), capture your own evidence with a short Playwright script
   in polish/tools/ and Read it. If it is worse or you can't show it working: revert, save the patch, note why.
6. Commit: `<item id>: <what changed, in plain words>`. Update backlog.json (status done, commit hash). Append to
   polish/NIGHT_<YYYY-MM-DD>.md (the date the night started):
   `## HH:MM <item id> - <title>` / what changed / why / evidence (before and after image paths) / check.py result / needs_deploy.
   Brainstorm ticks append `## HH:MM ideas` with each idea's predicted value to a demo viewer, and its cost.
7. Delete the lock.

## Morning (RJ)
- Read `void-titan/polish/NIGHT_<date>.md` in D:/code/anchor-demo-polish.
- Play it: `py -m http.server 8793 --directory D:/code/anchor-demo-polish` then http://127.0.0.1:8793/void-titan/
- Keep it: in D:/code/anchor-demo, `git merge polish` and push; redeploy the server if any entry says needs_deploy.
- Stop the loop: turn off the scheduled task "Stickman polish loop" in the app's Scheduled tab.
