quake3.js is Quake3.min.js of https://github.com/lrusso/Quake3 (commit a4e3912538a0fd0c773570e23faba8af5a4b89a7, 2026-12), a translation of ioquake3 to
JavaScript. Copyright (C) 1999-2005 Id Software, Inc. and the ioquake3 and Quake3.js authors. GNU GPL version 2 or later: LICENSE.TXT, and LICENSE-OTHERS.TXT
for the parts that come from other works (libjpeg and more).

Changed here on 2026-12-31: ONE thing was added, just before window.toggleSoundQuake3, so that a page can talk to the engine without faking keys:
  window.quake3 = {command(text) adds a console line, get(name) and set(name, value) read and write a setting, look(x, y) turns the view like a mouse,
                   peek() gives the client's own state {cl, clc, cls} for reading}
In the code: command = Cbuf_AddText, get = Cvar_VariableString, set = Cvar_Set, look = CL_MouseEvent.

Source: Quake3-source.js.gz is the readable Quake3.js of the same commit (6.5 MB unpacked), which Quake3.min.js is made from with tools/minify.js of that project.
Its example game data (DEMO.pk3, id Software's demo) is NOT used and not here.

Game data: ../data/, cut from OpenArena 0.8.8 (https://openarena.ws), GNU GPL version 2: ../data/COPYING.txt, ../data/CREDITS.txt. ../data/build.py makes the cut:
no file is changed, two short lists are new (scripts/bots.txt, scripts/arenas.txt). OpenArena's own readme names this place for its map and model sources:
http://openarena.ws/svn/source/ .
