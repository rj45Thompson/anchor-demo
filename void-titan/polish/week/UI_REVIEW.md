# UI review, all games

Review only. No game file was changed. Built from `D:/code/anchor-demo-hsolo` (branch h-solo, b1d1970 at the start; 09ee1e7 "Back button" landed while captures ran) and the committed state of `D:/code/starfighter-remix/remix` (e338068). Sizes: land 844x390 and port 412x800 (touch), desk 1280x720. Headless Chrome on a local static server; library CDNs allowed, relays and websockets blocked, so "OFFLINE" badges are from the test and are not findings. Scripts: `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/shoot.py`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/sheets.py`. Contact sheets: `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/sheets/`.

Not reviewed: Star Fighter cabinet (opens an outside site); Boss Ripper versus results, online room and invite screens; Tidewall results and high scores; a finished drag-race time slip (the run red-lit); deep play in Tyrian, Jazz and OMF.

## Grades

| Game | Grade | One line |
|---|---|---|
| Ember Reach | B+ | Cleanest and most consistent; needs a goal on the HUD |
| Arcade street (lobby) | B- | Good-looking; prompt and labels collide |
| Shatterbelt | B- | Clean menus; the web page around it crowds out the game |
| 2048 | B- | Fine on landscape and desktop; portrait is an afterthought |
| DOS classics (Doom, Tyrian, Jazz, OMF) | B- | Solid touch pad; boot and desktop intro are raw |
| Boss Ripper | C+ | Rich art, many layout breaks, mixed styles and names |
| Drag Race | C+ | Good picture, cluttered and unbacked overlays |
| Juke Box | C | Overlapping and clipped panels |
| Tidewall | C- | Play looks good, setup menu does not |
| Resume Breakout | D | No pause, unreadable text during play |

## Ten worst overall

1. **Breakout: there is no pause.** Esc and P do nothing and there is no button; the hull keeps dropping. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/05_after_esc_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/06_after_p_land.png`
2. **Boss Ripper: TURN SIDEWAYS is printed on top of the pause, settings and move-list menus** on an upright phone; both layers read at once. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/24_pause_port.png`
3. **Shatterbelt: Play is cut off at 844x390** under a nav bar, a page heading and a game title that all say the name. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/shatterbelt/01_start_land.png`
4. **Juke Box: results buttons are below the screen** at 844x390, with no scroll cue. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/07_results_land.png`
5. **Tidewall: the setup menu is loose text over the 3D island**, with values stranded far from their labels. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/08_after_1_screen1_land.png`
6. **Juke Box: Credits opens straight over the title and controls** with no backing; neither can be read. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/03_details_open_land.png`
7. **Breakout: resume letters run through the title, counters, hull bar and camera toast.** `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/04_play_later_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/02_play_port.png`
8. **Boss Ripper: the move list's BACK bar sits across the middle of the list**, with more rows showing under it. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/26_movelist_land.png`
9. **Arcade street: the round PLAY button cannot hold its text**; the credit box hangs out of the circle and against the screen edge. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/street/cab_doom_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/street/cab_jazz_land.png`
10. **Boss Ripper: one game, too many names**: Boss Ripper, Community Game Builder, The Arcade, Build With Us, BossRipperPro. Pause, Victory and Defeated are headed COMMUNITY GAME BUILDER. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/01_gamemenu_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/24_pause_land.png`

## Resume Breakout (D)

1. High. No pause (above). Fix: add a top-bar PAUSE button plus Esc/P, an overlay with Resume and Restart, and auto-pause on tab hide. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/05_after_esc_land.png`
2. High. Play text collides with the HUD and toasts. Fix: put the HUD on an opaque top strip, clip the crawl below it, move the camera toast to the bottom. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/04_play_later_land.png`
3. Medium. Start screen is a seven-line paragraph at 10-11px. Fix: title, one sentence, three control icons, START; move the biography behind "About". `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/01_start_land.png`
4. Medium. On desktop the Look panel is open by default and stays over the start and end screens; labels are 8px. Fix: closed by default, hidden outside play, 11px minimum. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/07_end_lose_desk.png`
5. Low. Portrait leaves the bottom third empty while letters are about 9px. Fix: frame the board taller on portrait. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/02_play_port.png`
6. Low. "Sound off" does not say whether it is a state or an action. Fix: speaker icon with a slash, or "Sound: off". `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/breakout/01_start_land.png`

## Boss Ripper (C+)

