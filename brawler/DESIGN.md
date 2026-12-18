# SUDS & THUNDER

An original side-scrolling brawler-RPG. One or two players, an open town, fists, kicks, trash cans, snacks that make you stronger.

## Story
Monsieur Starch, a dry-cleaning baron, stole the Golden Washboard off the wall of Nana Bea's laundromat and hired every gang in town to keep
her grandchildren away from his tower. Beat the three gang leaders, ride the lift up Starch Tower, bring the washboard home.

## Heroes
- **Suds** (player 1, id `mags` in code and saves): Wren's big sister and Nana Bea's granddaughter, runs the washers. Teal overalls, yellow rubber gloves, red bandana. Quick hands.
- **Thunder** (player 2, id `dez` in code and saves): boxer from the Iron Lung Gym who owes Nana Bea ten years of ironing. Orange hoodie, striped cap, big sneakers. Big feet.

## Town map
```
  PIGEON YARDS  <-->  SPIN STREET  <-->  FLOURSIDE MARKET  <-->  LEDGER ROW  <-->  STARCH TOWER
  (docks, Big Coo)    (home, Nana's)     (mall, Mother Crumb)    (offices, The Auditor)  (final boss)
```
Areas are walked between through their left and right ends. Starch Tower's door opens once all three leaders are beaten.
- **Spin Street**: home. Nana Bea's Suds (rest: full heal and save), the first loose pigeons.
- **Pigeon Yards**: containers, nets, crates and pipes.
- **Flourside Market**: the mall. Shops: Dumpling Dan's (food), Iron Lung Gym (tonics), Dog-Eared Books (moves).
- **Ledger Row**: glass offices, recycling bins, street clinic.
- **Starch Tower**: steam, pressed shirts, Monsieur Starch.

## Gangs
| Gang | Look | How they fight | Leader |
|---|---|---|---|
| The Pigeon Club | grey windbreakers, beak masks, orange feet | rush in pairs, peck and flee | **Big Coo**: huge, belly charge |
| The Night Bakers | floury aprons, tall hats | slow, hit hard, block a lot | **Mother Crumb**: rolling pin, long reach |
| The Karate Accountants | suits, ties, headbands | fast kicks, jump in | **The Auditor**: combos, counters |
| Starch's Pressers | white shirts, black vests | all of the above | **Monsieur Starch**: steam charge, two phases |

## Moves
- Always: 3-hit punch combo, kick, jump, jump kick, block, grab and throw, pick up / swing / throw objects, get up from a knockdown.
- Learned from books at Dog-Eared Books: **Spin Cycle** (turning lariat, hits both sides), **Static Cling** (dash punch), **Heavy Load** (ground slam).

## Objects
Crate (breaks on the second hit), trash can (long throw, knocks a line of people down), pipe (swung with the weapon stat), baguette (Flourside, fast swing).

## Stats
Punch, Kick, Weapon, Throw, Agility, Defence, Strength, Stamina, Willpower. All start at 10.
- Punch / Kick / Weapon / Throw scale that kind of damage.
- Agility: walk speed. Defence: damage taken. Strength: knockback and how far things fly.
- Stamina: maximum health. Willpower: how fast you get up.

## Shops
Coins are laundry quarters, dropped by beaten fighters. Food heals and raises a stat for good.
| Shop | Item | Price | Effect |
|---|---|---|---|
| Dumpling Dan's | pork bun | 6 | +25 health, +1 Punch |
| Dumpling Dan's | chili noodles | 12 | +40 health, +2 Kick, +1 Agility |
| Dumpling Dan's | family pot | 30 | full health, +3 Stamina, +2 Willpower |
| Iron Lung Gym | grip tonic | 16 | +3 Weapon, +1 Throw |
| Iron Lung Gym | brick shake | 22 | +3 Strength, +2 Defence |
| Iron Lung Gym | wind syrup | 18 | +3 Agility, +2 Throw |
| Dog-Eared Books | Spin Cycle | 40 | learn the move |
| Dog-Eared Books | Static Cling | 60 | learn the move |
| Dog-Eared Books | Heavy Load | 90 | learn the move |

## Save
One save slot in the browser, written at Nana Bea's and after each leader falls.

## Look and sound
Chunky toy-like 3D fighters built in code, cel-shaded with ink outlines, big heads and big fists, on a dusk street. Hit-stop and screen shake on every
solid hit. UI is laundry-ticket paper and stitched denim, drawn as image plates. Effects are synthesised in the page; music is one licensed recording per place (jukebox/songs/music, credited on How to play).

## Files
- `core.js` the rules, no DOM. `view.js` three.js drawing. `ui.js` HUD and menus. `audio.js` sound and music. `main.js` loop and input.
- `brawler.test.mjs` rules without a browser. `tests/play.py` plays it in headless Chrome on PC and phone.
