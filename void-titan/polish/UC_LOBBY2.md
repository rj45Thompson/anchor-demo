# UC-LOBBY2: the lobby's bots, the coach, the bookie's panels, the touch pad, smooth frames (RJ 12-11)

Actor: a player in the hub. Goal: a hub that looks alive and menus that fit and can be left.

1. Player stands in the hub alone: the two sparring bots run in, trade swings (each flinches at the other's), clash, back off, go again (9 s cycle). Outcome: they never just stand.
2. Player opens the Training Grounds coach: he stands in a fighting stance (combat_stance), not arms out.
3. Player opens the Pit's slip or the coin games: the panel has the game's ornate border, fits the screen (the action row is sticky on a phone), and shows a BACK button and an X. Esc still closes it.
4. Player uses the touch pad: it is see-through until touched (opacity .55), the dead zone is smaller (.2), a push up of .45 jumps.
5. Player fights: the sim stays 60 Hz; each frame draws heroes, minions and shots between their last two steps (main.js tweenSnap), so motion is even at 60 and 144 Hz. One step (16 ms) of latency is the price.
Alternates: 5a online guests are not tweened (their snapshots arrive from the network). 5b a move over 3 units in a step (respawn, teleport) is drawn as it is.
Lives in: view.js showcaseHero strike/flinch, lobby.js spar, bets.css, hallui.js, theme.css, main.js stashPrev/tweenSnap.
