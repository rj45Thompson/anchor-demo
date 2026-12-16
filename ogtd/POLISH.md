# OG Tower Defense: running list

Live: https://rj45thompson.github.io/anchor-demo/ogtd/

## How to check it
- Rules: `node --test ogtd/tests/*.test.mjs` (no browser needed; `rules/` has no rendering in it).
- Play: serve the repo root over http and open `/ogtd/`. `window.__ogtd` exposes the game for scripted play.
- `app/build.js` says what the release contains.

## Done
- [x] Step 2, first playable: one road, Watchtower + its six element upgrades, waves 1-10, gold, 2% interest (locked by leaks), 50 lives, element picks and guardians, touch and PC.

## Next
- [x] Step 3: all 144 tower states with their specials (one test per family), damage/armour table, all 55 waves, endless boss waves, difficulties, 30-wave game, shuffled / rush / random rules.
- [x] Step 4: maze field. Towers are 2x2 walls, the road can never be closed, seven checkpoints, road length shown before you build, flyers on waves 8, 16, 24, 32, 40, 48 (our choice of waves).
- [ ] Optional gem-round maze mode (place five, keep one) is not built.
- [ ] Step 5 (later run): multiplayer. Commands already go through `command(g, cmd)` and the whole game is one JSON object.

## Waiting for Meshy credits (borrowing an owned model until then)
| Needs | Borrowing now |
|---|---|
| Element Watchtowers x6 (retexture) | `tower.glb` tinted |
| Element Drum Cannons x6 (retexture) | `cannon.glb` tinted |
| Single-element towers, 24 stages | cannon, tower, oak or a Kenney obelisk, tinted, with element props |
| 15 pair and 20 trio tower families, PRISM tower | owned body per family, tinted, one prop per element in the recipe |
| Regen enemy (little troll with a leaf) | goblin tinted |
| Healer enemy (mushroom cleric) | knight tinted |
| Mechanical enemy (wind-up tin soldier) | knight tinted |
| Time-lapse enemy (clockwork imp) | gaunt |
| Boss (crowned giant) | knight, bigger, tinted |
| Six element guardians | knight or bloated, big, tinted |
| Spawn portal | Kenney stone ring |
| Arrow projectile | Kenney log, thinned |
| UI icons: six elements, coin, heart, essence | element shapes as text glyphs |
| Hit, splash and death effects (professional pack) | expanding range rings drawn as UI |

## Noticed while playing
- [ ] The four undead-style enemies are horror models next to a cute castle. Owner to look before building the roster on them.
- [ ] 300 skinned enemies at once drops to about 20 fps on PC; needs instanced animation.
