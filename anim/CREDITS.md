# Credits for the motion capture in anim/clips/

Every clip except those in `clips/falls.json` is converted from one of three open databases. Each clip's exact source file is in its `source` field.

## ACCAD Open Motion Project, The Ohio State University
- Clips: all of `clips/fight.json`.
- Source: https://accad.osu.edu/research/motion-lab/system-data ("Male 2" martial arts punches, kicks, stances, walks and turns).
- Licence: Creative Commons Attribution 3.0 Unported, https://creativecommons.org/licenses/by/3.0/
  Allows copying, changing and shipping commercially, including in a public repository, **as long as the credit is kept**.
- Changes made: solved from marker data to joint rotations, resampled, trimmed, some takes mirrored or looped.

## Carnegie Mellon University Graphics Lab Motion Capture Database
- Clips: all of `clips/horror.json` and `clips/move.json`.
- Source: https://mocap.cs.cmu.edu
- Terms, from their FAQ (https://mocap.cs.cmu.edu/faqs.php): "The motion capture data may be copied, modified, or redistributed without permission."
- Acknowledgement they ask for: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

## 100STYLE, walking styles
- Clips: `clips/styles/` neutral, crouched, heavyset, proud, swat, swing_shoulders, punch, march, lean_back, hands_in_pockets, akimbo, arms_folded, strutting, elated, depressed (the clips called `s_...`), used in Suds & Thunder and in the arcade lobby.
- Source: https://zenodo.org/records/8127870 (https://www.ianxmason.com/100style/), the 100STYLE dataset by Ian Mason, Sebastian Starke and Taku Komura ("Real-Time Style Modelling of Human Locomotion via Feature-Wise Transformations and Local Motion Phases", 2022).
- Licence: Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/ , **as long as the credit is kept**.
- Changes made: turned into our clip format, cut to one loop, fewer frames; in the games only the difference to the neutral walk is laid over our own movement (`style.js`).
- In the same folder: `h_...` (gestures: watch, attitude, shrug, hips, stretch) and the standing pose in `plain.json` are ACCAD (first section, CC BY 3.0); the walk in `plain.json` is Carnegie Mellon (second section).

## Made by us with Kimodo (NVIDIA)
- Clips: all of `clips/falls.json` (five falls, three get-ups, throw, smash, two victories, a taunt).
- Made with the motion model Kimodo-SOMA-RP-v1.2, NVIDIA Open Model License, from a written sentence and a few key poses. The clips start and end on poses from the ACCAD and CMU captures above, so those credits count for them too.
- To be open about it: the sentence is read by a text encoder that contains Meta Llama 3 material (Meta Llama 3 licence). Neither model is in this repository, only the clips that came out. As far as we know those are ours to use; we have not had the full terms checked by a lawyer.
- Changes made: the way over the ground and the height of the flight taken out (the game moves the body), feet and hips lined up between falls and get-ups. Script: `tools/falls_pack.py`.

## The line to put in a game's credits screen
> Motion capture: ACCAD Open Motion Project, The Ohio State University (CC BY 3.0); CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217).

## Sources that were checked and are NOT here, so nobody adds them by accident
- **Mixamo**: usable inside a game, but Adobe does not license handing out the animation files themselves. A public repository does that.
- **MoCap Online, ActorCore and similar paid packs**: MoCap Online's licence allows binary-only distribution where the files cannot be extracted. A public repo and a web game fail that. Read the licence before buying any pack for these games.
- **LAFAN1, AMASS, Bandai Namco motion datasets**: non-commercial and/or no-derivatives.
- **100STYLE** (CC BY 4.0) is in use now, see its section above.
