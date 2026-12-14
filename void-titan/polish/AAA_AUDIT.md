# BossRipperPro - AAA audit and burn-down list (2026-12-11)

The owner, 12-11: *"we're going to polish this so much that it doesn't look like it's made by AI ... Everything has to be polished
to absolute AAA quality. And if not, then let's make a list and burn it down."*

This is that list. It was written by driving the real game headless and LOOKING at every frame, then reading the code behind
what looked wrong. Nothing here is a guess: each item names the frame it was seen in, or the file and line it was read from.
Where a number was measured it says so; where something was not measured it says that too.

## How the evidence was made (and how a tick re-makes it)

    py void-titan/polish/tools/aaa_capture.py                  # all three screens, ~25 min
    py void-titan/polish/tools/aaa_capture.py --only phone     # one screen; the other screens' frames are kept

- Screens: `desk` 1280x640 keyboard, `tall` 390x844 touch, `phone` 800x400 touch. 215 frames, written to
  `void-titan/polish/out/aaa/<screen>_<nnn>_<moment>.png` (that folder is git-ignored: re-run the tool to get them back; the frame
  numbers below are from the 2026-12-11 run and stay stable while the walk is unchanged). `manifest.json` lists every frame, every
  moment the game does not offer on a screen (ABSENT, with the reason) and the feel numbers.
- Walk: first-visit title flight, title, hub (idle, walking, the walk-in, every door and every station's screen), pit hall (flip,
  hi-lo, slots, trainer), credits, profile and its back-up code, hero select, boss select, bets, one Cosmic Champion fight through
  the real menus (intro, mid-fight, a special, a super, 11 % health, the boss death, victory), pause, settings, move list, defeat,
  training, team versus (start, fight, ring-out, results); desk also shoots intro / mid / death for the other five bosses.
- The game is served from the worktree on 127.0.0.1; under automation hub.js stays offline, so nothing touched the production lobby.
- On `tall` the in-fight screens are ABSENT: the TURN SIDEWAYS card covers the fight (that is item aaa-rotate-pauses).

## Feel numbers (measured 2026-12-11, headless Chromium, local server)

| what | number | read |
|---|---|---|
| keydown (F, light) to the first frame the hero acts | median 21.6 ms, max 33.3 ms (12 samples) | fine: 1-2 frames. Keep it there. |
| page load to the game ready | 2.3 s desk, 1.4-2.5 s tall, 1.3 s phone | fine on a local server; unmeasured on a real network |
| first visit: title flight before the title card | 18.6 s (READ cinema.js:22 `FLIGHT=18.6`), the first ~4 s an empty fog floor | dead time, see aaa-dead-time |
| PLAY press to the hero standing in the hub | 2.6 s desk, 2.3-2.8 s tall, 0.4 s phone (models already cached) | dead time, see aaa-dead-time |
| FIGHT (boss select) to the bets card | 140-476 ms | fine |
| boss model load when a fight starts | 0 ms for 5 bosses, 53 ms Vharaxis (preload queue works) | fine |
| frame time, hub and a 3-hero fight | median 16.7 ms, p95 16.8 ms, 0 frames over 33 ms | headless is vsync-capped at 60 Hz: says only "no hitch here"; phone cost is `phone_fps.py`'s job |
| hit-stop | heavies only (hold >= 0.06 s), at most one per 0.6 s, capped 0.12 s (READ cinema.js:66-69); lights and mediums get none | see aaa-hitstop-lights |
| screen shake | on 'k' impact events scaled by amount, and random while a boss is in its intro (READ view.js:921, view.js:978) | the intro shake is under the name card and bloom; no separate item |
| portrait phone, local fight under TURN SIDEWAYS | sim time 1.97 s -> 4.98 s in 3 s, `paused` false | the fight runs while the player cannot see or pause it: aaa-rotate-pauses |

## Not on this list on purpose (in flight on other branches)

Boss-death finale with gore and a coin fountain; low-HP limb loss; the 20 % slower pace and longer jumps; the dynamic
platform-fighter camera with crits and cinematic angles; more boss animation with damage states and shimmering boss blood; minion
ragdolls; effects facing the wrong way when turned away. Where an item below touches one of those lanes it says CHECK FIRST.

Items that are also on AAA_BACKLOG.md say so (`backlog: <id>`), so the loop burns one entry, not two.

## The burn-down list (ordered by player impact)

Sizes: S = one tick, M = two to four ticks, L = a week of ticks or an art job.

### P0 - the fight cannot be read

**aaa-super-whiteout** - Fight, Cosmic Champion stage (every super, every CPU super)
- Wrong: during supers the whole middle of the screen goes white and nobody can find their own hero or the boss. Seen in
  `desk_047_champ_intro_early` (INFERNO 0.7 s into the intro), `desk_051_champ_super_early`, `desk_052_champ_super_late`,
  `desk_053_champ_lowhp`, `desk_055_champ_death_2.2s`, `phone_052_champ_lowhp`, `desk_065_vs_fight` (versus, GODSTORM). A huge
  white sun disc sits right behind the boss on the Champion stage and blooms on its own (`desk_048_champ_intro_mid`).
- Why non-AAA: a AAA fight never loses the player's silhouette; a white-out on your own button press reads as an unfinished
  effects pass.
- Fix: run the Seraph treatment (STAGES `bloomCap`, the 7f1015b fix) on the Champion and the versus arena; dim or move the sun disc
  so it is not behind the boss's body; cap the super exposure flash.
- Size: S. backlog: glow-audit-stages (this is its worst stage).
- Done when: `seraph_probe.py --boss champion --secs 60 --runs 2` shows no frame over 5 % white; the same probe on a versus match
  with 4 CPUs; a super frame shows the hero's outline.
