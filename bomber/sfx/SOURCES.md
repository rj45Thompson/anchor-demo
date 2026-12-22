# Bakudan Bash sounds

All recordings; nothing is synthesized. Each has a .ogg and a .mp3 (Safari).

| here | from | licence (details in the source's own file) |
|---|---|---|
| drop, boom, crate, item, kick, shield, die, win, stone | `void-titan/sfx/` hit_earth_2, big_1, hit_nature_2, ui_confirm_1, jump_2, shield_1, hurt_1, victory_1, slam_1 | Sonniss #GameAudioGDC 2019, royalty-free for games; see `void-titan/sfx/SOURCES.md` |
| music | `tidewall/assets/sound/musicBattle.ogg`, "Fast fight (looped)" by xcvg | CC0, https://opengameart.org/content/fast-fight-battle-music-looped; see `tidewall/ASSETS.md` |

| gong | `tidewall/assets/sound/ceaseFire.ogg` (impactBell_heavy, Kenney Impact Sounds) | CC0, https://kenney.nl; see `tidewall/ASSETS.md` |

`boom`, `crate`, `stone`, `drop`, `kick` and `die` now play from `takes/` (five cuts each, CC0; `takes/CREDITS.md`, rebuild with `tools/sfx_recipe.py`). The single files of those six above are no longer loaded.

`takes/fuse-*`, `blast-*`, `pickup-*`, `champion-1`, `round-1` (added 12-22): cut and layered from Sonniss #GameAudioGDC 2019 recordings and CC0 Kenney / OpenGameArt clips; every source file is listed in `takes/CREDITS-blast.md`. Rebuild with `tools/sfx_recipe_blast.py`. Played by `audio.js` once `main.js` calls `sfx.fuse()`, `sfx.blast()`, `sfx.pickup()`, `sfx.champion()` (see audio-review/bakudan-hooks.patch).