1. High. Rotate card over open menus (above). Fix: make the rotate card opaque and hide other cards while it shows. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/24_pause_port.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/26_movelist_port.png`
2. High. Move list BACK covers content. Fix: header and footer outside the scrolling area; a fade on the scroll edge. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/26_movelist_land.png`
3. High. Naming (above). Fix: BOSS RIPPER on every Boss Ripper screen; keep Community Game Builder for the School screen only. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/01_gamemenu_land.png`
4. Medium. Versus: the ring-out burst lands on the player cards, giving three boxes of overlapping text. Fix: start the burst below the HUD row, or hide that card while it plays. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/16_versus_fight_land.png`
5. Medium. Armory at 844x390: four "empty slot" boxes take half the panel, only two items show and are cut, icons are stock emoji. Fix: one row of small slots, a taller item list with a scroll fade, drawn icons. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/06_armory_land.png`
6. Medium. Two different golds: boss select says SHOP & TALENTS 0g while the end card says you have 100 gold. Fix: name the run currency differently and show each with its own icon. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/21_bosssel_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/27_end_victory_land.png`
7. Medium. Defeated highlights BACK TO MENU, not RETRY THIS BOSS. Fix: make Retry the primary and default focus. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/28_end_defeat_land.png`
8. Medium. Three looks: ornate gold frames, flat purple pills (Casino, Trainer, Bets, versus steppers), rounded violet boxes (School). "MAX" spills out of its chip. Fix: one button and stepper component. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/12_casino_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/09_versus_setup_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/08_school_land.png`
9. Medium. Hero carousel neighbours are bare gold and grey mannequins, which reads as placeholder art. Fix: show a silhouette or portrait until the model loads. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/20_select_land.png`
10. Medium. Desktop uses phone-sized panels in a mostly empty screen (9-11px text); fight skills are tiny in the corner. Fix: scale the UI with viewport height (clamp), about 1.4x at 720p. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/14_trainer_desk.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/05_profile_desk.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/23_fight_desk.png`
11. Medium. Touch fight: the movement stick is nearly invisible and specials are unnamed icons. Fix: a visible ring at about 40% opacity; short names under specials. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/23_fight_land.png`
12. Low. Hero dots are 11px, 22 in a row. Fix: a "3 / 22" counter, or a portrait strip. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/20_select_port.png`
13. Low. Boss thumbnails cover the boss being chosen. Fix: move the camera up or shrink the strip. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/21_bosssel_land.png`
14. Low. Text cut mid-line with no scroll cue in Credits and School. Fix: bottom fade and padding. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/11_credits_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/08_school_land.png`
15. Low. Each sheet says its name twice (THE THEATRE / THEATRE). Fix: drop the eyebrow. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/bossripper/04_sheet_theatre_land.png`
16. Low. ENTER looks ready while "Loading..." is still at the bottom, and if the three.js CDN fails it stays that way for good. Fix: disable ENTER with a progress bar, then an error with Retry. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/nocdn/01_cdn_blocked_land.png`

## Arcade street and cabinets (B-)

1. High. PLAY button overflow (above). Fix: replace the circle with a pill above the thumb area, credit on a second line. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/street/cab_omf_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/street/cab_shatterbelt_land.png`
2. Medium. The hero and name tag stand in front of the cabinet being chosen. Fix: stop the hero beside it, or fade the hero and tag when in reach; outline the cabinet. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/street/cab_tidewall_land.png`
3. Medium. Desktop help line is about 9px, grey on cobbles, at the very edge. Fix: 13px on a backing strip, fading after the first walk. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/street/cab_2048_desk.png`
4. Medium. Portrait shows two or three of twelve machines with no sign of more. Fix: edge arrows or a tappable cabinet list. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/street/02_street_port.png`
5. Low. Juke Box's bar wraps PRE-ALPHA PROTOTYPE and CLOSE to two lines upright. Fix: "PRE-ALPHA" under 500px, and nowrap on CLOSE. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/street/open_jukebox_port.png`

## Tidewall (C-)

1. High. Setup menu unreadable and unaligned (above). Fix: one wooden panel like Settings, label and value in two columns. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/08_after_1_screen1_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/08_after_1_screen1_port.png`
2. High. At 844x390 Settings shows four of nine rows, so BACK is out of sight though the hint says "BACK closes". Fix: pinned BACK button; scroll the rows only. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/02_settings_land.png`
3. Medium. Seat cards, the how-to card and controller line are 8-10px on phones. Fix: 12px floor; show how-to on demand. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/08_after_1_screen1_port.png`
4. Medium. A "Castle secured!" toast was left lying across the P2 and P3 cards (seen with ?speed=16, so confirm at normal speed). Fix: clear toasts on every screen change. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/08_after_1_screen1_land.png`
5. Medium. Controls page is a wall of key lists, including keyboard keys on a phone. Fix: show the current device first, as a two-column table. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/03_info_port.png`
6. Low. Pause choices are small bare text below Resume. Fix: same buttons as the title screen. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/07_pause_port.png`
7. Low. QUIT in a browser game. Fix: remove it when there is no host window. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tidewall/08_after_1_screen1_land.png`

## Juke Box (C)

1. High. Results buttons off screen (above). Fix: smaller heading and grade card under 500px high, or a pinned action row. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/07_results_land.png`
2. High. Credits overlay (above). Fix: open as a modal sheet with a solid backing and Close. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/03_details_open_land.png`
3. Medium. The side card covers the 3D mode signs and cuts its own content ("Who's playing", song list). Fix: one or the other, not both; on landscape put the card beside a narrowed stage. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/02_mode4_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/02_mode2_land.png`
4. Medium. Part and difficulty buttons are 25px tall. Fix: 40px; move song choice into the card. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/01_join_land.png`
5. Medium. Developer text shown to players: WebGPU pill, "Drawing with WebGPU. The band is drawn with WebGPU." Fix: remove. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/01_join_desk.png`
6. Medium. Duet Night looks like a settings form with native selects, and the stage is below the fold. Fix: song and two player cards, mics under "Set up", stage first. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/08_duet_land.png`
7. Low. In play there is no song name or progress; Pause and Stop look disabled. Fix: a thin progress bar with the title; one pause icon button. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jukebox/05_play_land.png`

