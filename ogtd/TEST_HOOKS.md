# OGTD test hooks

For scripted touch (grader, Playwright). Solo page only: `window.__ogtd` (the co-op screen is driven by seats, keys and pads, not by taps on the board; `window.__coop` has `press(seat, button)` and `advance(secs)`).

## `__ogtd.tapTargets()`

Returns where to tap, in CSS px, from the live layout. Every rectangle is `{x, y, w, h}`: **x, y is the centre**, w and h the size. Tap at x, y.

| name | what |
|---|---|
| `cells[]` | each free grass square: `{cx, cy, x, y, w, h, hit}`. `hit` is true when nothing covers the centre, so a tap there reaches the board. Only squares you can build on are listed. |
| `good[]` | the free squares worth building on, best road cover first, never two next to each other, none under the bars (`{cx, cy, x, y, w, h, hit, score}`). **Build from here.** `cells[0]` is a corner of the field: a script that always takes the first cell puts every tower in one corner. |
| `towers[]` | each placed tower: `{id, type, x, y, w, h}` (x, y is the body, where a tap selects it) |
| `sheet.open`, `sheet.kind` | `'cell'` (build sheet) or `'tower'` (tower sheet) |
| `sheet.cards[]` | build sheet tower cards `{id, x, y, w, h, disabled, visible, text}`. One tap previews, a second tap on the same card buys. |
| `sheet.build` | the Build button (same buy as the second card tap) |
| `sheet.close` | the close button (both sheets) |
| `sheet.upgrades[]` | tower sheet UPGRADE cards `{id, ...}`. One tap buys. Skip `disabled` ones. |
| `sheet.sell`, `sheet.target`, `sheet.aim`, `sheet.cancel` | the other tower sheet buttons, when present (`aim` is "Hold a spot" / "Choose who to help") |

Also `hud` (`speed` = the fast-forward button, `call` = Send, `perk` = the "Choose an upgrade" button, `elements`, `menu`), `modal` (`null`, or `{kind, cards[], buttons[]}`; on the choice of upgrade `kind` is `'perk'` and `cards[]` are the two upgrades, one tap takes one), `w`, `h` (the window) and `phase`. `__ogtd.sounds` lists the sounds that really started (`[name, ms]`). Call it again after every tap: the sheet is rebuilt on the next frame (wait about 300 ms).

## Example: buy a tower, then upgrade it (only taps at hook coordinates)

```js
const tap = (p) => page.touchscreen.tap(p.x, p.y);
let t = await page.evaluate(() => __ogtd.tapTargets());
await tap(t.good[0]);                                                       // the best free square (NOT cells[0], that is a corner of the field); the next tower: t.good[1] ...
await page.waitForTimeout(400);
t = await page.evaluate(() => __ogtd.tapTargets());
await tap(t.sheet.cards.find((c) => !c.disabled));                           // preview a tower
await page.waitForTimeout(300);
t = await page.evaluate(() => __ogtd.tapTargets());
await tap(t.sheet.build);                                                    // buy it
await page.waitForTimeout(600);
t = await page.evaluate(() => __ogtd.tapTargets());
await tap(t.towers[0]);                                                      // select the tower
await page.waitForTimeout(500);
t = await page.evaluate(() => __ogtd.tapTargets());
await tap(t.sheet.upgrades.find((u) => !u.disabled));                        // upgrade
```

Tested by `ogtd/tests/tap_hook.py` at 390x844 and 915x412.
