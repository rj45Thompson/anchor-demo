# Obvious slips (RJ 12-11: "make a list of the obviously shit AI slips and fix it all")

Found by walking every screen at desktop, short-landscape and phone size and playing the hub.

## Fixed in this change
1. Lobby bots stood in place -> they run in, trade swings, flinch, clash, back off and go again (UC-LOBBY2 1).
2. Training coach stood arms-out in the idle -> fighting stance.
3. Bookie's coin games: only a tiny x to leave, a different orange border -> BACK TO THE HUB button, the game's ornate border.
4. Bet slip on a phone: BACK and PLACE BETS scrolled out of sight -> sticky action row and an x that stay on screen.
5. Touch pad was a solid dark disc -> see-through until touched; smaller dead zone, easier jump push.
6. Frames judder (60 Hz sim shown at the display's rate) -> hero, minion and shot positions drawn between the last two steps.
7. Hover and climb on air jabs; heroes crawling at 48 % speed; CPU allies you cannot see -> already shipped (UC-PACE).
8. Gate buttons read "Quick Play: Find Me Some Bleeding", "Join the Slaughter", "Solo (Brave or Lonely)", "Couch Co-op (Sharing Blood)"; blood setting "Off (Boring) / Normal (Messy) / Extra (Please Mop)" -> plain labels.
9. "Offline: the game server cannot be reached, so the online buttons are greyed" -> "Online play is unavailable right now."
10. Results card said "1 of 5 bosses beaten" in the sentence AND in a second chip row -> the chip row is gone.

## Found, not changed (your call or needs a measured look)
- Story voice (hero backstories, boss lines, item names such as "Participation Trophy", "Corporate Hug", "Emotional Support Kettlebell"): all written in the same ironic office-humour voice. Changing it is a writing decision.
- Workshop: "The mod builder is not switched on yet on this page (it has no mod relay address)" is developer talk; two test suites pin the wording, so it needs a rewrite of those too.
- Boss select: the boss thumbnails cover the lower half of the boss model at 1280x640.
- Title card: PLAY and TAP TO PLAY say the same thing; "COMMUNITY GAME BUILDER" sits under the title of a boss fight game.
- Armory shop at 1280x640: the title is clipped at the top and the back button floats over the item list.
- Jump arc: still the long floaty arc from 12-11 (tests pin its timing and the Grab dodge).

## Second pass (RJ 12-11 "do it all")
- Story voice rewritten: premise, 22 hero taglines and backstories, boss titles and lines, 8 loading tips, title intro, subtitle, VICTORY / DEFEAT. Every game fact stays (genders, moves, team hooks apart from the jokes).
- Item names rewritten as fantasy gear with the same numbers (Participation Trophy -> Iron Charm, Panic Button -> Ward Stone, Chainsaw of Corporate Restructuring -> Chainsaw ...).
- Workshop text no longer mentions a "mod relay address". Title: PLAY only (no TAP TO PLAY); the subtitle reads "A boss fight for up to five heroes".
- Armory shop: scrolls inside the screen and its last row clears the BACK button.
- NOT changed: jump arc (a test of a shorter hang broke the pinned 12-11 timing and I could not tell from "a little weird" which part to change); boss-select thumbnails (the tuned select_layout tool measures the boss uncovered).
