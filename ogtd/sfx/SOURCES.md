# Where the 12 monster sounds come from, and what the licence says (12-22)

Built by `py -3 audio/tools/make_sfx.py ogtd/tools/sfx_recipe.py ogtd/sfx` (cut, pitched, layered, loudness-matched, mono MP3). `CREDITS.md` in this folder is the generated per-file table. Every source is from ONE bundle: Sonniss #GameAudioGDC 2019 ("Sonniss.com - GDC 2019 - Game Audio Bundle", part folders 1of8, 2of8, 5of8). Raw files are NOT in this repo.

| event (files) | made from (bundle part / vendor pack / file) |
|---|---|
| pop-1..3, squish-1..2, bossfall | Part 5of8 / Sound Spark LLC - Gore / `Smash_Gore_Juicy_Smash_07.wav` (+ chime, low hit and beast below) |
| roar-1..2, squeak-1..2, bossfall | Part 2of8 / Gage Freeman - Alien Voices / `Alien Beast Deep - Medium 5.wav`, `Alien Beast Small - Short 7.wav` |
| mend, squish | Part 2of8 / Impact Soundworks - Super FX 8 and 16-bit Video Game SFX / `Magic_Teleport.wav` |
| pop, banner, mend, unshield | Part 1of8 / Airborne Sound - Crisis Accents / `Impact,Sound Design,Hit,Chime,Resonant Hit,Chime Accent,Tinkle,Fast.wav` |
| unshield | Part 1of8 / Airborne Sound - Elements Glass / `Glass,Plate Glass,Thick,Break,Topple,Schoeps.wav` |
| banner, flap | Part 2of8 / L.A. Sounds - Transition Movement Pack 002 / `Power Whoosh Large 05.wav` |
| dive, surface | Part 2of8 / L.A. Sounds - Transition Movement Pack 002 / `Whoosh Vacuum Movement Medium.wav` |
| roar, bossfall | Part 1of8 / 344 Audio - Low Frequency Elements / `Explosive Hit 10 Filtered, Low End.wav` |
| coin-1..3 | Part 2of8 / fascinatedsound - Video Game SFX Mega Pack / `Coin02.wav` |
| coin-4..6 | re-cuts of `void-titan/sfx/coin_1..3.ogg`, which are themselves cut from Part 5of8 / Shapeforms - The Mint - Coins and Money / `Coins_In_Sack_Held_By_Drawstring_06.wav`, `Coins_Drop_Carpet_06.wav`, `Coin_Slide_Carpet.wav` (void-titan/sfx/SOURCES.md rows coin_1..3) |

Source rows were looked up with `games-polish/asset-index/find.py ... --kind audio --usable` (all marked OK, "Sonniss GDC 2019"). The licence text is shipped in every bundle part as `License.pdf` (4 pages, text identical to `D:/_sonniss/license.txt`) and none of the vendor folders used carries a second licence file.

## The licence (THE SONNISS #GAMEAUDIOGDC BUNDLE LICENSING AGREEMENT), the clauses that matter, verbatim
- Grant: "a worldwide, non-exclusive, royalty-free license to use all or any of the sound effects in accordance with the terms and conditions laid out in this Agreement."
- (b) "Licensee may use the licensed sound effects for personal and commercial projects without attribution to the original creator."
- (c) "...for the purposes of synchronization with audio and visual projects the Licensee is involved with, which includes but is not limited to: games, films, television & interactive projects."
- (e) "Licensee may distribute and publicly perform a reproduction of anything contained within the sound effects collection over any form of public or private medium."
- (f) "Licensee may re-record, edit, duplicate and release the licensed sound effects as part of yours or your clients' production in whatever medium you choose."
- Restrictions: (a) "Licensee may not modify any of the sound effects with intent to claim authorship." (b) "Licensee may not sell any of the sound effects (as is) for the purposes of commercial gain. (Although the sound effects may be sold as incorporated into licensee project)." (c) "Licensee may not re-record or change the licensed sound effects in any way not authorized under this Agreement without the written consent of Licensor."
- Copyright: "all right, title and interest in the sound effects contained within this collection, is and shall always remain the property of their respective copyright holders."
- Termination: the right ends automatically on breach, and on written demand the Licensee must destroy all copies; "Anyone found breaching this agreement will be subject to criminal and civil penalties".

## Finding: may cut/edited derivatives ship in this PUBLIC repo and on GitHub Pages?
- Clearly allowed by the text: a game using edited, cut, layered, pitched versions of the effects, shipped to players for free (b, c, f), with no attribution (b). (e) allows distribution of reproductions "over any form of public or private medium". Nothing in the text forbids a free public web game or a public git host.
- NOT clearly settled (so treat as doubt, not as "fine"):
  1. The agreement has no sentence that says "no standalone redistribution". It only forbids selling the effects "as is" and changing them in unauthorised ways. But (f) allows release "as part of yours or your clients' production", and a public repo or Pages site serves each cut clip as a separate, individually downloadable and forkable `.mp3`. Whether a loose clip in a public repo is still "part of" the production, or is redistribution of the effect, is not answered by the text. The repo's own `audio/CREDITS.md` already says "never collect clips into a sound library", and `asset-index/README.md` says "fine as cut clips inside a game; do not commit the raw library"; both are the conservative reading, not a confirmed one.
  2. This repo's top-level `LICENSE` is CC BY-SA 4.0 ("a derived database slice ... ShareAlike propagates"). If that licence is read as covering every file in the repo, it would offer the clips to everyone under terms Sonniss never granted (the Sonniss grant is non-exclusive; the Licensee may "transfer ... to friends", the agreement says nothing about sublicensing, and copyright stays with the original holders). The repo needs a statement that the audio is excluded from the CC BY-SA grant.
  3. The text is English-law governed and the penalty wording is strong; nobody here has had it read by a lawyer, and Sonniss's public FAQ was not available offline to check for a stricter reading.
- So: the in-game use is covered; the open question is the loose-file exposure in a public repo. Nothing has been changed to resolve it. Options if it must be certain: ask Sonniss in writing (the licence itself names written consent from the Licensor), or ship only the sounds as one packed/encoded bank rather than separate files, or replace them with CC0 (Kenney) sounds.

## Same question for the other sound folders that name the same bundle (read from their CREDITS/SOURCES files only)
- swarmbreak/sfx, air-hockey/sfx, void-titan/sfx, dday, bomber, severance, volley: all state "Sonniss GDC 2019" sources (for example swarmbreak: MatiasMacSD - Eradication - Small Pack, BlueZone - District 10 Mothership; air-hockey: Rock The Speakerbox - Melee, Airborne Sound, 344 Audio, Soundopolis) under the same single licence, so the same finding and the same doubt apply to every one of them.
- Not Sonniss: Kenney audio (CC0 1.0, no doubt) and `jukebox/sfx/cheer.wav` / `void-titan/sfx/crowd_cheer.wav` (Wikimedia Commons "Clapping hurray (cropped)", stated public domain; not re-verified here).
