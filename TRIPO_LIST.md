# The Tripo list: every asset to replace with AAA, all games

Made 2026-12-16 by reading each game's code on `main`, on top of [AAA_LIST.md](AAA_LIST.md) (screenshots are there) and the games' POLISH.md files. Nothing was generated and no credits were spent to make it. Line numbers will drift.

The owner's instruction: "I want all the art that's not good being redone in Tripo." So every visible asset has a verdict:

- **REDO**: the rows in Section 1. Anything built in code is an automatic REDO. Anything already generated or downloaded was rendered and looked at, and is a REDO where it would not pass as AAA.
- **KEEP**: the "Keep" table under each game.
- Verdicts on existing models come from thumbnail renders under neutral light, not close-ups in play. Overrule any of them.
- Out of scope for Tripo, so no verdict here: explosions, smoke, blood, sparks and bullets (owned VFX packs, `vfx/lib/`), sound, and buttons, HUD and icons (UI standard).

**To run it as a batch:** [tripo-queue.json](tripo-queue.json) has one entry per REDO: id, prompt or input image, settings, rig yes/no, where the file goes, priority. The first 25 come first. Skip entries whose `status` is not `todo`.

Contents: [how to run a row](#how-to-run-a-row) · [totals](#totals) · [first 25](#first-25-to-make) · [assets per game](#section-1-assets-per-game) · [animation and ragdoll](#section-2-animation-and-ragdoll)

## How to run a row

Credits are from Tripo Studio's published reference prices (as shipped with the Tripo Studio MCP skill on the owner's PC). Check the number Studio shows before each batch.

| Estimate in the tables | Tripo settings | Use for |
|--:|---|---|
| 25 | HD v3.1 (15) + 2K texture (10) | props, weapons, scenery pieces, towers |
| 40 | HD v3.5 (30) + 2K texture (10) | anything large or often on screen |
| 50 | HD v3.5 (30) + 4K texture (20) | what sits right in front of the player |
| 60 | 40 + rig (20) | a character that moves |
| 70 | 50 + rig (20) | a hero or boss |
| 20 | rig only; importing our own GLB is free | a model we already own that has no skeleton |
| 10 | 2K texture only, or one 2D image | retextures. **Tripo's price list has no line for text-to-image**, so image rows are a placeholder 10: read the price in Studio |

- One try per asset. **Budget 30% on top for re-rolls.** No animation clips need buying: `anim/` drives the characters (Section 2).
- Characters: A-pose, humanoid, and pick the **Mixamo skeleton** when rigging. `anim/` looks bones up by Mixamo name (`Hips`, `LeftArm`, `LeftUpLeg`). We have not put a Tripo rig through `anim/` yet: **make row 2 of the first 25 alone, load it in anim/ and throw a punch, before batching any other character.**
- After download: the same Blender step as before (`C:/Users/r_jay/.claude/games-polish/aaa-pipeline/README.md`) for LODs and a web-size GLB.
- Before spending: check what we already own with `py C:/Users/r_jay/.claude/games-polish/asset-index/find.py <what> --usable`.
- Some Tripo plans cap model downloads per month (Starter: 45). This list is over 200 assets: check the plan's export quota first.
- Image rows for ground, water, asphalt and skies can be swapped for a free CC0 one from Poly Haven or ambientCG where it looks as good.

## Totals

