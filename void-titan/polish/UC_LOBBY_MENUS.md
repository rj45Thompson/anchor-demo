# UC-SBF32: Menus live in the lobby

The owner, 12-11: *"Most menus should be on that circle lobby."* Earlier (12-10): *"every menu item should be on the lobby that you walk
around"*. This answered the question "should the PLACE YOUR BETS card keep popping up before every boss fight?": no, betting happens at
the Pit in the lobby. Added the same day: *"find a meshy cool booth for gambling: you walk up and it opens gambling options"*, and for the
Armory: a shop you can walk into but not buy from feels broken, so it sells a loadout for the next fight.

This builds on UC-HUB (polish/UC_HUB.md): the hub, its stations, the walk-in and walk-out. It changes what opens where.

## Inventory: every screen or card that appears outside a station walk-in

Searched: every `.card` in index.html, every `show('#...')`, `showCard`, `hidden=false` and `.hidden=!` in main.js, menus.js, hub.js,
lobby.js, betsui.js, hallui.js, shop.js, learn.js, versus.ui.js, mods_ui.js, select3d.js, view.js, goreui.js, cinema.js.
Confirm dialogs: ABSENT. `grep -rn "confirm(\|alert(\|prompt("` over void-titan finds only select3d.js's own `confirm()` function (it
confirms the hero pick), no browser dialog anywhere.