- [x] SHIPPED 2026-12-11 8662d23 (Champion part): STAGES champion bloomCap .15 and the sunset sun's core gold (#ffcf8a) instead of white. `seraph_probe.py --boss champion --secs 60 --runs 2`: before max 15.5 %, 16 of 123 frames over 5 % (supers mid-fight; the ABSOLUTE ZERO frame all white); after max 16.5 %, 9 of 152 over 5 %, ALL inside the first 6 s (boss intro), none after it. The intro white left is the boss's own spotlight cone from its sun-wheel (backlog champion-intro-beam) plus CPU specials in the intro (cpu-specials-intro). Frames: polish/out/aaa-super-whiteout (before_intro_5.2: boss pale on a white disc; after_intro_5.3: boss in full colour). NOT done: the versus arena probe (backlog versus-white-probe).

**aaa-center-stack** - Fight HUD, every boss, every screen
- Wrong: the top-centre 540x230 px holds the boss title, the HP bar, status chips, the TEAM pips, TEAM SURGE [T], the bet chip,
  the CROWD meter, the intro name card, the tutorial card, every move banner and the damage numbers, all over the boss's head.
  `desk_048_champ_intro_mid` (name card on bar, chips and title: three text layers), `desk_049_champ_mid` (tutorial on SHATTER on
  TEAM SURGE), `desk_070_knight_intro_mid` (name card + HUNDRED PALMS + subtitle), `desk_086_colossus_intro_mid`,
  `phone_048_champ_mid` (TUTORIAL on DUO STRIKE on the bar).
- Why non-AAA: stacked text is the strongest "nobody art-directed this" tell; the boss's face is the thing to watch.
- Fix: lanes. Row 1: boss name + bar + chips on one line. Banners get a lane at ~28 % height that never holds two at once (see
  aaa-banner-lanes). The intro name card REPLACES row 1 while it shows. The tutorial gets a lane under the hero cards (left). The
  bet chip and crowd meter move beside the coin pill.
