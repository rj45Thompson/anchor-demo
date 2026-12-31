# Quake mods and Quake 3: who allows what (checked 2026-12-30)

Rule: a file goes on this site only when its own licence clearly says we may hand it out. "Free to download" is not that.
The mods cabinet (this folder) ships no game file and no mod. It plays what the player picks from their own disk; the files stay in their browser.

| Game or mod | Version checked | Licence | Needs | Verdict |
|---|---|---|---|---|
| Quake shareware | 1.06 | [id's own](../quake/SLICNSE.TXT): whole and unchanged only, no modified levels | WebQuake (here) | Ships, alone. No mod may go on top of it |
| Quake, full game | any 1996 pak0 + pak1 | Bought by the player | WebQuake (here) | Player brings it |
| Our grappling hook (`hook.js`) | 1 | Ours, GPL-2.0 with the engine | WebQuake (here) | Ships. Written from nothing, no mod's code |
| [LibreQuake](https://github.com/lavenderdotpet/LibreQuake) | v0.10-beta | BSD-3 (art, levels, sound), GPL-2 (program) | A Quake engine; not tried on ours yet | May ship. The way to mods without anyone's Quake |
| Capture the Flag with a hook, [id's own source](https://github.com/id-Software/quake-rerelease-qc) (`quakec_ctf`) | re-release | GPL-2.0, program source only | A QuakeC compiler; levels and models of our own or LibreQuake's | May ship once built. Best lawful source for a CTF |
| Threewave CTF, the 1996 package | 3.x / 4.x | None found | Full Quake | Not shipped. Player may bring it |
| Rocket Arena | farena 1.2 | "custom" in package lists, no permission found | QuakeWorld, which our engine does not play | Not shipped, does not run |
| Rocket Arena 3 | 1.80 | "custom", no permission found | Quake 3 | Not shipped, does not run |
| Jailbreak | Quake 1 original not found; Q3JB for Quake 3 | None found | Quake / Quake 3 | Not shipped. The idea can be made again as our own |
| Hook v2.2, Morning Star grapple 1.09b | | No permission to hand out in the readme parts read | Full Quake | Not shipped. Player may bring it |
| [ioquake3](https://github.com/ioquake/ioq3) (Quake 3 engine) | main | GPL-2.0 | Its web build needs the emsdk; game data separate | May ship. No ready web build found |
| [lrusso/Quake3](https://github.com/lrusso/Quake3) (Quake 3 engine for browsers) | main | GPL-2.0; its DEMO.pk3 is id's and is NOT covered | The player's own pk3 files, or free data | Engine may ship, never the demo. No multiplayer |
| [OpenArena](https://sourceforge.net/projects/oarena/) (free Quake 3 data) | 0.8.8 | GPL by its project pages; its COPYING file must be read first | A Quake 3 engine | Probably may ship; 425 MB, so only a cut-down part |

What WebQuake plays: mods for the first Quake (progs.dat version 6, levels version 29), one player. Not QuakeWorld (`qwprogs.dat`), not mods for newer engines.

## Files to ask the owner for (nothing here has been downloaded)
1. `lite.zip`, 84,544,805 bytes, https://github.com/lavenderdotpet/LibreQuake/releases/download/v0.10-beta/lite.zip
2. `Quake3.min.js` 1,709,236 bytes, `Quake3.htm` 24,111, `worker.js` 670, `LICENSE.TXT` 18,092, `LICENSE-OTHERS.TXT` 25,983, https://github.com/lrusso/Quake3
3. `openarena-0.8.8.zip`, about 425 MB, https://sourceforge.net/projects/oarena/files
4. `quakec_ctf/` source, 22 files, about 300 KB, https://github.com/id-Software/quake-rerelease-qc ; and the FTEQCC compiler, https://www.fteqcc.org (exact file and size still to look up)