| # | screen or card | opens from (before this change) | verdict |
|---|---|---|---|
| 1 | PLACE YOUR BETS (`#bets`) | automatically, before every solo, couch and room boss fight (`app.beginFight`: boss select FIGHT, pause RESTART FIGHT, defeat RETRY) | **lobby station**: the Pit. You bet on your NEXT fight there; the automatic card is gone (step 1) |
| 2 | Boss select (`#bosssel`) | after the hero pick of FIGHT SOLO (Gate), CREATE/JOIN ROOM and COUCH (Party Board), a mod's PLAY (Workshop); CHOOSE NEXT BOSS after a win; CHOOSE ANOTHER BOSS after a loss; NEW RUN | **stays in the run**. A solo fight starts only from the Boss Gate (step 2). Its LEAVE goes to the lobby at the Gate |
| 3 | Hero select (`#select`) | Gate, Party Board, Training Grounds, Hero Mirror, Workshop; the lobby bar's HERO button (`#lHero`); boss select CHANGE HERO; pause CHANGE HERO; end card CHANGE HERO; `?room=` | **lobby station** for the hub hero: the Hero Mirror. The lobby bar's HERO button is removed. Pause CHANGE HERO is removed (step 3). Boss select and end card CHANGE HERO stay (in the run, secondary) |
| 4 | Results: victory, defeat, run complete (`#end`) | the fight's end | **stays in-fight**. Main button BACK TO LOBBY (you stand at the Gate); retry, next boss, change hero, new run are secondary (step 2) |
| 5 | Versus results (`#vres`) | a versus match's end | **stays in-fight**. MAIN MENU reads BACK TO LOBBY (you stand at the Versus Arena) |
| 6 | Level-up | the end card's XP bar and banner (`view.warn`), the in-fight talent chip (`#mbbar`) | **stays in-fight** (it is the result of the fight) |
| 7 | Fight pause menu (`#pausemenu`) | Esc, P, Start, the MENU button in a fight | **stays in-fight, minimal**: RESUME, SETTINGS, LEAVE TO LOBBY. RESTART FIGHT (retry lives on the defeat card) and CHANGE HERO are removed |
| 8 | Move list (`#movelist`) | the pause menu | **stays in-fight**, opened from the settings card (MOVE LIST, shown only in a fight; the controls live in settings) |
| 9 | Settings (`#settings`) | Settings Shrine; the hub pause sheet's SETTINGS; the fight pause; `?soundtest` | **lobby station**: the Shrine. The hub pause sheet loses SETTINGS. The fight pause keeps it (step 3) |
| 10 | Hub pause sheet (`#hubpause`) | Esc, Start, MENU in the hub | **stays** (lobby's own menu): RESUME, QUIT TO TITLE |
| 11 | Profile with BACK UP / RESTORE (`#profile`) | Notice Pillar only | **lobby station** (already) |
| 12 | Credits (`#credits`) | Theatre only | **lobby station** (already) |
| 13 | Mods and mod chat (`#mods`) | Workshop only; `?mod=` deep link | **lobby station** (already); the deep link stays (UC-HUB 2a) |
| 14 | Pit hall: coin flip, hi-lo, slots (`#hall`) | the Pit; the lobby bar's PIT HALL button (`#lHall`, hidden but wired) | **lobby station**: the Pit only. `#lHall` is removed |
| 15 | Trainer (buy a level) | the pit hall's TRAINER tab | **lobby station**: the Training Grounds (step 6) |
| 16 | Between-boss shop (`#shop`, SHOP & TALENTS) | boss select, in a run, paid with fight gold | **stays in the run**, unchanged |
| 17 | Armory item list (`#shop` browse) | the Armory station, read only | **lobby station**, made a real shop: a loadout for the next fight, paid with coins (step 5) |
| 18 | Station sheets (`#hubsheet`: Gate, Party Board, Theatre, Pit, Training) | their stations | **lobby station** (already); the Pit and Training sheets get real buttons |
| 19 | Versus setup (`#vsset`) | Versus Arena; boss select's TEAM VERSUS for a room's host | **stays** (alternate 2a) |
| 20 | Couch setup (P1 and P2 hero picks) | Party Board COUCH | **stays** (alternate 2a) |
| 21 | Name entry (`#lName`) | an inline field in the lobby's top bar | **stays**: it is already in the lobby, not a pop-up |
| 22 | Room code entry (`#code`) | Party Board sheet | **stays** |
| 23 | Title card (`#title`) | page open; QUIT TO TITLE; WATCH INTRO | **stays** (UC-HUB 1) |
| 24 | Waiting card (`#loadcard`) | while a room, a match or the lobby is awaited | **stays** (no choices on it) |
| 25 | Turn sideways (`#rot`) | a phone held upright in a fight | **stays** (fight guard) |
| 26 | Save error bar (`#saveErr`), Saved tick | a save fails or lands | **stays** (status, not a menu) |
| 27 | Invite box (`#lInviteBox`), party panel FIND MATCH / PLAY NOW | the lobby HUD | **stays** (lobby HUD about other players; a match lands in a room's boss select) |
| 28 | Tutorial hints, training banner, mob hints (learn.js), gore wiper | in a fight | **stays in-fight** |
| 29 | Buyback chip, item buttons (`#mbbar`, `#mbitems`) | in a fight | **stays in-fight** |
| 30 | Toasts (`view.warn`: invite link copied, new heroes unlocked) | in a fight or on the end card | **stays** (toasts, no choice) |
| 31 | Title flight and boss intro (cinema.js) | first visit, Theatre WATCH INTRO, a boss's first fight | **stays** |

## Use case

**Actor:** a player in the hub (desktop, phone or gamepad). **Goal:** every choice made before a fight is made at a place in the lobby,
and nothing pops up between choosing a boss and fighting it. **Supporting actors:** save.js (the one save), the lobby server for rooms.

1. **Betting.** At the Pit you place a bet on your NEXT boss fight. You pick the boss (its stars set the odds) and stake on the existing
   5 bet kinds (WIN, WIN UNDER, NO DEATHS, TOP COMBO, FINISHER KILL) with the same rules (bets.js) and the same wallet. Placing takes the
   stake from the wallet at once, as before. The slip is saved (`save.data.next.slip`) and shows as a small chip on the Boss Gate's
   prompt and in the fight HUD (`#betchip`). Cancelling the slip at the Pit before it is fought returns the stake in full. The automatic
   bets card before each fight is gone. The slip rides the first fight this device starts against that boss; settlement after the fight
   is unchanged (the results show the payout) and the slip is then spent. No bet = no card, no friction.
2. **The Boss Gate is the only door to a solo boss fight**; boss select opens from it (FIGHT SOLO -> hero -> boss select, which opens on
   the boss your slip names). After a fight, the results screen's main button is BACK TO LOBBY and you stand at the Boss Gate. Retry and
   next boss stay as secondary buttons.
3. Anything else the inventory finds as a pop-up that belongs to a place (profile, save backup, unlocks, settings, the pit hall, the
   hero change) opens only from its station. The pause menu in a fight stays minimal: RESUME, SETTINGS, LEAVE TO LOBBY.
4. **The gambling booth.** The Pit's landmark is a real gambling booth with the bookie standing at its window (Meshy models, see below).
   Walking up to it (or clicking it) opens the gambling options: BET ON YOUR NEXT FIGHT (step 1) and the COIN GAMES (coin flip, hi-lo,
   slots). Each screen shows the diorama it was built for behind it, the way the Armory shows the shop scene: the bet card the betting
   booth (bets3d.js), the coin games the game hall and its bookie (hall3d.js).
5. **The Armory sells a loadout.** Walking into the Armory opens the shop scene with its keeper and the items, and now you can buy. You
   buy a LOADOUT for your next boss fight with wallet coins: the same items, at a lobby price of `gold cost x COIN_PER_GOLD` (one named
   constant in loadout.js, 1 coin per gold, **the owner to confirm**), at most 4 (the in-run slot limit). Selling one back in the lobby
   refunds 70 % (moba.js `RATE.sell`, the in-run rule), floored to a whole coin. The loadout is saved (`save.data.next.loadout`), shows
   as chips on the Boss Gate's prompt next to the bet chip, and is equipped on your hero when a solo or couch fight starts (player 1's
   hero), through sim.js's own `buyItem` with the gold handed over first, so the hero's gold is unchanged. It is then spent: the items
   are the hero's for that run, and the between-boss shop treats them as it treats any item (sell for 70 % of their gold price in fight
   gold). Items bought between bosses during a run work as today.