- Size: M. backlog: boss-namecard-overlap, tutorial-card-place, caption-buttons-tall (all three are instances of this).
- Done when: a DOM overlap gate (bounding boxes of #bossname card, banners, #tutor, .dmg, the HUD rows) over a scripted 30 s fight
  at desk, phone and 920x1000 reports 0 intersections; added to check.py; the six intro frames read clean.

- [~] PART SHIPPED 2026-12-11 c7e91ce (intro name card): the card sits in its own lane under the boss bar and banners drop below it while it shows; namecard_probe.py 6/9 runs overlapping -> 0/9. Still open: banner lane (aaa-banner-lanes), tutorial lane (SHIPPED 2026-12-11 69e6d91: the card sits under the party cards; tutor_probe.py 6/6 runs overlapping -> 0/6), bet chip + crowd meter by the coin pill, the full DOM overlap gate in check.py (backlog center-stack-gate).

**aaa-rotate-pauses** - Portrait phone, every fight
- Wrong: TURN SIDEWAYS is CSS only (READ index.html:187 and :247). The fight keeps running underneath: measured sim time 1.97 s ->
  4.98 s in 3 s with the card up, `paused` false. In `tall_048_champ_mid` the CPUs land DUO STRIKE and the staked bet plays out
  behind the card; the MENU button is covered, so the player cannot pause either (aaa_capture could not tap #pause).
- Why non-AAA: the game plays itself, with your money on it, while telling you to wait.
- Fix: in a local fight, portrait = pause (the menu pause path) until landscape; online, keep the card but say the fight goes on.
  Tell the player BEFORE bets: the Boss Gate sheet and the bets card say "turn sideways to fight" on a portrait phone.
- Size: S.
- Done when: a 390x844 Playwright fight shows S.t advancing < 0.02 s over 2 s while #rot shows, and resuming on a landscape resize;
  a 390x844 bets frame carries the line.
- [~] PART SHIPPED 2026-12-11 ce91589 (the pause): a local fight on an upright touch phone holds still behind TURN SIDEWAYS (app.paused, keys released, no menu drawn under the card) and runs again when the phone turns back; online the card adds "Online: the fight keeps going while you turn." polish/tools/rot_probe.py (390x844 touch, Knight, then turned to 844x390 through CDP): before S.t +1.33 s in 2 s under the card, after +0.00 s; after turning +1.52 s in 1.5 s, card gone, no menu left open; frames read (polish/out/rot_probe). Still open: the "turn sideways to fight" line on the Boss Gate sheet and the bets card (backlog rotate-warn-bets); the online note is not yet seen in a frame (rotate-online-frame).

**aaa-banner-lanes** - Fight callouts
- Wrong: team callouts (SHATTER!, TEAM SURGE!, FIRST BLOOD!, DUO STRIKE!, COUNTER!, LEVEL 2) and the boss's own attack tells
  (HALO RINGS, DEVOUR, HUNDRED PALMS) use the same dark bar in the same slot and replace each other within a second
  (`desk_049` - `desk_053`, `desk_075_seraph_mid`, `desk_083_vharaxis_mid`). The boss tell, which says how to survive ("jump
  THROUGH the hoops"), is the one that gets covered.
- Why non-AAA: the warning you need and the pat on the back you do not look the same.
- Fix: boss tells keep the centre lane in a red/threat style and win every tie; team callouts go to a smaller side lane, queued,
  0.8 s minimum each, merged when they repeat.
- Size: M.
- Done when: a 60 s CPU fight log shows no two callouts in one lane at once and no team callout over a live boss tell; frames.
- [~] PART SHIPPED 2026-12-11 1abcd24 (the lanes): sim tell() tags boss tells; the view keeps tells in #warn (threat-red edge) and every other banner in #warn2 under it, 0.8 s minimum, repeats merged. polish/tools/banner_probe.py, 3 bosses x 45 s: tells covered 9 -> 0, callouts replaced inside 0.8 s 65 -> 0, wrong lane 0; sim.tells.test.mjs. Still open: two tells at once (backlog tell-queue), the tutorial card over the tell (tutor-yields-tell), the probe as a check.py row (banner-gate).

**aaa-numbers-lane** - Damage numbers
- Wrong: damage numbers rise into the HUD and over the banners: a column of "18"s from the walkway to the top edge in
  `desk_052_champ_super_late` and `phone_052_champ_lowhp`; numbers printed on the HALO RINGS subtitle in `desk_075_seraph_mid` and
  on DEVOUR in `desk_083_vharaxis_mid`.
- Why non-AAA: numbers are garnish; on top of the instructions they become noise.
- Fix: numbers live in the play area (clamped below the HUD rows), are drawn under banners, and a tick of the same source merges
  (backlog dmg-numbers does the merge).
- Size: S. backlog: dmg-numbers (merging); this item is the lane and the draw order.
- Done when: the aaa-center-stack gate also checks .dmg vs HUD and banners (0 intersections); frame.
- [x] SHIPPED 2026-12-11 ddbf830 (lane and draw order): numbers_probe.py shows 0 HUD overlaps and 0 painted over a banner at 1280x640, 920x1000, 800x400 (before: 116/0/386 and 56/93/361). Merge half (dmg-numbers) still open.

**aaa-cpu-super-moments** - CPU allies
- Wrong: CPUs fire supers in the boss intro (`desk_047` INFERNO at 0.7 s, `desk_070` HUNDRED PALMS under the name card) and during
  the boss death (`desk_055_champ_death_2.2s`: ABSOLUTE ZERO and a NO MANA tag over the kill).
- Why non-AAA: the two moments the game stages for the player are stolen by an ally's light show.
- Fix: no CPU super start while `boss.state` is `intro` or `dying`; prefer openings (backlog cpu-super-timing has the rule for the
  intro; extend it to the death). Does not touch the finale itself.
- Size: S. backlog: cpu-super-timing. CHECK FIRST the finale branch does not already gate this.
- Done when: a sim test (3 seeds x 150 s): 0 CPU super starts in intro or dying; CPU 2-hero win times within the current band.
- [x] SHIPPED 2026-12-12: no CPU special, super or team surge while boss.state is intro or dying. sim.cpustage.test.mjs (3 seeds x 3 bosses): 191 / 131 starts before, 0 / 0 after; intro_quiet_probe.py 41 casts -> 0; 60 seeded 2-CPU champion fights: wins 60 -> 59, mean 39.9 -> 39.8 s.

**aaa-tutorial-first-fight** - First fight of a new save
- Wrong: the first-ever boss fight is also the tutorial, with two CPUs already landing supers; the MOVE card waits for A/D and
  sits over the HUD and banners for the whole fight if you do not walk (`desk_049` through `desk_055`, `phone_048`, `phone_052`).
  The yellow hint chip "Break the guard with light hits" adds a third teacher (`phone_052`).
- Why non-AAA: teaching while the screen is on fire teaches nothing; AAA onboarding holds the world while it teaches.
- Fix: a 60 s first-run lesson in the Training Grounds (move, jump, light/medium/heavy, one special) before the Boss Gate opens,
  or: in the first fight the boss and CPUs idle until steps 1-2 are done. One teacher at a time.
- Size: M.
- Done when: a new-save Playwright run shows no CPU super and no boss attack before tutorial step 2 is done; the tutorial card never
  intersects a banner (center-stack gate).
- [x] SHIPPED 2026-12-12 (3252a13): the boss and CPU specials wait through MOVE and JUMP (20 s cap, SKIP ends it); the training-grounds lesson was not built; CPU allies' normal hits continue (backlog lesson-cpu-hold-fire).

**aaa-low-hp-feedback** - Fight, your own hero
- Wrong: at 11 % health the only sign is the thin bar on the hero card (`desk_053_champ_lowhp`, `phone_052_champ_lowhp`): no screen
  edge, no heartbeat, no colour change.
- Why non-AAA: danger must be felt at the edge of vision, not read from a 4 px bar.
- Fix: a red edge pulse that grows under 30 %, a heartbeat layer on the music bus, the card bar pulses. Not limb loss (in flight).
- Size: S.
- Done when: an 11 % frame's 40 px border is measurably redder than a full-health frame of the same moment; the audio graph holds the
  heartbeat node only while under 30 %.
- [~] PART SHIPPED 2026-12-12 f0605fc (visual half): red edge vignette + pulsing card rim under 30 %; lowhp_probe.py border +56..67 levels at 3 sizes, red on the plant. Still open: heartbeat audio (backlog low-hp-heartbeat), red stages (low-hp-red-stages).

**aaa-leftover-gore** - Every fight after the first
- Wrong: limbs and floor blood from the last fight lie on the floor of the next one before a single hit: yellow stick limbs and
  blood in the training room (`desk_062_training`, `desk_063_training_hit`) and in versus (`desk_064_vs_start`). READ gore.js:509:
  a new fight clears the boss's splats and wounds only; deck splats, severed chunks and drops are cleared only when gore is 0
  (gore.js:506, :582).
- Why non-AAA: state leaking between matches reads as a bug.
- Fix: a new fight clears deck splats, chunks and drops too (resetAll minus settings).
- Size: S. CHECK FIRST h-limbs / h-gore.
- Done when: at fight start `chunks.length === 0` and deck splats 0 (page evaluate), and a training frame shows a clean floor.
- [x] SHIPPED 2026-12-12: a new fight clears cut-off pieces, deck blood, drops and pending boss decals (gore.js clearFloor);
  gore_carry_probe.py rematch / next boss / training: 6+4+6 pieces and 99-260 deck splats carried over before, 0 after.

**aaa-blood-sprites** - Fight blood look
- Wrong: blood draws as flat red "virus" splats (a disc with satellite dots) floating mid-air, some a fifth of the screen wide
  (`desk_050_champ_special`, `desk_052_champ_super_late`, `desk_066_vs_ringout` dead centre), plus flat red ellipse "petals".
- Why non-AAA: clip-art shapes on a 3D scene; it reads as rose petals and stickers, not blood.
- Fix: in-air blood as velocity-stretched lit droplets; the big splat shape only as a decal on surfaces; cap on-screen splat area.
- Size: M. CHECK FIRST h-blood ("shimmering boss blood") and h-gore: if either replaced the sprite, close this as done.
- Done when: in the `desk_052` moment the splat sprites cover < 3 % of the frame (pixel mask of the splat colour); frame pair read.

**aaa-ringout-moment** - Team versus
- Wrong: a ring-out is a tiny "K.O." near the buttons (`desk_066_vs_ringout`, `desk_067_vs_ringout_after`); nothing at the edge
  the fighter left from.
- Why non-AAA: the platform-fighter's biggest moment has no payoff.
- Fix: a blast burst at the exit point, a short global hold, the loser's stock pip pops, an announcer line. No camera work (that
  is the h-cam lane).
- Size: S.
- Done when: a 3-frame strip at 0 / 0.2 / 0.6 s shows the burst at the exit edge; the stock pip animates.
- [x] SHIPPED 2026-12-12 (ee7877d): edge blast with RING OUT and the name, lost stock pip pops; ringout_probe.py. No separate announcer voice line.

### P1 - it looks assembled, not art-directed

**aaa-one-ui-kit** - Every menu
- Wrong: three UI dialects. (1) Ornate gold-and-teal framed panels and buttons (title, pause, gate, results). (2) Flat rounded
  purple panels with Tailwind-default colours (pit hall `desk_018_station_pit`, mods `desk_026_station_workshop`, bet rows
  `desk_045_bets`, versus steppers `desk_028_station_versus`, training panel `desk_062_training`). (3) Plain dark HUD boxes.
  Measured: 295 literal Tailwind default palette colours in the game's sources (index.html 99, sim.js 86, bets.css 40, shop.js 31,
  view.js 21), e.g. the base `.card button` is #c4b5fd / #1b1140 / #8b5cf6 (index.html:153-154).
- Why non-AAA: Tailwind violet next to hand-made frames is the textbook "AI made this" tell.
- Fix: one token set in theme.css (ink, bronze, gold, teal, threat red, team red/blue); every panel is the framed panel; small
  controls (+/-, MAX, tabs, steppers) get a framed mini-button; delete the old purple `.card button` base.
- Size: L.
- Done when: a lint test counts Tailwind default hexes in UI files (index.html, *.css, hallui/betsui/mods_ui/shop/versus.ui.js) = 0;
  pit hall, mods, bets and versus setup frames show the framed kit.

**aaa-emoji-icons** - Abilities, statuses, items, slots, HUD buttons
- Wrong: system emoji as icons: 86 emoji in sim.js (88 ability `ic:` entries), status chips (main.js:310 `🧊 FROZEN`, `🔥 BURN`),
  shop items (`desk_011_station_armory`: trophy, spiral, phone...), slots reels (`desk_035_pit_slots_spin`), the fight's G/H/J
  buttons (`desk_049` bottom right), hero badges in versus (`desk_028`). 133 emoji across 9 source files.
- Why non-AAA: emoji differ per OS and are the clearest AI-made tell next to painted frames.
- Fix: one icon atlas in the frame's style (SVG or painted, sources recorded) for abilities, statuses, items, slot symbols.
- Size: L. backlog: ability-icons (the 66 specials only; this widens it to every emoji).
- Done when: a lint test finds 0 emoji code points (U+1F300-1FAFF, U+2600-27BF) in shipped UI and sim strings; frames on Windows
  and a phone match.

**aaa-roster-art-match** - Heroes
- Wrong: the 22 heroes are CC0 community models with their own proportions, texel density and render style (credits:
  `desk_038_credits` - "Shaolin man", "Hooded Merchant in Purple Robe", "Elves Archer"); two are untextured capsule mannequins
  (Doodle white, Sketch gold: `desk_042_hero_select`, `desk_043_hero_select_turning`).
- Why non-AAA: a lineup that looks like an asset-store search result.
- Fix: a shared character look (rim light, grade, one outline weight), heights and texel density normalised, worst outliers
  replaced (Meshy is pre-approved); the two stick heroes get a real ink/paper treatment or leave the roster until they have one.
- Size: L. backlog: stick-look.
- Done when: a table of hero height and texel density per hero within +-15 %; `lineup.py` frame of all 22 read; no hero renders
  with an untextured default material.

**aaa-default-hero** - Hero select, a new save (DONE 2026-12-12, fbda02f)
- Wrong: solo hero select opens on Doodle, the white stick mannequin (`desk_042_hero_select`, dot 21 of 22); the next press shows
  Sketch, the gold one. A newcomer's first hero is the least finished one. CPU Doodle also turns up in boss fights
  (`desk_087_colossus_mid`).
- Why non-AAA: the first impression is a placeholder.
- Fix: a new save opens on a flagship hero (Storm or Blade); CPUs never pick the stick heroes until aaa-roster-art-match lands.
- Size: S.
- Done when: a fresh-context select frame shows a modelled hero; a CPU-pick test over 200 fights picks no stick hero.

**aaa-world-style** - Stages and hub props
- Wrong: every stage is a neon Tron grid floor (`desk_049`, `desk_071`, `desk_079`) under a synthwave sky with black slab
  "Stonehenge" silhouettes; the Knight's citadel is untextured boxes with flat window squares (`desk_070`); floating platforms are
  flat translucent purple slabs (`desk_071_knight_mid`, `desk_079_sovereign_mid`); the hub's training dummy is a beige capsule,
  the notice board and theatre sign are plain boxes (`desk_014_door_training`, `desk_020_station_theatre`) beside a
  photo-real armory pod.
- Why non-AAA: five art bibles in one frame; primitives next to scanned models read as greybox.
- Fix: a one-page art bible (palette, materials, line weight) and bring outliers to it: per-stage floor materials (stone, gilt,
  obsidian) with inlaid lines instead of the grid; modelled platforms; modelled hub props.
- Size: L. backlog: seraph-floor, knight-floor-grid (two of the floors).
- Done when: a prop list with source per prop; 0 untextured primitive meshes under the hub and stage roots (scene walk in the page);
  per-stage frames read.

**aaa-low-res-textures** - Bosses and the select backdrop
- Wrong: the Cosmic Champion's armour shows chunky texel blocks at fight distance (`desk_063_training_hit`, scale mail and
  shoulder); the Colossus rock behind hero select is smeared (`desk_042_hero_select`).
