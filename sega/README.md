# Dreamcast room (private)
Hidden: the arcade door and this page appear only after `.../sega/?unlock=1` is opened once on a device (`?unlock=0` hides it again).
No disc image, BIOS or emulator is in this repo. Games are added with the file picker and live in this browser's IndexedDB only.
Emulator slot: put a web Dreamcast core at `sega/emu/loader.js` (gitignored) that sets `window.DCEmu = {start({el,file,pads}), stop()}`.
