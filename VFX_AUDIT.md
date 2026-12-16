# VFX audit: homemade effects, and what could replace them

2026-12-16. Every game folder, read for effects that are drawn by hand in code, each matched to a particle prefab from the VFX
packs the owner has bought (Hovl Studio, Piloto Studio, Lana Studio, Vefects Pixel Craft). Line numbers are on `main` as of this date
and will drift.

**Update, later on 2026-12-16:** the owner asked for these effects in the games. 28 are baked and ready in [`vfx/lib/`](vfx/lib/) (demo: `vfx/lib/demo/`); use those first. Raw pack files still never go in this repo.

**Licence gate.** This file names prefabs; it contains nothing from the packs. No texture, mesh, prefab, shader or converted data
from a pack is to be committed here until the owner has confirmed the licence allows it. The runtime and the converter are in
[`vfx/`](vfx/); converting and trying an effect locally is fine.

How sure each match is:
- **tested** = converted, played with `vfx/shuriken.js`, compared with Unity's own render of the prefab, and tried inside the game.
- **seen** = I looked at Unity's render of the prefab; not converted yet.
- **named** = matched from the pack's contents and the game code; look at it before committing to it.

Paths are relative to the packs' folder. `Piloto/` = `Piloto Studio/Elemental VFX Mega Bundle/`,
`Pixel/` = `Vefects/Pixel Craft VFX URP/VFX/`, `Lana/` = `Lana Studio/Environment VFX pack/Prefabs/`,
`Hovl/` = `Hovl Studio/AAA Projectiles Vol 1/Prefabs/`.

## Top 10, by how much better it would look

| # | Game | Effect today | Replace with | Sure | Effort |
|---|---|---|---|---|---|
| 1 | D-Day | plane blows up: 14 soft orange dots + 14 grey dots (`dday/js/combat.js:81`) | `Piloto/Fire/ExplosionAttacks_Fire.prefab` | tested | small: one call in `boom()`, scale about 13 |
| 2 | Bakudan Bash | bomb blast: three additive icosahedra per cell + 40 dots (`bomber/main.js:131`, `:138`, `:235`) | `Piloto/Fire/ExplosionAttacks_Fire.prefab`, small, one per flame cell | seen | medium: cap it, a long flame is many cells |
| 3 | Tidewall | cannonball explosion from the game's own dot pool (`tidewall/render/fx.js:213`) | `Pixel/Explosion Big/Particles/VFX_Explosion_Big_01_Color_Static.prefab` | seen | medium: fix in `D:/_tidewall` first |
| 4 | Resume Arkanoid | explosions: a 16-frame flipbook painted on a canvas at load (`games/resume-arkanoid.html:632`) | `Piloto/Fire/ExplosionAttacks_Fire.prefab` | seen | medium: top-down, check the scale |
| 5 | The lab | Tesla coils: arcs made of six thin boxes, re-jittered (`school/lab.js:53`) | `Piloto/Shock/ExplosionAttacks_ShockBlue.prefab` on each coil, every few seconds | tested | small: scale about 0.55; keep the arcs between bursts |
| 6 | Severance | gunshot wounds spray flat dark-red square points (`severance/js/fx.js:15`, `:35`) | `Piloto/Crimson/Blood Gore Hit 1.prefab` | seen | medium: must follow the Blood on/off option; keep the gibs |
| 7 | D-Day | flak burst: 1 orange dot + 4-8 grey dots (`dday/js/combat.js:91`) | `Piloto/Fire/Impact_Fire.prefab` (smoke, sparks, a flash) | seen | small |
| 8 | Tidewall | cannonball hits water (`tidewall/render/fx.js:177`) | `Pixel/Projectile Water Impact/Particles/VFX_Projectile_Water_Impact_01_Color_Static.prefab` | seen | small |
| 9 | Suds (brawler) | hit: a canvas star sprite + 5-9 stretched cubes (`brawler/view.js:528`) | `Pixel/Projectile Burst Impact/Particles/VFX_Projectile_Burst_Impact_01_Color_Static.prefab` | tested | very small: 1 emitter, 1 KB; tint it warm |
| 10 | D-Day | muzzle flash: one canvas sprite toggled on and off (`dday/js/guns.js:84`, `:133`) | `Piloto/Fire/MuzzleFlash_Fire.prefab` | seen | small |

