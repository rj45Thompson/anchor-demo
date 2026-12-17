# Browser checks for Bakudan Bash

`core.test.mjs` (one folder up) needs nothing: `node core.test.mjs`. These drive the real game in system Chrome.

1. Serve the site root: `python -m http.server 8765` from the repo root.
2. In any scratch folder: `npm i playwright-core`, copy the script you want into it.
3. Run it:

| script | what it proves |
|---|---|
| `node e2e.mjs http://localhost:8765/bomber/` | online: host, join by code, phone guest, late join, full room, leave, rejoin, host leaves (18 checks) |
| `node invite.mjs` | invite link copies, opens and joins with no typing |
| `node modes.mjs` | maps, co-op, team battle, standings, champion screen, rematch |
| `node couchpad.mjs` | two players on one keyboard; a mocked gamepad in play |
| `node padmenu.mjs` | a mocked gamepad through the menus and pause |
| `node shortfit.mjs` | on a phone held sideways (844x390): every button on the title, champion and guest screens is on screen |
| `node pausefit.mjs after` | same, for the pause menu |

The online ones use public relays and can fail once on relay timing; a real failure fails twice.
