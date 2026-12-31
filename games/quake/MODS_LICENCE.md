# Quake mods: licence check and credits (2026-12-21)

Base: Quake shareware 1.06, (c) 1996 id Software, shipped unchanged as quake106.zip with its own SLICNSE.TXT
(see README.txt). Engine: WebQuake (see app.js / engine/ for its own notice).

## The rule that decides every mod
SLICNSE.TXT section 6 allows only the unmodified package, given away free. Sections 2 to 5 forbid modifying it,
and README.txt records the site's reading: no user-made or modified levels, no unpacked game files served, no id
logos or art outside the game. A mod is new game code and/or levels (a pak file or progs.dat) that replaces or
extends the shareware data. That is a modification, so no Quake mod ships on top of the shareware package.

| Mod | Licence / source | Ships? | Reason |
|---|---|---|---|
| Rocket Arena | Free community mod; needs a QuakeC progs.dat plus its own arena maps; not GPL-licensed data; also needs registered-Quake maps for most arenas | NO | modifies the shareware game, user-made levels, no hosted page |
| Grappling hook mods (e.g. CTF-style hook) | Community QuakeC, licences vary per author, none recorded here | NO | modifies the game; no licence and no hosted page |
| Jailbreak | Community mod (QuakeC plus maps) | NO | modifies the game, user-made levels, no hosted page |
| Quake (shareware episode 1) | id Software SLICNSE.TXT | YES | the existing cabinet, unchanged |

A mod gets a cabinet only when: its licence allows redistribution, it works with unmodified shareware data (or with
data under its own free licence, the way games/doommods uses Freedoom), and its page exists and loads. A free-data
route (open engine plus free content) would be the way in, not mods on id data. None qualifies today.

Update 2026-12-30: the fuller check is in ../quakemods/LICENCES.md. Two lawful sources were found: LibreQuake (free data, BSD-3 and GPL-2) and id's own GPL-2 source for
Capture the Flag with a grappling hook. Until those are built, the QUAKE MODS cabinet plays the player's own Quake and mods from their own disk; nothing is added to the shareware package.

## Credits
id Software (Quake shareware); WebQuake engine authors (see engine/); mod authors above are named for the check only,
none of their files are in this repository.