## Per game

### The lab (school room) and the arcade hall

![Tesla coils today](vfx/audit/lab-tesla.webp)

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `school/lab.js:53-72`, `:105` | Tesla arcs: box segments on a random walk, redrawn every 0.1-0.25 s | `Piloto/Shock/ExplosionAttacks_ShockBlue.prefab`; alternative `Piloto/Shock/Spell_ElectricVortex.prefab` | tested / seen | high |
| `school/lab.js:75-90`, `:108` | flask bubbles: plain spheres moving up on a sine | `Lana/Bubbles/Swamp_bubbles_green.prefab`, one looping emitter per flask | named | medium |
| `school/lab.js:15-18` | glowing spills on the floor: radial gradients in the floor texture, nothing moves | add `Lana/Bubbles/Swamp_bubbles_green.prefab` over each stain | named | low-medium |
| `arcade/hall.js:127` | light beams whose opacity pulses on a sine | keep; a mesh light shaft is the right tool | - | - |
| `school/lessons/*` | no particle effects | - | - | - |

### D-Day (`dday/`, three.js WebGPU build)

![D-Day explosion today](vfx/audit/dday-explosion.webp)

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `dday/js/combat.js:81-87` (called from `main.js:73`, `:323`, `:328`, `:335`) | explosion: gradient-dot sprites, additive fire + grey smoke | `Piloto/Fire/ExplosionAttacks_Fire.prefab` | tested | very high |
| `dday/js/combat.js:91-99` | flak burst | `Piloto/Fire/Impact_Fire.prefab` | seen | high |
| `dday/js/guns.js:10`, `:84`, `:133` | gun muzzle flash: a canvas sprite | `Piloto/Fire/MuzzleFlash_Fire.prefab` | seen | medium-high |
| `dday/js/combat.js:106-110` | round strikes a plane: one dot for 0.22 s | `Piloto/Fire/Impact_Fire.prefab` at about a third of the flak size | seen | medium |
| `dday/js/combat.js:133-138` | smoke and fire behind a damaged plane: a dot every 0.035-0.09 s | a looping smoke emitter with rate over distance, textures from `Piloto/Fire/Impact_Fire.prefab` | named | medium |
| `dday/js/combat.js:70-78` | bombs landing under the cloud: big orange dots | `Piloto/Fire/Update/Fire_OrbExplosion.prefab`, very large | seen | low-medium |
| `dday/js/world.js:73-92`, `:109` | clouds streaming past: canvas puff sprites | keep; they read fine | - | - |

### Suds, the brawler (`brawler/`, voxel, three r128): Pixel Craft first

![Brawler hit today](vfx/audit/brawler-hit.webp)

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `brawler/view.js:528-544`, `:547` | hit: star sprite + stretched cubes | `Pixel/Projectile Burst Impact/Particles/VFX_Projectile_Burst_Impact_01_Color_Static.prefab` | tested | medium-high |
| `brawler/view.js:548` | block: the same star in pale blue | `Pixel/Magic Impact/Particles/VFX_Magic_Impact_01_Mask_Static.prefab`, tinted | seen | medium |
| `brawler/view.js:549` | a prop breaks: the same star in brown (plus voxel debris) | `Pixel/Dust/Particles/VFX_Dust_04_Mask_Bunch.prefab`; keep the debris | seen | medium |
| `brawler/view.js:550` | ground slam: the same star in white + camera shake | `Pixel/Explosion Small/Particles/VFX_Explosion_Small_02_Mask_Static.prefab` | named | medium |
| `brawler/view.js:471`, `:493`, `brawler/debris.js` | voxels knocked off fighters and props | keep; this is the game's look | - | - |

### Volley (`volley/`)

Effects are drawn on a 2D canvas over the 3D scene, so a port means playing them in the three.js scene from `volley/world.js`.

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `volley/main.js:142` | super slam: 40 dots + a full-screen flash (`:589`) | `Piloto/Fire/Update/Fire_OrbExplosion.prefab` | seen | high |
| `volley/main.js:129`, `:138`, `:140`, `:146` | sand kicked up by dives, digs and the ball landing: tan dots | `Pixel/Dust/Particles/VFX_Dust_04_Mask_Bunch.prefab`, tinted sand | seen | medium |
| `volley/main.js:131-134`, `:139`, `:141`, `:143` | contact bursts: coloured dots | `Pixel/Magic Impact/Particles/VFX_Magic_Impact_01_Mask_Static.prefab`, tinted per event | seen | medium |
| `volley/main.js:365`, `volley/world.js:381`, `:528` | ball trail (10 circles) and glow (a pulsing sphere) | a world-space emitter on the ball; a real ribbon needs trails, which the runtime does not do yet | named | low |

