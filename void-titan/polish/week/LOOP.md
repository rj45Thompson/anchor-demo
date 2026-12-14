# The week loop (RJ 12-14: "keep it burning all week with a well designed loop")

One tick = one item, from a clean tree. Every tick:
1. `git fetch`; merge origin/main (another loop also pushes there). `python driver.py next`.
2. No check yet? Write one in `checks/` that measures the complaint (a number or a fact, not "looks fine"). `python driver.py red ID` must fail.
3. Fix it, smallest change that solves it. Look at a screenshot at 844x390 and 1280x640: judge it as a stranger who dislikes AI games would.
4. `python driver.py green ID`. If view.js, sim.js, index.html or a model changed, also run `py -3 ../check.py run` (and `git checkout -- ../shots`).
5. Commit (no AI wording in commit messages). Append one line to LOG.md: item, what changed, the check.
6. Every fifth tick instead: a fresh reviewer (subagent with no knowledge of who built it) plays the game and lists what looks sloppy; add each as an item. Update AI_INVENTORY.md.

Never, without RJ saying so in chat: push, publish or deploy; post anything anywhere; spend Meshy credits; download files; touch keys or settings.
Blocked on RJ (art direction, money, taste)? `driver.py block ID "why"` and take the next.
Stop the loop and say so after three ticks in a row that finish nothing, or when 15 finished items wait unpublished.
Once a day: tell RJ in a few lines what was done, what waits for him, with one screenshot, and ask to publish.
