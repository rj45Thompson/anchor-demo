# Browser checks for Bakudan Bash

`core.test.mjs` (one folder up) needs nothing: `node core.test.mjs`.

## No browser needed
`BOMBER_DIR=<another bomber folder>` runs any of these against that copy, for a before and after.

| script | what it proves |
|---|---|
| `node rules.mjs` | two directions held at once walk, a blocked bomb is not kicked, a chain never burns past a crate |
| `node flow.mjs` | stars and Lights out carry over the rounds, a solo round without rivals, BACK and a tapping controller on the champion screen, resuming drops no bomb |
| `node online-back.mjs`, `node online-typo.mjs` | BACK leaves the room; a wrong code does not end a later room |
| `node online-safety.mjs` | a stranger in the room cannot deal seats or send pictures, markup is stripped, honest pictures arrive unchanged |
| `node winrate.mjs 700 easy` | how often a person-like player beats the CPUs; compare before and after |

(`page.mjs` and `fakenet.mjs` are their stub page and stand-in network.)

## In system Chrome

1. Serve the site root: `python -m http.server 8765` from the repo root.
2. In any scratch folder: `npm i playwright-core`, copy the script you want into it.
3. Run it:

| script | what it proves |
|---|---|
| `node e2e.mjs http://localhost:8765/bomber/` | online: host, join by code, phone guest, late join, full room, leave, rejoin, host leaves (18 checks) |
| `node invite.mjs` | invite link copies, opens and joins with no typing |
| `node modes.mjs` | maps, co-op, team battle, standings, champion screen, rematch |
| `node couchpad.mjs` | two players on one keyboard; a mocked gamepad in play |
| `node online2.mjs <url>` | two real pages in one room without relays: wrong code, BACK, rejoin, stars, Lights out, host quits |
| `node startfit.mjs <url>` | setup screen at 390x844, 360x640, 844x390: Start on screen and hit by a tap, two taps to play, map and fighter names fit, the first game's one line |
| `node roomfit.mjs <url>` | the host's room on a phone, without relays: options fold, a changed option is what the match plays, Start on screen |
| `node padmenu.mjs` | a mocked gamepad through the menus and pause |
| `node shortfit.mjs` | on a phone held sideways (844x390): every button on the title, champion and guest screens is on screen |
| `node pausefit.mjs after` | same, for the pause menu |

The online ones use public relays and can fail once on relay timing; a real failure fails twice.