6. **The Training Grounds** show the training yard model (trainer.glb) with the coach at its gate. Walking in opens a sheet: SPAR (the
   training room, as before) and THE TRAINER (buy a level with coins, the hall's old TRAINER tab), with the yard diorama behind it.

**Alternates**
- 1a. An online room: the host's bet is the slip placed at the Pit before the room starts; it rides the room's fight against that boss
  when this device makes the pick. A guest who joins mid-way, or whose room-mate picked the boss, has no slip for that fight, and that is
  fine: their slip stays for a later fight.
- 1b. The slip names a boss you do not fight next: it stays on the slip, untouched, until you fight that boss or cancel it at the Pit.
- 1c. The training room and versus matches never take a slip.
- 2a. Couch co-op and versus keep their own setup cards, opened from their stations (Party Board, Versus Arena). A party's matched fight
  from the lobby panel lands in the room's boss select as before.
- 5a. An online room's fight runs on the server's sim, which cannot be handed items from here: the loadout is NOT equipped there and
  stays saved for the next solo or couch fight; the Gate's sheet says so.
- 5b. The training room and versus matches do not equip the loadout.
- 5c. Not enough coins, a full loadout, or an item already in it: the buy button is disabled with the reason; nothing changes.

## Meshy (step 4)

h-shops3d (merged here) already holds Meshy models made for these screens: shop/bets.glb (a betting window in an arena wall),
shop/hall.glb (a gambling corner), shop/hall_bookie.glb (the bookie, rigged), shop/trainer.glb (a training yard),
shop/trainer_coach.glb (the coach, rigged). The Pit uses whichever of bets.glb or hall.glb reads as a booth at hub scale, looked at in a
frame (decision and frame recorded below). Only if neither reads as a booth is a new one generated. Planned calls in that case (credits
pre-approved by the owner, prices from the meshy tool table of 2026-10-12):
| call | model | credits |
|---|---|---|
| meshy_text_to_image (booth concept: ornate booth, ancient stone mixed with high-tech parts, a counter, a bookie window, glowing dice, a coin-slot sign; original) | nano-banana | 3 |
| meshy_image_to_3d with 2K texture | meshy-6 | 30 |
| meshy_remesh to ~30k triangles | - | 5 |
| total | | 38 |
The result is packed with meshopt + webp 1024 (under about 1 MB) and recorded in credits.json.

**Decision (12-11): bets.glb reads as a booth; no Meshy call was made (0 credits).** Looked at in a frame
(`py polish/tools/scenes_shots.py --scene bets` and `--scene hall`, 1280x640): bets.glb is a stone-arched betting window with a barred
grille, a chalk ARENA ODDS board, a counter and a railing, which is a booth; hall.glb is an open gambling corner (slot machine, table,
BOOKIE sign), which is a room, not a booth. The Pit stands bets.glb 4.8 m wide with the rigged bookie (hall_bookie.glb, 2.3 m) at the
right end of its counter, waving when you walk into reach (shot: polish/out/bets/1280x640_0_booth_in_hub.png). hall.glb stays the
backdrop of the coin games, where it was built to be. The models are credited in credits.json (`dioramas`, from build_credits.py).

## Where each step lives (code comments say `// UC-SBF32 n`)

| step | files |
|---|---|
| 1, 1a-1c | bets.js (slip rules: `placeNext`, `cancelNext`, `slipFor`), betsui.js (the slip card at the Pit, arming a fight), save.js (`next`), main.js (`app.beginFight`) |
| 2 | hub.js and hubstations.js (the Gate's chips), menus.js (results buttons), index.html |
| 3 | menus.js and index.html (pause), lobby.js and index.html (`#lHero`, `#lHall` removed), hub.js (`#hubpause`) |
| 4 | hub3d.js (the booth and bookie in the hub), hubstations.js (the Pit sheet), hallui.js, backdrops wiring in main.js |
| 5, 5a-5c | loadout.js (rules), shop.js (the Armory shop), main.js (equip at fight start), save.js (`next`) |
| 6 | hub3d.js (yard and coach), hubstations.js (the Training sheet), hallui.js (the trainer) |

## Gates

node tests (bets.test, loadout.test, hall.test, hub.test, save.test, server/*), check.py run, sfx_check.py, menu_flow.py (online and
phone), menu_chain.py (online), versus_flow.py, save_flow.py, hub_tour.py, shot_bets.py (bet at the Pit, then fight), shot_hall.py,
align_sweep.py, align_sweep2.py.