| Game | REDO | Credits | of which P1 |
|---|--:|--:|--:|
| [Résumé Squadron (resume breakout)](#rs) | 10 | 295 | 60 |
| [DON'T MOVE (severance)](#dm) | 12 | 570 | 280 |
| [Suds & Thunder (the fighting game)](#st) | 24 | 965 | 480 |
| [Boss Ripper (void-titan)](#br) | 46 | 1,720 | 80 |
| [Saltwater Slam (volley)](#ss) | 21 | 635 | 130 |
| [D-Day (dday)](#dd) | 13 | 485 | 240 |
| [Bakudan Bash (bomber)](#bb) | 16 | 350 | 155 |
| [Juke Box Legend (jukebox)](#jb) | 11 | 470 | 105 |
| [Tidewall (source D:/_tidewall)](#tw) | 26 | 735 | 225 |
| [Drag Race + House of Cars (dragrace, houseofcars)](#dr) | 17 | 465 | 40 |
| [Minebot (minebot)](#mb) | 10 | 320 | 245 |
| [Smashed TV (swarmbreak)](#tv) | 20 | 680 | 220 |
| [Neon Undertow (undertow)](#ut) | 6 | 165 | 155 |
| [School lab + arcade hall (school, arcade)](#sa) | 13 | 390 | 0 |
| [Broke Astro Miner / Star Blast (starfighter/remix)](#am) | 3 | 75 | 0 |
| [OG Tower Defense (ogtd)](#td) | 100 | 2,700 | 0 |
| **All games** | **348** | **11,020** | **2,415** |

Against the 25,000 credits: the whole list is **11,020**, or about **14,330 with 30% for re-rolls**, which leaves about 10,670.

| Priority | Meaning | Assets | Credits |
|---|---|--:|--:|
| P1 | on screen most of the time, or in the first minute | 60 | 2,415 |
| P2 | seen every session | 112 | 3,915 |
| P3 | seen sometimes, or deep in the game | 166 | 4,395 |
| P4 | nice to have, or for a mode not built yet | 10 | 295 |

## First 25 to make

Ordered by how much a player will notice, spread so each batch visibly changes a game.

| # | Row | Asset | Game | Why now | Credits | Running total |
|--:|---|---|---|---|--:|--:|
| 1 | RS-01 | Background: sea and islands | Résumé Squadron | Asked for by name. It is the whole screen, on the game that is his résumé | 10 | 10 |
| 2 | ST-01 | Mags (player 1) | Suds & Thunder | You play as her, up close, in the game whose animation he already likes. Also the Tripo-rig test | 70 | 80 |
| 3 | ST-02 | Dez (player 2) | Suds & Thunder | The other player | 70 | 150 |
| 4 | ST-04 | Dock Rat (gang 1) | Suds & Thunder | The first enemy anyone punches | 60 | 210 |
| 5 | DM-01 | The Husk | DON'T MOVE | Most fights in DON'T MOVE are this one, and it fills the screen | 70 | 280 |
| 6 | DD-01 | Twin .50 Browning mount | D-Day | In front of your face for the whole of D-Day | 50 | 330 |
| 7 | ST-05 | Butcher (gang 2) | Suds & Thunder | Second enemy type | 60 | 390 |
| 8 | ST-06 | Suit (gang 3) | Suds & Thunder | Third enemy type: now the fighting game has its own cast | 60 | 450 |
| 9 | BR-01 | Arena deck slab | Boss Ripper | The floor of every Boss Ripper fight | 40 | 490 |
| 10 | BR-02 | Floating ledge | Boss Ripper | In frame in every Boss Ripper fight | 40 | 530 |
| 11 | RS-02 | Background: cloud layer (parallax) | Résumé Squadron | Finishes the résumé background | 10 | 540 |
| 12 | ST-11 | Silas Starch (final boss) | Suds & Thunder | The boss from the cast of seven | 70 | 610 |
| 13 | ST-03 | Third fighter (woman) | Suds & Thunder | Completes the cast of seven | 70 | 680 |
| 14 | DM-02 | The Listener | DON'T MOVE | Replaces the next zombie | 70 | 750 |
| 15 | DM-03 | The Reliquary | DON'T MOVE | Replaces the next zombie | 70 | 820 |
| 16 | DM-04 | The Gravid | DON'T MOVE | After this no zombies are left in DON'T MOVE | 70 | 890 |
| 17 | SS-01 | Volleyball | Saltwater Slam | 25 credits and it is in every frame | 25 | 915 |
| 18 | SS-02 | Spectator, man | Saltwater Slam | The cube crowd fills a third of the screen | 40 | 955 |
| 19 | SS-03 | Spectator, woman | Saltwater Slam | Two looks, recoloured, make a whole crowd | 40 | 995 |
| 20 | TW-01 | Wall block | Tidewall | The thing you build all game | 40 | 1,035 |
| 21 | DR-01 | Christmas tree (start lights) | Drag Race + House of Cars | You stare at it before every race | 40 | 1,075 |
| 22 | BB-05 | Cherry tree | Bakudan Bash | Worst thing left in a game that otherwise looks finished | 25 | 1,100 |
| 23 | TV-08 | Contestant gun | Smashed TV | Your gun in Smashed TV | 40 | 1,140 |
| 24 | JB-01 | Note gem | Juke Box Legend | One model, hundreds on screen per song | 40 | 1,180 |
| 25 | MB-01 | Mining drone (you) | Minebot | First real model in the game that has none | 40 | 1,220 |

---

# Section 1: assets per game

<a id="rs"></a>

## Résumé Squadron (resume breakout)

10 to redo, 295 credits. Planes, turret, boss and the giant tank are already Meshy renders. Read "How to make the background" under the table before starting.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| RS-01 | Background: sea and islands | REDO | `games/resume-arkanoid.html:173-228` | The whole ground is one noise shader: smeared green blobs for islands, dots for trees | Top-down aerial photograph from 3,000 feet of a WW2 Pacific archipelago: deep navy ocean fading to turquoise reef shallows, jungle islands with white sand beaches, palm canopy, ridges and surf lines, late afternoon light from the top left. Straight down, no horizon, no sky, no clouds, no ships, no planes, no text. Photoreal, portrait 1:2, seamless top to bottom. | no | 10 | P1 |
| RS-02 | Background: cloud layer (parallax) | REDO | `games/resume-arkanoid.html:217-219` | Clouds are noise in the same shader | Top-down view of scattered soft cumulus clouds seen from above, bright white tops with blue-grey undersides, plenty of empty space between them, isolated on pure black for keying, portrait 1:2, seamless top to bottom, photoreal, no text. | no | 10 | P1 |
| RS-03 | Airstrip | REDO | `games/resume-arkanoid.html propTex("strip")` | Runway drawn on a canvas | WW2 Pacific island airstrip as a diorama: crushed coral runway, two olive Quonset huts, fuel drums, sandbag revetments. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| RS-04 | Destroyer under way | REDO | `games/resume-arkanoid.html propTex("ship")` | Ship and its wake drawn on a canvas | WW2 Fletcher-style destroyer, haze grey with dark deck, gun turrets and funnels. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| RS-05 | Power-up drop | REDO | `games/resume-arkanoid.html (drops)` | A green glow dot | Olive drab wooden supply crate hanging under a small open cream parachute, white star stencil on the side. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| RS-06 | Space version: ship 1 | REDO | `games/POLISH_1942.md r3` | Mode not built; waits for art | Heavy sci-fi interceptor, gunmetal and orange, twin cannons, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P4 |
| RS-07 | Space version: ship 2 | REDO | `games/POLISH_1942.md r3` | Mode not built; waits for art | Sleek sci-fi needle fighter, white ceramic hull with blue engines, swept wings, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P4 |
| RS-08 | Space version: ship 3 | REDO | `games/POLISH_1942.md r3` | Mode not built; waits for art | Wide sci-fi gunship, dark green armour plates, four engines, missile racks, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P4 |
| RS-09 | Space version: hover tank | REDO | `games/POLISH_1942.md r3` | Mode not built; waits for art | High-tech hover tank, low black wedge hull, railgun turret, amber vents, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P4 |
| RS-10 | Giant tank (the job banner) | REDO | `games/assets/squadron/giant-tank.webp` | Looked at it: washed out, reads as a crate of pipes and not as a tank | Enormous WW2 Sherman-style super-heavy tank seen from directly above, three gun turrets in a row, broad flat rear deck with room for text, olive drab, tracks visible on both sides. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Player, ace, fighter, bomber sprites | KEEP | `games/assets/squadron/*.webp` | Clean, detailed, one style |
| Turret sprite | KEEP | `games/assets/squadron/turret.webp` | Good |
| Boss "Deadline" | KEEP | `games/assets/squadron/boss.webp` | Good |

### How to make the background

It is **not a mesh and not a skybox**. The camera is orthographic and looks straight down, so the background is one tall picture that scrolls.

1. Generate RS-01 as an image (Tripo Studio's image generator, or any professional image model). Portrait 1:2, upscaled to about 2048 x 4096.
2. Make it loop: offset it by half its height and inpaint the join, or crossfade the join (Suds & Thunder already tiles its painted streets that way).
3. From the same picture make a **land mask**: a 512 x 1024 black and white PNG, white where there is land. This part is required: `landXs()`, `isLand()` and `inlandXs()` run the shader's own `land()` to put turrets and airstrips on islands and keep ships on water. Without the mask, guns will stand in the sea.
4. In `games/resume-arkanoid.html:173-228` replace the noise in `ground`'s fragment shader with a texture read scrolled by `uScroll`, and make `land(p)` sample the mask. Keep `uDark` (the boss darkening).
5. RS-02 (clouds) is a second layer on top, scrolling about 1.6x faster, keyed or screen-blended. Drop the noise clouds.
6. Ship as `games/assets/squadron/sea.webp`, `clouds.webp` and `land-mask.png`. Keep it under about 1 MB for phones.

If a picture does not get there, the fallback is 4 island meshes from Tripo (25 each) rendered top-down in Blender over a water texture, which also gives the mask for free. Try the picture first.


<a id="dm"></a>

## DON'T MOVE (severance)

12 to redo, 570 credits. The six creature prompts are the ones already specced in severance/POLISH.md, joined up so each pastes in one go. They must stay humanoid or the mocap and the dismemberment break.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| DM-01 | The Husk | REDO | `severance/js/monsters.js:61 (replaces flayed.glb)` | Generic zombie body; he asked for Giger-style aliens, "much scarier" | Full body character, A-pose, arms 30 degrees out, legs apart, plain mid-grey background, even studio light. Biomechanical alien horror, airbrushed 1970s surrealist style: fused bone, black oiled chitin, ribbed cartilage, tendon cables, wet highlights, bone ivory, gunmetal and dark arterial red. Photoreal. Starved creature whose ribcage is open and empty, spine visible through the front, tendon cables for muscles. Head is a split bone mask cracked down the middle like a seed pod, wet darkness inside, small teeth along both edges. Fingers twice as long as a man's, ending in bone needles. 2.0 m. One head, two arms, two legs. No clothes, no human face, no weapons, no tail, no wings. Original design, not from any film or game. | yes | 70 | P1 |
| DM-02 | The Listener | REDO | `severance/js/monsters.js:63 (replaces hollow.glb)` | Generic zombie body | Full body character, A-pose, arms 30 degrees out, legs apart, plain mid-grey background, even studio light. Biomechanical alien horror, airbrushed 1970s surrealist style: fused bone, black oiled chitin, ribbed cartilage, tendon cables, wet highlights, bone ivory, gunmetal and dark arterial red. Photoreal. Thin eyeless creature. The whole head is one flared cochlea of layered bone, like a shell grown out of a neck, fine gills down both sides. Chest and limbs wrapped in black ribbed hose fused into bone. Knees and elbows knotted and too large. 1.8 m. One head, two arms, two legs. No clothes, no human face, no weapons, no tail, no wings. Original design, not from any film or game. | yes | 70 | P1 |
| DM-03 | The Reliquary | REDO | `severance/js/monsters.js:64 (replaces gaunt.glb)` | Generic zombie body | Full body character, A-pose, arms 30 degrees out, legs apart, plain mid-grey background, even studio light. Biomechanical alien horror, airbrushed 1970s surrealist style: fused bone, black oiled chitin, ribbed cartilage, tendon cables, wet highlights, bone ivory, gunmetal and dark arterial red. Photoreal. Very tall creature wearing its skeleton on the outside: a closed cage of fused ribs and vertebrae armours the torso. Arms and neck are bare black sinew. Small elongated skull with a sealed bone plate for a face and one vertical slit. 2.2 m. One head, two arms, two legs. No clothes, no human face, no weapons, no tail, no wings. Original design, not from any film or game. | yes | 70 | P1 |
| DM-04 | The Gravid | REDO | `severance/js/monsters.js:62 (replaces bloated.glb)` | Generic zombie body | Full body character, A-pose, arms 30 degrees out, legs apart, plain mid-grey background, even studio light. Biomechanical alien horror, airbrushed 1970s surrealist style: fused bone, black oiled chitin, ribbed cartilage, tendon cables, wet highlights, bone ivory, gunmetal and dark arterial red. Photoreal. Heavy creature with a distended translucent abdomen held shut by bone clasps, dark shapes curled inside, veins lit dark red. Shoulders sunk into a collar of pipes. Face is a ring of puckered valves round a lipless mouth. 1.9 m. One head, two arms, two legs. No clothes, no human face, no weapons, no tail, no wings. Original design, not from any film or game. | yes | 70 | P1 |
| DM-05 | The Cantor | REDO | `severance/js/floors.js (new, levels 2-3)` | Does not exist yet | Full body character, A-pose, arms 30 degrees out, legs apart, plain mid-grey background, even studio light. Biomechanical alien horror, airbrushed 1970s surrealist style: fused bone, black oiled chitin, ribbed cartilage, tendon cables, wet highlights, bone ivory, gunmetal and dark arterial red. Photoreal. Creature whose throat and lower face are a pipe organ of bone tubes of different lengths, jaw hanging open to the collarbone. Upper skull smooth and eyeless with stretched membrane. Ribs flare outward like bellows. 2.1 m. One head, two arms, two legs. No clothes, no human face, no weapons, no tail, no wings. Original design, not from any film or game. | yes | 70 | P2 |
| DM-06 | The Warden (boss) | REDO | `severance/js/floors.js (new, last fight)` | Does not exist yet | Full body character, A-pose, arms 30 degrees out, legs apart, plain mid-grey background, even studio light. Biomechanical alien horror, airbrushed 1970s surrealist style: fused bone, black oiled chitin, ribbed cartilage, tendon cables, wet highlights, bone ivory, gunmetal and dark arterial red. Photoreal. Massive creature grown from a wall, shoulders built of interlocking pelvises, a crown of fused finger bones, chest a vertical slit lined with teeth, torn umbilical cables from its back. Face is a calm ivory mask with no eye holes. 2.6 m. One head, two arms, two legs. No clothes, no human face, no weapons, no tail, no wings. Original design, not from any film or game. | yes | 70 | P2 |
| DM-07 | Cut stump cap | REDO | `severance/js/monsters.js:118` | Every cut limb is capped with a code-made sphere | Round cross-section of severed alien flesh: black ribbed outer hide, dark red wet muscle fibres, a ring of bone with marrow in the centre, torn tendon ends. Flat back, shallow disc. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| DM-08 | Bone door | REDO | `severance/js/world.js:219-227` | Door is a box, a plane frame and a sphere knob | Doorway grown from bone: two halves of a ribbed sphincter door closed with interlocking teeth, framed by vertebrae and cables. Self-contained slab with a flat back, 2.4 m tall. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| DM-09 | Ceiling cocoon | REDO | `severance/js/floors.js` | Nothing there; things appear from nothing | Torn hanging pod of translucent biomechanical membrane and bone ribs, split open at the bottom, wet, cables attaching it from the top. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| DM-10 | Watcher mask | REDO | `severance/js/main.js:310` | The "eyes" scare is two glowing spheres | Eyeless ivory alien bone mask with two deep wet sockets, emerging from black ribbed hose. Flat back. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| DM-11 | Ceiling light fixture | REDO | `severance/js/world.js:191` | Fluorescent tube is a black box | Broken industrial fluorescent light fixture, rusted housing hanging by one chain, one cracked tube, black ribbed cables grown over it. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| DM-12 | Office walls, floor, ceiling | REDO | `severance/js/world.js:12` | Textures drawn on a canvas in code | Texture sheet for an abandoned office at night, three horizontal bands: stained wallpaper, worn carpet tile, water-damaged ceiling tile. Photoreal, seamless left to right, flat light, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Bone arch and bone wall | KEEP | `severance/models/arch.glb, wall.glb` | Already the Giger look; match the new creatures to these |

<a id="st"></a>

## Suds & Thunder (the fighting game)

24 to redo, 965 credits. Today every fighter is a Boss Ripper superhero borrowed by name (`brawler/view.js:54` CAST), so the cast is wrong rather than missing. If he likes the Meshy concept picture of the seven, use it as the image-to-3D input and keep the prompt as the description. These go straight onto anim/.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| ST-01 | Mags (player 1) | REDO | `brawler/view.js:54` | Played by a borrowed superhero (kage) | Young woman street kickboxer from a family laundromat: dark teal work overalls tied at the waist, black tank top, red bandana, hand wraps, scuffed boots, short black hair. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P1 |
| ST-02 | Dez (player 2) | REDO | `brawler/view.js:54` | Borrowed superhero (storm) | Young Black man, laundromat delivery rider and boxer: burnt orange hoodie with sleeves pushed up, striped cap, cargo trousers, big worn sneakers, hand wraps. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P1 |
| ST-03 | Third fighter (woman) | REDO | `brawler/view.js:54 (character select)` | Character select offers borrowed heroes | Tall athletic woman muay thai fighter in her thirties, cropped leather jacket, black athletic trousers, braided hair tied back, taped shins and hands, scar through one eyebrow. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P1 |
| ST-04 | Dock Rat (gang 1) | REDO | `brawler/core.js:106` | Borrowed superhero (echo) | Wiry dockside gang thug: grey hooded windbreaker, cracked leather beaked half-mask, orange work boots, fingerless gloves, chain at the belt. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P1 |
| ST-05 | Butcher (gang 2) | REDO | `brawler/core.js:107` | Borrowed superhero (rage) | Heavy set meat-market enforcer: blood-stained canvas apron over a sleeveless shirt, rubber boots, shaved head, thick tattooed arms. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P1 |
| ST-06 | Suit (gang 3) | REDO | `brawler/core.js:108` | Borrowed superhero (volt) | Lean martial-arts gangster in a charcoal suit with rolled sleeves, loosened tie, white headband, polished shoes, cold expression. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P1 |
| ST-07 | Enforcer (gang 4) | REDO | `brawler/core.js:109` | Borrowed superhero (shade) | Broad tower security enforcer: white shirt, black ballistic vest, earpiece, buzz cut, black tactical trousers and boots. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| ST-08 | Big Cole (boss) | REDO | `brawler/core.js:110` | Borrowed superhero (rivet) | Enormous dock boss, barrel chest and huge belly, open longshoreman coat over a stained vest, beak-shaped iron face guard pushed up on his head. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| ST-09 | Mother Iron (boss) | REDO | `brawler/core.js:111` | Borrowed superhero (brew) | Massive older woman who runs the meat market: heavy leather butcher apron, steel forearm guards, grey hair in a tight bun, broken nose. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| ST-10 | The Auditor (boss) | REDO | `brawler/core.js:112` | Borrowed superhero (zen) | Tall precise crime accountant and karate master: black three-piece suit, thin steel glasses, slicked silver hair, black gloves. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| ST-11 | Silas Starch (final boss) | REDO | `brawler/core.js:113` | Borrowed superhero (tempo) | Imposing dry-cleaning baron and crime lord: long white double-breasted coat, black shirt, gold rings, heavy shoulders, burn scars up one side of the neck. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P1 |
| ST-12 | Crate | REDO | `brawler/voxel.js:147` | Voxel prop left over from the voxel version | Battered wooden shipping crate with iron corner brackets and stencil marks. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| ST-13 | Trash can | REDO | `brawler/voxel.js:147` | Voxel prop | Dented galvanised steel trash can with a loose lid, grime and graffiti. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| ST-14 | Pipe (weapon) | REDO | `brawler/voxel.js:147` | Voxel prop | Rusted steel water pipe about one metre long with a threaded elbow on one end, tape wrapped round the grip. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| ST-15 | Oil barrel | REDO | `brawler/voxel.js:147` | Voxel prop | Dented blue-black oil drum with rust streaks and a hazard band. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| ST-16 | Planter | REDO | `brawler/voxel.js:147` | Voxel prop | Cracked concrete street planter with a dead shrub, cigarette ends and graffiti. Dark, serious 90s beat-em-up style, realistic proportions with strong silhouette, worn materials, original design. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| ST-17 | Baguette (weapon) | REDO | `brawler/voxel.js:147` | Voxel prop (left from the cozy version: ask if the dark game wants a bat instead) | Long crusty baguette half wrapped in butcher paper. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| ST-18 | Food pickup | REDO | `brawler/core.js:144` | No real model for dropped food | Steaming pork bun in a small bamboo steamer basket. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| ST-19 | Backdrop: Spin Street | REDO | `brawler/art/ (none for spin)` | Borrows another street's painting | Side-on painted background for a 2.5D beat-em-up, wide 2:1, a rainy night street outside a corner laundromat, neon signs without readable words, wet brick, steam, fire escapes, straight-on camera, no people, no text. | no | 10 | P2 |
| ST-20 | Backdrop: Ledger Row | REDO | `brawler/core.js:135` | Unfinished next to the painted levels | Side-on painted background for a 2.5D beat-em-up, wide 2:1, a cold financial district at night, glass office lobbies, revolving doors, marble steps, blue light and rain, straight-on camera, no people, no text. | no | 10 | P2 |
| ST-21 | Backdrop: Starch Tower | REDO | `brawler/core.js:137` | Unfinished | Side-on painted background for a 2.5D beat-em-up, wide 2:1, penthouse floor of an industrial dry-cleaning tower, steam presses, hanging garment rails, floor-to-ceiling windows over a neon city at night, no people, no text. | no | 10 | P2 |
| ST-22 | Backdrop: The Pit (versus) | REDO | `brawler/core.js:139` | No painted level at all | Side-on painted background for a 2.5D fighting game, wide 2:1, an illegal fight pit in a flooded underground car park, chain fence, work lamps, concrete pillars, haze, straight-on camera, no people, no text. | no | 10 | P2 |
| ST-23 | Backdrop: The Docks wall | REDO | `brawler/art/docks-wall.jpg` | Good painting, but a mouse cursor is baked into it (top left). Retouching it out is free | Side-on painted background for a 2.5D beat-em-up, wide 2:1, dockside warehouses at night in the rain, steel roller doors, one teal lit window, sodium lamps, wet brick, straight-on camera, no people, no text, no cursor. | no | 10 | P1 |
| ST-24 | Backdrop: Meat Row wall | REDO | `brawler/art/meat-row-wall.jpg` | Good painting, but a mouse cursor is baked into it. Retouching it out is free | Side-on painted background for a 2.5D beat-em-up, wide 2:1, a butcher street at night, pink-lit meat window, noodle counter with warm light, fire escape, wet brick, neon without readable words, straight-on camera, no people, no text, no cursor. | no | 10 | P1 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Docks and Meat Row pavements | KEEP | `brawler/art/docks-ground.jpg, meat-row-ground.jpg` | Good wet pavement |

<a id="br"></a>

## Boss Ripper (void-titan)

46 to redo, 1,720 credits. The bosses, most heroes and the shops are good and stay. To redo: the world they stand in, what they hold, the two minions and four weak heroes. The hero and minion code reads clips out of their GLBs (Running, Walking and more): retarget or move them to anim/ in the same change as the swap.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| BR-01 | Arena deck slab | REDO | `void-titan/view.js:116` | The floor of every fight is one box with a painted brick texture | Long modular slab of an ancient dark stone bridge deck, worn flagstones on top, carved gothic edge in front, faint violet inlay lines, tileable left to right. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| BR-02 | Floating ledge | REDO | `void-titan/ledges.js:39-63, view.js:151` | Platforms are boxes with a lip | Floating chunk of ancient gothic masonry to stand on: flat worn flagstone top, broken rock and hanging roots underneath, about 4 m wide. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| BR-03 | Arch | REDO | `void-titan/view.js:135-144` | Arches are rings of boxes | Ruined gothic stone arch with cracked voussoirs and carved capitals, dark violet-grey stone, flat back. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-04 | End pylon | REDO | `void-titan/view.js:179-181` | A cylinder with an octahedron on top; reads as a candle | Carved stone obelisk pillar with a heavy plinth, a capital and a faceted crystal set in the top, dark violet-grey stone. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-05 | Parapet section | REDO | `void-titan/view.js:174` | A box | Low gothic stone balustrade section, two metres, broken in places, tileable left to right. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-06 | Bridge support | REDO | `void-titan/view.js:182` | Two 40 m cylinders | Colossal tapering stone bridge pier with buttresses and carved faces, dark weathered stone. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-07 | City backdrop tower | REDO | `void-titan/view.js:237` | Skyline is boxes with cone roofs | Tall ruined gothic city tower with a steep spire and lit narrow windows. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-08 | City backdrop wall | REDO | `void-titan/view.js:242` | One 320 m box | Long ruined medieval city wall with gate towers and broken battlements. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-09 | Heaven gate | REDO | `void-titan/view.js:243-245` | A torus and open cylinders | Colossal celestial halo gate: a broken ring of white marble and gold, carved feathers, cracked in two places. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| BR-10 | Throne | REDO | `void-titan/view.js:249-250` | Two boxes and two cones | Colossal dark king throne of black iron and bone, tall spiked back, chains on the arms, ember cracks. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| BR-11 | Planet backdrop | REDO | `void-titan/view.js:255` | A sphere with a painted texture | Equirectangular 2:1 surface texture of a dying gas giant, burnt orange and violet bands, storms, seamless left to right, no text, no stars. | no | 10 | P3 |
| BR-12 | Rubble chunk | REDO | `void-titan/view.js:257` | 14 flat dodecahedrons | Large floating chunk of shattered volcanic rock with broken carved masonry stuck in it. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-13 | Versus respawn perch | REDO | `void-titan/view.js:907` | A cylinder on a cone | Small floating rock perch with a flat carved stone top and a jagged underside, rune ring carved round the edge. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-14 | Clone head minion | REDO | `void-titan/view.js:1031-1041` | Skull made of cones, spheres and boxes | Floating demon skull, purple hide over bone, two crown horns, sharp teeth, dark empty sockets. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P3 |
| BR-15 | Summoned turret | REDO | `void-titan/view.js:1067` | Cylinders | Squat arcane gun turret, gunmetal and brass, rotating barrel on a clawed tripod base. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-16 | Summoned tree | REDO | `void-titan/view.js:1069-1070` | Cylinder trunk, dodecahedron leaves | Ancient twisted battle tree with a thick gnarled trunk, a heavy dark green crown and gripping roots. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-17 | Shadow clone | REDO | `void-titan/view.js:1072-1073` | Cylinders for limbs | Shadow assassin double: featureless smoke-black body in torn wraps with crimson cracks of light. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| BR-18 | Sword | REDO | `void-titan/view.js:499` | A flat box | Fantasy arming sword, engraved steel blade, brass crossguard, leather grip. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-19 | Staff | REDO | `void-titan/view.js:500` | Cylinder plus sphere | Wizard staff of twisted dark wood with a caged crystal at the top. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-20 | Hammer | REDO | `void-titan/view.js:501` | Cylinder plus box | Dwarven war hammer, rune-carved steel head, iron-banded haft. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-21 | Axe | REDO | `void-titan/view.js:502` | Cylinder plus box | Bearded battle axe, dark steel with a honed edge, wrapped ash haft. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-22 | Scythe | REDO | `void-titan/view.js:503` | Cylinder plus torus arc | Reaper scythe, long curved black steel blade, bone joint, weathered haft. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-23 | Bow | REDO | `void-titan/view.js:504` | A half torus | Recurve war bow of horn and dark wood with silver tips and a taut string. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-24 | Gun | REDO | `void-titan/view.js:505` | Two boxes | Heavy sci-fi hand cannon, gunmetal with copper coils and a short wide barrel. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-25 | Lyre | REDO | `void-titan/view.js:506` | Torus plus a thin cylinder | Golden concert lyre with carved wings and seven strings. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-26 | Flask | REDO | `void-titan/view.js:507` | A sphere | Round alchemist flask of thick green glass, cork stopper, brass cage and strap. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-27 | Dagger | REDO | `void-titan/view.js:508` | A flat box | Assassin dagger, leaf-shaped dark steel blade, ring pommel. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-28 | Round shield | REDO | `void-titan/view.js:718` | A cylinder | Round shield of steel over oak, embossed lion boss, battle dents. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BR-29 | Chainsaw | REDO | `void-titan/chainsaw.js:31-42` | Built from boxes and cylinders | Heavy gasoline chainsaw, scuffed orange body, black bow handle, long steel bar with chain teeth, oil stains. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| BR-30 | Training dummy | REDO | `void-titan/dummy.js:13-23` | Lathe, cylinders and tori | Giant wooden training dummy with burlap sack fists, rope bindings, stitched face and a painted red target on the chest, on a tall post. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P3 |
| BR-31 | Doodle (stick hero) | REDO | `void-titan/sim.js:140, view.js:736-741` | A stickman of cylinders and spheres | Living ink brawler: white paper-textured body with bold black brush-stroke outlines, ink dripping from the fists, simple expressive face, adult proportions. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| BR-32 | Sketch (stick hero) | REDO | `void-titan/sim.js:145, view.js:736-741` | A stickman of cylinders and spheres | Living drawing mage: amber pencil-shaded body with visible hatching, drafting-compass shoulder armour, short cape of torn blueprint paper. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| BR-33 | Casino gambler 1 | REDO | `void-titan/bets3d.js:30-32` | A capsule with a sphere head | Fantasy casino gambler, a fat goblin in a velvet waistcoat with a monocle. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| BR-34 | Casino gambler 2 | REDO | `void-titan/bets3d.js:30-32` | A capsule with a sphere head | Fantasy casino gambler, an elegant vampire woman in a dark red evening dress. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| BR-35 | Casino gambler 3 | REDO | `void-titan/bets3d.js:30-32` | A capsule with a sphere head | Fantasy casino gambler, an old dwarf with a braided beard and a bowler hat. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| BR-36 | Hero select pedestal | REDO | `void-titan/select3d.js:47-49` | Cylinder plus torus | Round carved obsidian pedestal with stepped edges and an inlaid metal ring. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BR-37 | Projector ring | REDO | `void-titan/projector.js:81-83` | Torus, cylinder and eight boxes | Large round bronze machine platform with eight clamp lugs, engraved gears and a dark recessed hub. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P3 |
| BR-38 | Arrow | REDO | `void-titan/view.js:1028` | A box | War arrow with a steel bodkin head and grey goose fletching. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P4 |
| BR-39 | Rocket | REDO | `void-titan/view.js:1029` | A cylinder | Small shoulder rocket, olive body, red nose, four tail fins. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P4 |
| BR-40 | Minion: grunt | REDO | `void-titan/minions/grunt.glb` | Looked at it: smooth purple toy, far below the bosses | Void cult foot soldier: lean demon in cracked black-violet plate armour, horned helm, clawed hands, glowing cracks, detailed dark fantasy. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| BR-41 | Minion: shield-bearer | REDO | `void-titan/minions/shield.glb` | Looked at it: chunky low-detail toy | Heavy legion soldier in battered bronze and iron plate, crested helm with a narrow visor, broad shoulders, detailed dark fantasy. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| BR-42 | Hero: Ember | REDO | `void-titan/heroes/ember.meshy.glb` | Looked at it: faceless shiny copper plastic | Fire sorcerer in layered scorched leather and copper armour, horned hood, visible weathered face, ember cracks on the forearms, detailed dark fantasy. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P3 |
| BR-43 | Hero: Shade | REDO | `void-titan/heroes/shade.meshy.glb` | Looked at it: a featureless purple blob | Shadow assassin in layered dark violet cloth and oiled leather, deep hood with a half mask and visible eyes, buckles and stitched detail. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P3 |
| BR-44 | Hero: Volt | REDO | `void-titan/heroes/volt.meshy.glb` | Looked at it: smooth and low-detail, nearly the same as Shade | Lightning rogue in slate-blue armoured leathers, copper coils along the arms, open-face helmet, scarred face, detailed dark fantasy. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P3 |
| BR-45 | Hero: Star | REDO | `void-titan/heroes/star.meshy.glb` | Looked at it: anime style, does not belong with the other nineteen | Young astral mage in a midnight-blue robe with silver star embroidery and a wide-brim wizard hat, semi-realistic face, detailed dark fantasy. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P3 |
| BR-46 | Sky dome | REDO | `void-titan/view.js:211` | Sky is a two-colour gradient shader | Equirectangular 2:1 panorama of a void sky: violet storm clouds, distant broken moons, faint stars, dark horizon, painted AAA fantasy style, seamless left to right, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| All six bosses | KEEP | `void-titan/bosses/*.glb` | The best models on the site |
| 16 heroes | KEEP | `aegis, blade, brew, echo, frost, hawk, kage, lumen, rage, rivet, storm, tempo, thorn, titan, valor, zen` | AAA enough, one family |
| Shop dioramas | KEEP | `void-titan/shop/armory, bets, hall, trainer .glb` | Good |
| Shopkeepers | KEEP | `void-titan/shop/keeper, hall_bookie, trainer_coach .glb` | Good |

<a id="ss"></a>

## Saltwater Slam (volley)

21 to redo, 635 credits. Everything in frame needs redoing, including the four kids (one box body reused four times). The game plays a clip called Running from each kid (volley/world.js:112), so a new kid needs that clip or anim/ in the same change.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| SS-01 | Volleyball | REDO | `volley/world.js:384` | A 14-sided sphere with three painted stripes; in every frame | Beach volleyball with red, blue and yellow curved panels and stitched seams. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P1 |
| SS-02 | Spectator, man | REDO | `volley/world.js:326-337` | 102 cube people fill a third of the screen | Beach spectator man in a t-shirt and shorts cheering with both arms up. Voxel art style, clean cubes, bright toy colours, chunky proportions, A-pose, one character, no ground. | no | 40 | P1 |
| SS-03 | Spectator, woman | REDO | `volley/world.js:326-337` | Same cube people | Beach spectator woman in a sun dress and sunglasses clapping. Voxel art style, clean cubes, bright toy colours, chunky proportions, A-pose, one character, no ground. | no | 40 | P1 |
| SS-04 | Net and posts | REDO | `volley/world.js:304-315` | Box posts, plane net | Pair of wooden beach volleyball posts with red padded tops and a white net strung between them. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P1 |
| SS-05 | Scoreboard frame | REDO | `volley/world.js:319-321` | Three boxes round a canvas | Seaside scoreboard frame on two legs, coral pink painted wood, light bulbs round the edge, empty dark centre panel. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P2 |
| SS-06 | Bleachers | REDO | `volley/world.js:335` | Three long boxes | Three-row wooden beach bleacher section with striped awning. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P2 |
| SS-07 | Palm tree | REDO | `volley/world.js:230-234` | Stacked boxes | Leaning coconut palm tree with long fronds and two coconuts. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P2 |
| SS-08 | Parasol | REDO | `volley/world.js:239-244` | Stacked boxes | Open red and cream striped beach parasol on a pole. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P2 |
| SS-09 | Cooler | REDO | `volley/world.js:346` | Two boxes | Red picnic cooler box with a white lid and two soda bottles leaning on it. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P3 |
| SS-10 | Rooftop skyscraper A | REDO | `volley/world.js:266-267` | A box with window boxes | Tall city office tower with rows of lit yellow windows and a water tank on top. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P3 |
| SS-11 | Rooftop skyscraper B | REDO | `volley/world.js:266-267` | A box with window boxes | Art deco city tower with a stepped top and an antenna, lit windows. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P3 |
| SS-12 | Boardwalk lamp post | REDO | `volley/world.js:272` | A box | Wooden boardwalk lamp post with a string of warm festoon bulbs. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P3 |
| SS-13 | Seagull | REDO | `volley/world.js (gulls)` | Two white boxes | Seagull gliding with wings spread. Voxel art style, clean cubes, bright toy colours. Single object, centred, game-ready, no ground. | no | 25 | P3 |
| SS-14 | Sky with clouds | REDO | `volley/world.js (clouds)` | Clouds are clumps of boxes | Wide 2:1 painted summer sky over the sea, stylised blocky white cumulus clouds, bright blue gradient, clean horizon, no text. | no | 10 | P3 |
| SS-15 | Sponsor boards (6 on one sheet) | REDO | `volley/world.js:255, :323` | Text drawn on a canvas | Sheet of six stacked beach sponsor banners, each 4.4:1, retro painted style, for made-up brands: Mochi Cola, Clam Jam, Gull Air, Noodle Hut, Sun Goo, Crab Mart. | no | 10 | P4 |
| SS-16 | Kid: boy | REDO | `volley/models/boy.glb` | Looked at it: one box body reused four times, stray yellow seams on every edge | Athletic beach volleyball boy, short black hair, teal tank top and board shorts, barefoot. Voxel art style with fine cubes and clean baked colours, no outline lines, expressive face. A-pose, one character, plain grey background, game-ready. | yes | 60 | P2 |
| SS-17 | Kid: girl | REDO | `volley/models/girl.glb` | Same body as the boy, seams on the edges | Athletic beach volleyball girl, brown hair in a high bun, coral sports top and shorts, barefoot. Voxel art style with fine cubes and clean baked colours, no outline lines, expressive face. A-pose, one character, plain grey background, game-ready. | yes | 60 | P2 |
| SS-18 | Kid: blonde | REDO | `volley/models/blonde.glb` | Same body again | Tall beach volleyball girl, blonde pigtails, yellow sports top and white shorts, barefoot. Voxel art style with fine cubes and clean baked colours, no outline lines, expressive face. A-pose, one character, plain grey background, game-ready. | yes | 60 | P2 |
| SS-19 | Kid: ginger | REDO | `volley/models/ginger.glb` | Same body again | Lanky beach volleyball boy, ginger hair, round glasses, freckles, blue jersey and shorts, barefoot. Voxel art style with fine cubes and clean baked colours, no outline lines, expressive face. A-pose, one character, plain grey background, game-ready. | yes | 60 | P2 |
| SS-20 | Sand | REDO | `volley/world.js:284` | Code-made sand | Stylised voxel-art beach sand texture, warm cream with small shells and footprints. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P2 |
| SS-21 | Sea | REDO | `volley/world.js (sea cubes)` | Code-made cubes | Stylised voxel-art shallow sea water texture, turquoise with white foam flecks. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P2 |

<a id="dd"></a>

## D-Day (dday)

13 to redo, 485 credits. DD-01 to DD-04 (the guns and the three turret views) are image-to-3D: the real gun frames will be put in `C:/Users/r_jay/.claude/games-polish/tripo-inputs/dday-guns/`. Use them as the input and the prompt as the description.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| DD-01 | Twin .50 Browning mount | REDO | `dday/js/guns.js:40-93` | The closest thing to the player all game, made of boxes and cylinders. Use the real gun frames as image input | Twin M2 Browning .50 calibre aircraft machine guns on a shared mount, perforated cooling jackets, spade grips, ring sight, ammunition chutes, worn parkerised steel. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 50 | P1 |
| DD-02 | Ball turret interior | REDO | `dday/js/guns.js:95-105` | A torus and a ring | Inside frame of a B-17 Sperry ball turret seen from the gunner seat: round armoured glass port, curved aluminium ribs, rivets, chipped olive paint, open centre so the view stays clear. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 50 | P1 |
| DD-03 | Top turret dome | REDO | `dday/js/guns.js:106-113` | Boxes | B-17 top turret plexiglass dome frame seen from inside: curved aluminium ribs, sill with switches and a gunsight bracket, open glazing. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 50 | P1 |
| DD-04 | Tail gun position | REDO | `dday/js/guns.js:114-119` | Boxes | B-17 tail gunner position seen from the seat: framed rear glazing, armour plate sill, olive aluminium skin with stringers, oxygen hose. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 50 | P1 |
| DD-05 | B-24 Liberator | REDO | `dday/js/planes.js:74-290` | Code-built from lathes and boxes; nine in the sky | Consolidated B-24 Liberator heavy bomber, olive drab over grey, twin tail fins, four engines without propeller blades, gear up, D-Day invasion stripes. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| DD-06 | P-51D Mustang | REDO | `dday/js/planes.js:74-290` | Code-built | North American P-51D Mustang, bare aluminium with invasion stripes, bubble canopy, gear up, no propeller blades. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| DD-07 | P-38 Lightning | REDO | `dday/js/planes.js:74-290` | Code-built | Lockheed P-38 Lightning, twin booms, olive drab with invasion stripes, gear up, no propeller blades. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| DD-08 | Spitfire Mk IX | REDO | `dday/js/planes.js:74-290` | Code-built | Supermarine Spitfire Mk IX, green and grey RAF camouflage, roundels, invasion stripes, gear up, no propeller blades. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| DD-09 | 500 lb bomb | REDO | `dday/js/combat.js:58` | A capsule | WW2 American 500 lb general purpose bomb, olive drab with a yellow nose band, box tail fin. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| DD-10 | Parachutist | REDO | `dday/js/combat.js:65` | A canopy with nobody under it | WW2 American airman hanging in harness under a fully open cream silk parachute, flight jacket and boots, one object with the canopy. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P3 |
| DD-11 | Cloud deck | REDO | `dday/js/world.js:23-92` | Shader and canvas puffs | Top-down seamless texture of a solid overcast cloud deck seen from 20,000 feet at dawn, soft billows, warm light from one side, tileable both ways, photoreal. | no | 10 | P3 |
| DD-12 | P-47 Thunderbolt (escort) | REDO | `dday/models/dday-escort-fighter.glb` | Looked at it: flat grey, reads as untextured | Republic P-47D Thunderbolt, bare aluminium with panel lines, red cowl ring, US stars, D-Day invasion stripes, gear up, no propeller blades. Historically accurate, 1944, realistic weathered materials. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| DD-13 | Sea | REDO | `dday/js/world.js:23-92` | Shader disc | Top-down texture of the English Channel at dawn seen from 20,000 feet, dark steel-blue water with fine swell and light glitter, photoreal. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| B-17, Bf 109, Fw 190 | KEEP | `dday/models/` | Right shapes and paint. Plain up close, fine at the distances they fly |
| Night sky and city | KEEP | `dday/art/` | Real photographs (Poly Haven, NASA) |

<a id="bb"></a>

## Bakudan Bash (bomber)

16 to redo, 350 credits. The four animals, bomb, crate and lantern are Meshy models. The animals have no skeleton: rigging them is the cheapest big win here.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| BB-01 | Rig tanuki | REDO | `bomber/models/tanuki.glb` | Static mesh that bobs and squashes | No prompt: import bomber/models/tanuki.glb into Tripo and rig it as a biped. | yes | 20 | P1 |
| BB-02 | Rig kitsune | REDO | `bomber/models/kitsune.glb` | Static mesh | No prompt: import bomber/models/kitsune.glb and rig it as a biped. | yes | 20 | P1 |
| BB-03 | Rig neko | REDO | `bomber/models/neko.glb` | Static mesh | No prompt: import bomber/models/neko.glb and rig it as a biped. | yes | 20 | P1 |
| BB-04 | Rig usagi | REDO | `bomber/models/usagi.glb` | Static mesh | No prompt: import bomber/models/usagi.glb and rig it as a biped. | yes | 20 | P1 |
| BB-05 | Cherry tree | REDO | `bomber/main.js:97-99` | Pink icosahedrons on a cylinder | Japanese cherry blossom tree in full bloom, gnarled dark trunk, layered soft pink canopy, stylised kawaii game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| BB-06 | Torii gate | REDO | `bomber/main.js:92-93` | Cylinders and boxes | Vermilion Japanese torii gate with a black curved top beam and stone feet, stylised kawaii game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| BB-07 | Border wall block | REDO | `bomber/main.js:72` | A box with a flat cap | One cube-shaped Japanese garden wall block: white plaster body, dark wooden frame, grey tiled cap, stylised kawaii game art, tiles side by side. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| BB-08 | Power-up: extra bomb | REDO | `bomber/models.js:88-93` | All six power-ups are a box with a printed glyph | Kawaii collectible: a small round black bomb with a smiling face and a gold plus charm on a red cord. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BB-09 | Power-up: fire | REDO | `bomber/models.js:88-93` | Box with a glyph | Kawaii collectible: a small paper lantern holding a happy orange flame. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BB-10 | Power-up: speed | REDO | `bomber/models.js:88-93` | Box with a glyph | Kawaii collectible: a pair of wooden geta sandals with little white wings. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BB-11 | Power-up: kick | REDO | `bomber/models.js:88-93` | Box with a glyph | Kawaii collectible: a chunky red boot with a gold bell on it. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BB-12 | Power-up: shield | REDO | `bomber/models.js:88-93` | Box with a glyph | Kawaii collectible: an omamori charm, blue brocade with gold trim and a white knot. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BB-13 | Power-up: mega fire | REDO | `bomber/models.js:88-93` | Box with a glyph | Kawaii collectible: a golden firework shell with a star on the front and a sparkling fuse. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| BB-14 | Stone lantern | REDO | `bomber/models/pillar.glb` | Looked at it: a white blob with no stone texture; it is every pillar on the board | Japanese stone garden lantern, weathered grey granite with moss, carved window glowing warm, squat, stylised kawaii game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| BB-15 | Arena floor | REDO | `bomber/main.js:56-64` | Canvas-drawn texture | Stylised kawaii game texture of short spring grass with fallen cherry petals. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P2 |
| BB-16 | Outer ground | REDO | `bomber/main.js:65` | One flat dark green disc | Stylised kawaii game texture of a mossy Japanese garden floor with raked gravel patches. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Tanuki, kitsune, neko, usagi | KEEP | `bomber/models/` | Very good. They only need rigging (BB-01 to BB-04) |
| Bomb, crate | KEEP | `bomber/models/bomb.glb, crate.glb` | Good |

<a id="jb"></a>

## Juke Box Legend (jukebox)

11 to redo, 470 credits. Stage, drum kit, amp, fans and the singer stay. The other four band members are downloaded Sketchfab models with baked performances, so a new body also needs its performance retargeted.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| JB-01 | Note gem | REDO | `jukebox/js/track3d.js:119-122` | A lathe dome with a torus rim; hundreds per song | Rock guitar game note gem: faceted translucent dome set in a heavy chrome bezel with four claw prongs, white so the game can tint it. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| JB-02 | Fret catcher button | REDO | `jukebox/js/track3d.js:106-107` | Cylinder in a torus | Arcade guitar fret button: chunky chrome collar with knurled edge and a concave rubber cap, stage hardware look. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| JB-03 | Guitar-neck highway | REDO | `jukebox/js/track3d.js:43-101` | Boxes with a canvas texture | Long straight electric guitar fretboard section, dark ebony wood, pearl inlays, nickel frets, cream binding on both edges, no strings, tileable end to end. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| JB-04 | Strike bar | REDO | `jukebox/js/track3d.js:101` | A chrome box | Chrome guitar bridge bar with five saddles and visible screws, wide and low. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| JB-05 | Drumstick | REDO | `jukebox/js/drummer.js:51-53` | Cylinder plus sphere | Hickory drumstick with an oval tip and scuff marks. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| JB-06 | Drum stool | REDO | `jukebox/js/venue.js:110-111` | Two cylinders | Black padded drum throne on a chrome tripod. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P4 |
| JB-07 | Lead guitarist | REDO | `jukebox/models/band_guitar.glb` | Looked at it: washed-out, low-detail downloaded model | Rock lead guitarist, long dark hair, leather jacket over a band shirt, ripped jeans, boots. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| JB-08 | Bassist | REDO | `jukebox/models/band_bass.glb` | The bassist and the drummer are the same model: one man with a green mohawk, twice | Rock bassist woman, shaved sides, denim vest with patches, tattooed arms, combat boots. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| JB-09 | Drummer | REDO | `jukebox/models/band_drums.glb` | Same model as the bassist | Big friendly rock drummer, sleeveless shirt, headband, beard, shorts and sneakers. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| JB-10 | Keyboardist | REDO | `jukebox/models/band_keys.glb` | Looked at it: a crude blocky robot | Synth player woman, silver bomber jacket, round glasses, bobbed hair. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P3 |
| JB-11 | Venue sky and ground | REDO | `jukebox/js/show.js:72, venue.js:79` | A shader sphere and a flat box | Equirectangular 2:1 panorama of a night rock festival field, stage-lit haze, distant tents and floodlights, deep blue sky, photoreal, seamless left to right, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Singer | KEEP | `jukebox/models/band_singer.glb` | Acceptable |
| Stage, drum kit, amp | KEEP | `jukebox/models/venue_*.glb` | Good |
| Three fans | KEEP | `jukebox/models/venue_fan1-3.glb` | Good. Use them in place of the flat code-drawn crowd: no Tripo run needed |

<a id="tw"></a>

## Tidewall (source D:/_tidewall)

26 to redo, 735 credits. Castle, cannon, tower, kite, serpent, barrel and chest stay. Source is D:/_tidewall. The renderer refuses a knight or goblin without its named clips (render/models.js:35), so retarget those or move them to anim/ in the same change as the swap. OG Tower Defense uses copies of these files.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| TW-01 | Wall block | REDO | `render/look.js:237-243` | The walls you build all game are rounded cubes with sphere rivets | One cube-shaped block of castle wall: chunky hand-cut pale limestone, iron corner straps, stylised fantasy game art, tiles on all four sides. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| TW-02 | Battlement cap | REDO | `render/look.js:250-251` | Rounded box with four bumps | Square castle battlement cap with four merlons, pale limestone, stylised fantasy game art, sits on a cube wall block. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| TW-03 | Banner pole | REDO | `render/look.js:261-262` | Cylinder plus sphere | Medieval banner pole with a gilded spear finial and an iron bracket, no flag. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-04 | Builder hammer | REDO | `render/units.js (hammerGeometry)` | Code geometry | Chunky mason hammer with an oak handle and a steel head, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TW-05 | Torch | REDO | `render/units.js (torchGeometry)` | Code geometry | Medieval iron torch with a pitch-soaked wrap, unlit, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-06 | Cannonball | REDO | `render/units.js:150` | An icosahedron | Pitted black iron cannonball with a cast seam. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-07 | Pickup token | REDO | `render/bombs.js:100` | A cylinder | Thick gold game token with a raised bomb emblem and a rope-pattern rim. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-08 | Sea serpent hump | REDO | `render/full.js:43-44` | Half-tori and a stretched sphere (serpent.glb exists for the head: wire it in first, 0 credits) | Sea serpent body hump arching out of water, teal scales with a spined fin, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TW-09 | Fireship | REDO | `render/units.js:69` | The same ship model tinted orange | Small wooden fireship loaded with burning tar barrels, charred sails, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-10 | Gunboat | REDO | `render/units.js:69` | The same ship tinted grey | Squat armoured wooden gunboat with iron plating and two bow cannons, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-11 | Dreadnought (boss) | REDO | `render/units.js:69` | The same ship tinted black and scaled up | Huge three-deck black pirate man-of-war with a skull figurehead, rows of gun ports and torn purple sails, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| TW-12 | Lander | REDO | `render/units.js:58` | The same ship tinted green | Flat-bottomed wooden landing barge with a drop ramp and a goblin banner, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-13 | Grass tuft | REDO | `render/board.js:300-360` | Procedural tufts | Clump of coastal grass with a few small wildflowers, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-14 | Shore plant | REDO | `render/board.js:300-360` | Procedural | Low windswept coastal shrub growing between two pale stones, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P4 |
| TW-15 | Ship | REDO | `tidewall/assets/models/ship.glb` | Looked at it: crude voxel boat; it is the enemy all game | Wooden pirate sloop with one mast, cream patched sail, red pennant and cannon ports, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| TW-16 | Knight (you) | REDO | `tidewall/assets/models/knight.glb` | Looked at it: low-res voxel figure you can barely read | Small heroic knight with a white surcoat and a red plume, plate helmet, armour that can take a player colour. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P1 |
| TW-17 | Goblin | REDO | `tidewall/assets/models/goblin.glb` | Looked at it: low-res voxel figure | Mischievous green goblin raider with big ears, red leather jerkin and boots. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P1 |
| TW-18 | House A | REDO | `tidewall/assets/models/house_a.glb` | Looked at it: plain asset-pack house | Half-timbered fishing village cottage with a red tiled roof, chimney, window boxes and nets on the wall, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-19 | House B | REDO | `tidewall/assets/models/house_b.glb` | Looked at it: plain asset-pack house | Brick village cottage with a thick thatched roof, shutters and a barrel by the door, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-20 | Oak | REDO | `tidewall/assets/models/oak.glb` | Looked at it: a clump of flat leaf cards | Full oak tree with a thick trunk and a layered green canopy, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TW-21 | Bush | REDO | `tidewall/assets/models/bush.glb` | Looked at it: three green blobs | Dense flowering hedge bush with small white blossoms, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-22 | Rock, large | REDO | `tidewall/assets/models/rock_large.glb` | Looked at it: untextured grey blob | Large coastal boulder, layered pale stone with moss and barnacles, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TW-23 | Rock, small | REDO | `tidewall/assets/models/rock_small.glb` | Looked at it: untextured grey blob | Small cluster of coastal stones with lichen, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-24 | Bomb | REDO | `tidewall/assets/models/bomb.glb` | Looked at it: a plain black sphere | Cast iron pirate bomb with a riveted band, skull stamp and a rope fuse, stylised fantasy game art. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TW-25 | Island ground | REDO | `render/board.js:104-240` | Procedural | Stylised fantasy game texture of coastal meadow grass with sandy patches and tiny flowers. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P2 |
| TW-26 | Sea | REDO | `render/board.js:354` | Procedural | Stylised fantasy game texture of clear turquoise sea water with soft caustics and foam lines. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P2 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Castle | KEEP | `tidewall/assets/models/castle.glb` | Very good |
| Cannon, barrel, treasure chest | KEEP | `tidewall/assets/models/` | Good |
| Tower, kite, sea serpent | KEEP | `tidewall/assets/models/` | Good |

<a id="dr"></a>

## Drag Race + House of Cars (dragrace, houseofcars)

17 to redo, 465 credits. The listing cars, the sports car and the three fight-mode characters stay.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| DR-01 | Christmas tree (start lights) | REDO | `houseofcars/app.js:1603-1608` | A box with sphere lamps, stared at before every race | Drag strip start light tree: black steel pole with paired round lamp housings, visors over each lamp, cable and base plate. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| DR-02 | Track light pole | REDO | `houseofcars/app.js:1593-1594` | A cylinder with a box on top | Tall galvanised stadium light pole with a cross arm of four floodlights. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| DR-03 | Barrier wall section | REDO | `houseofcars/app.js:1590` | One long box with a canvas texture | Concrete race track barrier section with tyre scuffs, a catch fence on top and a blank sponsor panel, tileable end to end. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| DR-04 | Finish gantry | REDO | `houseofcars/app.js:1571-1578` | Cylinder posts, a box bar, canvas boards | Drag strip finish line gantry: steel truss spanning two lanes with two blank LED timing boards hanging from it. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| DR-05 | Grandstand | REDO | `houseofcars/scenery.js` | There is none; the strip runs through empty fields | Aluminium race track grandstand section, ten rows, roof canopy, empty seats, railings. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| DR-06 | Roadside tree A | REDO | `houseofcars/scenery.js:177` | Low-poly trees generated in code | Full broadleaf oak tree, realistic, game-ready foliage. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| DR-07 | Roadside tree B | REDO | `houseofcars/scenery.js:177` | Low-poly trees generated in code | Tall poplar tree, realistic, game-ready foliage. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| DR-08 | Circuit marker post | REDO | `houseofcars/dress.js:61-62` | Two boxes | White race track marker post with an orange reflective band and a rubber base. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| DR-09 | Circuit gantry | REDO | `houseofcars/dress.js:80-87` | Boxes | Race circuit overhead gantry, grey steel truss on two pillars with a blank banner and two cameras. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P3 |
| DR-10 | Showroom turntable | REDO | `houseofcars/app.js:655-659` | Cylinder with a torus rim; under every car | Round car showroom turntable, brushed dark steel with a recessed LED channel round the edge and a bevelled step. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| DR-11 | Lot display stand | REDO | `houseofcars/app.js:650, :685` | Box plinth behind a canvas panel | Freestanding dealership display totem, matte black steel frame with a blank illuminated panel and a low plinth. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| DR-12 | Template concept car | REDO | `houseofcars/data/meshes/SM_AutomotiveTP_Car.glb` | Looked at it: Unreal's blue placeholder pod, no detail | Original grand touring sports coupe, deep metallic blue, full headlights, grille, mirrors and alloy wheels, no badges. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 50 | P2 |
| DR-13 | Off-road buggy | REDO | `houseofcars/data/meshes/SM_Offroad_Body.glb` | Looked at it: Unreal's template roll cage | Desert race buggy body with a welded tube cage, body panels, roof lights and bucket seats, sand yellow and black, no wheels. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P3 |
| DR-14 | Asphalt | REDO | `houseofcars/app.js:1551` | Canvas noise | Photoreal drag strip asphalt texture, dark aggregate with laid-down tyre rubber. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P2 |
| DR-15 | Grass | REDO | `houseofcars/app.js:1542` | A flat green plane | Photoreal mown roadside grass texture, late summer. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P3 |
| DR-16 | Lot night sky | REDO | `houseofcars/app.js:388` | A gradient dome | Equirectangular 2:1 panorama of a city car lot at night, distant skyline lights, dark blue sky, photoreal, seamless left to right, no text. | no | 10 | P3 |
| DR-17 | Horizon hills | REDO | `houseofcars/scenery.js:354` | Hills generated in code | Equirectangular 2:1 panorama of low farmland hills and tree lines at dusk, photoreal, seamless left to right, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Seven listing cars | KEEP | `houseofcars/ listing_*.glb` | Real cars, look right |
| Sports car, glass, wheel | KEEP | `houseofcars/ SM_SportsCar*.glb` | Good |
| Buyer, Torque, Doc Fee | KEEP | `houseofcars/ fight models` | Good |
| Circuit mesh | KEEP | `houseofcars/data/track.glb` | NOT JUDGED: it renders black outside the game. Left as KEEP |

<a id="mb"></a>

## Minebot (minebot)

10 to redo, 320 credits. The whole game is dots and triangles on a 2D canvas. Make these, then render them top-down to sprites (what Résumé Squadron does) or move the field to three.js.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| MB-01 | Mining drone (you) | REDO | `minebot/index.html:117` | A yellow dot | Small industrial asteroid mining drone, yellow and black hazard paint, drill arm, two thrusters, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| MB-02 | Base station | REDO | `minebot/index.html:112` | A cyan circle with the word BASE | Compact round asteroid mining base station with docking bays, ore silos, antenna and cyan running lights, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 50 | P1 |
| MB-03 | Asteroid, large | REDO | `minebot/index.html:111` | A brown dot | Large cratered brown asteroid with gold ore veins breaking through the surface. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| MB-04 | Asteroid, medium | REDO | `minebot/index.html:111` | A brown dot | Medium jagged grey-brown asteroid with a split face and gold ore inside. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| MB-05 | Asteroid, small | REDO | `minebot/index.html:111` | A brown dot | Small rounded pitted asteroid with scattered gold flecks. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| MB-06 | Ore chunk | REDO | `minebot/index.html:111` | A 4 px yellow square | Cluster of raw gold ore crystals on a broken rock. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| MB-07 | Pirate raider | REDO | `minebot/index.html:115` | A red triangle | Small scrappy space pirate fighter, rusted red plating, mismatched wings, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| MB-08 | Armoured pirate | REDO | `minebot/index.html:115` | The same triangle with a white outline | Heavy space pirate gunship with bolted-on steel armour plates and a ram prow, red and grey, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| MB-09 | Defence turret | REDO | `minebot/index.html:114` | A green square | Automated twin-barrel defence turret on a hex platform bolted to rock, green status lights, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| MB-10 | Space backdrop | REDO | `minebot/index.html:109-110` | Black with 60 white pixels | Deep space background for a top-down game, faint teal and violet nebula, sparse stars, very dark so ships stand out, seamless both ways, 1:1, no text, no planets. | no | 10 | P2 |

<a id="tv"></a>

## Smashed TV (swarmbreak)

20 to redo, 680 credits. The room, the audience, the gun and every prize are primitives. The enemies are borrowed from Boss Ripper, so they are from the wrong game.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| TV-01 | Studio wall with door | REDO | `swarmbreak/index.html:63-65` | Boxes with sphere bulbs | Game show arena wall section with an open doorway, marquee light bulbs along the top, padded panels. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| TV-02 | Big screen frame | REDO | `swarmbreak/index.html:77-78` | A box behind a canvas | Giant studio video wall frame with chrome edges, spotlights and speaker stacks, empty black screen. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| TV-03 | Spectator A | REDO | `swarmbreak/index.html:91` | Audience is pastel pills: a capsule and a sphere each | Excited studio audience man seated, foam finger raised, loud shirt. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| TV-04 | Spectator B | REDO | `swarmbreak/index.html:91` | Pastel pills | Excited studio audience woman seated, both arms up screaming, big hair. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| TV-05 | Spectator C | REDO | `swarmbreak/index.html:91` | Pastel pills | Studio audience old man seated, holding popcorn, cardigan. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| TV-06 | Bleacher stand | REDO | `swarmbreak/index.html:94-95` | Boxes | Tiered TV studio audience stand section, black steps with neon edge strips and railings. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TV-07 | Host podium | REDO | `swarmbreak/index.html:650` | A cylinder | Game show host podium, round chrome base with a star emblem and marquee bulbs. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TV-08 | Contestant gun | REDO | `swarmbreak/index.html:226-230` | Boxes, a cylinder and three tori | Chunky retro-futuristic blaster with three glowing coil rings on the barrel, gunmetal and neon. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| TV-09 | Grunt | REDO | `swarmbreak/index.html:146` | Borrowed: a Boss Ripper shopkeeper coach, up to 220 of him | Berserk game show contestant in a torn sequin tracksuit and a cracked TV-shaped helmet. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P1 |
| TV-10 | Gunner | REDO | `swarmbreak/index.html:147` | Borrowed: a Boss Ripper knight boss | Armed stagehand security guard, riot helmet, headset, neon-striped body armour. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| TV-11 | Brute | REDO | `swarmbreak/index.html:148` | Borrowed: the Boss Ripper colossus | Hulking cyborg mascot, padded foam game show costume torn open over steel hydraulics. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| TV-12 | Orb enemy | REDO | `swarmbreak/index.html:152-160` | An icosahedron with cone spikes | Hostile flying TV camera drone with four rotor arms, a big red lens and spikes. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TV-13 | Mine | REDO | `swarmbreak/index.html:306` | Cylinder with a sphere eye | Flat round floor mine, gunmetal with hazard stripes and one red blinking eye dome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TV-14 | Prize: gold bars | REDO | `swarmbreak/index.html:285` | Three boxes | Small stack of three shiny gold bars with a red bow. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TV-15 | Prize: cash | REDO | `swarmbreak/index.html:286` | Four green boxes | Stack of banded green cash bundles, fictional currency. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TV-16 | Prize: new TV | REDO | `swarmbreak/index.html:287` | A box and a plane | 1980s wood-grain CRT television with rabbit ear antenna, screen glowing cyan. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TV-17 | Prize: toaster | REDO | `swarmbreak/index.html:288` | Two boxes | Chrome two-slot retro toaster with toast popping up. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TV-18 | Prize: power orb | REDO | `swarmbreak/index.html:289` | Icosahedron and a torus | Glass power-up orb held in a chrome gyroscope ring, white so the game can tint it. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TV-19 | Exit arrow | REDO | `swarmbreak/index.html:235` | A cone and a box | Big 3D game show arrow sign, green with marquee bulbs round the edge. Loud 1990s TV game show style, neon pink and cyan, chrome. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P4 |
| TV-20 | Studio floor | REDO | `swarmbreak/index.html:49-56` | Canvas-drawn floor | Top-down texture of a game show stage floor, glossy black tiles with a pink neon ring and a cyan star in the centre, 3:2, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Tank boss | KEEP | `swarmbreak/models/tank.glb` | Good |

<a id="ut"></a>

## Neon Undertow (undertow)

6 to redo, 165 credits. All outline polygons on a grid today. Glow can stay for effects; the ships and enemies should be models rendered to sprites.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| UT-01 | Player ship | REDO | `undertow/index.html (player)` | A triangle | Small arrowhead fighter with white edge lines and twin cyan engines. Glowing neon sci-fi, black glass body with bright edge lines, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| UT-02 | Drifter | REDO | `undertow/index.html:29` | A cyan outline square | Four-bladed drifting mine creature with cyan edge lines. Glowing neon sci-fi, black glass body with bright edge lines, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| UT-03 | Hunter | REDO | `undertow/index.html:30` | A red outline triangle | Three-pronged predatory dart with magenta-red edge lines. Glowing neon sci-fi, black glass body with bright edge lines, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| UT-04 | Dodger | REDO | `undertow/index.html:31` | A green outline pentagon | Five-finned evasive manta-like machine with lime green edge lines. Glowing neon sci-fi, black glass body with bright edge lines, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P1 |
| UT-05 | Gravity well | REDO | `undertow/index.html:32` | An orange 12-gon | Heavy gravity engine: concentric broken rings round a dark core with amber edge lines. Glowing neon sci-fi, black glass body with bright edge lines, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P1 |
| UT-06 | Backdrop | REDO | `undertow/index.html:130` | Blue grid lines on black | Dark abyssal sci-fi background for a top-down arcade game, deep indigo water-like nebula with faint caustic light, very dark, seamless both ways, 1:1, no text. | no | 10 | P2 |

<a id="sa"></a>

## School lab + arcade hall (school, arcade)

13 to redo, 390 credits. Three cabinets are good; three have broken textures. The hero avatars are covered under Boss Ripper.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| SA-01 | Tesla coil | REDO | `school/lab.js:62-66` | Stacked tori and cylinders | Victorian laboratory Tesla coil, cast iron base, copper windings on a tall column, polished toroid on top. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| SA-02 | Flask set | REDO | `school/lab.js:105-107` | Cylinders | Set of five alchemy flasks and beakers of different shapes on a brass stand, coloured liquids, glass tubing. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| SA-03 | Lab bench | REDO | `school/lab.js:101-102` | A box on three box legs | Long Victorian laboratory workbench, scarred oak top, cast iron legs, drawers with brass handles. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| SA-04 | Chalkboard | REDO | `school/lab.js:56` | A canvas on a plane | Large wooden-framed rolling chalkboard on castors, blank dark green slate, chalk tray. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| SA-05 | Scientist host | REDO | `school/POLISH.md lab-host` | Nobody greets you | Friendly eccentric old scientist, wild white hair, brass goggles, long lab coat over a waistcoat, rubber gloves, original character. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| SA-06 | Arcade door | REDO | `arcade/hall.js:101-105` | Boxes with a glow plane | 1980s arcade entrance door frame, chrome jambs with neon tube trim and a marquee top, open doorway. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| SA-07 | Neon wall piece | REDO | `arcade/hall.js:80-85` | Neon is thin glowing boxes | Wall-mounted 1980s neon sculpture: pink and cyan glass tubes forming a lightning bolt over a planet, on a black backing with clips and wires. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| SA-08 | Champion dais | REDO | `arcade/hall.js:112-113` | Cylinders with a torus | Round two-step stage dais for a trophy arcade cabinet, dark polished stone with a gold inlay ring. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| SA-09 | Arcade carpet | REDO | `arcade/hall.js:56` | Canvas-drawn carpet | Seamless top-down texture of a 1990s blacklight arcade carpet, dark navy with fluorescent planets, squiggles and stars, 1:1, tileable, no text. | no | 10 | P3 |
| SA-10 | Air hockey cabinet | REDO | `arcade/models/hockey.glb` | Looked at it: broken texture, scribbled cracks all over | Arcade air hockey table, glossy blue playfield, yellow neon rails and an overhead light bar. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| SA-11 | Neon fighter cabinet | REDO | `arcade/models/neon.glb` | Looked at it: broken texture, scribbled cracks | Upright 1990s fighting game arcade cabinet, gloss black with teal neon edges, lit marquee, joystick and six buttons, blank art panels. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| SA-12 | Retro cabinet | REDO | `arcade/models/retro.glb` | Looked at it: broken texture, scribbled cracks | Upright 1980s arcade cabinet, black with yellow and red racing stripes, CRT screen, one joystick and coin door. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| SA-13 | Hall walls and ceiling | REDO | `arcade/hall.js:65-67` | Gradient planes | Texture of a dark 1980s arcade interior wall, black acoustic panels with faint airbrushed neon geometry, seamless left to right, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Boss, claw and pinball cabinets | KEEP | `arcade/models/boss, claw, pinball .glb` | Good |

<a id="am"></a>

## Broke Astro Miner / Star Blast (starfighter/remix)

3 to redo, 75 credits. Mostly fine: the ships, rocks and planets are free CC0 models that hold up. Three things to redo.

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| AM-01 | Guard drone | REDO | `starfighter/remix/3d/drone.glb` | A community model of a cannon standing in for a drone | Small round guard drone with one gun barrel and three stabiliser fins. Stylised hard-surface sci-fi, worn painted metal, one consistent fleet style, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| AM-02 | Colony station | REDO | `starfighter/remix/view3d.js:82` | A flat sprite even in the 3D view | Orbital mining colony station with a habitat ring, docking arms and ore silos. Stylised hard-surface sci-fi, worn painted metal, one consistent fleet style, readable from directly above. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P2 |
| AM-03 | Backdrop | REDO | `starfighter/remix/art.js:178` | Painted in code | Deep space background for a top-down game, amber and violet nebula clouds, dense fine stars, dark overall, seamless both ways, 1:1, no text, no planets. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Five ships | KEEP | `starfighter/remix/3d/cinder, kite, maul, heron, bastion .glb` | Good models (free CC0) |
| Three asteroids | KEEP | `starfighter/remix/3d/rock0-2.glb` | Good |
| Seven planets and the gem | KEEP | `starfighter/remix/art/pc/world0-6.webp, gem.webp` | Good |

<a id="td"></a>

## OG Tower Defense (ogtd)

100 to redo, 2,700 credits. From tower-defense/ASSETS.md plan A: one model per single-element stage, one per pair and trio family, higher tiers shown by a shared plinth. UI icons are not here (they are images under the UI standard).

| # | Asset | Verdict | Where | What is wrong | Tripo prompt (paste as is) | Rig | Credits | Pri |
|---|---|:-:|---|---|---|:-:|--:|:-:|
| TD-01 | Fire tower 1 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a iron brazier tower, ember orange and charcoal palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TD-02 | Fire tower 2 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a stone forge tower with bellows, ember orange and charcoal palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-03 | Fire tower 3 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a furnace keep with glowing grates, ember orange and charcoal palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-04 | Fire tower PURE | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a little volcano fortress, ember orange and charcoal palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-05 | Water tower 1 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a stone well tower, sea blue and white stone palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TD-06 | Water tower 2 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a tiered fountain tower, sea blue and white stone palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-07 | Water tower 3 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a water wheel tower, sea blue and white stone palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-08 | Water tower PURE | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a whale-spout keep, sea blue and white stone palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-09 | Nature tower 1 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a sapling hut tower, leaf green and bark brown palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TD-10 | Nature tower 2 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a treehouse tower, leaf green and bark brown palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-11 | Nature tower 3 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a great oak tower, leaf green and bark brown palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-12 | Nature tower PURE | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a flowering giant tree tower, leaf green and bark brown palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-13 | Earth tower 1 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a boulder sling tower, sandstone and ochre palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TD-14 | Earth tower 2 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a stone fist tower, sandstone and ochre palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-15 | Earth tower 3 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a quarry tower with a crane, sandstone and ochre palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-16 | Earth tower PURE | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a sleeping mountain giant tower, sandstone and ochre palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-17 | Light tower 1 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a lantern post tower, ivory and gold palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TD-18 | Light tower 2 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a lighthouse tower, ivory and gold palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-19 | Light tower 3 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a sun mirror tower, ivory and gold palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-20 | Light tower PURE | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a star spire tower, ivory and gold palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-21 | Dark tower 1 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a owl perch tower, midnight purple and silver palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P2 |
| TD-22 | Dark tower 2 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a raven tower, midnight purple and silver palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-23 | Dark tower 3 | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a moon dial tower, midnight purple and silver palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-24 | Dark tower PURE | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower: a eclipse keep, midnight purple and silver palette, square footprint. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-25 | Fire+Water tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a steam kettle on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-26 | Fire+Nature tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a pepper plant on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-27 | Fire+Earth tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a anvil and bellows on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-28 | Fire+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a lightning rod on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-29 | Fire+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a candle wearing a wizard hat on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-30 | Water+Nature tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a wishing well with vines on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-31 | Water+Earth tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a geyser rock on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-32 | Water+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a icicle chandelier on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-33 | Water+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a bubbling cauldron on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-34 | Nature+Earth tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a mossy golem head on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-35 | Nature+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a heart blossom on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-36 | Nature+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a toadstool ring on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-37 | Earth+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a prism on a cairn on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-38 | Earth+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a powder keg mortar on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-39 | Light+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a two-faced mirror on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-40 | Fire+Water+Nature tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a ballista made of reeds on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-41 | Fire+Water+Earth tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a gatling water mill on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-42 | Fire+Water+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a weather vane on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-43 | Fire+Water+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a acid alembic on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-44 | Fire+Nature+Earth tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a pile driver stump on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-45 | Fire+Nature+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a firework bush on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-46 | Fire+Nature+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a scarecrow on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-47 | Fire+Earth+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a coin press on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-48 | Fire+Earth+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a pitch sprayer on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-49 | Fire+Light+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a rune bell on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-50 | Water+Nature+Earth tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a dandelion clock on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-51 | Water+Nature+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a wave shell horn on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-52 | Water+Nature+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a swamp pump on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-53 | Water+Earth+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a snow globe on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-54 | Water+Earth+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a mud catapult on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-55 | Water+Light+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a storm cloud on a pole on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-56 | Nature+Earth+Light tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a beehive on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-57 | Nature+Earth+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a root claw on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-58 | Nature+Light+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a comet slingshot on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-59 | Earth+Light+Dark tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a telescope beam cannon on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-60 | Prism tower | REDO | `ogtd/render/scene.js` | Borrows a cannon, tower or tree with a tint | Tower defence tower shaped as a six-colour carousel with a crystal prism roof on a square stone base. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 40 | P3 |
| TD-61 | Tier 2 plinth | REDO | `ogtd/render/scene.js` | Missing | Square tower base: two stone steps with two small banners, empty on top. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-62 | Tier 3 plinth | REDO | `ogtd/render/scene.js` | Missing | Square tower base: three grand stone steps with four banners and gold trim, empty on top. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-63 | Building scaffold | REDO | `ogtd/render/scene.js` | Missing | Square tower base: wooden construction scaffold with ropes and planks, empty on top. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-64 | Watchtower, fire texture | REDO | `ogtd/assets/models/tower.glb` | Same model with a flat tint | Retexture of tower.glb (import is free): ember orange and charcoal, fire theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-65 | Watchtower, water texture | REDO | `ogtd/assets/models/tower.glb` | Same model with a flat tint | Retexture of tower.glb (import is free): sea blue and white stone, water theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-66 | Watchtower, nature texture | REDO | `ogtd/assets/models/tower.glb` | Same model with a flat tint | Retexture of tower.glb (import is free): leaf green and bark brown, nature theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-67 | Watchtower, earth texture | REDO | `ogtd/assets/models/tower.glb` | Same model with a flat tint | Retexture of tower.glb (import is free): sandstone and ochre, earth theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-68 | Watchtower, light texture | REDO | `ogtd/assets/models/tower.glb` | Same model with a flat tint | Retexture of tower.glb (import is free): ivory and gold, light theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-69 | Watchtower, dark texture | REDO | `ogtd/assets/models/tower.glb` | Same model with a flat tint | Retexture of tower.glb (import is free): midnight purple and silver, dark theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-70 | Drum Cannon, fire texture | REDO | `ogtd/assets/models/cannon.glb` | Same model with a flat tint | Retexture of cannon.glb (import is free): ember orange and charcoal, fire theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-71 | Drum Cannon, water texture | REDO | `ogtd/assets/models/cannon.glb` | Same model with a flat tint | Retexture of cannon.glb (import is free): sea blue and white stone, water theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-72 | Drum Cannon, nature texture | REDO | `ogtd/assets/models/cannon.glb` | Same model with a flat tint | Retexture of cannon.glb (import is free): leaf green and bark brown, nature theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-73 | Drum Cannon, earth texture | REDO | `ogtd/assets/models/cannon.glb` | Same model with a flat tint | Retexture of cannon.glb (import is free): sandstone and ochre, earth theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-74 | Drum Cannon, light texture | REDO | `ogtd/assets/models/cannon.glb` | Same model with a flat tint | Retexture of cannon.glb (import is free): ivory and gold, light theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-75 | Drum Cannon, dark texture | REDO | `ogtd/assets/models/cannon.glb` | Same model with a flat tint | Retexture of cannon.glb (import is free): midnight purple and silver, dark theme, hand-painted stylised materials. | no | 10 | P3 |
| TD-76 | Regen troll | REDO | `ogtd/render/scene.js` | Goblin tinted | Little forest troll with a leaf growing out of his head and mossy shoulders. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| TD-77 | Healer | REDO | `ogtd/render/scene.js` | Knight tinted | Small mushroom cleric with a red spotted cap, robe and prayer beads. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| TD-78 | Mechanical | REDO | `ogtd/render/scene.js` | Knight tinted | Wind-up tin soldier with a big key in his back, painted tin, rosy cheeks. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| TD-79 | Time-lapse imp | REDO | `ogtd/render/scene.js` | A horror model (gaunt) next to a cute castle | Clockwork imp with a pocket watch for a chest, brass horns. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P2 |
| TD-80 | Boss: crowned giant | REDO | `ogtd/render/scene.js` | Knight, scaled up and tinted | Huge dangerous giant with a too-small gold crown and a patched tunic. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 70 | P2 |
| TD-81 | Fire guardian | REDO | `ogtd/render/scene.js` | Knight or bloated, tinted | Fire elemental guardian made of charred rock and lava seams. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| TD-82 | Water guardian | REDO | `ogtd/render/scene.js` | Tinted stand-in | Water elemental guardian made of blue glassy water with shells and coral armour. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| TD-83 | Nature guardian | REDO | `ogtd/render/scene.js` | Tinted stand-in | Nature elemental guardian made of braided branches, moss and flowers. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| TD-84 | Earth guardian | REDO | `ogtd/render/scene.js` | Tinted stand-in | Earth elemental guardian made of stacked sandstone boulders. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| TD-85 | Light guardian | REDO | `ogtd/render/scene.js` | Tinted stand-in | Light elemental guardian made of ivory armour plates and golden light seams. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| TD-86 | Dark guardian | REDO | `ogtd/render/scene.js` | Tinted stand-in | Dark elemental guardian made of violet smoke held in silver armour. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Full body, A-pose, arms 30 degrees out from the body, legs apart, one head, two arms, two legs, empty hands, plain grey background, game-ready, PBR textures. | yes | 60 | P3 |
| TD-87 | Spawn portal | REDO | `ogtd/render/scene.js` | A Kenney stone ring | Stone spawn portal arch with carved runes and an empty round opening. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-88 | Guardian shrine | REDO | `ogtd/render/scene.js` | Missing | Small shrine with six element stones in a ring round an altar. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-89 | Gold coin | REDO | `ogtd/render/scene.js` | Missing | Chunky gold coin with a castle emblem. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-90 | Essence crystal | REDO | `ogtd/render/scene.js` | Missing | Floating faceted essence crystal on a small stone ring. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-91 | Arrow projectile | REDO | `ogtd/render/scene.js` | A Kenney log, thinned | Short crossbow bolt with green fletching. Cute stylised fantasy, chunky proportions, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-92 | Broadleaf trees | REDO | `ogtd/assets/models/tree_*.glb` | Looked at it: flat untextured low-poly kit | Round leafy tree with a chunky trunk. Cute stylised fantasy, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-93 | Pine trees | REDO | `ogtd/assets/models/tree_pineRound*.glb` | Flat untextured kit | Chubby pine tree with layered boughs. Cute stylised fantasy, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-94 | Maze rocks | REDO | `ogtd/assets/models/rock_*A.glb, stone_smallA.glb` | Looked at it: flat untextured kit | Cluster of rounded mossy boulders. Cute stylised fantasy, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-95 | Bushes and mushrooms | REDO | `ogtd/assets/models/plant_bushDetailed.glb, mushroom_*.glb` | Flat untextured kit | Low bush with a group of red-capped mushrooms growing at its foot. Cute stylised fantasy, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-96 | Stump and log | REDO | `ogtd/assets/models/stump_round.glb, log.glb` | Looked at it: flat untextured kit | Mossy tree stump with a fallen log leaning on it. Cute stylised fantasy, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-97 | Campfire and pot | REDO | `ogtd/assets/models/campfire_stones.glb, pot_large.glb` | Flat untextured kit | Ring of campfire stones with an iron cooking pot on a tripod. Cute stylised fantasy, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-98 | Old statues | REDO | `ogtd/assets/models/statue_*.glb` | Looked at it: flat grey kit shapes | Weathered fantasy stone obelisk with carved runes and ivy. Cute stylised fantasy, hand-painted look, warm colours. Single object, centred, game-ready, PBR textures, no base, no ground, no text. | no | 25 | P3 |
| TD-99 | Grass ground | REDO | `ogtd/assets/models/ground_grass.glb` | Looked at it: a flat mint square | Cute hand-painted game texture of soft meadow grass. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P3 |
| TD-100 | Road | REDO | `ogtd/assets/models/ground_path*.glb` | Flat kit tiles | Cute hand-painted game texture of a packed earth path with pebbles. Seamless, tileable both ways, top-down, even light, no objects, no text. | no | 10 | P3 |

**Keep**

| Asset | Verdict | Where | Why |
|---|:-:|---|---|
| Castle, cannon, tower, barrel, chest, kite | KEEP | `ogtd/assets/models/` | Same files as Tidewall, same verdict. Goblin, knight, houses, oak, bush, rocks and bomb are REDO under Tidewall: copy the new files into ogtd/ too |

---

# Section 2: animation and ragdoll

Read in the code on 12-16, not play-tested. "AAA" here means three things: motion capture for how people move, a visible reaction where they were hit, and a body that falls with weight when they go down. All three already exist in [`anim/`](anim/README.md) and are live in two games.

## At a glance

| Game | Animates today with | Ragdoll today | Needed for AAA | Effort |
|---|---|---|---|---|
| Suds & Thunder | Mocap from `anim/` on rigged bodies | **Yes** (`anim/`) | Its own cast (ST-01 to ST-11). The animation is done | New models only |
| DON'T MOVE | Mocap from `anim/` (`severance/js/monsters.js:254`) | **Yes** (`anim/`, with limbs off) | The Giger bodies. The animation is done | New models only |
| Boss Ripper, heroes + minions | Meshy clips plus code springs | **Yes**, its own Verlet ragdoll (`view.js:675`, `ragdoll.js`) | Optional: move heroes to `anim/` so hits get partial physics like Suds | Medium |
| Boss Ripper, the 6 bosses | Code-driven bone offsets; the rigs have no fight clips (`bossanim.js`) | **No**: a scripted death | `anim/` on death and stagger | Medium |
| Saltwater Slam | A Running clip. Every bump, set, spike, dive and fall is arm and leg directions typed into code (`volley/world.js:145`): weak | **No**: being knocked down is a tilt | `anim/` for knockdowns, then mocap for jumps and spikes | Small to medium |
| Bakudan Bash | Nothing: the animals have no skeleton. They bob, squash, and spin away when hit (`bomber/main.js:271`, `:287`): weak | **No** | Rig the four (80 credits), then `anim/` | Medium |
| Smashed TV | One run clip per enemy; a kill makes them vanish in a burst | **No** | `anim/` on a small pool of deaths | Medium |
| Tidewall | Meshy walk, run, punch and slash clips; a kill is a white flash and a sink (`units.js:474`) | **No** | `anim/` knockout for goblins | Medium |
| OG Tower Defense | Meshy walk and run clips; enemies just disappear | **No** | `anim/` for bosses, guardians and a few deaths at a time | Medium |
| House of Cars, fight mode | Meshy clips, including a canned `Fall_Down` (`houseofcars/fight/cast.json`) | **No** | `anim/` hit and knockout. Closest to Suds, the easiest of the "no"s | Small |
| Juke Box Legend | Baked performances on the band, code-driven drumsticks, flat crowd | No, and **it makes no sense** (nobody falls) | The three fan models in the crowd, with a cheer clip | Small |
| School + arcade hall | Walk, run and wave clips on the hero avatars | No, and **it makes no sense** (no combat) | `walk` from `anim/` if the Meshy walk looks stiff | Small |
| Drag Race (the racing) | Vehicle physics | **Makes no sense**: no people | Squat on launch and body roll are the equivalent | - |
| D-Day | Aircraft, guns, falling planes | **Makes no sense**: aircraft | A wing coming off and tumbling on a kill. Props that spin (the DD prompts ask for no baked blades) | - |
| Résumé Squadron | Top-down sprites | **Makes no sense** | Banking frames for the planes, moving treads on the tank | - |
| Minebot | 2D shapes | **Makes no sense**: drones and ships | Ships break into pieces when destroyed | - |
| Neon Undertow | 2D shapes | **Makes no sense** | Models that shatter on death | - |
| Broke Astro Miner | Ships and rocks | **Makes no sense** | Hull pieces drifting after a kill | - |

## The concrete steps

Every "no" that should be a "yes" is the same five steps from `anim/README.md`:

1. `import {loadClips, clipUrl, Actor, createImpact} from '../anim/anim.js'` and `const clips = await loadClips(clipUrl('fight'), clipUrl('move'))`.
2. Per character, make `new Actor(THREE, root, clips)` **while the model is in its bind pose**, before any `AnimationMixer` touches it, and stop the game's own mixer on that model.
3. On a hit that does not kill: `actor.hit({part, dir, power})`. On a kill or a knockdown: `actor.knockout({part, dir, power})`. To stand up again: `actor.getUp()`.
4. Call `actor.update(dt)` every frame, also while they lie there.
5. Add the line from `anim/CREDITS.md` to the game's credits (the fight clips are CC BY: it is required).

Copy from `severance/js/monsters.js` (kills, severed limbs) or `brawler/view.js:102-145` (knockdown and get up). In the order worth doing them:

1. **House of Cars fight**: replace the `hit` and `down` clips played in `houseofcars/fight/fight.js:65-81` with `hit()` and `knockout()`. The bodies are already Meshy humanoids.
2. **Saltwater Slam**: in `poseRig` (`volley/world.js:145`) hand over to the Actor only for `state === 'down'`, with `dir` = the ball's velocity, and call `getUp()` when the rules say so. Once that works, replace the typed-in jump, spike and set poses with `jump`, `overhand` and `reach_up` from the `move` pack.
3. **Bakudan Bash**: rig the four animals (BB-01 to BB-04) and check one in `anim/demo/` first, because chibi proportions are unusual. Then replace the pop-and-spin at `bomber/main.js:286-287` with `knockout({dir: away from the blast, power: 1})`. It is drawing only, so online sync is untouched.
4. **Boss Ripper bosses**: in the `dying` state (`bossbody.js:87`) hand the rig to `knockout({power: 1})` with `groundY` at the arena floor; for stagger use `hit({part: 'head', power: 0.9})`. Test the colossus first. Seraph and Vharaxis have wings and tails, which the ragdoll does not know about.
5. **Tidewall**: at `render/units.js:469-478` (source in `D:/_tidewall`) replace flash-and-sink with `knockout` when a shot or bomb kills a goblin, `dir` = away from the impact, `groundY` = the board height under it, fade out after `onSettle`. Cap at 12 bodies.
6. **Smashed TV**: never ragdoll all 220. Keep a pool of 8 Actors (4 on a phone); on a kill near the camera, put a free one at the grunt's position and knock it back along the shot; the rest keep the burst.
7. **OG Tower Defense**: it already drops to 20 fps with 300 skinned enemies, so ragdoll only bosses, guardians and at most 6 ordinary deaths at once.

## Limits of the kit

- Humanoids with Mixamo bone names only. Four-legged and serpent creatures will not work.
- Ragdolls collide with a flat floor at `groundY`. No walls, and bodies do not collide with each other.
- On Meshy rigs the thumbs stick out of the fist during punches (open note in `brawler/POLISH.md`). Check for the same on the first Tripo character.

