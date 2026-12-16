# Credits for the motion capture in anim/clips/

Every clip is converted from one of two open databases. Each clip's exact source file is in its `source` field.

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

## The line to put in a game's credits screen
> Motion capture: ACCAD Open Motion Project, The Ohio State University (CC BY 3.0); CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217).

## Sources that were checked and are NOT here, so nobody adds them by accident
- **Mixamo**: usable inside a game, but Adobe does not license handing out the animation files themselves. A public repository does that.
- **MoCap Online, ActorCore and similar paid packs**: MoCap Online's licence allows binary-only distribution where the files cannot be extracted. A public repo and a web game fail that. Read the licence before buying any pack for these games.
- **LAFAN1, AMASS, Bandai Namco motion datasets**: non-commercial and/or no-derivatives.
- Fine to add later if needed: **100STYLE** (CC BY 4.0, walking and running in 100 styles).
