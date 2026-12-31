The engine for the Quake shareware cabinet (games/quake).

WebQuake, a JavaScript and WebGL translation of id Software's GPL release of the Quake engine,
by Triang3l: https://github.com/Triang3l/WebQuake at commit 917617f (21 April 2019).
Licence: GNU General Public License, version 2. See LICENSE-GPL-2.0.txt.
The files here are the source: the page runs them as they are, with no build step.

Changed for this site, December 2026 (each change is marked "site change" in the file or listed here):
  COM.js  the pak comes from memory (installed in the browser from id's package), not from HTTP range requests
  S.js    sound goes through Web Audio (../sound.js) instead of one <audio> element per sound; a sound file with a short LIST chunk loads
  Sys.js  no "are you sure you want to quit" prompt; quit and error screens belong to the page; the start
          arguments come from the page, not from the address bar; mouse buttons count only on the game picture
  SCR.js  the picture is drawn at no more than 2 pixels per CSS pixel
The shaders are in ../index.html, unchanged from WebQuake's Client/index.htm. WebQuake's Server folder and
index page are not used. ../app.js, ../sound.js and ../lha.js are this site's own (GPL-2.0).

The game is not covered by the GPL. It has its own licence, ../SLICNSE.TXT.
