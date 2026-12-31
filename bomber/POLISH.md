# Bakudan Bash (爆弾バッシュ) - polish list

An original bomb-placing arena game: own name, animal fighters, omamori charms, art and music. Level 1 only. Lives at `bomber/`, has a cabinet in the arcade (`arcade/room.js`).
Check with: `node bomber/core.test.mjs` (rules + bots), `node arcade/arcade.test.mjs` (cabinet), and play it: `python -m http.server` in the repo root, open `/bomber/`.

## Done
- [x] Rules in `core.js`: 15x13 arena, pillars, crates, fuse and chain bombs, six charms (bomb, fire, speed, kick, shield, mega flame), win detection. Tested in node.
- [x] Bots that flee blast lanes, fetch charms, bomb crates and rivals (found and fixed: they could not path out of their own blast).
- [x] Renderer: shadows, bloom, flames, sparks, petals, camera shake, synthesized sound and music, HUD, touch pad, gamepads.
- [x] Modes: Solo (1 + 3 CPU), Couch (2 + 2 CPU), Online (host a 4-letter room, up to 3 guests, host-authoritative).
- [x] Online verified with two real browsers: guest joined, host saw the guest move and bomb, guest saw the same state. (Fixed: Trystero 0.26 API.)
- [x] Arcade cabinet with an attract screen; arcade test updated.
- [x] Meshy model 1 of 7: tanuki (`models/tanuki.glb`, 190 KB after gltf-transform).

## Loop 1 review (screenshots of a staged scene + two-browser online test)
- [x] Found: a round win was scored twice (HUD showed 2 stars). Fixed with a once-per-round flag; checked wins = [1,0,0,0].
- [x] Found: fighters and charms too small to read at the camera distance. Fighters 1.25 -> 1.75, charms 1.3 -> 1.9, smaller name label.
- [x] Found: online play failed to start (Trystero 0.26 API differs). Rewrote `net.js`; two browsers now connect and play.

