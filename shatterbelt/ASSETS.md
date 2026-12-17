# Shatterbelt: where the pictures, models and sounds come from

## Models (`assets/models/pc/`, `assets/models/phone/`)

Meshy community models, each marked CC0 on its own page (checked 2026-12-14), downloaded free (no credits spent, nothing
generated) and shrunk by `tools/convert_models.js`. Touch screens load the lighter `phone` set.

| Name | Title | Author | Page | Drawn as |
|---|---|---|---|---|
| `ship` | Spaceship | konradkunkel8 | https://www.meshy.ai/posts/019d3101-7783-79fe-814b-ada893ee663b | the player ship |
| `hunter` | UFO Ship | adanmo43 | https://www.meshy.ai/posts/019c1096-452b-7e67-b09b-f2d2f65bcba4 | the hunters |
| `rock1` | Riven Asteroid | tim.mller93 | https://www.meshy.ai/posts/riven-asteroid-01a070fa-92b6-7044-b363-f72a002463b3 | a rock |
| `rock2` | stone2 | cyberpunk_cucumber | https://www.meshy.ai/posts/019bb924-8e33-7089-a1f2-d21e50f64d37 | a rock |
| `rock3` | The Faceted Asteroid | tim.mller93 | https://www.meshy.ai/posts/the-faceted-asteroid-01a070f9-c861-779f-9684-ea62cb8b7d94 | a rock |

## Sounds (`assets/sound/`)

CC0 recordings, copied from the set in `../tidewall/` (see its ASSETS.md for how they were cut and encoded).

| File | From | Author | Page | Plays on |
|---|---|---|---|---|
| `shot.ogg` `shot.mp3` | select_001 (Interface Sounds) | Kenney | https://kenney.nl | the ship fires |
| `hunter_shot.ogg` `hunter_shot.mp3` | cannon_02 | rubberduck | https://opengameart.org/content/25-cc0-bang-firework-sfx | a hunter fires |
| `rock.ogg` `rock.mp3` | bang_09 | rubberduck | (same) | a rock breaks |
| `rock_2.ogg` `rock_2.mp3` | bang_03 | rubberduck | (same) | a rock breaks (second take) |
| `rock_3.ogg` `rock_3.mp3` | bang_01 | rubberduck | (same) | a rock breaks (third take) |
| `hunter.ogg` `hunter.mp3` | bang_07 | rubberduck | (same) | a hunter is destroyed |
| `ship.ogg` `ship.mp3` | bang_03 | rubberduck | (same) | the ship is destroyed |
| `warp.ogg` `warp.mp3` | confirmation_003 (Interface Sounds) | Kenney | https://kenney.nl | hyperspace |
| `extra.ogg` `extra.mp3` | jingles_NES12 (Music Jingles) | Kenney | https://kenney.nl | an extra ship |

## Other

The engine glow, flame puff and shot trail are drawn by `render.js`. The sky, planets, nebula and music are loaded from
`../games/assets/` (shared with Resume Breakout; art from RJ Thompson's projects, no outside licence recorded there).