### Bakudan Bash (`bomber/`, three.js WebGPU)

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `bomber/main.js:138-141`, `:235-245` | blast cells: three additive icosahedra and a floor quad | `Piloto/Fire/ExplosionAttacks_Fire.prefab`, small, smoke thinned with an overrides file | seen | very high |
| `bomber/main.js:131`, `:106-127` | blast sparks and debris from a homemade quad pool | the same effect replaces the sparks; keep the crate debris | seen | high |
| `bomber/main.js:133`, `:220`, `:267` | puffs: a stone landing, a player knocked out | `Pixel/Dust/Particles/VFX_Dust_04_Mask_Bunch.prefab`, tinted | seen | medium |
| `bomber/main.js:230-231`, `bomber/models.js:74` | fuse spark: a sphere + dots | a looping spark emitter from `Piloto/Fire/MuzzleFlash_Fire.prefab` | named | low-medium |
| `bomber/main.js:253` | item sparkle | `Pixel/Magic Impact/Particles/VFX_Magic_Impact_01_Mask_Static.prefab` | named | low |

### Severance (`severance/`)

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `severance/js/fx.js:15`, `:35-44` (called `severance/js/main.js:272`) | blood: `THREE.Points` in flat dark red | `Piloto/Crimson/Blood Gore Hit 1.prefab`; with Blood off, desaturate to the existing bone colour | seen | very high |
| `severance/js/world.js:130`, `:273`, `severance/js/main.js:135` | gunshot: a point light and nothing visible at the barrel | `Piloto/Fire/MuzzleFlash_Fire.prefab` | seen | high |
| `severance/js/fx.js:47-56`, `severance/js/main.js:275` | gibs: icosahedra | keep, and add the blood hit at the cut | - | - |
| `severance/js/fx.js:131`, `:138` | cracked glass and blood on the lens (screen space) | keep; these are not particles | - | - |

### Resume Arkanoid (`games/resume-arkanoid.html`)

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `games/resume-arkanoid.html:632-665`, `:721` | explosions and the boss kill: canvas-painted flipbook + glow + chips | `Piloto/Fire/ExplosionAttacks_Fire.prefab` | seen | high |
| `games/resume-arkanoid.html:328-356` | flak bursts: five copies of one flipbook frame | `Piloto/Fire/Impact_Fire.prefab` | seen | high |
| `games/resume-arkanoid.html:301-317` | missile exhaust: a glow quad + one smoke frame every 0.06 s | looping emitter, rate over distance, textures from `Piloto/Fire/Impact_Fire.prefab` | named | medium |
| `games/resume-arkanoid.html:838`, `:915` | muzzle glow and hit glow: radial gradients | `Piloto/Fire/MuzzleFlash_Fire.prefab`, `Hovl/Flash and hits/Hit 6 blue fire.prefab` | seen | medium |
| `games/resume-arkanoid.html:747`, `:822-824` | shock rings; smoke when low on lives | ring from `Piloto/Fire/ExplosionAttacks_Fire.prefab`; smoke as for the missiles | named | low-medium |

### Juke Box Legend (`jukebox/`)

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `jukebox/js/track3d.js:216-235` | note-hit sparks (instanced octahedra) and rings, 3D highway | `Hovl/Flash and hits/Hit 6 blue fire.prefab`, tinted per lane | seen | medium-high |
| `jukebox/js/scene.js:325-360` | the same hit flash, sparks and ring in the other renderer | same | seen | medium |
| `jukebox/js/track3d.js:233-235` | star power sparks | `Piloto/Disco/CS_Impact_Disco.prefab` | seen | medium |
| `jukebox/js/duet/screen.js:470`, `:650` | duet note bursts on a 2D canvas | keep; this screen has no three.js scene | - | - |

### Boss Ripper (`void-titan/`)