## Open
- [x] Meshy models 2-7: kitsune, neko, usagi, bomb, crate, stone lantern. Pipeline (RJ's Chrome, signed in; the Meshy MCP has no key): Image tool (Nano Banana, 1 image, 3 credits) -> Image to 3D (35) -> Texture (10) -> download GLB -> `npx @gltf-transform/cli@4 optimize in.glb out.glb --simplify true --simplify-ratio 0.012 --simplify-error 0.02 --texture-compress webp --texture-size 512 --compress meshopt` -> add the key to `models/manifest.json`.
- [x] Charm models (6) - replaced with Tripo models (mega flame still the old one).
- [ ] Site: card on `index.html` and a thumbnail in `thumbs/`.
- [ ] Look at the real tanuki next to the stand-ins up close (facing, colour, ring, label); explosion reads as a flat orange band, give it depth (cross-shaped arms with rounded ends, brighter core).
- [ ] Sudden death (closing walls) so a stalemate between careful players ends.
- [ ] Round timer in the HUD.
- [ ] Phone layout check (touch pad over the board, HUD wrap).
- [ ] Online: show "waiting for host" state, reconnect message, ping.
- [ ] Review pass after each polish loop: play 3 rounds solo, 1 couch, 1 online; read the console.

## Loop 2 (12-15)
- Done: renderer is now three.js WebGPURenderer (WebGL 2 fallback, named in the menu footer), TSL bloom replaces EffectComposer, particles are instanced billboards (WebGPU draws points 1px). Checked in real Chrome on WebGPU and headless on the WebGL 2 path.
- Done: UI pass: glass menu panel, charm legend, keycaps, fighter badges on HUD cards, "you" pulse ring, safe-area phone pad.
- Arcade: already a cabinet in the arcade room (opens in the arcade overlay like Tidewall).
- Still open: WebGPU path only seen on one GPU; phone layout not tested on a device.

## Loop 3 (12-15)
- Done: round clock + sudden death (after 2:00 stones spiral in and crush), with tests.
- Done: explosions have a white-hot core, orange body, red rim and a floor flash.
- Fixed: Mega flame could never drop (roll excluded it), with a test.
- Fixed: border walls were drawn one tile outside the grid, leaving a ring of floor that looked walkable.
- Arcade: moved out of the prototype wing to the front.
- Next: CPUs should flee falling stones; Meshy kitsune/neko/usagi/bomb/crate/lantern; bordered plates on banner, HUD and touch buttons; online waiting/reconnect states; phone check; site card + thumbnail.

## Loop 4 (12-15)
- Done: CPUs get out from under falling stones (test fails on the old code).
- Fixed: a stone crushed a player whose shoulder merely overlapped its tile; now pushed clear.
- Done: gilded frame on HUD cards, round banner and touch pad; arrows on the d-pad.
- Fixed: held upright, fog hid the whole board (fog now scales with camera distance); Back button covered the first HUD card on phones.
- Checked in emulated 1280x720, 844x390 and 390x844. Not on a real phone.
- Next: re-run the two-browser online test (renderer changed since), online waiting/reconnect states, Meshy kitsune/neko/usagi/bomb/crate/lantern, site card + thumbnail.

## Loop 5 (12-15)
- Re-tested online on the WebGPU-era code, three browsers (host + 2 guests, public relays, one machine).
- Fixed: a guest treated any peer leaving as the host leaving, so one friend quitting kicked the other out of the match.
- Done: "The host left the game" message when the host really leaves.
- Next: Meshy kitsune/neko/usagi/bomb/crate/lantern, site card + thumbnail, "waiting for host" state when snapshots stall, tighter camera fit on desktop.

## Loop 6 (12-15)
- Done: all sound and music are licensed recordings (bomber/sfx/SOURCES.md); the oscillator synth is gone. Checked in Chrome: 10 files decode, 0 oscillators. Not listened to by a person yet.
- Open: music.mp3 for Safari (no encoder on this machine); effects already have mp3.

## Loop 7 (12-15)
- Done: camera fits the board to the space below the HUD (corner projection). Checked at 1280x720, 844x390, 390x844.
- Next: "waiting for host" state when snapshots stall, Meshy kitsune/neko/usagi/bomb/crate/lantern, site card + thumbnail, music.mp3 for Safari.

## Loop 8 (12-15)
- Done: guests see "Waiting for the host" when no snapshot arrives for 2.5 s (host paused, hidden tab, bad line). Two-browser test: appears on host pause, clears on resume.
- Next: Back button overlaps the first HUD card in a narrow desktop window (~640 px, mouse), Meshy kitsune/neko/usagi/bomb/crate/lantern, site card + thumbnail, music.mp3 for Safari.

## Loop 9 (12-15)
- Fixed: Back button overlapped the first HUD card in desktop windows under ~1000 px. Measured 0 overlaps at 640, 780, 900, 1000, 1280.
- Next: Meshy kitsune/neko/usagi/bomb/crate/lantern, site card + thumbnail, music.mp3 for Safari.

## Loop 10 (12-15)
- Done: Meshy model 2 of 7, kitsune (`models/kitsune.glb`, 160 KB, about 38 credits). Faces +z like the tanuki; loads in game.
- Next: Meshy neko, usagi, bomb, crate, stone lantern; site card + thumbnail; music.mp3 for Safari.

## Loop 11 (12-15)
- Done: Meshy model 3 of 7, neko (`models/neko.glb`, 150 KB, about 38 credits). Faces +z, loads in game.
- Next: Meshy usagi, bomb, crate, stone lantern; site card + thumbnail; music.mp3 for Safari.

## Loop 12 (12-15)
- Done: Meshy model 4 of 7, usagi (`models/usagi.glb`, 114 KB, about 38 credits). All four fighters are Meshy models now.
- Next: Meshy bomb, crate, stone lantern; site card + thumbnail; music.mp3 for Safari.

## RJ 12-15 (from playing it)
- Fixed: models rendered black/dark. Meshy exports fully metallic materials; now non-metal with a little self-light, and the lanterns are light stone. Compared before/after in real Chrome on WebGPU.
- Fixed: hard to move on the thumbstick. It was four buttons, and lifting off the bomb button cancelled movement. Now a floating stick. Tested with touch events: walk, bomb while walking, slide to reverse, lift to stop.
- Now: end-to-end multiplayer test, joining especially.
- Done: multiplayer end to end on the live site, 18/18 (12-15): short code, lowercase code, join before start, join mid-match, 4 players, 5th told "full", phone stick + bomb over the network, both sides see each other, friends leaving, rejoin into a freed seat, wrong code, host leaving. One machine, one network.
- Open: players on different networks. There is STUN only, no TURN relay, so strict NATs (some cellular and office networks) will fail to connect. Needs a TURN server.

## Loop 13 (12-15)
- Done: Meshy model 5 of 7, the bomb (`models/bomb.glb`, 65 KB, about 38 credits).
- Next: Meshy crate, stone lantern (many on screen at once: keep them low-poly and check the frame time); site card + thumbnail; music.mp3 for Safari.

## Loop 14 (12-15)
- Done: Meshy model 6 of 7, the crate (`models/crate.glb`, 50 KB, 1,938 triangles, about 38 credits). Full board: median frame +13% on the software renderer (384 -> 434 ms).
- Next: Meshy stone lantern (last one); site card + thumbnail; music.mp3 for Safari.

## Loop 15 (12-15)
- Done: Meshy model 7 of 7, the stone lantern (`models/pillar.glb`, 31 KB, 1,632 triangles, about 38 credits). All planned Meshy models are in. Full board: median frame +15% on the software renderer (434 -> 501 ms).
- Next: check frame rate on a real phone or draw the crates and lanterns instanced; site card + thumbnail; music.mp3 for Safari.

## Loop 16 (12-15)
- Done: crates, lanterns and border walls are instanced. Full board: 522 -> 122 draw calls. Checked on real WebGPU and the WebGL 2 fallback, including crates disappearing when blown up.
- Next: in a short window the player cards cover much of the board (seen at 640x360); site card + thumbnail; music.mp3 for Safari.

## Loop 17 (12-15)
- Fixed: in short windows the player cards covered half the screen. One slim row under 520 px tall; HUD 226 -> 87 px at 640x360, no Back overlap at five sizes.
- Next: site card + thumbnail; music.mp3 for Safari; TURN relay for players on different networks (needs an account).

## Loop 18 (12-15)
- Done: music.mp3 (220 KB) for browsers without ogg (Safari). Checked in Chrome with ogg support switched off: 10/10 sounds load as mp3 and play. Not tried on an actual iPhone.
- Next: TURN relay for players on different networks (needs an account); home-page card + thumbnail (site index.html, outside bomber/).

## Loop 19 (12-15)
- Fixed: a quick tap on the bomb button or Space was dropped (input was only sampled 30 times a second). Presses are latched until a game step sees them, for local players and online guests. Headless: 0/20 before, 20/20 after on both keyboard and touch; multiplayer e2e 18/18.
- Next: TURN relay for players on different networks (needs an account); home-page card + thumbnail (site index.html, outside bomber/).

## Loop 20 (12-15)
- Fixed: a guest in an online match had no way back to the menu (Esc did nothing). Esc now asks "Leave the match?". Two-browser test 4/4, host keeps playing.
- Next: TURN relay for players on different networks (needs an account); home-page card + thumbnail (site index.html, outside bomber/); a leave/pause button for touch screens (no Esc there).

## Loop 21 (12-15)
- Done: pause button on touch screens (top right), opens pause for solo/host and "Leave the match?" for guests. Emulated landscape and upright, 8/8: clear of the player cards, pause, resume, quit.
- Next: TURN relay for players on different networks (needs an account); home-page card + thumbnail (site index.html, outside bomber/).

## Loop 22 (12-16) - fresh review, RJ: "reload polish items, fix obvious issues"
- Fixed: every spark, debris chip and petal had drawn stacked on the centre tile since the WebGPU port (white dome, no explosion sparks). SpriteNodeMaterial ignores instance positions in r175; now instanced quads turned to the camera.
- Fixed: centre glare from a point light inside the middle lantern.
- Done: fighters lean back so the camera sees their faces.
- Done: real READY countdown (nobody moves until GO).
- Done: solo/couch fast-forwards 3x once every human is knocked out.
- Checked: core tests, countdown + fast-forward, quick taps 20/20, pause 8/8, multiplayer 18/18.

## Open (reloaded 12-16)
- [x] Show where a bomb will reach (faint blast preview on the floor while the fuse burns).
- [x] Match winner screen: podium with the winning fighter, Rematch / Menu, instead of a banner that rolls into the next round.
- [x] The cherry trees and ground around the board are still placeholder shapes; give them real models. (Trees done; ground still a flat colour.)
- [x] Charms: bigger pickup moment (name of the charm pops over the fighter).
- [x] Fighters have no walk animation beyond a bob; add a waddle.
- [x] Remember music on/off between visits.
- [ ] TURN relay for players on different networks (needs an account).
- [ ] Home-page card + thumbnail (site index.html, outside bomber/; needs RJ's OK for this loop).

## Loop 23 (12-16)
- Done: blast preview on the floor while a fuse burns, for host and guests. Test: the preview equals the flames that follow, 60 layouts.
- Fixed: in r175 an InstancedMesh keeps the count it was first drawn with, so since loop 16 a round with more crates than the first could have invisible crates.
- In progress (RJ 12-16): co-op and team modes, tournament with standings and champion screen, two more maps.

## Loop 24 (12-16) - RJ: "make sure the coop team modes work, copy the tournament style, finish it off, two other maps"
- [x] Three maps: Sakura Garden, Bamboo Crossroads, Snow Shrine, each with its own layout and look.
- [x] Co-op (you + partner vs two CPUs) and Team battle (2v2), in solo, couch and online. Last team standing wins; CPUs do not hunt their partner.
- [x] Tournament: 1 round / first to 3 / first to 5, standings with stars between rounds, champion screen with Rematch and Menu (this also closes the "match winner screen" item).
- Tested: rules tests; modes in the browser 12/12; online co-op + map + champion + rematch 6/6 across two browsers; multiplayer e2e 18/18; phone setup screen both ways.

## Tick 25 (12-16)
- Done: the charm's name pops up over the fighter who takes it. Checked on 1280x720 and 915x412 touch, no page errors.
- [x] Name labels sit on the fighters' faces since they lean back; lift them clear of the head.
- [x] Petals that drift close to the camera draw as big white balls; keep them small and pink.
- [x] Player-card stats are kanji only (爆1 炎2 速1); a new player cannot read them. Add icons or short words.
- [x] The round clock sits on the top wall of the board; give it its own space.

## TOP: UI standard (12-16) - every button and panel is an image made for this game
RJ: "not using any AI presets ... use images for all the buttons". One set per tick, ahead of other rows, with before/after frames on PC and phone. Standard: C:/Users/r_jay/.claude/games-polish/UI_STANDARD.md
- [x] ui-1 main menu buttons: normal, hover, pressed, disabled plates (the current plates have no separate state art).
- [x] ui-2 match setup: map / mode / tournament selectors are CSS rounded buttons; room-code input too.
- [x] ui-3 in-game HUD: fighter badges are rounded CSS squares with gradients; clock.
- [x] ui-4 touch controls: thumbstick and bomb button are CSS circles with gradients; pause button states.
- [x] ui-5 standings and champion screens: CSS rank rows, star glyphs; online pills and keycap hints; charm legend chips.
- [x] ui-6 sweep: no border-radius buttons, CSS gradient fills or backdrop blur left anywhere in bomber/.

## Tick 26 (12-16)
- Done: ui-1, all menu buttons are new art plates (notched lacquer, wood grain, brass corners) with separate normal, hover, pressed and disabled art. Frames on 1280x720 and 412x915; states read back from the browser; multiplayer e2e 18/18.
- [ ] On an upright phone "Couch - 2 players + 2 CPU" wraps to two lines and makes that plate taller than the others.
- [ ] The Back button (top left, from the arcade's fit.js) is a rounded purple outline and clashes with the new plates; restyle it from bomber's side.
- [ ] Menu title is a flat font with a glow; draw a proper logo plate for it.

## From producer QA (12-16, played live on PC and phone)
- [x] qa-1 Upright phone: the board is small with empty sky above it. Zoom or tilt the camera for portrait so it fills the width between the HUD and the stick/bomb.
- [x] qa-2 Explosions bloom to white past the flame's real reach, so you cannot tell which tiles are burning. Tighten the bloom/flash.
- [x] qa-3 Petals draw as white discs like snowballs (same as the tick 25 row). Petal shape, pink, turning, kept off the tiles.
- [x] qa-4 The title card says "WebGPU" in its corner; jargon for a player. Move it off the card.

## Tick 27 (12-16)
- Done: ui-2, the map / mode / tournament selectors and the room-code box are art plates. Frames on 1280x720 and 412x915, no clipped labels; modes 12/12, multiplayer e2e 18/18.
- [x] On a phone the thumbstick and bomb button show through behind the menus; hide them until a match is running.
- [ ] The online screen explains itself with "No server: browsers connect directly"; say "Play with a friend: one of you hosts, the other types the code".
- [x] There is no way to copy or share the room code; a friend has to be read 4 letters. Add a Copy invite button that fills the code in for them.

## Tick 28 (12-16)
- Done: ui-3, player cards, fighter badges and the clock are art plates; team modes use red and blue plates; your own card has a brass one. Frames on 1280x720 (free for all) and 915x412 touch (co-op); pause 8/8. Not re-run: multiplayer (no netcode or menu change).
- [x] The win count on a player card is a tiny dot until you win a round; show empty stars up to the tournament target.
- [ ] A knocked-out fighter's card only goes grey; stamp it KO.
- [ ] On a phone the bomb button shows nothing about how many bombs you have left; put the count on it.

## Tick 29 (12-16) - loop set to nonstop
- Done: qa-1, held upright the board runs edge to edge (camera 78 degrees, outer wall cropped): 290 -> 377 px tall at 412x915, all playable tiles in view. Desktop and landscape unchanged. Pause 8/8.
- [ ] Upright: a large band of empty grass and sky stays above the board; put the player cards lower or add scenery there.
- [ ] Upright: the thumbstick's ring overlaps the bottom row of the board at rest; rest it lower.
- [ ] Sparks from a bomb fuse draw as soft cream balls as big as a fighter's head; make them small.

## Tick 30 (12-16)
- Done: qa-2, flames stay inside the tiles they burn (outer shell 1.5 -> 0.9 tiles, tile-sized scorch, tighter bloom). Compared before/after frames of the same cross. Not re-run: multiplayer (drawing only).
- Loop upgrade (5th tick of this loop): the last five were each found by looking at a frame, and none by the tests, so "look at before/after frames" stays mandatory; the slow part was test scripts breaking when a screen was added, so new menu steps must update the scratch scripts in the same tick.
- [ ] A fighter wearing a shield is hidden inside a big cream bubble; thin it to a rim.
- [ ] Explosion sparks and fuse sparks are the same cream as the petals; make fire sparks orange so they read as fire.
- [ ] Red border caps are as saturated as the bomb warning; dull them so red on the board means danger.

## Tick 31 (12-16)
- Done: qa-3, petals are pink petal shapes that turn as they fall, spawned beside and behind the board. qa-4, "WebGPU" is off the title card. Checked close-up frames; modes 12/12, no page errors.
- [x] The cherry tree crowns are faceted blobs that fill both top corners; petals get lost against them. Real tree models or smoother crowns.
- [x] Snow Shrine should drop round snowflakes; it now gets petal shapes in white.
- [ ] Menu footer text is 11px at 55% opacity; either make it readable or drop it.

## Tick 32 (12-16)
- Done: ui-4, thumbstick and bomb button are art (brass octagons, arrows, a drawn bomb) with a pressed state, and they are hidden while a menu is up. Frames at 915x412 and 412x915; touch test 5/5.
- [ ] The stick knob has no pressed art; light it while held.
- [ ] The bomb button looks the same when you have no bombs left; grey it until one is back.
- [ ] Landscape phone: the Back button and first player card crowd each other at the top left.

## Tick 33 (12-16)
- Done: ui-5, standings and champion rows, drawn stars, badges, legend chips, keycaps and pills are art. Frames of champion screen and phone menu; modes 12/12.
- [x] The HUD behind the champion screen still shows through; dim it fully or hide it.
- [ ] Champion screen has no celebration: confetti or petals over the winner and the winning fighters on screen.
- [x] Standings do not say how many wins are still needed for anyone on match point; call out MATCH POINT.

## Tick 34 (12-16)
- Done: ui-6, the panel frame is notched art and the last gradients and blur are gone. A browser sweep of menu, online, setup, match and pause finds no rounded buttons, gradients or blur. Multiplayer 18/18. The UI standard is finished except the arcade's Back button (open row from tick 26).
- [ ] The setup screen's mode explanation is a paragraph of small text; show one line that changes with the selected mode.
- [ ] Menu buttons touch each other almost edge to edge; give them 4 px more air.
- [ ] Pause menu has no volume control, only the title screen has music on/off.

## Tick 35 (12-16)
- Done: name labels float above the fighters' heads instead of on their faces (frame checked); music on/off is remembered (checked across a reload).
- [ ] A name label can sit on a crate face and get lost; give labels a small plate.
- [x] A fighter standing directly behind a lantern is completely hidden; draw a silhouette or their ring through it.
- [x] Music button says "Music on / off"; it should say which it is now.

## Tick 36 (12-16)
- Done: a fighter behind a lantern, crate or wall shows their coloured ring through it. Frames checked, no page errors. Not re-run: multiplayer (drawing only).
- [ ] A dropped bomb does not show whose it is; tint its ring with the owner's colour.
- [ ] Kicking a bomb has no visual: no dust or motion streak while it slides.
- [x] When you die your fighter just vanishes in a puff; spin and pop them off the board.

## Tick 37 (12-16)
- Done: a knocked-out fighter is blasted into the air, spinning, and is gone by the top of the arc. Frame checked mid-air; modes 12/12, no page errors.
- [x] The winner just stands there when the round ends; have them hop.
- [x] Sudden death starts silently except for the clock text; give it a banner and a gong.
- [ ] The last 10 seconds before sudden death have no tension cue; tick the clock audibly.

## Tick 38 (12-16)
- Done: sudden death opens with a banner, a recorded gong (CC0) and a camera shake, for host and guests. Frame checked; banner and sound confirmed in the browser.
- [x] The stones that fall in sudden death are plain grey cubes; use the lantern's stone look.
- [x] Nothing marks the tile a sudden-death stone is about to hit; flash it first.
- [x] Two name labels on the same tile print on top of each other ("KUsagie"); stack them.

## Tick 39 (12-16)
- Done: the next three sudden-death landing tiles pulse red, from 1.5 s before the bell; falling stones are the lantern's light granite. Browser check: 0 tiles marked mid-round, 3 before the bell.
- [ ] Couch mode on one keyboard is never tested end to end; add it to the browser checks.
- [x] A round that ends in a draw gives nobody a star and no reason; say "Draw - play it again". (Already covered: the standings say "Draw - everyone went boom".)
- [ ] Gamepad support is untested; verify with a mocked gamepad that stick and A work.

## Loop rule (12-16): Master-Child loop
Run C:/Users/r_jay/.claude/games-polish/MASTER_CHILD_LOOP.md; re-read the procedure file and this list between rows. Still code-built, to be replaced with Meshy models (credits are cleared through the producer first, about 38 each):
- [x] meshy-1 cherry trees around the board (faceted blobs; one model, plus bamboo and snow variants by tint or a second model).
- [x] meshy-2 torii gates behind the board (cylinders and boxes).
- [x] meshy-3 border wall segment (boxes with red caps), instanced.
- [x] meshy-4 the six omamori charm pickups (procedural; one Meshy amulet with the six faces as decals would cost one model).
- [x] meshy-5 sudden-death falling stone (a box; could reuse the lantern model at no cost).

## Tick 40 (12-16)
- Done: meshy-5, sudden-death stones are the Meshy lantern, instanced (one draw for all of them), no credits spent. Browser check: 19 drop and land, no page errors. Not re-run: multiplayer (drawing only).
- Loop upgrade (5th tick): rows now start with a one-line "done when", per the Master-Child loop; drawing-only rows skip the multiplayer run and say so.
- [x] A landing stone's dust is white light that blooms; use grey dust with no glow.
- [ ] CPU fighters often end up stacked on one tile in the middle; make a CPU prefer a free tile.
- [x] The bomb count on a card can read 爆0, which looks broken; show bombs as icons.

## Tick 41 (12-16)
- Done when: fighters sharing a tile have readable names. Done: labels stack; frame checked with fighters on one tile. Not re-run: multiplayer (drawing only).
- [ ] Fighters on one tile also draw inside each other's bodies; nudge them apart visually by a quarter tile.
- [ ] After a tournament win the menu music keeps the battle track; drop it to half volume on the champion screen.
- [x] The online lobby shows "1 of 4 here" but not who: list the fighters that have joined with their badges.

## Tick 42 (12-16)
- Done when: someone who cannot read kanji can tell their bombs, flame length and speed. Done: drawn icons with numbers on the player cards (kick and shield icons appear when owned). Frame checked. Not re-run: multiplayer (HUD drawing only).
- [ ] Your own stats are the ones that matter; make your card a little larger than the CPUs'.
- [ ] A stat that just went up should flash on the card.
- [x] The charm legend on the menu uses the kanji chips; use these same icons so the two match.

## Tick 43 (12-16)
- Done when: you can see who won from the board alone. Done: the winning fighter, or both of a winning team, hops until the next round. Frame checked mid-hop. Not re-run: multiplayer (drawing only).
- [x] The standings card covers the middle of the board, so the winner's hop is often hidden behind it; move the card to the bottom third.
- [ ] No sound of the crowd or a cheer on a tournament win; reuse a recorded cheer.
- [ ] The winner's ring and name keep hopping with them; keep the ring on the floor.

## Tick 44 (12-16)
- Done when: at the end of a round you can see the winner celebrating and the scores at the same time. Done: standings sit at the right in landscape and below the board upright. Measured off-centre and fully on screen at 1280x720 and 412x915; modes 12/12.
- [x] A bright white cloud covers the winner for the first second (knockout puffs stacking); make puffs smaller and coloured, without glow.
- [ ] Upright, the standings card covers the lower third of the board; a shorter two-column version would clear it.
- [ ] "Tanuki takes the round" should say "You win the round" when it is you.

## Tick 45 (12-16)
- Done when: a knockout does not hide the fighters still standing. Done: knockout, pickup and landing puffs are coloured flecks with no glow (90 glowing particles -> 0 for three knockouts). Frame checked. Not re-run: multiplayer (drawing only).
- Loop upgrade (5th tick): when a row is about something looking wrong, the check counts the thing itself (particles, marked tiles, overlap) as well as taking the frame; the last five that did this were right first time.
- [ ] Debris from broken crates hangs in the air as big soft blobs for over a second; make it small wood chips that drop fast.
- [x] Nothing shows who knocked whom out; a small "Kitsune > Neko" line at the top would.
- [ ] After being knocked out in solo you only wait; let the player press a button to skip to the next round.

## Rule (12-16): no hand-generated art (MASTER_CHILD_LOOP rule 2)
New art comes from Meshy or another professional tool; rows that need art wait, take another row. Code, layout, timing and bug rows carry on. Already in the game and agent-made, to replace when a source is available:
- [ ] slop-1 ui/*.svg: button plates, panel, HUD plates, badges, touch controls, stars, stat icons (drawn by this agent).
- [ ] slop-2 procedural textures: tatami floor, wall texture, petal and particle sprites, charm glyph textures.
- [ ] slop-3 code-built scenery: covered by meshy-1..4 (trees, torii, border wall, charms).
- [ ] slop-4 code-built stand-in fighters in models.js: only shown if a GLB fails to load; decide whether to drop them.

## RJ 12-16: "I got trapped on a bomb"
- [x] Fixed, three causes, each with a test that fails on the old rules: a rival dropping a bomb on a shared tile, a kicked bomb coming to rest against a fighter, and your own bomb turning solid while you still overlapped it diagonally.
- [x] RJ: "the bloom on top of the bomb, I can't see the bomb at all". The fuse sparks were drawn as big as the bomb and additive; now small and unlit. Before/after frames of three lit bombs.
- [ ] RJ: better explosions from the VFX packs. WAITING ON RJ: previewed locally with the Piloto fire explosion (D:/code/anchor-demo-vfx-local/effects/dday-explosion.*, plays through vfx/shuriken.js); publishing its textures to this public repo needs RJ's OK on the licence.
- [x] RJ: new maps; more testing. (Two more maps in tick 46; keep adding tests with every bug.)

## Next, from the producer (12-16)
- [x] New maps built only from Meshy models already on the site (this game's or other games'); no code-built stand-ins.
- [ ] Explosions without the purchased pack: the shared vfx/shuriken.js runtime with CC0 professional textures (Kenney particle pack, credited) if they are already on disk; otherwise list the download under WAITING ON RJ.
- Asset index is being built by the producer in C:/Users/r_jay/.claude/games-polish/asset-index/; search it before asking for art. Model rows wait for credits.

## Tick 46 (12-16)
- Done when: there are new maps to pick that play differently. Done: Lantern Maze (tight, extra stone) and Moon Courtyard (big open centre), five maps in all, Meshy models already in the game. Reachability test covers all five; both play on desktop, setup screen works on a phone; multiplayer 18/18.
- [ ] The map picker shows names only; add a small picture of each layout.
- [x] A "Random map" option for tournaments, changing map each round.
- [ ] Snow Shrine and Lantern Maze share the same border wall colour as Sakura; tint the walls per map.

## Tick 47 (12-16)
- Done when: a tournament can take you through different maps. Done: Random in the map picker, a different stage every round (browser check: 7 rounds, no repeats back to back); multiplayer 18/18 (the wrong-code check failed once on relay timing and passed on a full rerun).
- [x] When the map changes between rounds nothing says where you are; show the map name under READY.
- [ ] The wrong-code check in the multiplayer test is timing-sensitive; give it the same poll-until approach as the bomb check.
- [x] Remember the last map, mode and tournament length between visits.

## RJ 12-16: "In the Brave browser, all the guys seem black"
- Not reproduced on this PC: fighters render correctly in Brave on WebGPU, on the WebGL 2 fallback, and with strict fingerprinting protection on. Shipped the likely cause for other GPUs: normal maps on meshes without tangents removed (also roughness map and double-sided). No visible change where it already worked.
- [ ] Confirm with RJ on the device where it was black.

## Tick 48 (12-16)
- Done when: you know which map you are on, and you do not have to pick your settings again. Done: the READY banner names the map; map, mode and tournament length are remembered. Browser check across a reload; multiplayer 18/18.
- [x] Couch mode still has no automated end-to-end check; add one (both key sets move and bomb).
- [x] Gamepad support is still unverified; check with a mocked gamepad.
- [x] "Couch - 2 players + 2 CPU" wraps on an upright phone, where couch makes no sense; hide Couch on touch-only devices.

## Tick 49 (12-16)
- Checked, no bugs: couch (both key sets walk, Space bombs for P1 only, Enter for P2 only) and gamepad (mocked pad: stick walks, A bombs). Fixed: Couch is no longer offered on touch-only phones; checked phone and desktop.
- [x] Gamepad cannot operate the menus (you need a mouse to press Start).
- [x] Gamepad Start/Options does not pause.
- [ ] Nothing tells a gamepad player that their pad was detected.

## Tick 50 (12-16) - from the producer's design review
- [x] Your first bomb could kill you with no escape: 40% of spawns on Sakura Garden had no reachable tile outside the blast. Every corner now has a guaranteed side step. Test: all 5 maps x 500 boards x 4 corners, 0 traps (fails on the old code).
- Loop upgrade (5th tick): the two worst bugs so far (trapped on a bomb, death-trap spawns) were rules bugs that no screenshot would show; add a property test over many seeds when touching rules or level generation.

## Tick 51 (12-16)
- Done when: the moment you are knocked out you know whose bomb it was. Done: a line at the edge says "Neko's bomb got you", "Your own bomb got you", "You got Usagi!" and so on. Core test for the owner on the event; browser check of the three wordings plus a frame. Not re-run: multiplayer (same events, one extra field).
- [x] dr-slow-round (design review): first knockout can take a minute and a round over two; median solo round should end under 75 s.
- [ ] After your own bomb kills you, show for a second which tile you should have run to.
- [ ] The knockout line could show the fighters' badges instead of only names.

## Tick 52 (12-16)
- Done when: no round drags. Found: sudden death stopped four rings in, so some rounds never ended. Stones now close to the centre and the bell is at 1:15. 120 bot rounds: median 52 s, 90th percentile 148 -> 99 s, longest 300+ (stalled) -> 109 s. Core test: four players standing still are resolved within a minute of the bell. Not re-run: multiplayer (rules only, host-side).
- [ ] The clock turns red at 15 s left but the music does not change; lift the tempo for the last 15 s.
- [ ] A round where nobody has broken a crate for 20 s is dead air; drop a charm in a random open tile.
- [x] CPU difficulty is one level; add Easy for new players.

## Tick 53 (12-16)
- Done when: someone new can learn without being hunted. Done: CPUs Easy / Normal on the setup screen; Easy CPUs break crates and dodge but never go after anyone. Core test, remembered across a reload, phone setup fits, multiplayer 18/18.
- [ ] Easy could be the default for a player's very first visit.
- [x] There is no how-to-play: a first-time player is not told that crates hide charms; show three short lines on the first round only.
- [x] CPU partners in co-op should not use the Easy setting; it makes them useless as partners.

## Tick 54 (12-16)
- Done when: choosing Easy does not saddle you with a useless partner. Done: in co-op and team battle only the other team goes easy. Browser check. Not re-run: multiplayer (CPU flag only).
- [x] A CPU partner sometimes bombs right next to you; give it a rule against dropping when its blast would cover its teammate.
- [x] In team battle the HUD does not say which team is yours; mark "Your team" on the plate.
- [ ] Team battle's ring colours replace the fighters' own colours, so Tanuki and Usagi look alike; keep a small fighter-colour notch.

## Tick 55 (12-16)
- Done when: your CPU partner does not blow you up. Done: a CPU will not drop a bomb whose blast covers a living teammate. Core test fails on the old rules. Not re-run: multiplayer (CPU rules only).
- Loop upgrade (5th tick): run `node --check main.js` before any browser check or commit; a mid-line comment broke main.js last tick and the syntax check finds that in a second.
- [x] A CPU can still be chained into its partner by a second bomb; check chains too.
- [ ] When your partner is the last of your team standing, show "Go, Kitsune!" so you know the round is not lost.
- [ ] Spectating after a knockout: let the player switch whose card is highlighted.

## Tick 56 (12-16)
- Done when: someone who has never played knows what to press and how to win without asking. Done: three lines on the very first round, worded for touch or keyboard, gone after 9 s and never shown again. Checked at 1280x720 and 412x915. Not re-run: multiplayer (overlay only).
- [x] No way to see the three lines again; add "How to play" to the pause menu.
- [ ] The first charm a new player picks up could name what it does a bit longer.
- [x] On the very first visit, default the CPUs to Easy.

## Tick 57 (12-16)
- Done when: a new player starts gently and can reread the rules. Done: a first visit defaults to Easy CPUs (your own choice sticks after that); How to play is in the pause menu. Browser check 3/3; multiplayer 18/18.
- [x] The pause menu has no music toggle; add it there.
- [x] After beating Easy CPUs in a tournament, offer "Try Normal" on the champion screen.
- [x] The champion screen does not say how long the tournament took or who got the most knockouts. (Knockouts done; time not added.)

## Tick 58 (12-16)
- Done when: you can turn the music off mid-game and can see whether it is on. Done: music toggle in the pause menu; both buttons read "Music: on" or "Music: off". Browser check; multiplayer 18/18.
- [x] Sound effects have no separate toggle.
- [x] The music keeps playing while the game is paused; duck it.
- [x] The music keeps playing when the tab is in the background; pause it.

## Tick 59 (12-16)
- Done when: pausing quietens the music and leaving the tab silences it. Done: ducked while paused, audio suspended in a background tab. Browser check 5/5. Not re-run: multiplayer (audio only).
- [ ] An online host who switches tabs also freezes the game for guests; tell the host so before they do it.
- [ ] Explosions far from you are as loud as ones next to you; fade by distance.
- [ ] Winning a tournament plays the same sting as winning a round; give it a longer one.

## Tick 60 (12-16)
- Done when: winning gives you something to read and a reason to play again. Done: the champion screen names who got the most knockouts, and offers "Try Normal CPUs" after an Easy tournament. Browser check 3/3 plus frame; multiplayer 18/18.
- Loop upgrade (5th tick): keep pairing one small browser check with each row; all of the last five shipped first time with that.
- [ ] Knockout counts are per browser session; a guest who joins late sees lower numbers than the host. Send them in the snapshot.
- [x] The champion screen's HUD cards still show through at the top.
- [ ] No confetti or petals burst when the champion screen opens.

## Tick 61 (12-16)
- Done when: you can feel a tournament coming to the end. Done: the standings call out "Match point: Tanuki" when someone is one win away; the player cards are hidden behind the champion screen. Browser check over three rounds. Not re-run: multiplayer (overlay text only).
- [ ] Match point could also show on the READY banner of the deciding round.
- [ ] In a team tournament the match-point line names the team colour, not the players on it.
- [ ] A tie at match point (two on 2 stars) is the most exciting state and looks like any other; say "Next win takes it".

## Tick 62 (12-16)
- Done when: you can get a friend into your game by texting them one thing. Done: "Copy invite link" in the room screen (share sheet on phones); opening the link joins the room with no typing. Two-browser check 3/3; multiplayer 18/18. Not tried: the phone share sheet itself.
- [x] The host's lobby shows "2 of 4 here" but not who; show the joined fighters' badges.
- [x] A friend who opens an invite after the room is gone sees "No room answered"; say the game may have ended and offer to host.
- [x] After joining by link, the ?join stays in the address bar, so a refresh rejoins unexpectedly; clear it.

## Tick 63 (12-16)
- Done when: an old invite link does not leave a friend confused. Done: a dead link says the game may have ended and what to do; the code leaves the address bar so a refresh is a normal visit. Browser check 2/2; multiplayer 18/18.
- [ ] The join screen gives no sign it is working for the first few seconds beyond one line of text; add a moving indicator.
- [ ] A friend who joins has no way to pick their fighter.
- [ ] The host cannot see a friend's connection quality; show a small ping.

## Tick 64 (12-16)
- Done when: the host can see that their friend made it in before pressing Start. Done: the room screen lights a badge for each person and names them; empty seats stay faded. Two-browser check; multiplayer 18/18.
- [ ] A joined friend sees only "Waiting for the host to start"; show them the same roster.
- [ ] No sound when a friend joins the room.
- [ ] If the host presses Start alone, ask "Start with CPUs only?" first.

## Tick 65 (12-16)
- Done when: a CPU partner cannot blow you up indirectly either. Done: the check follows chain reactions. Core test fails on the old rules. Not re-run: multiplayer (CPU rules only).
- Loop upgrade (5th tick): a new rules test must be run against the old code and seen to fail; this one first passed for the wrong reason.
- [ ] Kicked bombs are not considered by the partner check.
- [x] A kicked bomb passes through fighters; it should stop against them.
- [x] Charms destroyed by a blast vanish silently; show them burning up.

## Tick 66 (12-16)
- Done when: you can kick a bomb at someone and pin them with it. Done: a kicked bomb stops on the tile in front of the first fighter in its way (the check for it had been switched off). Core test fails on the old rules. Not re-run: multiplayer (rules only, host-side).
- [ ] Kicking makes no dust or streak while the bomb slides.
- [x] The kick charm's effect is not explained when you pick it up; "walk into a bomb to kick it".
- [ ] CPUs never kick bombs away from themselves even when they have the charm.

## Tick 67 (12-16)
- Done when: you can tell you just blew up a charm, and you know how to use the kick. Done: a charm caught in a blast burns into flecks; the kick pickup says "Walk into a bomb to kick it". Browser check. Not re-run: multiplayer (drawing only).
- [x] The shield charm does not explain itself either ("survive one blast").
- [x] When a shield saves you there is a sound but nothing on screen says so.
- [x] CPUs walk past charms that are one tile away while chasing a rival.

## Tick 68 (12-16)
- Done when: a shield is not a mystery. Done: the pickup says "Survive one blast" and when it goes off the feed says "Your shield saved you" (or whose broke). Browser check. Not re-run: multiplayer (one extra field on an existing event).
- [x] CPUs walk past charms one tile away while chasing a rival; take adjacent charms first.
- [ ] The feed lines and the how-to panel can overlap on a short desktop window.
- [ ] Mega flame has no special look; its blast should read as bigger.

## Tick 69 (12-16)
- Done when: the CPUs look like they want the charms. Done: a CPU takes a charm within two safe steps before bombing or chasing. Core test fails on the old rules. Not re-run: multiplayer (CPU rules only).
- [ ] CPUs never kick bombs away from themselves even with the kick charm.
- [ ] CPUs idle for a moment at round start in a way that looks synchronised; stagger them.
- [ ] A CPU stuck with nothing to do paces between two tiles; make it wait instead.

## Tick 70 (12-16) - loop upgrade
- Loop upgrade: the last five ticks were small self-generated rows that browser checks could not fail on. Added a soak test to core.test.mjs: 40 whole CPU matches (5 maps x free-for-all and co-op) asserting nobody is inside stone or a crate, no NaN, every round ends. About 8 s.
- Fixed, found by it on the first run: sudden death never dropped stones on even/even tiles, which are open on Bamboo Crossroads and Moon Courtyard, so a round could last forever there. Not re-run: multiplayer (rules only, host-side).

## Tick 71 (12-16)
- Done when: in a team game you know which character is on your side. Done: your teammate's card says "partner". Browser check over co-op, team battle and free for all. Not re-run: multiplayer (HUD text only).
- [x] The partner's name label over the board looks the same as a rival's; mark it too.
- [ ] In team battle, a knocked-out partner's card gives no nudge that you are alone now.
- [ ] The feed lines and the how-to panel can overlap on a short desktop window.

## Tick 72 (12-16)
- Done when: you can play the whole game from the couch with a controller. Done: D-pad or stick picks menu buttons, A presses them, Start pauses and unpauses. Checked with a mocked pad, 5/5; not tried with a physical controller. Not re-run: multiplayer (input only).
- [ ] Gamepad left/right does not move along a row of selector plates; up/down walks all of them one by one.
- [ ] No button hints for a controller (A, Start) when one is connected.
- [ ] A second controller cannot join online games as its own player.

## Tick 73 (12-16)
- Done when: in a team game you can find your partner on the board without looking at the cards. Done: their name label has a star. Browser check in co-op. Not re-run: multiplayer (label text only).
- [x] Your own fighter is hard to find in the first seconds; show a bouncing arrow over you until GO.
- [x] Snow Shrine drops petal shapes in white; it should snow.
- [x] No separate sound-effects toggle.

## Tick 74 (12-16)
- Done when: at the start of a round you know which fighter is you. Done: a bobbing "YOU" under your fighter for the first 1.6 s (below, because the top spawns are under the player cards). Frame checked plus browser check. Not re-run: multiplayer (label only).
- Note for ticks: check main.js with `node --input-type=module --check < main.js`; plain `node --check` passed a file with a mid-line comment that broke it.
- [x] Name labels of fighters on the top row are hidden under the player cards; drop them below the fighter there.
- [x] Snow Shrine drops petal shapes in white; it should snow.
- [x] No separate sound-effects toggle.

## Tick 75 (12-16)
- Done when: you can read the names of the fighters who spawn at the top. Done: on the far rows names sit below the fighter. Frame checked. Not re-run: multiplayer (label position only).
- Loop upgrade (5th tick): the browser checks that gate releases lived only in a temp folder; they are in bomber/tests/ now with how to run them.
- [x] Snow Shrine drops petal shapes in white; it should snow.
- [x] No separate sound-effects toggle.
- [x] Explosions far from you are as loud as ones next to you.

## Tick 76 (12-16)
- Done when: it snows on Snow Shrine. Done: round flakes on Snow Shrine, petals everywhere else. Browser check counts both on two maps. Not re-run: multiplayer (scenery only).
- [ ] Moon Courtyard has no moon in the sky.
- [ ] Lantern Maze could have warm light pooling under the lanterns.
- [x] No separate sound-effects toggle.

## Tick 77 (12-16)
- Done when: you can have music without bangs, or bangs without music. Done: "Sounds: on/off" on the title screen and in the pause menu, remembered. Browser check 3/3; multiplayer 18/18.
- [x] The pause menu has five plates now; on a landscape phone it may need to scroll.
- [x] Explosions far from you are as loud as ones next to you.
- [x] No haptic buzz on a phone when you are knocked out.

## Tick 78 (12-16)
- Done when: on a phone held sideways you can see every pause button. Found: "Quit to menu" and "Sounds" were off screen at 844x390. Done: two columns on short screens. Measured plus frame. Not re-run: multiplayer (CSS only).
- [x] The title screen has five plates now too; check it on a landscape phone.
- [x] The champion screen with three buttons on a landscape phone; check it.
- [ ] The online room screen (options plus three buttons) on a landscape phone; check it.

## Tick 79 (12-16)
- Done when: on a phone held sideways you can rematch after winning a tournament without hunting for the button. Found: all three champion buttons were off screen at 844x390. Done: compact layout with the buttons in a row. Title screen measured fine. Not re-run: multiplayer (CSS only).
- [x] The guest's champion screen has a "Waiting for the host" plate as well; check it at 844x390.
- [ ] The round standings on a landscape phone cover the bomb button's side; check they do not block the next round's first tap.
- [x] The "Leave the match?" panel for guests on a landscape phone; check it.

## Tick 80 (12-16)
- Checked at 844x390, no change needed: guest "Leave the match?" and the guest champion screen.
- Loop upgrade (5th tick): the two off-screen-button bugs were only visible on a sideways phone, so those checks are now in bomber/tests/ (shortfit.mjs, pausefit.mjs).
- [x] Explosions far from you are as loud as ones next to you.
- [x] No haptic buzz on a phone when you are knocked out.
- [ ] Moon Courtyard has no moon in the sky.

## Tick 81 (12-16)
- Done when: you can hear whether a bang was near you and feel it when it gets you. Done: explosions fade with distance from your fighter; a phone buzzes on your own knockout only. Browser check measures both. Not tried on a real phone (iPhones do not support web vibration). Not re-run: multiplayer (sound only).
- [ ] Moon Courtyard has no moon in the sky.
- [x] The crate-break sound plays at full volume for crates across the board.
- [x] When three bombs chain, the camera shake stacks to the maximum at once; ramp it.

## Tick 82 (12-16)
- Done when: a crate breaking across the board does not sound like one breaking next to you. Done: crate sounds use the same distance fade as explosions. Browser check measures it. Not re-run: multiplayer (sound only).

## Tick 83 (12-16)
- Done when: a chain of bombs does not throw the picture around. Done: shake builds with each bang and tops out at 0.75 instead of 1. Browser check over six bangs. Not re-run: multiplayer (camera only).

## Tick 84 (12-16)
- Done when: during a round you can see how many wins everyone has and needs. Done: each player card shows one star per win needed, filled as they are won. Browser check plus frame. Not re-run: multiplayer (HUD only).

## Tick 85 (12-16)
- Done when: the trees around the board look like cherry trees. Done: Tripo blossom tree (BB-05, from the Tripo batch session) replaces the code-built trees, tinted per map. Frames on Sakura and Snow Shrine; loads with no errors. Not re-run: multiplayer (scenery only).
- Art source now: finished Tripo models arrive in C:/Users/r_jay/.claude/games-polish/tripo-out/bakudan/.
- [x] Snow Shrine wants a snow-laden tree and Bamboo Crossroads wants bamboo; a tint does not do it. Ask the Tripo batch.
- [ ] The ground outside the board is a flat colour.

## Tick 86 (12-16)
- Done when: the gates behind the board look like torii gates. Done: Tripo torii (BB-06) replaces the code-built ones. Loads with no errors on WebGPU, frame checked. Not re-run: multiplayer (scenery only).
- [x] On WebGPU the explosion sparks still bloom into white columns; compare against the WebGL frame and tone them down.
- [x] The border wall is the last big code-built piece; Tripo wall block is being re-rolled.

## Tick 87 (12-16)
- Done when: on WebGPU an explosion looks like fire, not a white bar. Done: additive fire at 0.3 strength, orange core and lighter bloom on WebGPU only. Before/after frames on the real GPU. Not re-run: multiplayer (drawing only).
- Note: check anything with bloom or additive blending on real WebGPU (`--use-angle=d3d11 --headless=new`); the software renderer is WebGL and hides it.

## Tick 88 (12-16)
- Done when: nothing big on the board is a placeholder shape. Done: Tripo border wall (instanced), Tripo stone lantern, and Tripo models for extra bomb, flame, speed, kick and shield. All load with no errors on WebGPU; frame checked. Not re-run: multiplayer (drawing only).
- [x] Mega flame has no Tripo model yet.
- [x] The menu's charm legend still shows kanji chips; use pictures of the new charms.
- [x] Check frame rate on a phone with the new models (more triangles in walls and lanterns). (Triangles checked and cut; not measured on a real phone.)

## Tick 89 (12-16)
- Done when: the new art does not cost a phone its frame rate. Found: the Tripo wall was 21k triangles x 52 tiles and the lantern 16k x dozens. Done: simplified to 3.0k and 2.2k triangles (525 KB -> 150 KB), same picture at game size. WebGPU frame checked. Not tried on a real phone.

## Tick 90 (12-16)
- Loop upgrade (5th tick): new art now arrives as heavy files, so core.test.mjs fails if the wall, lantern or crate model goes over 4,000 triangles (checked against the original 21k wall: it fails with the fix to run).

## Tick 91 (12-16)
- Done when: the menu shows you what the power-ups look like. Done: the legend uses renders of the five Tripo charm models (mega flame keeps its chip until it has a model). Frame checked, no missing art. Not re-run: multiplayer (CSS only).

## Tick 92 (12-16)
- Done: the mega flame power-up is the Tripo model, on the board and in the menu legend. All six power-ups are Tripo art now. Frame checked. Not re-run: multiplayer (drawing only).

## Tick 93 (12-16)
- Done when: the fighters walk instead of sliding. Done: rigged versions of the same four fighters (from the Tripo batch session) with legs and arms swinging while they move; the tanuki's arms stay still because its bomb is part of the hand mesh. Browser check on bone angles plus a frame on WebGPU. Not re-run: multiplayer (drawing only).

## Tick 94 (12-16)
- Done when: each map looks like its name. Done: Tripo bamboo around Bamboo Crossroads and snow-laden pines around Snow Shrine; cherry trees elsewhere. Frames checked on both. Not re-run: multiplayer (scenery only).

## Tick 95 (12-17) - RJ: "can't see anything in the level, can't play it at all" + lights on/off as a feature
- Done when: a player whose level draws black ends up able to see it, nobody else loses graphics, and Lights out is a match option. Done: the game samples its own frame; two dark looks in a row drop to no shadows/post, two more to unlit materials, remembered in `bakudan.safe`; pause menu has "Can't see the level?". Checked with a forced black level, plus 5 maps x WebGPU and WebGL 2 with no false trigger. Lights out: 5.5 s dark out of every 11 s from 6 s in, synced to guests; multiplayer e2e 18/18 locally.
- Not reproduced: Chrome and Brave on RJ's RTX 2080 forced to OpenGL draw fine. Root cause unknown; waiting on RJ to say whether it is fixed on the machine where it happens.

## Tick 96 (12-17) - RJ: "You should pick your dude before the game"
- Done when: every player chooses their fighter before a match, in solo, couch and online. Done: picker with renders of the four models on the setup screen (two rows on couch), in the host lobby and on a friend's waiting screen; taken fighters greyed out; solo/couch picks remembered. `castFor` in core (test 24), seat -> fighter table synced in snapshots. Checked with tests/pick.mjs (incl. two browsers online) and multiplayer e2e 18/18 locally.

## Tick 97 (12-17) - producer's play-test, 5 rows
- pt1217-endless-draw: CPUs all shelter on the last tile and one stone crushed them all (reproduced: 162 of 200 Easy rounds drew). A stone can no longer take everyone left; most knockouts survives. Now 0/200 Easy, 32/200 Normal (all bomb trades). Core test 25.
- pt1217-help-unpauses: How to play opens inside the pause, "Got it" goes back to it.
- pt1217-back-one-tap: BACK during a match pauses and asks (intercepted in main.js, fit.js untouched).
- pt1217-results-under-bomb: touch controls hide while the result card is up.
- pt1217-start-below-fold: Start/Back stick to the bottom on short screens, side by side; title subtitle no longer under the Solo button.
- Checked: tests/playtest-1217.mjs at 915x412 touch (11/11), core tests, multiplayer e2e 18/18 locally.

## Tick 98 (12-17) - design review rows
- dr-blast-preview: the warning tiles were drawn on the floor and hidden behind crates and lanterns by the camera tilt. Now outlined, drawn over the props, and lit while the flames live. KO line already names whose bomb. Frames checked before and during, WebGPU.
- dr-first-bomb-trap: already fixed, 0 of 40,000 spawns trapped on current core; core test 26 keeps it that way.
- dr-slow-round: already met, median CPU-only round 55.9 s over 300 seeds (target < 75).
- Not re-run: multiplayer (drawing and tests only).

## Tick 99 (12-17)
- vfx-swap: explosions, stone landings, knockouts and charm pickups play the baked effects from vfx/lib; the old flame glow is turned down under them. Sparks stand in if the library does not load. Frames checked on WebGPU and WebGL 2; no console errors. Not re-run: multiplayer (drawing only).

## Tick 100 (12-17)
- Sound variance: bombs, crates, stones, bomb drops, kicks and knockouts have five recordings each (CC0), never the same twice running. tests/takes.mjs passes. That proves they load and play; nobody has listened to them yet.
- Loop improvement (every 5th row): "nothing to do" runs only looked for new art. Each run now reads the open rows at the top of the procedure file as well, which is where the play-test and review rows were waiting.

## Tick 101 (12-17)
- Round clock: top right corner on screens 1260 px and wider, off the board's wall. Checked at 1280x720, 1440x900, 1920x1080. Phones and narrow windows unchanged.

## Code review fixes (12-25)
- Stars stay between rounds and Lights out works (both had slid behind a comment). Up+right walks; the direction pressed last wins. A solo round with no rivals lasts until the crates are gone.
- Online: BACK leaves the room, a wrong code no longer ends a later room, only the host's messages count and text from others loses its markup.
- Small: BACK then Keep playing brings the champion screen back, a tapping controller does not skip it, resuming drops no bomb, a stuck bomb makes no kick noise, a chain stops at the crate the red tiles stop at.
- Tests: tests/rules.mjs, flow.mjs, online-*.mjs, online2.mjs.

## Setup screen (12-26)
- Start and Back stay on the screen at every size; the match options fold behind one button that says what is picked. SOLO, Start: two taps to play. The host's room works the same way.
- The first game shows one line over the middle of the board until your first bomb. Sideways the maps show their English names.
- Next: sideways the fighters have no names under them.

## First minute, on the wall, bigger fighters (12-31)
- Bug: the shield charm never saved anybody: the same flame killed one step after "Your shield saved you". Fixed (core test). winrate.mjs, 200 rounds each: the person wins 33.5 % against Easy (35 before) and 19.5 % against Normal (16.5 before); rounds are 9 to 15 s longer because shields now work.
- L30: a knocked-out PERSON stands on the outer wall after 2.2 s, walks along it and lobs a bomb every 2.6 s (full fuse, range 2, it lands by a rival in that lane). They cannot win the round. With no person left on the floor the clock jumps to 0:25. Fast forward only after 6 s without a touch. CPUs stay out. Couch and online too (snapshot carries it).
- L29: sideways on a phone the camera stands 1.28 x closer while you play and rolls up and down with you; fighters are 2.1 instead of 1.75: feet to head 27 -> 42 px. Upright 23 -> 28 px (the board already fills the width). One word at a time over a fighter; charm words only for people. The shield is a gold band, not a bubble.
- `core/first`: a hand on the stick or the bomb shows a newcomer's next good move, the clock is slower in a red lane until the first crate, and their first match rounds begin with a shield. `core/punch` for own blasts, KO, shield and being hit.
- Upright on a phone the camera is 1.46 x closer too: all rows stay, the columns roll sideways with you (28 -> 41 px feet to head). YOU at the start is 1.6 x bigger and stays 3 s; the help line stands above the board.
- First match rounds against Easy: rivals walk at 2.0 (3.6), wait 8 s before their first bomb and drop fewer; an own bomb waits up to 6 s while you still stand in or beside its fire (`p.patient`, only there). Clumsy stand-in, 200 rounds in node: median life 10.5 -> 41 s, over 25 s in 4 -> 79 %. In 94 of 100 rounds it was its own bomb, slower rivals alone changed nothing. Known players: nothing changed.
- tests/wallplay.mjs: throwing from the wall with two on a couch, and host + guest on two pages.