- Why non-AAA: blurry or blocky textures at the size the player sees them are the first thing a reviewer zooms into.
- Fix: check each boss texture's size and compression; re-export at 2K where under; set anisotropy from
  `renderer.capabilities.getMaxAnisotropy()`.
- Size: M.
- Done when: a page-side table of every boss/backdrop texture: width >= 1024 and anisotropy >= 4; crop pair before/after.
- [ ] MEASURED 2026-12-13: boss maps are already 1024 px (roughness 512), anisotropy 1; anisotropy 16 made no visible change on the face-on Champion, and its blocks are painted into the base colour map (backlog BLOCKED champion-boss-blocky). The Colossus smear behind hero select was not looked at.

**aaa-hub-lighting** - Hub
- Wrong: the hub is a flat purple disc with chalk lines, a bright cyan neon rim and a black void with a few dots
  (`desk_002_hub_idle`); every station is lit the same; nothing moves except the heroes.
- Why non-AAA: a home screen should feel like a place; this reads as a level blockout.
- Fix: a lighting pass (a key, a rim, a practical light per station, height fog), a floor material, a sky with depth, a few
  ambient effects (embers by the pit, motes at the gate).
- Size: M.
- Done when: a before/after frame pair read; the luminance spread across the hub floor rises (std-dev measured on the same crop);
  hub frame time on `phone_fps.py` within +1 ms.