It already has its own prefab-driven particle player (`void-titan/fx.js`), so it is the lowest priority here. What is still homemade:

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `void-titan/view.js:332` | `zap()`: beams and lightning between two points | needs a beam/line renderer; not something this runtime does yet | - | - |
| `void-titan/view.js:336` | ground rings: a flat `RingGeometry` | `Hovl Studio/Magic circles/Prefabs/`, pick per boss | named | medium |
| `void-titan/view.js:783-792` | weapon swing trails: a ribbon mesh | keep until the runtime has trails | - | - |
| `void-titan/view.js:298-315` | hit starbursts, made crisp and flat on purpose so they never cover the fight | keep; this was a deliberate choice | - | - |
| `void-titan/gore.js`, `void-titan/bossblood.js` | cartoon blood with decals and pools, tied to the gore setting | keep; `Piloto/Crimson/Blood Gore Hit 1.prefab` could add to big hits | seen | low |

### Drag race and House of Cars (`dragrace/`, `houseofcars/`)

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `houseofcars/drag_fx.js:73-181` | tyre smoke at launch: one quad pool with a canvas puff texture | the smoke layers only of `Piloto/Fire/Impact_Fire.prefab` (skip the rest with `--overrides`), driven by the existing slip values | seen | medium |
| `houseofcars/effects.js:64` on | tyre smoke on the circuit: soft sprites | same effect, same work | seen | medium |
| `dragrace/garage_ui.js:108` | nitrous: the button glows, nothing happens at the car | `Lana/SpeedBoost/SpeedBoost_front.prefab`, or `Piloto/Fire/MuzzleFlash_Fire.prefab` at the exhausts | named | medium-high |
| `houseofcars/weather.js` | rain and light shafts, already modelled on an authored effect | keep | - | - |

Do not use `Piloto/Disco/SmokeBomb_Disco_*` for smoke: despite the name it is a disco ball.

### Minebot (`minebot/`)

A 2D canvas of circles and rectangles (`minebot/index.html:87-95`), with no particle effects and no three.js scene. Nothing to port
until it is drawn differently.

### Tidewall (`tidewall/`, source of truth `D:/_tidewall`): Pixel Craft first

All of these are methods of the game's own pool in `tidewall/render/fx.js`, so each can be swapped on its own.

| Where | What it is | Best match | Sure | Gain |
|---|---|---|---|---|
| `tidewall/render/fx.js:213` (called `tidewall/render/bombs.js:278`, `:308`) | explosion | `Pixel/Explosion Big/Particles/VFX_Explosion_Big_01_Color_Static.prefab` | seen | very high |
| `tidewall/render/fx.js:177`, `:261` | water splash and foam ring | `Pixel/Projectile Water Impact/Particles/VFX_Projectile_Water_Impact_01_Color_Static.prefab` | seen | high |
| `tidewall/render/fx.js:297`, `:315` | a burning castle's flames and smoke | `Pixel/Factory Smoke/Particles/Loop/VFX_Factory_Smoke_01_Color_Loop_Static.prefab` | named | medium-high |
| `tidewall/render/fx.js:153` | cannon muzzle | `Piloto/Fire/MuzzleFlash_Fire.prefab` | seen | medium |
| `tidewall/render/fx.js:243`, `:321` | dust when a wall block lands; puffs | `Pixel/Dust/Particles/VFX_Dust_04_Mask_Bunch.prefab` | seen | medium |
| `tidewall/render/fx.js:253` | bubbles when a ship sinks | `Pixel/Bubble/Particles/VFX_Bubble_01_Color_Bunch_Movement.prefab` | seen | low-medium |
| `tidewall/render/fx.js:234`, `:267`, `:310` | stone chunks, planks, scorch marks | keep; meshes and decals | - | - |

## Notes for whoever applies these

1. Keep the game's own trigger, shake and sound. Replace only the drawing: `vfx.play(name, {position, scale})`.
2. Pixel Craft prefabs convert almost exactly. Piloto's convert well but lose UV panning, distortion and mesh layers, so look at
   each one in the game and thin it with `--overrides` if it is too bright.
3. On the WebGPU build of three, additive effects blend in linear space and read brighter and hazier. Start with `gain: 0.7`.
4. Call `vfx.warm(renderer, scene, camera)` behind the loading screen, or the first explosion hitches while shaders compile.
5. Over a bright sky additive fire washes out. Where the old effect's dark smoke mattered (a plane going down), keep that smoke.
