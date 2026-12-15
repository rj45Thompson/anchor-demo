The DOS player for the shareware cabinets (games/doom).

emulators.js, wdosbox.js, wdosbox.wasm
  js-dos "emulators" 8.5.3 by Alexander Guryanov, a WebAssembly build of DOSBox (The DOSBox Team),
  taken unchanged from the npm package emulators@8.5.3 (sha1 60bfbc91af8a039ac3876bed2b3c512617a98e8b).
  Licence: GNU General Public License, version 2. See LICENSE-GPL-2.0.txt.
  Source, offered from this same place: emulators-8.5.3-source.tar.gz
    = https://github.com/js-dos/emulators at tag v8.5.3 (without its tests)
    + https://github.com/js-dos/dosbox at commit 528578d5a6f76afd4d5ef4e722b5670826f1183a in native/dosbox.
  libzip (BSD 3-clause) is inside it; zlib comes from the Emscripten ports.

player.js, unzip.js, player.css
  This site's own controls around the emulator. player.js is GPL-2.0-or-later.

The games are not covered by the GPL. Each has its own licence beside it (LICENCE.txt).

netplay.js, relay/
  2-4 player Doom over DOSBox's IPX tunnel (the shareware's own IPXSETUP.EXE). relay/worker.js is a Cloudflare Worker
  that passes the packets between players. After "wrangler deploy", put its wss address in netplay.js (PUBLIC_RELAY).
  Check: node relay/test.mjs
