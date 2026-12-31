# Quake mods and Quake 3: who allows what (checked 2026-12-30)

Rule: a file goes on this site only when its own licence clearly says we may hand it out. "Free to download" is not that.
The mods cabinet (this folder) ships LibreQuake (free/) and our own hook, and no mod of anybody's. The player may also pick their own Quake and a mod from their disk; those files stay in their browser.

| Game or mod | Version checked | Licence | Needs | Verdict |
|---|---|---|---|---|
| Quake shareware | 1.06 | [id's own](../quake/SLICNSE.TXT): whole and unchanged only, no modified levels | WebQuake (here) | Ships, alone. No mod may go on top of it |
| Quake, full game | any 1996 pak0 + pak1 | Bought by the player | WebQuake (here) | Player brings it |
| Our grappling hook (`hook.js`) | 1 | Ours, GPL-2.0 with the engine | WebQuake (here) | Ships. Written from nothing, no mod's code |
| [LibreQuake](https://github.com/lavenderdotpet/LibreQuake) | v0.10-beta | BSD-3 (art, levels, sound), GPL-2 (program) | WebQuake (here) | SHIPS, in free/: episode 0, nine levels, 18 MB, unchanged files (free.js gives a player who starts at level 4 to 8 armour and two better guns, and slows the closing walls of level 4, while it runs), with its licence texts, names and the program's source beside it. Read in its own zip: docs/README-IMPORTANT-LICENCE-INFO, docs/librequake-docs/copying, docs/misc-docs/COPYING |
| Capture the Flag with a hook, [id's own source](https://github.com/id-Software/quake-rerelease-qc) (`quakec_ctf`) | re-release | GPL-2.0, program source only | A QuakeC compiler; levels and models of our own or LibreQuake's | May ship once built. Best lawful source for a CTF |
| Threewave CTF, the 1996 package | 3.x / 4.x | None found | Full Quake | Not shipped. Player may bring it |
| Rocket Arena | farena 1.2 | "custom" in package lists, no permission found | QuakeWorld, which our engine does not play | Not shipped, does not run |
| Rocket Arena 3 | 1.80 | "custom", no permission found | Quake 3 | Not shipped, does not run |
| Jailbreak | Quake 1 original not found; Q3JB for Quake 3 | None found | Quake / Quake 3 | Not shipped. The idea can be made again as our own |
| Hook v2.2, Morning Star grapple 1.09b | | No permission to hand out in the readme parts read | Full Quake | Not shipped. Player may bring it |
| [ioquake3](https://github.com/ioquake/ioq3) (Quake 3 engine) | main | GPL-2.0 | Its web build needs the emsdk; game data separate | May ship. No ready web build found |
| [lrusso/Quake3](https://github.com/lrusso/Quake3) (Quake 3 engine for browsers) | main | GPL-2.0; its DEMO.pk3 is id's and is NOT covered | The player's own pk3 files, or free data | Shipped with OpenArena's data (games/openarena/engine), never the demo. Bots, no multiplayer |
| [OpenArena](https://sourceforge.net/projects/oarena/) (free Quake 3 data) | 0.8.8 | GPL-2.0 (the COPYING file in openarena-0.8.8.zip, read 2026-12-31, with CREDITS) | A Quake 3 engine | Shipped: three arenas (one for capture the flag) and three fighters, 48 MB in all, 26 to 36 MB for one arena, unchanged files (games/openarena/data/build.py) |

What WebQuake plays: mods for the first Quake (progs.dat version 6, levels version 29), one player. Not QuakeWorld (`qwprogs.dat`), not mods for newer engines.
