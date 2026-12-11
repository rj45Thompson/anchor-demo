# UC-SBF24: Players kill the boss and get the finale

Owner (12-11): "When the boss dies you can go full gore and huge coin drops."
Players found the screen hard to see, so the gore level lives in Options only (#stGore, default 60 %). The boss-death moment is where gore goes all out.

Actor: the players of a boss fight (solo, local co-op or an online room).
Goal: the kill feels like a payoff: everything on screen goes to the maximum, then it settles into the results with the coins in the wallet.

## Main steps

1. The boss's HP hits 0 (sim.js bossDie, b.state becomes 'dying'). For the whole dying sequence (b.st 0 to 4.2 sim seconds, then the sim moves to 'end') gore runs at FULL, whatever the Options level: sprays, the screen blood (lens), the wounds, the gore sounds. This is a finale boost inside goremeter (getGore() honours it); the player's saved level is never written.
   The finale's screen blood is a few big bursts on the left and right edges and along the top; the band where the hero and the coins are (the middle half across, the lower middle up the screen) stays under 15 % lens coverage, so the coins read. World gore stays full.
   Outcome: getGore() is 1 from the first dying frame to the last, and getGoreSaved() / the saved settings record still hold the Options level.
2. A huge coin fountain erupts from the boss: FINALE_COINS_PER_HERO coins per hero (dozens, more than any other drop) burst out in arcs in three waves, rain onto the deck and can be picked up. The pickup counter (#coinhud) climbs. It uses coins.js (coinEarn / dropCoins, coinsStep, coinsFlush) through the sim, so online rooms stay in sync. Coins nobody picks up are auto-banked as other drops are today.
   Outcome: per hero the fountain carries FINALE_GOLD_PER_HERO gold in total (3 x moba.js RATE.phaseGold = 120, owner has not signed off the value), spread over the coins.
3. The finale ends with the existing results: the coins are in the wallet (save.js wallet via bankCoins in main.js), and the gore returns to the player's Options level.
   Outcome: after the sim leaves 'play' the boost is off and getGore() equals the saved level.

## Alternates

- 1a. The Options gore level is 0 (blood off): respected. No blood in the finale (the boost never lifts 0); the coin fountain still plays.
- 1b. Team versus (S.vs) has no boss and no finale: no fountain, no boost.
- 2a. On a phone, the number of coins drawn at once is capped so the frame rate holds; coins not drawn are still picked up and banked by the sim, and the rest shows as a bigger counter jump (+N).

## Code map (comments say // UC-SBF24 n)

- goremeter.js: setFinale / getGore boost, getGoreSaved (step 1, 3, 1a)
- moba.js: FINALE_GOLD_PER_HERO (step 2)
- sim.js bossDie: finaleFountain (step 2, 1b)
- view.js render: boost on while dying, lens bursts, gore sounds (step 1, 3)
- coins3d.js: phone draw cap (2a); big bursts spawned 64 coins a frame
- screenblood.js: warm() (shaders linked before the kill), measure(hero, band)
- gore.js: a hit's boss decal is taken a few frames after the blow (no kill-frame hitch)
- polish/tools/shot_finale.py: frames, frame times, the band's lens coverage; tools/hitch_probe.py: what a slow frame did
