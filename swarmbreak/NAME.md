# The game's name: where it lives

In `swarmbreak/index.html` the name is the single constant `TITLE` (right after `const $ = ...` at the top of the module script).
The cover heading, `document.title`, the big screen / jumbo texture ("SMASHED TV / live tonight"), the floor logo painted on the set, the console log prefix
(`LOG`, derived from `TITLE`) and `window.__swarm.TITLE` all read it. A rename is that one line plus the title art file(s) below.

## Places the name still appears (not driven by `TITLE`)
- `swarmbreak/index.html` line 3: static `<title>Smashed TV</title>` (the no-JavaScript fallback; JS overwrites it on load).
- `swarmbreak/net.js`: BroadcastChannel name `smashed-<code>` (local test net) and the Trystero appId `anchor-demo-smashed-tv`. Changing the appId splits old and new rooms; change it only with the rename.
- Arcade: `arcade/room.js` (cabinet `title: 'SMASHED TV'`, id `swarmbreak`), `arcade/lobby.js` (a code comment), `arcade/LOBBY.md` (history lines), cabinet marquee/label art generated from that title.
- Site: `index.html` (the tree-nav leaf `Smashed TV`, the card `data-node`, its `<h3>` and the "Play Smashed TV" link), `GAMES_FUNNEL.md`, `AAA_LIST.md`.
- Lobby greeter facts: `lobby-inbox/facts.js` (`"swarmbreak": "SMASHED TV"` and the facts text).
- Docs and tools: `THIRD_PARTY_AUDIO.md`, `TRIPO_LIST.md`, `tripo-queue.json`, `swarmbreak/tools/sfx_recipe.py` (header comment), `void-titan/polish/week/*` (check scripts and LOG), `brawler/POLISH.md` and `brawler/brawler.test.mjs` (mentions only).
- Tests: `swarmbreak/tests/*.py` and `void-titan/polish/week/checks/smashed_*.py` mention the name in comments and a few asserts.
- Images/thumbs: any arcade thumbnail or card image that has the logo painted in (check `arcade/` and the site card art when renaming).
- The floor/screen text in `index.html` is `TITLE`; the 3D big-screen frame model has no lettering.
- Keys in localStorage are prefixed `swarmbreak-` / `ratingswar-` (internal, keep them so saves survive a rename).
