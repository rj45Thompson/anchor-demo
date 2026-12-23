# kit: small blocks that snap together (plain ES modules, no build)
A new game = rules.js (pure, runs in node) + view.draw + art. Learn it in 10 minutes. Core ~300 lines.
```js
import { createGame } from '../kit/index.js';          // page also loads ../audio/hidden.js first
createGame({ id, title, rules, controls:{read(seat,io)->input}, audio:{on(ev)}, view:{draw(g,state,ctx)}, help:'one line', art });
```
rules (match.js): `{ players:{min,max,def}, time, shortTime, init(cfg)->state, step(state,inputs,dt,rng), score(state)->[n], over(state), ai(state,seat,rng,dt)->input }`.
cfg = { seed, seats:['human'|'cpu'], players, short, rng }. Push `{type,...}` onto state.events for sound and juice. Fixed step 1/60, seeded rng: same seed = same match everywhere.
| module | does | notes |
|---|---|---|
| game.js | boot, menu (PLAYERS / CPU RIVALS), seats, count-in, loop, pause (Esc/P, hidden tab), results, PLAY AGAIN, test hooks | `window.__kit` = {phase, state, match, tick(n), pause, resume, start, menu} |
| match.js | newMatch / stepMatch / scoresOf / winnersOf, pure | browser and node run the same code |
| sim.js | `play(rules,{seed,seats,short})`, `playMany(rules,1000)` -> wins, ties, stuck, avg length | node only; 1000 short matches < 1 s |
| short.js | `?short=1 &seed= &players= &cpu= &attract=1` | short skips the menu and uses rules.shortTime |
| loop.js | fixed-step loop, paused when the tab is hidden, spiral guard | |
| countin.js, help.js | wrap gameui/countin.js, gameui/helpline.js (reused, not copied) | |
| ui.js, art/ | image-plate buttons (UI_STANDARD.md), panel, results | pass `art:{plate,hover,down,panel,font,ink}` for the game's own set |
Test: `node kit/kit.test.mjs`. Demo: kit/demo/index.html (serve the repo root, open /kit/demo/index.html?short=1).
Coming: phone pads via the PhonePad relay (first), link rooms, cpu.js import, sound, detail + context-loss recovery.
