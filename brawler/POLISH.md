# Suds & Thunder: polish list

Live: https://rj45thompson.github.io/anchor-demo/brawler/ and the SUDS & THUNDER cabinet in the arcade.
Checks: `node brawler/brawler.test.mjs`, `py -3 brawler/tests/play.py <screenshot folder>`, `py -3 brawler/tests/tour.py <screenshot folder>` (everything past the first street), `node arcade/arcade.test.mjs`. A whole game on the rules with scripted players, with times and knock-outs: `node brawler/tests/fullrun.mjs 2`. Two pages playing together: `py -3 brawler/tests/online.py <folder>` (add `relay` for the real relays). A film strip of anything moving: `py -3 brawler/tests/strip.py`. Frame rate with a full street: `py -3 brawler/tests/fps.py`. One scene on all three screens in one picture: `py -3 brawler/tests/look.py`.

## NEXT
RJ 12-16, newest: a side-scrolling street brawler in the classic belt format, on Meshy characters with the mocap + ragdoll fighting. Voxels are out. Original game. Loop: MASTER_CHILD_LOOP.md.

RJ 12-17, POLISH ORDERS (relayed by lobby master): "it looks great but has a ton of bugs, some models are not as good as others, the close-up lost something, make the characters large like Final Fight". In order:
 p1. DONE close-up: much closer (zoom 0.34) and full-quality bodies on PC (models/hq, 80k triangles, 2048 px, built from tripo-out/_raw/ST-*-rig). Phones keep the light ones.
 p2. Model consistency: all fighters, gangs and bosses side by side at the same scale and light, then fix the worst (scale, facing, material, a re-roll request to the Tripo session; about 9k credits, keep 3k). Started: the camera crops a lineup, so pin it wide first (view.shot = null each tick and a wider dist). So far Mags, Dock Rat, Butcher, Suit and Enforcer look consistent; the bosses are not yet compared.
 p3. Bug hunt: every level with every fighter, on phone and PC.
 p4. Final Fight feel: characters LARGE on screen (keep the camera as it is, no 3/4 camera), more enemies at once with crowd pacing, Final Fight HUD (name, portrait, big health bar for you at the top, and a bar for whoever you last hit), free movement on the street in all directions. Prior art: Final Fight, Streets of Rage 4, Double Dragon.