**aaa-hub-labels** - Hub signs and labels
- Wrong: one place, two names: the portal's sign says RIFT GATE while its label and sheet say BOSS GATE (`tall_002_hub_idle`,
  `desk_008_station_gate` kicker "THE RIFT GATE"). Labels float off their objects: SETTINGS SHRINE sits on the portal
  (`desk_002`), the player's name tag sits on BOSS GATE (`desk_006_door_gate`); the HUD strip hides the RIFT GATE sign
  (`desk_006`, `desk_007_walkin_gate`).
- Why non-AAA: signs that disagree look unplanned.
- Fix: one name per station (sign = label = sheet heading); labels anchored at their station's top; the name tag hides when a
  label is within 40 px; the HUD strip sits clear of the gate sign.
- Size: S.
- Done when: hub_tour checks each label's centre projects inside its station's screen box and no label/tag pair overlaps, at 3
  screens; sign text == label text (string test).
- [x] SHIPPED 2026-12-13 (969b39b): one name for the gate, label carries the online line, name tag gives way; hub_tour.py now fails on a tag over a label or a missing gate/shrine label. Not added: the check that each label projects inside its station's screen box.

**aaa-hub-npcs-clip** - Hub
- Wrong: the hub's CPU heroes walk through the player (`desk_014_door_training`: three bodies in one spot) and stand half off
  the edge (`desk_006`).
- Why non-AAA: bodies passing through each other is a classic unfinished tell.
- Fix: a separation steer between hub avatars.
- Size: S.
- Done when: over 60 s in the hub the minimum distance between any two avatars stays >= 0.6 m (logged).
- [x] SHIPPED 2026-12-13 (25964fd), CPU sparrers only: hubspace_probe.py 0.00 m -> 1.10 m hero-sparrer, 0.80 m between the sparrers. Player-to-player overlap online is not steered.

**aaa-copy-voice** - Every menu
- Wrong: the copy is jokes on every button: SOLO (BRAVE OR LONELY), QUICK PLAY: FIND ME SOME BLEEDING (wraps to two lines,
  `desk_008`), JOIN THE SLAUGHTER, COUCH CO-OP (SHARING BLOOD) (`desk_013`); a wall of gag items: Participation Trophy, Corporate
  Hug, Meditation App Subscription, Passive-Aggressive Gauntlets (`desk_011`); kickers that repeat the heading (THE PARTY BOARD /
  PARTY BOARD, THE THEATRE / THEATRE, `desk_013`, `desk_020`); "Place your bets, pit fans!" under PLACE YOUR BETS (`desk_045`).
- Why non-AAA: uniform quippy filler on every surface is exactly how generated copy reads; AAA keeps buttons plain and puts the
  voice in a few chosen places.
