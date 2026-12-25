# OG Tower Defense: where everything comes from

| What | Source | Licence |
|---|---|---|
| `castle`, `cannon`, `goblin`, `knight`, `kite`, `treasure` (.glb) | Made with Meshy (meshy.ai) on the owner's account (copied from Tidewall) | Owner's |
| `icons/heart, coins, magnet` (.glb) | Copied from `party/shared/models/lo/` (heart, coin-stack, magnet), already in this repo | as the party game |
| `icons/boots, fist` (.glb) | Copied from `brawler/models/shop/` (boots, knuckles), already in this repo | as the brawler game |
| `icons/heart`, `icons/coins`, `icons/magnet` (.glb) | Copied from `party/shared/models/lo/` (heart, coin-stack, magnet), already in this repo | as the party game |
| `icons/boots`, `icons/fist` (.glb) | Copied from `brawler/models/shop/` (boots, knuckles), already in this repo | as the brawler game |
| `hollow`, `gaunt`, `bloated`, `flayed` (.glb) | Made with Meshy on the owner's account (copied from DON'T MOVE) | Owner's |
| `tower.glb` | "Medieval Tower" by farooq.smurf, https://sketchfab.com/3d-models/c4d4b41b87fd427fbfc9c61f3c151ae9 | CC BY 4.0, credited on the title screen |
| `oak.glb` | "Oak Tree / Game Ready" by mapletree, https://sketchfab.com/3d-models/2f4ae6b907fd4741abda5d1b71c83b10 | CC BY 4.0, credited |
| `bush.glb` | "Low Poly Trees & Nature Pack" by anastasita.3d, https://sketchfab.com/3d-models/9e80530909f84da9bc226273974f75f1 | CC BY 4.0, credited |
| `rock_small.glb`, `rock_large.glb` | "Free Pack - Rocks Stylized" by polyone, https://sketchfab.com/3d-models/7c60b4d1b8ab4187965f30c5e0212fc0 | CC BY 4.0, credited |
| `bomb.glb` | "Round Bomb" by rectus, https://sketchfab.com/3d-models/2148b02dd8c948f797903f75988d8717 | CC BY 4.0, credited |
| `barrel.glb` | "Old wooden Barrel 3d Model" by aarav.sharma2310, https://sketchfab.com/3d-models/1afde542abdd49daa67ccf1a4cab2eef | CC BY 4.0, credited |
| `house_a.glb`, `house_b.glb` | "FREE Low Poly Medieval Village - 5 Houses" by wErTT, https://sketchfab.com/3d-models/c9f1b1ab017544d7b68c35890d27a3fc | CC BY 4.0, credited |
| Every other `.glb` (ground tiles, trees, statues, rocks, pot, campfire, mushrooms, stump, log) | Kenney Nature Kit, https://kenney.nl | CC0 |
| `assets/ui/*.webp` | Frames made with Meshy on the owner's account (from VOID TITAN), recoloured to gold | Owner's |
| `assets/sound/*.ogg` | The CC0 recordings listed in `../tidewall/ASSETS.md` (thimras, rubberduck, randommind, celestialghost8, Kenney) | CC0 |
| `assets/monsters/monsters.webp`, `monsters_low.webp`, `monsters.json` | 13 monsters, a coin and a dust puff: painted sprites generated locally with Stable Diffusion XL base 1.0 + the ByteDance SDXL-Lightning 4-step LoRA on the owner's RTX 2080, original prompts (`tools/make_monsters.py`), cut out with u2net (rembg) and packed by `tools/assemble_monsters.py`; the sheet is 4x4 cells of 384 px, the phone sheet 192 px. Real Tripo models are asked for in games-polish/tripo-out/CREDITS_LEFT.md (STILL NEEDED: ogtd) | SDXL: CreativeML Open RAIL++-M (outputs free to use); SDXL-Lightning: OpenRAIL++ |
| `sfx/*.mp3` | Death pops, squishes, coins, roars, wave banners, mends, ward breaks, dives: cut from Sonniss GDC 2019 recordings and clips already cut for other games, by `../audio/tools/make_sfx.py` from `tools/sfx_recipe.py`; `sfx/CREDITS.md` names every source | Sonniss GDC 2019 licence |
| `assets/models/monsters/*.glb` (+ `low/`) | 11 monster models: zippit, bumble, puff, mender, blobbo, miniblob, digger, shellback, boss-gorgon-bruiser, boss-brood-queen, boss-storm-wyrm. Generated with Tripo (tripo3d.ai) on the owner's account from original text prompts (games-polish/tripo-out/ogtd-new/, prompts in tripo-out/CREDITS_LEFT.md, STILL NEEDED: ogtd), static, +Z front, already meshopt + webp. `low/` = the same models simplified with gltf-transform (`simplify`, texture 512, `meshopt`) to about 2k triangles for phones (no low copy of the Puff: its fur does not simplify, phones keep the sprite). Warlord Grix and Elder Colossus have no model yet and stay SDXL sprites. | Tripo output on the owner's own account |
| `assets/fonts/Cinzel-var.woff2` | Cinzel by Natanael Gama | SIL Open Font License 1.1 |
| three.js 0.175.0 | cdn.jsdelivr.net | MIT |

Models are tinted and scaled when drawn. Nothing is modelled or textured in code.