STORY (RJ 12-17, "somebody's sister has been abducted", our own cast: Wren, the player's little sister, taken in a van by Starch's crews; the streets are the trail to the tower). In order:
 s1. DONE the opener: four painted panels, skippable.
 s2. DONE a line on each street's banner as you walk in that moves the trail on ("They came through here." ...), and on each boss intro.
 s3. DONE a clue picked up on each street (Wren's scarf, her bus pass, ...), shown in the pause menu.
 s4. DONE the ending pays it off: Wren at the top of Starch's tower, and the credits name her.

6. Thumbs stick out on some fighters during punches: this is in the shared anim/ kit, see FOR OTHER LANES.
7. The browser tests fail now and then when the local test server runs out of sockets (ERR_NO_BUFFER_SPACE, CONNECTION_REFUSED on a sound file): serve with keep-alive, or share one server for all three shapes.

## DONE
- Slice 1: design, first street with pigeons, title, touch pad, cabinet. 7182b08
- Slices 2 to 6 played in the browser on PC and phone (tests/tour.py): grab and throw, can, pipe, jump kick, shop and food, a learned special, the four leaders, rest and save, Continue, player 2, game over, the ending.
- Slice 7: a landmark in each area (washing machine, crane, dumpling, abacus, steam iron), ink impact stars on hits, area names on a ticket plate, a tune per area and a leader tune.
- Balance at the way in: nobody comes for 3 s after walking into a gang's street, the first three come one at a time, the next three in pairs. 6914e84
- Two players: a knocked-out partner is up again, on half health, when the other one walks to the next street. 13e7867d
- Fighters keep a body's width between them when they trade punches; a jab and a grab still reach from there. 2b286c6b
- Two players are set down side by side on a new street, both faces showing. 4d08e31d
- Voxel step 1: every fighter is built from voxels on the same skeleton (voxel.js), warm light, soft shadows on PC. 8ee3bcd4
- Voxel step 2: a blow takes voxels off where it lands, stuffing shows underneath, loose voxels fly, bounce and pile up; health coming back puts them back. 1d37de15
- Voxel step 3: arms and legs have their own health and come apart. One arm cannot lift a crate, no arms means headbutts and kicks, one leg hops, no legs drags; food and Nana's put them back. abf961a4
- Voxel step 4: knocked-out fighters ragdoll; an arm or leg that comes off flops into the street, can be picked up, swung and thrown (a dozen at most per street). 532f83e2
- Voxel step 5: every street is built of bricks (shopfronts, awnings, flower boxes, lamp posts between buildings), props are voxels, barrels and planters break; exit signposts moved off the walking strip. 357b64e8
- Voxel step 6 (couch): beaten gang members stay beaten after a knock-out, every third one drops a dumpling, leaders shake dumplings loose and keep their wounds for the rematch, each leader beaten toughens you up, credits at the end. Scripted players finish it: two in 16 to 34 min with 4 to 12 knock-outs, one in 45 to 57 min. 692f1607
- Voxel step 7: a full street (two players, three bakers, voxels flying) draws at 60 fps on the PC and 52 fps in phone emulation with the CPU slowed 4 times, up from 27. 163927c2
- Online co-op: host gets a four-letter code, a friend types it in and plays Dez; walking, fighting, shops and resting work from the friend's side. 2e0ef2ba
- RJ's top three: real ragdolls (knockdowns and knockouts, joint limits, mass, blends back into the get-up; prior art in RAGDOLL.md) and voxel damage on the part that is hit, arms and legs included (it used to come off the chest and face only). 48e71afd
- RJ: kickboxing. Orthodox guard for everyone, jab and cross from the hips, rear uppercut with a dip, roundhouse with chamber and hip turn. 07b0336b
- RJ: the dark redo. Night, rain, neon signs reflected in the pavement, sodium and magenta light, gangs and leaders redressed and renamed, story and lines rewritten serious, gunmetal and neon menus. c935e93f
- Versus: Mags against Dez in the pit, a knockout is a round, first to two; on one screen or online with a code. c5085122
- RJ: multiplayer in all modes. Phones as controllers: a QR code on the big screen, first phone is Mags, second is Dez, co-op or versus (the same relay as Juke Box). 4ac8cc06
- RJ: motion capture with ragdoll at the same time. The voxel fighters run on the shared anim/ kit: captured jab, cross, uppercut, roundhouse, guard and block, physics on the part that is hit, full ragdoll on a knockdown or knockout, captured get-up, hit camera kick. Credited. 53b064e2
- Phone frame rate after the dark redo: cables merged into one mesh, no rim light and half the rain on touch. Slowed-phone test 30 to 45 fps, PC 60. 2eb2c128
- First playable of the new direction: Meshy characters (ones the site already owns) on the mocap + active ragdoll kit, same rules, co-op, versus, online and phone pads; voxel bodies, lost limbs and loose props off. a814e715
- Cast and street concept images from Meshy, 6 credits, sent to the producer and RJ.
- A block raised just as the blow arrives costs nothing, staggers the attacker and makes the next hit a heavy one (tests/duel.mjs: blocker finishes both streets 12 of 12, jab masher 1 of 12). 6b7c087b
- Until the first gang leader falls, only two enemies come in at once and the rest circle. f287df90
- A punch snaps the head, and whoever you last hit shows a health bar over them. dde4fc94
- Waves: a gang comes in threes, the screen locks around the players until the wave is down, then GO. bbc94fdc
- Boss phases: at half health a leader throws back whoever is close, calls two of the gang and comes faster. 47aed065
- Painted level art from Meshy on Spin Street and Meat Row: butcher window, noodle counter, neon, wet pavement. 3ca38eed
- RJ: "fog, god rays ... rain, make the ground wet ... neon glow of signs reflect on the water ... steam out gutters". All in on the painted streets (the private game's effect packs are Asset Store, not shippable here, so these are native). 3840005b
- RJ: close-up mode (button, or C) with jab, cross, hook, uppercut, body, roundhouse and front kick buttons (keys 1 to 7), and a theatrical camera: in on heavy hits, knockouts, counters, a boss walking on or turning, and whoever is talking. 56291308
- RJ: character select. Six fighters, each pictured from their own model; two players pick in turn, versus too; the pick is saved. c701b93f
- Painted level art for the Docks, with its own light positions. b2cc05b5
- Rain sound on the painted streets and thunder with the lightning, both from Sonniss recordings. 973bb828
- Hits and slams use the shared effects in vfx/lib (stars left out: too cartoony for this street). b78f8bbd
- The fighters reflect in the wet pavement on the painted levels. e39a7a50
- Juggles (three hits while they are in the air) and bounces off the edge of the screen. ccc21151
- Every wave you put down gets a rank (S to C) and points for speed and counters, less for being hit; the total is on the pause screen. aadc8e85
- Everybody has a special (U, or the lightning button). It costs 14 health, shown grey on the bar; landing hits wins it back, being hit first loses it. d003f090
- Punches snap out faster and the body drives into each strike and back. dae7d605
- Sound: nothing in the game is synthesised any more (checked 12-16).
- On a phone held sideways the camera stands closer, so the fighters are about a third bigger. f8f9c0d9
- The health bar, stats, shop and versus score use the name of the fighter that was picked. a1e6078b
- A ring of light under each player, cyan for one and pink for two. 23a2aeb6
- The painted walls and pavements tile with a crossfaded join instead of a mirror, so no doubled signs. 11106edf
- On a phone held sideways the boss health bar is at the top of the screen. f4cdc346
- How to play rewritten for the belt brawler, and the first untimed block shows a one-time tip about countering. 6338d817
- On a phone held sideways the camera keeps the fight left of centre, clear of the touch buttons. 21d13444
- The character select works from a gamepad or a phone pad. 5fcc5d47
- A mouse cursor from the screen capture retouched out of the Meat Row and Docks walls. 673de016
- Online: if the friend drops out, their fighter leaves the street and nobody can hit them; they come back with the same code. 14cb85a6
- Mags has her own model from the Tripo batch (ST-01), in place of the stand-in; the rest of the cast follows the same way: copy the glb into brawler/models/ and add it to OWN in view.js. d09c0a24
- Six more fighters on their own Tripo models: Dez, Nok (new on the select screen), Dock Rat, Butcher, Suit and Silas Starch. Still stand-ins: Enforcer, Big Cole, Mother Iron, The Auditor (and Kai on select). cb5b909d
- A heavy hit drew a white dashed pixel box in the air; hits now throw sparks and slams kick up dust.
- Enforcer, Big Cole, Mother Iron and The Auditor have their own Tripo bodies: every gang fighter and boss is now his or her own character. Kai split off from the Auditor model so the player pick is unchanged.
- Pickups and weapons are back, on Tripo models: pipe and baguette to swing, bins, barrels, crates and planters to carry and throw. Smashed crates and barrels drop food that heals.
- Ledger Row, Starch Tower and the Pit are painted (pictures from the Tripo batch session). The two indoor ones keep the reflections and lose the rain and lightning.
- Walking up to something you can pick up says how (I on a keyboard, GRAB on a phone), until you have done it once.
- On a phone held upright a third of the screen was flat grey above and below the street; the paintings now carry on into the dark.
- On the painted streets the shops and rest spots were invisible. Lucky Noodle, Iron Lung Gym, Back Room Dojo, Nana Bea's and the Street Clinic now have a neon sign and a pool of light where you stand.
- Mother Iron held the baguette across her face, and a carried bin covered yours. Weapons point at the enemy until swung; big things are carried low and come up to be thrown.
- Beating a boss felt like beating anyone. The finishing blow (and the end of a versus round) now plays in slow motion with a K.O. card.
- RJ 12-17: "your character doesn't face the enemy, there doesn't seem to be a way to turn". Two causes: the Tripo models face +X and were given the old models' quarter turn, and you could only turn by walking. Both fixed. When a model changes, look at a punch thrown each way.
- Still from RJ's facing report: mashing punch with an enemy a few steps behind you kept you punching the other way. Punches now turn you from the same distance as standing still.
- BACK and Quit to title threw the run away in one tap. Both ask first now, and leaving saves cash, moves and bosses beaten for Continue.
- A phone offered 2 players here and couch Versus, with no controls for player 2. They show only with a keyboard or a controller.
- On a phone, player 1 started a Versus round under the joystick. The fighters start closer in, and the stick is see-through until a thumb is on it.
- Close-up's strike buttons were 34 px and covered the street name on a phone. They are 46 px, in two rows along the bottom between the stick and the pads.
- The ending thanked Mags whoever you had played as, and a friend joining Dez came in as a second Dez. Credits use the picked names; a joiner takes a fighter who is free.
- Walking into a street for the first time showed black until its painting downloaded (1.5 s on a slow link). The paintings are fetched at the title; the same walk takes 60 ms.
- Continue always started on Spin Street, however far you had got. The save keeps your street and where you stood; older saves still open.
- Being one combo from going down had no warning beyond a small bar in the corner. The screen edges pulse red under a quarter health, and stop when you eat.
- RJ 12-17: a boss faced away, punched at nothing, and the player still took the hit. Bosses and gangs keep turning to the nearest player until the blow lands, and an enemy blow reaches only as far as the fist or foot does in the clip (measured: it was 0.2 to 1.2 m longer). Rule checks for every boss and gang fighter, from both sides.
- RJ 12-17 (somebody's sister has been abducted): a new game opens with four painted panels and a line each, skippable. Wren, the player's little sister, is taken in a van by Starch's crews; the four streets are the trail.
- Story, part two: walking onto each street says where Wren's trail has got to, and each boss steps out with a line about her (Big Cole drove the van, Mother Iron kept her in the cold room, the Auditor has her on a list, Starch says she was never the point).
- Story, parts three and four: Big Cole, Mother Iron and the Auditor each leave something of Wren's (her scarf, her bus pass, a list with top floor beside her name), kept in the pause menu. The ending is Wren on the top floor, having already worked the lock.
- RJ 12-17 (close-up lost something): the close-up is much closer (the fighter fills the screen like the first jab demo), and on PC the fighters and bosses upgrade after the game starts to full quality bodies (80k triangles, 2048 px textures, from the original rigs) in place of the light ones (40k, 1024 px). Phones keep the light ones.

## WAITING ON RJ
- Do the seven in the Meshy cast picture look right? Yes means models next, about 30 credits each (20 left).

## FOR OTHER LANES
- anim/: thumbs stick out of the fist on the Meshy rigs during punches.
- arcade/fit.js: on a landscape phone its TAP FOR FULL SCREEN pill sits on top of this game's title (covers the word SUDS).

## MESHY CREDITS
12 spent on 12-16: cast concept 3, street concept 3, two tries at the side-on street 6. 14 left in the account. Then 3 for the Docks art: 11 left.

## TICK LOG
- 2026-12-16 slices 1 to 6 built. Checked: 66 rule checks, play.py and tour.py on 1280x720, 915x412 and 412x915, frames read. Not checked: sound by ear, a real gamepad, a full run without scene set-up, a real phone.
- 2026-12-16 slice 7: landmarks, impact stars, banner plate. Checked: 66 rule checks, play.py on all three shapes, tour.py on PC, landmark frames read. Not checked: music and sound by ear.
- 2026-12-16 eased the start of each gang street. Checked: 78 rule checks (12 new, red before the fix), enemy counts and frames before and after walking into the market on all three shapes, play.py on all three, tour.py on PC. Not checked: leader difficulty, a real phone.
- 2026-12-16 knocked-out partner comes back on the next street. Checked: 86 rule checks (8 new, 2 red before the fix), Dez down and Mags walking into the market before and after on all three shapes, frames read, play.py on all three, tour.py on PC. Not checked: two gamepads.
- 2026-12-16 upgrade tick. The last four ticks each changed something a player sees, but each rewrote a throwaway browser script for its before and after frames: added tests/look.py (one scene, three screens, one picture) and put it in the procedure, with the nonstop rule and a guard against silent list edits. NEXT order stands (it is the order in GAMES_PLAN.md).
- 2026-12-16 fighters stop overlapping (grab range widened to match; tour.py caught that). Checked: 108 rule checks (22 new), before and after frames on all three screens, play.py and tour.py on all three. Not checked: a crowd of three on one side.
- 2026-12-16 two players arrive apart. Checked: 120 rule checks (12 new, 3 red before the fix), before and after frames on all three screens, play.py and tour.py on all three. Not checked: a real gamepad.
- 2026-12-16 voxel step 1. Checked: 152 rule checks (32 new), frames on all three screens, play.py and tour.py on all three. Not checked: frame rate with a full crowd, a real phone.
- 2026-12-16 voxel step 2. Checked: 165 rule checks (13 new), real punches and kicks on a baker with frames read on all three screens, play.py and tour.py on all three. Not checked: frame rate with a full crowd, a real phone.
- 2026-12-16 voxel step 3. Checked: 188 rule checks (23 new, red before), frames of an arm and a leg coming off on all three screens, play.py and tour.py on all three. Not checked: how it changes the difficulty over a full run.
- 2026-12-16 voxel step 4. Checked: 200 rule checks (12 new), frames of a knocked-out baker and a held arm on all three screens, play.py and tour.py on all three. Not checked: frame rate with many ragdolls at once, a real phone.
- 2026-12-16 voxel step 5. Checked: 210 rule checks (10 new), market frames on all three screens, play.py and tour.py on all three. Not checked: frame rate on a real phone.
- 2026-12-16 voxel step 6, couch. Checked: 222 rule checks incl. three full two-player games to the credits, fullrun.mjs six seeds each for one and two players, play.py and tour.py on all three screens. Not checked: difficulty with a human at the controls.
- 2026-12-16 voxel step 7. Checked: tests/fps.py before and after, 222 rule checks, play.py and tour.py on all three screens. Not checked: a real phone GPU.
- 2026-12-16 online co-op. Checked: tests/online.py over a local channel and once over the real public relays (two pages, one machine), 222 rule checks, play.py and tour.py on all three screens. Not checked: two different networks, two real phones.
- 2026-12-16 ragdolls and whole-body voxel damage. Checked: 229 rule checks (7 new), film strip of a knockdown and frames of damage, play.py, tour.py and online.py. Not checked: ragdolls on a real phone.
- 2026-12-16 kickboxing strikes. Checked: film strips of jab, cross and roundhouse, 229 rule checks incl. three full two-player games, play.py and tour.py. Not checked: how it feels on a gamepad.
- 2026-12-16 dark redo. Checked: frames of a street with four enemies, title, pause and an upright phone, 229 rule checks, play.py, tour.py and online.py. Not checked: frame rate with the rain on a real phone.
- 2026-12-16 versus. Checked: 237 rule checks (8 new, a whole match), a frame of the pit, play.py, tour.py, online.py. Not checked: an online versus match end to end.
- 2026-12-16 phones as pads. Checked: a real room on the relay from the live origin (local files served at it), a second browser joining by the link and seen by the game, 237 rule checks, play.py, tour.py, online.py. Not checked: two real phones in hand.
- 2026-12-16 mocap + active ragdoll. Checked: film strips of jabs, a roundhouse and a knockdown to get-up, 237 rule checks, fps.py, play.py, tour.py and online.py. Not checked: a full combination recorded as video, a real phone.
- 2026-12-16 phone frame rate. Checked: tests/fps.py on three versions to find the cause and after the fix, play.py and tour.py on all three screens. Not checked: a real phone GPU.
- 2026-12-16 belt brawler first playable. Checked: film strip of punch, kick and knockdown, 237 rule checks, fps.py, play.py, tour.py and online.py. Not checked: a real phone, load time on mobile data.
- 2026-12-16 block pays. Checked: 246 rule checks (9 new incl. the bot comparison), play.py, tour.py, online.py. Not checked: the timing in a human hand.
- 2026-12-16 third man. Checked: rule checks incl. four enemies for 45 s before and after a leader falls, the duel bots, three full two-player games, play.py, tour.py. Not checked: how it reads to a new player.
- 2026-12-16 hit reads. Checked: film strip at 0, 100, 200 and 300 ms around a jab, 248 rule checks, play.py, tour.py, online.py. Not checked: readability on a real phone.
- 2026-12-16 wave locks. Checked: 257 rule checks (9 new), three full two-player games, the duel bots, play.py, tour.py, online.py. Not checked: a human walk through all four gang streets.
- 2026-12-16 boss phases. Checked: 262 rule checks (5 new), three full two-player games, play.py, tour.py, online.py. Not checked: how hard Starch feels in phase two by hand.
- 2026-12-16 painted Meat Row. Checked: frame in game, fps.py, 262 rule checks, play.py, tour.py, online.py. Not checked: an upright phone by eye.
- 2026-12-16 weather and wet street. Checked: frames at two moments, fps.py, play.py, tour.py, online.py. Not checked: a real phone.
- 2026-12-16 close-up and theatrical camera. Checked: 269 rule checks (7 new, one per strike button), film strip into a knockout, the buttons on PC, landscape and upright, play.py, tour.py, online.py. Not checked: a real phone.
- 2026-12-16 character select. Checked: 270 rule checks, the select screen on PC, play.py, tour.py, online.py. Not checked: a gamepad or phone pad driving the select screen.
- 2026-12-16 painted Docks. Checked: frames in game, 270 rule checks, play.py, tour.py, online.py. Not checked: a real phone.
- 2026-12-16 rain and thunder sound. Checked: both files load in play in headless Chrome, rule checks, play.py, tour.py, online.py. Not checked: how it sounds, by ear.
- 2026-12-16 hit effects. Checked: film strip of a heavy hit, 270 rule checks, fps.py, play.py, tour.py, online.py. Not checked: a real phone.
- 2026-12-16 fighter reflections. Checked: frames in game, 270 rule checks, fps.py, play.py, tour.py, online.py. Not checked: a real phone GPU.
- 2026-12-16 juggles and wall bounces. Checked: 275 rule checks (5 new), three full two-player games, the duel bots, play.py, tour.py, online.py. Not checked: how a juggle looks with the ragdoll, on video.
- 2026-12-16 score and ranks. Checked: 280 rule checks (5 new), play.py, tour.py, online.py. Not checked: whether the rank thresholds feel fair by hand.
- 2026-12-16 special with recoverable health. Checked: 284 rule checks (4 new), three full two-player games, play.py, tour.py, online.py. Not checked: the grey bar by eye on a phone.
- 2026-12-16 jab and punch weight. Checked: film strip of a jab, 284 rule checks, play.py, tour.py, online.py. Not checked: how it feels in the hand.
- 2026-12-16 phone play-through. Walked title, select, four levels, a boss, pause and game over at 915x412 and wrote ten rows; fixed the tiny fighters. 284 rule checks, play.py, tour.py, online.py. Not checked: a real phone.
- 2026-12-16 picked fighter name. Checked: tour.py now picks Kai and reads the bar on all three screens, 284 rule checks, play.py, online.py. Not checked: the versus score line by eye.
- 2026-12-16 player rings. Checked: frame in game, 284 rule checks, play.py, tour.py, online.py. Not checked: two rings side by side by eye.
- 2026-12-16 painted join. Checked: a frame across a join on Meat Row, 284 rule checks, play.py, tour.py (one rerun after the local test server dropped a request), online.py. Not checked: the Docks join by eye.
- 2026-12-16 boss bar on phones. Checked: a boss on PC, landscape and upright in one frame, 284 rule checks, play.py, tour.py, online.py. Not checked: a real phone.
- 2026-12-16 how to play and the counter tip. Checked: 284 rule checks, play.py, tour.py (one rerun after a socket error in the test server), online.py. Not checked: the How to play panel by eye on an upright phone.
- 2026-12-16 fight clear of the touch buttons. Checked: a boss fight on all three screens in one frame, 284 rule checks, play.py, tour.py, online.py. Not checked: a real phone.
- 2026-12-16 select with a controller. Checked: play.py now picks with a simulated gamepad on PC and starts the game, 284 rule checks, tour.py, online.py. Not checked: a real controller or phone pad on the select screen.
- 2026-12-16 cursor in the painted walls. Checked: before and after crops of both, 284 rule checks, play.py.
- 2026-12-16 online drop-out. Checked: 288 rule checks (4 new), play.py, tour.py, online.py. Not checked: a real disconnect and rejoin between two machines.
- 2026-12-16 Mags. Checked: guard and roundhouse frames in game, 288 rule checks, play.py, tour.py, online.py. Not checked: a real phone.
- 2026-12-16 the cast. Checked: the select screen with the new models, 288 rule checks, fps.py, play.py, tour.py, online.py. Not checked: each new fighter mid-fight by eye, load time on mobile data.
- 12-16 20:45 hit effects: pixel art out, sparks and dust in; checked on a film strip.
- 12-16 21:19 last four Tripo fighters in; each looked at in a fight on the street.
- 12-16 21:44 pickups, weapons, food. Checked on film strips and 290 rule checks; not checked with a real controller.
- 12-16 22:35 last three level paintings in; each looked at in game at two spots.
- 12-16 22:43 pick-up prompt; seen on the keyboard, the phone wording not looked at.
- 12-16 23:54 grey bands on upright phones; looked at on five levels in headless Chrome, not on a real phone.
- 12-17 00:44 neon signs for shops and rest spots; looked at on three levels.
- 12-17 01:44 held things off the face; looked at close up, idle and mid-swing.
- 12-17 02:44 slow-motion K.O.; filmed on Big Cole, the versus one not looked at.
- 12-17 03:02 facing bug from RJ; seven new rule checks, every fighter looked at facing another.
- 12-17 03:44 punch turn range; found filming a real fight, held by a rule check.

## 12-17 polish session (new agent, worktree anchor-demo-suds)
- DONE 1 New game always opens the fighter pick (a saved run is only erased once you pick). Check: tests/pickfighter.py
- DONE 2 Larger fighters: PC 32% / phone 41% of screen height. Check: tests/size.py (the old worktree's phone value made phones smaller, so it was redone)
- DONE 3 Front end: painted logo (ui/make_title.py), PRESS START, Story/Versus/Online/Options, big character select, keycap controls, arrows/WASD/d-pad menu navigation. Fighters differ only by skin, so the select shows a line of text, no stat bars.
- DONE 4 PC key hints, fading once used (tests/keyhints.py)
- DONE 6 Quarters are Boss Ripper's pixel coin (void-titan/coinsprite.js made r128-safe; tests/coin.py)
- DONE 7 step 1 (stride-matched run/walk): planted foot 4.2 -> 1.8 u/s (tests/footslide.py). NOT DONE: blend space, layers, foot-lock IK (ANIM_SYSTEM_RESEARCH.md steps 2 to 4). Trap: easing the player's start/stop in core.js broke tests/bots.mjs balance (blocker 12/40 -> 2/40); do it only with bots re-tuned.
- DONE 8 Spin Street door into Nana Bea's back room and back (tests/doors.py). Only one door; the room reuses the Pit painting.
- WAITING 5 Dez's forward glove is a melted lump in the model; re-roll requested from the Tripo session.
- 9 tests/allfighters.py: every fighter on PC and phone plays, punches, kicks, grabs and uses the door with no errors. Weakest models by eye (thumbnail lineup): Dock Rat (grey hood and mask smear), The Auditor (dark on dark, flat), Dez's hand.
- TODO: more doors (Meat Row, Ledger Row), interior with its own painting, test shapes: footslide up the street was not measured (the body did not move in the harness).
- Trap: a CSS id #story is the opener, so the title buttons use #mstory; tests reload to the PRESS START screen first.
- RJ 12-17 (via lobby master): Suds & Thunder is to be ported to Unreal 5.7 and brought back to the web. Keep anim/state.js data-driven: states, transitions, blend times and notifies as JSON (anim/graphs/<name>.json), so Unreal's state machine can be exported into the same format. Plan: games-polish/BURNDOWN.md row 22.
- DONE 5 Dez re-rolled by the Tripo session (clean gloves); installed as models/dez.glb and models/hq/dez.glb.
- DONE 12-17 jump kick went the wrong way after turning in the air: act() ignored the stick while in the jump state, so face stayed the take-off way. Check: tests/jumpkick.mjs
- 12-18 wired: Wren (opens the intro) and Nana Bea (speaks on entering the back room) models from tripo-out; intro uses the new 1536x768 backdrops (art/intro/ spin, tower, docks, meat-row). NOT wired: the new walls as the in-game street art (ART_PX per painting and light positions are tuned to the old 994 px walls; swapping needs a re-tune), the Pit/ledger backdrops. Trap: PC close-up loads models/hq/<name>.glb, so every new model needs a copy there or a 404 shows up in the play check.
- 12-18 row 23: (a) enemies facing backwards does NOT reproduce in the sim (tests/facing.mjs, 5 streets x 3 seeds, worst 0.08 s) so no fix; if RJ sees it, get a screen recording: it would be a view-side problem. (g) alone the camera stands closer (tests/size.py). (b) top bar with the enemy's name (tests/foebar.py). (c) 223 barks, bags with no repeat, names for the gang (barks.js, tests/barks.mjs). (d) per-kind AI traits (AI table in core.js, tests/ai.mjs). Not done: e, e2, f (need a design note to RJ first).

## The story (12-18, agreed with RJ), so intro, Nana Bea, Starch and the ending all say the same thing
1. Suds is Nana Bea's granddaughter. She runs the washers at Nana Bea's laundromat on Spin Street (the "Suds" of the sign). Wren is her kid sister, who counts the till.
2. Silas Starch wanted the block for his tower. The block said no, so his crews burned it and took Wren in a van.
3. Thunder is a boxer from the Iron Lung Gym on Meat Row. For ten years Nana Bea ironed his fight shorts for free, and he was on the street the night the van came. He walks with Suds to settle it.
4. The streets are the trail: docks, Meat Row, Ledger Row, then Starch's tower. Each leader leaves a clue of Wren's.
5. Starch says it was never about Wren; it was about the block. Suds says the block is Wren.
6. The ending: Wren on the top floor in Starch's chair, arms folded, lock already picked. Nana Bea's window is lit again and the till is counted.
7. Title = the two fighters: Suds and Thunder. In code the ids stay `mags` and `dez` so old saves keep working; only the display names changed.
- 12-21 Upper/lower layers: Actor.playLayer (arms/chest/head over the legs); walk while throwing a hand blow, guard-walk while blocking at 30% speed; tests/bots+duel balance holds.
- 12-21 Foot-lock IK (Actor._footLock, two-bone, pins a planted foot) + stride scale 0.8 in fighter.json: planted foot 1.8 -> 0.2 u/s (footslide limit now 0.5). Kick clips / Suds arm check still open.
- 12-21 Street walls: spin, meat-row, docks now use the 1536x768 pictures (ART_PX 1181/1210/1573, lamp positions re-measured from the pictures).
- 12-21 G-suds-1: online uses 3 relays and shows Retry after 8 s of dead relays (tests/relaydown.py); +12 px between menu plates; Back from the fighter pick returns to the player-count screen; phone FEEL TEST tests/feeltouch.py (844x390, notch, real touch): foe bar moved clear of the shared back arrow. Seen but open: a bark can sit under the CLOSE-UP button.
- 12-21 Attack direction, root-caused: core.faceForAttack is the one resolver (stick now, else the stick when the button went down, else nearest foe); facing locked in the swing; a jump kick re-aims for 0.1 s when the stick arrives after the button. tests/direction.mjs (308 cases), tests/dirtouch.py (real touch, frames).
- 12-21 JUICE: hit-stop 30/45/60/90 ms by blow (jab, hook-upper-kick, knockdown, finisher); combo counter + Nice/Brutal/Savage words (left, clear of the pad); white flash on knockdowns and KOs, red on a hit taken; last foe's KO in slow-mo; hit takes never repeat and pitch varies +-8%; heavy blows layer a body thunk. Proof: tests/juice.py
- 12-22 FACING PROVEN IN BOUTS: tests/bouts.mjs plays 30 seeded fights (4,193 blows by player, gang and bosses); before the fix 19 blows went backwards (no stick: a far foe in front hid a near one behind), now 1 in 4,193. turn() faces the nearest hittable foe.
- 12-22 kicks take turns between roundhouse and left-leg clip; a head-snap (slip) layer rides on the hit target; facing re-proved with real touch (tests/facetouch.py: no stick, near foe behind, far foe ahead: 11 of 12 face the near foe).
- 12-22 facing on real touch: 50 of 50 (positions logged on the frame the blow starts; the old 1-in-12 was a foe moving before I read it). Head-snap slip layer REMOVED: measured head travel 0.01-0.1 m and inconsistent, the physics hit() already does the reaction.
- 12-22 grader hook: ?autostart=story|versus&fighter=mags|dez and __suds.start(kind, who) drop straight into a bout (tests/autostart.py).
- 12-22 phone: Story/Continue skip the 'how many' screen (one player on a phone), loading screen has the name and a filling bar (tests/loadshot.py).
- 12-22 QUICK FIGHT on the first screen (last fighter remembered, intro never replayed), intro advances faster and plays once, phone triangle budget test (tests/budget.py: max 262k tris/frame over three streets, limit 1.5M, aim 600k), tests re-run: dirtouch, feeltouch, relaydown pass.
- 12-22 phone framing: landscape touch draws the street 9% further left so a knocked-away foe lands in the open, not under the pad. tests/feelseq.py: frame-stepped clock, one frame per screenshot; hit-stop measured 30/60/90 ms = 2/4/6 frames, KO slow-mo measured (foe KO time 0.29 s over 1.47 s of frames).
- 12-22 phone camera follows a living foe knocked or walking off to the right (held no further left than a quarter of the screen); a lying corpse is not followed (following it pushed Suds off the left edge). Open: a corpse at the far right can still lie partly behind the pad's lower buttons.
- 12-22 audio (from the audio session): low-health heartbeat under 25% health and a boss wind-up growl on big moves (void-titan/sfx lowhp, windup), silence when the tab is hidden (audio/hidden.js). Levels not yet judged in a bout.
- 12-22 FACING v2 (RJ: stuck facing away from a Butcher) + JUMP: one aim() rule: a foe within 1.8 m x 0.9 m owns attacks, block, idle and up/down walking; only a firm (>0.6) push away with another target there turns a blow; 0.25 m dead band keeps the side; getup foes count. tests/brisket.mjs (sim, 200 fights) old build: 0.53 s stuck, 306 of 4204 blows backwards; new: 0.02 s, 1 of 4515. tests/brisket_touch.py (real touch, 10 fights) old 0.37 s / 6 of 143; new 0 s / 0 of 138. Jump: peak 0.77 m, 0.47 s in the air, 0.07 s crouch, 0.10 s landing, own gravity (JUMP in core.js), was 1.75 m / 0.73 s; tests/jumpnum.mjs; landing dust + thud.
- 12-22 jump poses by hand on the mocap (view.js jumpMod + anim.js bendBone/poseMod; angles read off the rig with tests/posecalib.py): crouch with arms back, push-off with arms up and the back foot last, knees tucked at the top, legs reaching down with arms out, deep landing with a hand low; a moving jump leans and splits the legs. Strip: tests/jumpstrip.py.
- 12-22 jump kick: knees chamber first then the clip snaps the leg out, lands in the same deep bend (landT + land event after a jump kick); the tuck holds at full for ~0.2 s around the top; CLOSE-UP uses the riveted metal plate (btn-off) at a size where its stitching resolves.
- 12-22 demo hook: ?autostart=story&demo=jump|kick makes Suds jump / running jump-kick every ~2 s on an empty street (tests/demo.py).
- 12-22 pad clearance (grader bug): on a landscape phone the camera zooms out (up to 1.35) when a living foe is 2.4-7 m to the right so Suds (~24%) and the foe (~60%) both fit left of the pad; tests/foepos.py shows foes at 1.5/2.5/3.5/4.5/6/8 m.
- 12-22 'fix it all': tests/faceall.mjs (every enemy and boss kind x 1-4 players: 13,135 blows, 18 started facing away = 0.14%, longest facing away 0.2 s), tests/jumpedge.mjs (61 cases: on a foe, props, street edges, hit at every moment of the jump, foe jump kicks; the old build fails 9), tests/endgame.mjs (solo never gets a CPU player, co-op over fires once and get-back-up restores cleanly with seats and scores kept, a dropped seat keeps its score, versus rematch from zero). Fixes: an overlapping body no longer picks the facing side; set() clears a stale take-off; a jump through a street edge lands on the ground (the p.y reset had been inside a comment); revive clears y, buffer, take-off and landing timers.
- 12-22 RJ: use the 3D (models turn and aim into depth: yawFor), arcade six-button pad (LP MP HP over LK MK HK, jump/block left, grab/special above; new heavykick), prior-art list + burn-down in brawler/FIGHT_REQUIREMENTS.md, chain cancels and combo scaling (tests/cancel.mjs), ?short=1, slim help line, landing push-apart. Not yet seen in a browser: pad layout and the yaw.
- 12-22 round 1 (RJ's list): requirements table with sources/measures/today/target/status; frames table (tests/frames.mjs); turning: drawn angle vs logic direction longest stretch over 30 degrees 0.14 s (tests/turn.py), lean into blows and rock back when hit, turnaround strip (front, three-quarter, side, back) checked.
- 12-22 round 2: arcade pad (two curved rows, jump/block at the edge, grab = LP+LK, special = HP+HK as chords and as lit plates, 44 px targets), keys U I O / J K L, gamepad mapping, classic layout in Options (tests/padcheck.py, tests/clip.py).
- 12-22 round 3a: light < medium < heavy startup (upper 12 f, front 5 f, kick 10 f), hit-stun by strength (0.20 / 0.30 / 0.40 s), counter hit x1.3 and +50% stun, whiff recovery +30% (tests/strength.mjs). brisket/faceall tests now judge 'nearest foe within 1.5 m' and allow a firm push toward another foe; held people are excluded.
- 12-22 round 2b + 3b: painted domed pad buttons (strength by ring and icon size, letters 15 px, pressed sinks; ui/make_mv.py), white lag on health bars, story line under 3 s and gone at the first blow and not at head height, loader one number, health name gap, block-stun and push-back by strength, the gang takes turns, counter hit felt (freeze, spark, shake, ping), ?demo=chain for the trailer.
- 12-22 the super is wired (special within 1.8 m of a foe opens brawler/super's close-up duel on its own canvas; Skip plate; result applied: damage, throw, taken); the gang: one attacker per hero, shorter gap per boss beaten; live smoke test (tests/smoke.py, also 'local').
- 12-22 motion kit merged (staged turn, inertialised blends, lean, idle life; tripo-batch f787db54), ?intro=0 and short opening, defensive special (special while blocking), smoke test covers super off by default and ?super=1. Turn strips (every frame): the drawn yaw turns 180 degrees in about 12 frames with no jump (largest 0.56 rad in one frame, then decaying); the logic face flips once, instantly.
- 12-22 rows from the live fight: help lines 6 s each (and once more after the next street), camera keeps Suds nearer the middle (96% of samples inside the middle 60%), signs behind the HUD, pad hidden in the first 0.9 s of a street, ?demo implies a story start, readable title prompt; tests/turnhit.mjs (the hit direction flips on frame 0, first blow on its startup frame).
- 12-23 boot: each load retried up to 3 times, the error screen has a Reload button (a grader saw one failed fetch end the page); tests/bootretry.py.
- 12-23 camera: phones default to C (whole bodies head to shoe, ~7% further and lower; 8% closer than today on a heavy hit or KO when one foe is near; several foes stay on B); upright 20% closer (30% pushes a second foe out of the picture); CLOSE-UP under the bars in portrait; coin count on a dark plate; hit flash two frames. Stills: for-rj/suds/camera_*.png.
- 12-23 camera v2: sideways centres the middle between Suds and the nearest foe in the free field (foe under the buttons 8% of samples), feet kept near 88% of the height by a control loop plus a lane term (feet cut in 7% of samples, was 31%), upright hint line above the buttons, foe names on a dark plate, sideways pad 14% more see-through.
- 12-23 camera round 3: hint one line above the pad (3 s), GO IN low in the middle, stronger cold/magenta fill and a small self-light on the fighters, CLOSE-UP only with a foe near, larger upright speech bubbles.