## Drag Race (C+)

1. High. FAIL, the reason and the rival's line are thin spaced text straight over a white car. Fix: a dark panel behind the block. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/dragrace/06_result_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/dragrace/06_result_desk.png`
2. Medium. Five to seven 24px settings pills sit on the race screen. Fix: one gear button. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/dragrace/03_ready_land.png`
3. Medium. Gauges overlap each other and the timing strip; the speech bubble sits on the left car. Fix: reserve a bottom dash row, timing at the top. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/dragrace/03_ready_land.png`
4. Medium. Desktop telemetry and key help are unreadably small. Fix: scale with the viewport. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/dragrace/05_racing_desk.png`
5. Low. Loading bar rests at "100 % - 6.8 / 6.8 MB". Fix: then say "Starting..." and drop megabytes. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/dragrace/01_staging_land.png`

The upright "Turn your phone sideways" card is good; use it as the model for Boss Ripper. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/dragrace/03_ready_port.png`

## Shatterbelt (B-)

1. High. Play cut off (above). Fix: in landscape under 500px hide the nav and page heading, as the cabinet version already does. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/shatterbelt/01_start_land.png`
2. Medium. Upright, the header takes 160 of 800px and nav links are 23px tall. Fix: one-line collapsed nav; no page heading over the game. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/shatterbelt/01_start_port.png`
3. Low. Upright play field is a small trapezoid with wide dead margins. Fix: fit the field to the width. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/shatterbelt/02_play_port.png`
4. Low. Replay banner reads like a debug note in monospace. Fix: "REPLAY" with a Stop button. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/shatterbelt/05_replay_land.png`

## 2048 (B-)

1. Medium. Upright: the title is orphaned under the board at the right, with blank bands above and below. Fix: title and scores on top, board, then controls. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/2048/03_over_port.png`
2. Low. New Game, Sound and Full are 33-35px tall. Fix: 44px. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/2048/01_start_land.png`
3. Low. Arrow pad duplicates swipe and looks bolted on. Fix: hide it behind a toggle. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/2048/01_start_land.png`

## DOS classics (B-)

1. Medium. Players see the raw DOSBox welcome screen with ctrl-F11 advice while loading. Fix: keep the LOADING cover until the game's first own frame. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/doom/02_loading_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/tyrian/02_loading_desk.png`
2. Medium. Desktop intro is phone-sized text in a black void, mostly licence detail. Fix: larger title and Play, box art, licence behind one link. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/jazz/01_intro_desk.png`
3. Low. Doom's "Y" button is unexplained; MENU/OK/Y/EXIT FULL look like game actions. Fix: show Y only as "YES" and group system keys. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/doom/03_boot_land.png`
4. Low. Doom host/join uses a white native select and input beside styled buttons. Fix: style them, under a "Multiplayer" toggle. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/doom/01_intro_land.png`
5. Low. Upright, a small picture is followed by a large black gap. Fix: centre picture and pad as one block. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/omf/03_boot_port.png`

## Ember Reach (B+)

1. Medium. Nothing on the play HUD says the goal or the score toward it at the start. Fix: a "Worlds 0 / 4" chip with the hold timer at top centre. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/ember/02_play_land.png`
2. Medium. Pause repeats the whole three-card tutorial. Fix: Resume and Restart first, "How to play" on demand. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/ember/04_pause_land.png`
3. Medium. Defeat uses the same gold title and layout as victory. Fix: red or grey treatment and owned worlds marked in their owner's colour. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/ember/07_end_out_land.png`, `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/ember/06_end_win_land.png`
4. Low. World labels hide under rocks or run off the edge. Fix: draw labels above rocks and clamp them inside the screen. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/ember/03_play_later_land.png`
5. Low. SOUND ON and MENU are different widths and do not line up. Fix: equal width. `C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/uireview/ember/02_play_land.png`
