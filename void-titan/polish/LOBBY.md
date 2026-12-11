# Lobby hub and matchmaking (branch `lobby`, 2026-12-10)

RJ asked for matchmaking with a social lobby where every player walks their own hero around a shared space, the way recent
fighting games do it. This build copies only that idea. The hub is our own: the **Rift Walk**, a stone ring hanging over
the Void with standing stones, rune inlays and the Rift Gate on its far side, which is where a found match leaves from.

## What a player does

> UC-HUB (2026-12-10, polish/UC_HUB.md): the lobby is now the home screen. One press on the title drops the hero into it at once
> (offline first, the server dialled after), and every menu is a station round the ring. ENTER LOBBY and LEAVE LOBBY are gone; Esc
> opens the hub's pause sheet. The steps below still describe the online part (parties, the queue, PLAY NOW).

1. On the title card, **ENTER LOBBY** (now the first button) opens the hero ring. They pick a hero and land in a lobby shard.
2. They walk their hero with WASD or the arrow keys, or by clicking or tapping the floor. Everyone in the shard walks live, with
   a name tag over their head. The camera follows from behind and above.
3. **E / WAVE** plays the hero's cast animation (stick heroes float up) and shows a hand on the tag for everyone.
4. **Party:** walk up to someone (within 3.5 m). Their tag then shows `F: INVITE`. Press **F**. They get a JOIN / NO box and
   press **Y** to join. The party panel lists the members, with a star on the leader, and the party has up to 5 players
   (one fight). Party members get a cyan ring under their hero and you get a gold one. **LEAVE PARTY** splits you off again.
5. **FIND MATCH (Q):** only the leader can start or cancel it. The queue packs waiting parties, oldest first, into groups of up
   to 5 and never splits a party. A full group goes at once. A part-filled group goes once its oldest party has waited 6 s,
   with whoever it has.
6. **PLAY NOW:** the party (or a solo player) goes to a fight at once and skips the queue.
7. A match sends everyone in the group to one new room (`M` + 4 letters). They join it exactly as a room code would (the
   normal boss select, shop and fight). Leaving that fight, whether from the pause menu, the end screen or boss select, puts
   them back in the lobby. **HERO** changes the hero in the lobby, and **LEAVE LOBBY** or Esc goes back to the title.

None of the old paths changed: solo, couch, quick play, create and join by code, and `?room=` links.

## Files

| file | what |
|---|---|
| `server/lobby.js` | the lobby rules as plain logic (no Cloudflare API): shard cap 16, walk bounds, invites by distance and their 20 s expiry, party cap 5, leader hand-over, the queue grouping, PLAY NOW, the state snapshot |
| `server/worker.js` | `/lobby/L1`..`/lobby/L8` go to a new `Lobby` Durable Object (one per shard). It carries messages in and out of `lobby.js`, ticks the queue 10 times a second and sends state when something changed (at least once a second) |
| `server/wrangler.toml` | the `LOBBIES` binding and migration `v2` (new class `Lobby`) |
| `net.js` | `enterLobby()` tries shards L1..L8 until one has a seat. `?server=ws://127.0.0.1:8787` points the page at a local `wrangler dev`, and only a localhost address is accepted |
| `lobby.js` | the hub scene (drawn through `view.showcase.setHook` like `select3d.js` and `shop3d.js`, at z = -170 inside the sky dome), the avatars, name tags, walking, the UI and keys |
| `view.js` | `showcaseHero(ch)` now also blends idle and run (`update(dt,t,run)`) and has `emote()`. `setHook` ends a boss intro's name card and captions, which had stayed over the lobby after a fight |
| `main.js`, `index.html` | the title button, the `#lobby` card (see-through, with panels at the edges), and the return to the lobby after a matched fight |

Messages: player to lobby `hello, pos, hero, name, emote, invite, accept, leaveParty, queue, unqueue, now`. Lobby to player
`lwelcome, full, state, emote, invite, note, match`. They are listed at the top of `server/lobby.js`.

## Tests

- `node void-titan/server/lobby.test.mjs` is also run by `node sim.test.mjs`. It covers the shard cap, walk clamping, name
  cleaning, invite distance, lapse and reuse, the party cap, leaving a party, leader hand-over, grouping (3+1+1 goes at once,
  two solos wait 6 s, 4+4+1 makes two groups without splitting a party), unqueue, a party change stopping the search,
  PLAY NOW, and the Durable Object's message path with fake sockets. It was checked against mutants: party size, invite
  distance, the queue wait and the shard cap, each broken on purpose, all made it fail.
- `py void-titan/polish/tools/menu_flow.py --online --lobby ws://127.0.0.1:8787` runs a local server and two pages. Both enter
  the lobby and see each other's heroes and tags. A walks with D and B sees it. A invites with F and B joins with Y. A
  click on the floor walks. A party member cannot search. A searches and cancels. A wave reaches the other page. B
  changes hero and A sees it. PLAY NOW puts both in one room and they fight. Leaving returns both to the lobby. Two solo
  FIND MATCH searches are put in one room. Leaving the lobby closes the link and the other page sees them go. Add
  `--lobby-only` to skip the solo and couch walk, and `--shots DIR` for pictures.

## Run it locally

```
cd void-titan/server && npx -y wrangler@4 dev --port 8787 --ip 127.0.0.1
# serve the repo root (any static server) and open, in two tabs:
#   http://127.0.0.1:<port>/void-titan/index.html?server=ws://127.0.0.1:8787
```

## Deploy (not done: RJ's call)

1. `cd void-titan/server && npx -y wrangler@4 deploy`. This adds the `Lobby` class through migration `v2`. The existing
   `Room` objects and their `v1` migration are untouched.
2. Publish the game pages as usual. Until the Worker is deployed, ENTER LOBBY on the live site shows "Could not enter the
   lobby: ..." on the title card, and every other path still works.
3. Shard count (8 x 16 players) and the queue wait (6 s) are constants at the top of `net.js` and `server/lobby.js`.

## Not done / limits

- Matchmaking is per shard. Two players in different shards never meet in the queue. With 16 per shard that is fine for
  now. A global queue would need one more Durable Object.
- Each client owns its position and the server only clamps it to the hub. That is enough for a social space, but nothing
  stops a modified client from teleporting inside the ring.
- On a phone you walk by tapping the floor. There is no on-screen stick in the lobby.
