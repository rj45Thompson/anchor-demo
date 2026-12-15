# Plan to finish everything (RJ, 2026-12-14)

Each stage starts when the one before it is merged and passing. Nothing goes live without RJ's yes.

## 1. Finish what is running
- One arcade lobby; Boss Ripper becomes a cabinet (h-arcade)
- More sounds (h-sounds), Drag Race car and gauges (h-drag), Duet Night voice and songs (h-duet)
- DOS games fit Android (h-fit), One Must Fall / Tyrian / SuperTux / Jazz (h-four), online Doom and space game (h-net)
- Space game menus (starfighter-remix)

## 2. Merge and publish
Order: h-fit, h-four, h-net, h-duet, h-drag, h-sounds, h-arcade (last, it is the widest). Quake (h-quake) only on RJ's yes.
Then: all tests, check.py, menu_flow with the lobby, screenshots to RJ, his yes, publish, check the live site.

## 3. Burn down the queue (queue.json, 24 open)
- Look and feel: hero-emoji, ui-frames, bloom, shop-cut, profile-back, casino-style, versus-ghost, arena-props, boss-intro, keeper-sign
- Lobby: stroller-pose, arcade-walk, town-lines, town-buildings, arcade-odds, hub-tour-stale (re-judge first: the new lobby may have removed some)
- Quality: pc-ultra
- Models per game (free CC0 only, phone and PC versions): arcade, breakout, shatterbelt, tidewall, drag, jukebox, duet

## 4. Docs and website (after the lobby change, so they describe what is there)
- README.md: what the site is, how to play, each game and its licence, how to run and test
- Site front page: games section points at the arcade lobby; new pictures
- void-titan/MODS.md and the old notes (BUGS.md, TASKS.md, WISHLIST.md): update or mark as old

## 5. Other game work
- Space game: online server deploy, more review rounds (its own loop)
- Tidewall: its own sessions

## Waiting on RJ
- Publish Quake? (licence terms) · Meshy credits for space game menus · post to the new game groups
- New Claude API key as a Secret on the two relays · approve the Discord welcome and rules