- Fix: a voice guide: buttons are plain verbs (SOLO, QUICK MATCH, JOIN, COUCH CO-OP), humour lives in flavour lines and boss
  barks; item names in-world; a kicker says where you are, never repeats the title.
- Size: M. WAITING ON RJ for the voice (it is his game's tone).
- Done when: a string gate: no button label over 18 characters or wrapping at 800x400, no kicker equal to its heading; RJ signs the
  copy sheet.

**aaa-dev-speak** - Player-facing text written for developers
- Wrong: "Offline: the game server cannot be reached, so the online buttons are greyed. Everything else works." on every sheet,
  including the Theatre, which has no online buttons (`desk_020_station_theatre`); "The mod builder is not switched on yet on
  this page (it has no mod relay address)" (`desk_026`); an item tag reading BUTTON ("BUTTON: gulp 45 mana", `desk_011`); "fires
  at once, 12 to recover" with no unit (`desk_060_movelist`); training "press something", "f = frame pressed, held for n frames"
  (`desk_062`); profile values "none yet", "some locked" and a clock time as a stat (`desk_022_station_notice`).
- Why non-AAA: the player is reading the developer's notes.
- Fix: the offline line only where online buttons exist, as a short "Offline" badge; hide the shared-mods section without a relay;
  ACTIVE instead of BUTTON; frames with a unit ("12 frames"); empty states with a dash or art.
- Size: S.
- Done when: a string gate on rendered text finds none of those strings; frames.
- [x] SHIPPED 2026-12-13 (polish/tools/devspeak_probe.py: red 24 on the old code, PASS at 1280x640 and 800x400): a short OFFLINE badge only
  on sheets with online buttons, no chat or shared list without a mod relay, ACTIVE items, frames named, a dash for empty profile values,
  heroes counted, the save clock gone.

**aaa-money-one-name** - Currency everywhere
- Wrong: one currency, four names and two numbers: gold (shop "80 gold", hero card "0g"), coins (coin pill, trainer "180 coins",
  "coins picked up"), purse (pit hall, bets), wallet ("wallet total 493"). The victory card shows two totals at once: "wallet total
  493" and PURSE 523 (`desk_057_results_victory_settled`), 521 / 536 (`tall_056`), 482 / 497 (`phone_056`).
- Why non-AAA: two different totals for one wallet on one card looks like a bug.
- Fix: one word (GOLD) and one number: the final total after bets, with the +N lines above it.
- Size: S. backlog: gold-one-readout (the fight HUD half).
- Done when: no player-facing string says coins/wallet/purse; the victory card holds exactly one total and it equals
  `__sbf.wallet.get()`.
- [x] SHIPPED 2026-12-13 (25d8889): GOLD on every screen, one total on the victory card (polish/tools/money_probe.py). The fight HUD half stays in gold-one-readout.

**aaa-overflow-panels** - Profile, shop, results, tall boss select
- Wrong: the profile is taller than 640 px: its top frame and BACK are cut (`desk_022`, `desk_041_profile_badcode`), and at
  800x400 BACK is off-screen (`phone_022`); the victory card is clipped top and bottom at 800x400 (`phone_056`); BACK TO THE HUB
  floats over the shop's item cards at every size (`desk_011`, `tall_011`, `phone_011`); on 390x844 boss select the walkway slab
  cuts the boss in half at the waist (`tall_043_boss_select`).
- Why non-AAA: clipped frames and buttons on content are the cheapest polish failures to spot.
- Fix: panels capped at the viewport with an inner scroll and a fade; the shop gets a footer bar; the tall select camera frames
  the boss above the walkway.
- Size: M. backlog: end-card-scale, end-buttons-phone, align-gate-more (they cover the gate; this lists the screens).
- Done when: align_sweep covers profile, shop, versus results and the tall boss select at all 5 aspects and passes.
- [~] PART SHIPPED 2026-12-14 (d05cc2c): the profile is inside the screen with no button on a stat. Shop, versus results and the tall boss select not checked by this tick.

**aaa-bets-buttons-visible** - Bets card on phones
- Wrong: at 800x400 the bets card shows no button at all: PLACE and NO BET are below the fold with no scroll hint (`phone_044_bets`);
  at 390x844 NO BET is missing and a half-width greyed PLACE BETS sits alone (`tall_044_bets`).
- Why non-AAA: a screen with no visible way forward.
- Fix: a sticky footer: NO BET (primary while nothing is staked) and PLACE; rows compress on short screens.
- Size: S.
- Done when: at 3 screens #bpSkip and #bpGo are fully inside the viewport with no scrolling (add to align_sweep); frames.

**aaa-bets-every-fight** - Flow: boss select to fight
- Wrong: every boss fight, and every retry, stops on the full PLACE YOUR BETS card (`desk_045_bets`; menu_flow.py: "every fight
  opens on the PLACE YOUR BETS card"); its kicker says THE PIT although you came from the Boss Gate.
- Why non-AAA: a mandatory extra screen between "fight" and fighting is dead time on the most-used path.
- Fix (needs RJ): a BET chip on boss select that opens the card only when asked and remembers the last stake; FIGHT goes straight
  in.
- Size: S. WAITING ON RJ: bets opening every fight was a design call.
- Done when: boss select to the fight is one press (menu_flow step count); the bets card still reachable.

**aaa-focus-ring** - Every menu
- Wrong: the focus ring is a 3 px cyan outline plus glow drawn around buttons that already have an ornate gold frame (double frame,
  `desk_005_hub_pause`, `desk_008`, `desk_013`), and the first button is pre-focused when a menu is opened by mouse or touch
  (READ theme.css:72, index.html:258).
- Why non-AAA: a browser focus ring on a game button breaks the illusion.
- Fix: focus = the frame brightens with a small marker, shown only for keyboard/pad navigation; no auto-focus ring on pointer open.
- Size: S.
- Done when: a pointer-opened pause frame has no outline; menu_flow's keyboard focus check ("kf") still passes.
- [x] SHIPPED 2026-12-13 (53ec4c1, polish/tools/focus_probe.py).

**aaa-saved-toast** - Everywhere
- Wrong: a green SAVED pill pops at the bottom right after every bet, every coin flip, in fights over the super button
  (`desk_047`, `desk_031_pit_flip_mid`, `desk_061_results_defeat`), and on the very first frame of a first visit before anything
  happened (`desk_first_001_title_flight_1s`).
- Why non-AAA: autosave chatter in a mobile-web style pill.
- Fix: a small spinning save glyph on menus only, after a fight or a purchase; never during a fight or on first load.
- Size: S.
- Done when: in a scripted fight #saveTick never shows while #hud is visible; 0 shows on a first-visit load.
- [x] SHIPPED 2026-12-13 (5011847): a spinning ring in the lower left, menus only, after a fight or a purchase; polish/tools/savemark_probe.py.

**aaa-pit-hall-panel** - Pit hall
- Wrong: a generic modal: the hub's labels and your name tag show through it (`desk_018`, "Auditor" behind the panel), its height
  jumps per tab, the slot reels swap emoji with no spin (`desk_035`), "COIN FLIP" wraps on 390x844 while the other tabs do not, and
  the joystick and HERO bar stay live under it (`tall_018_station_pit`).
- Why non-AAA: the casino corner of the hub is the plainest screen in the game.
- Fix: the framed kit (aaa-one-ui-kit), one fixed panel height, reels that scroll with motion blur and land one by one, hub
  controls hidden while open.
- Size: M.
- Done when: panel height equal across the four tabs (measured); a 3-frame slots strip shows motion; no hub control visible behind.

**aaa-defeat-tone** - Defeat card
- Wrong: DEFEATED uses the same gold heroic title and layout as VICTORY (`desk_061` vs `desk_057`).
- Why non-AAA: losing should feel different, and say what to try next.
- Fix: an ash/red palette and a low sting; one tip from what happened ("the boss had 90 % left: try the Frost freeze").
- Size: S.
- Done when: the defeat title colour differs from victory's; a tip line is present; frame pair.
- [x] SHIPPED 2026-12-13 (c23846c): ash-red panel and title on a loss, one tip picked from the fight (defeat.js, defeat.test.mjs, polish/tools/defeat_probe.py). The low sting already played.

**aaa-results-structure** - Victory / defeat cards
- Wrong: results are sentences with brackets ("+340 XP (11 team moves). 28 coins picked up (wallet total 493). LEVEL UP: 3"), two
  unlabelled XP bars (hero "L1" and player "LEVEL 3"), tags repeating the first sentence, "0 min 22 s" (`desk_057`).
- Why non-AAA: a payoff screen should count up, not read like a log line.
- Fix: rows with count-ups (time, XP, gold, team moves), one labelled player-level bar, hero mastery labelled as such, time as
  0:22.
- Size: M. backlog: results-screen (adds per-hero stats and a grade; do both in one pass).
- Done when: no brackets in #end text; each row counts up (3-frame strip); align_sweep PASS.

**aaa-dead-time** - Title to hub
- Wrong: PLAY to the hero standing in the hub takes 2.6 s desk and 2.3-2.8 s tall on a local server (feel table); the first-visit
  title flight runs 18.6 s and its first ~4 s are an empty fog floor and diamonds (`desk_first_001`, `desk_first_002`).
- Why non-AAA: two dead seconds on the most-pressed button; an opening shot with nothing in it.
- Fix: load the hub behind the title so PLAY is a cut; start the flight on a subject (the Colossus or the crew) and trim it.
- Size: M.
- Done when: hub_tour press-to-hub <= 800 ms at desk and tall; the 1 s flight frame shows a subject.

### P2 - finish and consistency

**aaa-type-scale** - All text
- Wrong: measured on screen: the bets card uses 9 sizes from 9 px to 28 px (three lines at 9 px, 13 at 10 px); the hub hint line
  and labels sit at 10 px (9 elements); the sources declare 22 px sizes, 8 px and 9 px among them.
- Why non-AAA: random sizes and 9 px text read as unplanned and fail on phones.
- Fix: a 6-step type scale in theme.css; minimum 11 px desktop, 12 px touch.
- Size: M.
- Done when: a computed-style scan of title, hub, bets, shop and fight HUD at 3 screens: <= 8 distinct sizes, none under 11 px.

**aaa-controls-help-stale** - Settings
- Wrong: the controls text says "F hit, G H J specials" (`desk_030_station_shrine`) and on touch "Right: HIT and the three
  specials" (`phone_030`), but the game has light/medium/heavy on F/R/E (main.js:37 KEYS0) and LIGHT/MED/HVY on touch
  (`phone_048`); "Y B RB specials" wraps mid-list.
- Why non-AAA: help that is wrong about the controls.
- Fix: build the text from KEYS0 and the touch layout (one source), or show a controller diagram.
- Size: S.
- Done when: a test that every action in KEYS0 appears in the rendered help.
- [x] SHIPPED 2026-12-13 6956906: the Settings help is built from the move list's labels (controls.test.mjs checks every KEYS0 action). The gamepad has no items or TEAM SURGE button: backlog pad-items-surge.

**aaa-settings-depth** - Settings
- Wrong: three rows: Gore, Sound on/off, Sound test (`desk_030`). The gore slider is the browser's own range input with
  `accent-color` only (READ index.html:320).
- Why non-AAA: no volume mix, no graphics, no shake or flash control, no rebinding; a default browser widget.
- Fix: master/music/effects/voice volumes, screen shake, flash, graphics preset, a styled slider component used everywhere.
- Size: M. backlog: gfx-presets, a11y.
- Done when: >= 8 rows with align_sweep PASS; no `input[type=range]` drawn with the default thumb (style check); each setting
  changes its measured output.

**aaa-disabled-look** - Gate and party sheets
- Wrong: QUICK PLAY and CREATE ROOM (offline, disabled) look almost the same as live buttons (`desk_008`, `desk_013`); a paragraph
  explains instead.
- Fix: disabled = desaturated with an offline glyph and a one-line reason under the button.
- Size: S.
- Done when: measured text contrast of a disabled button is at most half that of an enabled one; frame.

**aaa-profile-grid** - Profile
- Wrong: five stat tiles and one orphan tile alone on the second row (`desk_022`); values "none yet", "some locked"; a save clock
  time as a stat.
- Fix: a 3x2 grid of stats that matter; empty states with art; the save time as a small footer line.
- Size: S.
- Done when: every row of tiles holds the same count at 3 screens (measured); frame.
- [x] SHIPPED 2026-12-14 (d05cc2c): nine stats in a 3x3 grid, one button row, one-line tiles on short screens; polish/tools/profile_probe.py (10 findings before, 0 after at 1280x640, 920x1000, 800x400). Empty-state art is open as backlog profile-boss-slots.

**aaa-mods-screen** - Community Game Builder
- Wrong: the right pane is 90 % empty, two MOD CHAT buttons on one screen, every mod description cut with an ellipsis
  (`desk_026_station_workshop`).
- Fix: the right pane previews the hovered mod (what it changes, a picture); one MOD CHAT button; descriptions wrap to two lines.
- Size: S.
- Done when: a frame with a mod hovered; no truncated description at 1280x640.

**aaa-versus-hud** - Team versus
- Wrong: the coin pill (0) shows in versus where no coins drop; the G/H/J buttons show large cooldown digits unlike the boss
  fight's (`desk_065_vs_fight`); the results button says MAIN MENU but goes to the hub (`desk_068_vs_results`; the boss results
  say BACK TO HUB).
- Fix: hide the coin pill in versus; one cooldown style; BACK TO HUB.
- Size: S.
- Done when: a versus frame without the pill; label strings match.

**aaa-training-dummy** - Training room
- Wrong: the TRAINING DUMMY is the Cosmic Champion boss model under a boss HP bar (`desk_062_training`); the frame-data panel is a
  fourth panel style.
- Fix: a real dummy (the hub's dummy, modelled); the panel in the framed kit; label the columns in frames.
- Size: M.
- Done when: a training frame with the dummy model; panel uses the kit.

**aaa-leaf-particles** - Thorn's effects
- Wrong: Thorn's leaves are huge flat sprites drifting across the whole screen, in front of the boss and the HUD
  (`desk_079_sovereign_mid`, `desk_083_vharaxis_mid`).
- Fix: scale them to the effect, keep them in the play area and behind the HUD, cap the count.
- Size: S. (Not the facing bug in flight; this is size and lane.)
- Done when: the largest leaf sprite is under 4 % of the frame width in those moments; frame.

**aaa-hub-controls-tall** - Hub on a portrait phone
- Wrong: the bottom 30 % is controls: a full-width HERO bar with tiny text, WAVE as a big circle and the versus ring arc under the
  stick (`tall_002_hub_idle`).
- Fix: HERO as a portrait button, WAVE smaller, text >= 12 px.
- Size: S.
- Done when: controls take <= 20 % of a 390x844 frame (measured boxes); no text under 12 px.

**aaa-hitstop-lights** - Hit feel
- Wrong: only heavies hold (READ cinema.js:66-69: hold >= 0.06 s, one per 0.6 s); lights and mediums connect with no hold, so
  combos feel floaty next to the heavy.
- Fix: a per-entity micro-hold on the attacker and target (2-3 frames, view only, the sim untouched), the global hold kept for
  heavies.
- Size: M.
- Done when: in a training recording, the hero's pose repeats for 2+ frames after each light connect; sim tests unchanged.

**aaa-title-card** - Title
- Wrong: NEW GAME is squeezed between the tagline and PLAY, PLAY sits above PRESS ANY KEY / TAP TO PLAY (two prompts for one
  action), and on 390x844 an empty dark rectangle sits under the card (`desk_001_title`, `tall_001_title`, y ~745-830).
- Fix: one prompt; NEW GAME / level as a line above the button with its own space; find and remove the empty box.
- Size: S.
- Done when: frames; align_sweep title row PASS; no empty element with a background on the title (DOM check).

## Big features a AAA version would have that this lacks (brief)

- A first-run onboarding level (a short guided fight) instead of a tutorial inside a live boss fight.
- A real progression spine: a campaign map between bosses, hero mastery tracks, cosmetic unlocks earned in play.
- Online beyond rooms: ranked matchmaking, seasons, global leaderboards, cloud save across devices.
- Voiced bosses and an announcer (backlog boss-barks covers captions only).
- Composed music per stage (music.js is procedural; nobody has listened yet).
- Replays, a kill-cam clip to share, photo mode.
- Full options: control remapping, accessibility suite, graphics presets, language/subtitles.
- Achievements and daily/weekly challenges.
- A boss rush / endless mode and run modifiers (backlog modifiers).
- Spectating for downed and online players (backlog spectate-down).

## Count

44 items: S 25, M 15, L 4.
