# The Master-Child loop

The loop every game agent runs, and how the producer (the master) watches them. Set by RJ, 2026-12-16: "I want all the models from Meshy. I don't want any models that aren't good quality. This is a complete AAA. We don't do any small toy games. And make that a rule, and make sure you use the proper loop for all the sessions."

## The two rules above everything

1. **AAA or it doesn't ship.** No toy games, no placeholder art presented as finished, no AI-preset UI.
2. **Every 3D model comes from Meshy.** Characters, monsters, vehicles, weapons, props. A shape built in code is scaffolding only: it gets a list row "replace with Meshy" and is replaced. If a game needs voxels that break apart, voxelise the Meshy model. No credits left? Ask the master and take another row. Never fill the gap with a cheap model.

## Child: one turn of the loop (from the polish loop, with parts of the others)

1. **Re-read** the top of your procedure file and your list. That is where RJ's newest words and the master's orders arrive. Do it between every row, even when running nonstop.
2. **Guard.** 95% weekly usage or a fresh lock that isn't yours: stop.
3. **Pick one row.** Order: RJ's own words, then anything broken, then anything that looks cheap, then new content.
4. **Write "done when"** before building: one sentence a player could check. If it is RJ's ask, quote him. (From the heavy loop: the requirement comes first.)
5. **Look before.** Play the live game and take the frame. (From autobot: measure before and after.)
6. **Build** the smallest complete version of the row.
7. **Prove it.** Run the game's tests, play it on PC and on a phone size, read the after frame next to the before frame. A check that could not have failed proves nothing. (From the light loop.)
8. **AAA gate.** Would this frame pass in a trailer? Meshy models, image UI, readable, no placeholder. If not, it is not done.
9. **Ship** live and confirm the live file is the new one. Say plainly what you did not test.
10. **Close the hole.** If the row was a bug, add the check that would have caught it. (From the ultimate loop: a gap closes only with a new check.)
11. **Feed the list.** Add what you noticed while playing. (From the polish loop.) Then go to 1.

## Master: what the producer does every 15 minutes

1. **Cheap checks first**, no model work: usage, commits per game, which agents are working, idle or stuck. (From the ultimate loop.)
2. **Route.** New words from RJ go, verbatim, to the top of the right child's procedure file, plus a message.
3. **Unstick.** Quiet for an hour: one nudge. Needs RJ: tell him exactly what to tap or type.
4. **Play one child's game** as a player and send back the 2 to 5 things that are wrong. The child never grades itself alone.
5. **Hold the shared things**: Meshy credits, the arcade hall, the plan (GAMES_PLAN.md).
6. **Report to RJ** in a few lines: what shipped, what is stuck, what needs him.

## Choosing a different loop

This loop is for shipping games. For other work see https://rj45thompson.github.io/anchor-demo/harness/loops/ (all the loops, and when to use which).

Putting two games or mechanics together? Run the Remix loop first: C:/Users/r_jay/.claude/games-polish/REMIX_LOOP.md (requirements, seams, and a separate designer agent that scores whether they gel).
