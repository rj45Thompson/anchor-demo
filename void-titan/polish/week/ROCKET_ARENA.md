# Rocket Arena / hook shooter for the arcade: research (no building)

Date 2026-12-15. Research only: web pages read, nothing downloaded, nothing built. "UNVERIFIED" marks things I could not confirm from a primary source. Not legal advice.

## Part 1. Rocket Arena 2, Quake with a hook, free alternatives

### 1. Quake II and Rocket Arena 2

**Data (pak0.pak).** Commercial. The full pak0.pak is id's/Activision's property; the GPL release of the Quake II source (Dec 2001) covers code only. A third-party README (QuDos docs) says the demo levels "are still copyrighted by id Software and aren't covered by the GPL" (https://grok.dragonflybsd.org/xref/dports/games/qudos/QuDos-0.40.1-src/docs/q2_orig/). Neowin on the source release: projects using original media must get it from a purchased copy (https://www.neowin.net/news/quake-2-source-code-released/).

**Demo terms.** Gentoo ships the demo's "LIMITED USE SOFTWARE DEMO LICENSE AGREEMENT" as a licence file (https://mirror.umd.edu/gentoo-portage/licenses/Q2EULA, https://ftp.fau.de/gentoo-portage/licenses/quake2-demodata). I did not read its full text. The Qwasm2 author, who read it, says: the demo licence "only appears to permit duplication of the self-extracting archive" so its contents "cannot be distributed nor embedded separately", the full version "carries an even more restrictive licence", and "do not be tempted to host the full version on a public server!" (https://github.com/GMH-Code/Quake2-WASM README). This is the same pattern as our games/quake (whole archive, unmodified, free, electronic only). Also: the Q2 demo has only a few single-player levels, and no Rocket Arena works on it (RA2 needs the full game's pak0).

**GPL engine ports in the browser.**
- **Qwasm2 (GMH-Code/Quake2-WASM)**, based on Yamagi Quake II, WebAssembly, software + GL1 + GLES3 renderers, live at https://gmh-code.github.io/qwasm2/. Gaps: no multiplayer ("WebSockets support for multiplayer has not yet been added"; a WebSocket proxy plus rebuild would be needed), no touch controls mentioned (gamepad and dual analogue only), PAK files are not loadable at run time (it expects them in `wasm/baseq2` at build time; "saving PAK files to browser storage isn't implemented"), mods must each be compiled to wasm separately (`WASM_EXTRA_GAMES`), mission pack code not in the build, QuakeC interpreter n/a. Licence: GPL (Yamagi is GPLv2); I did not read the repo's licence text. 38 commits, 66 stars: small but alive.
- Yamagi Quake II itself is GPLv2 and supports the official addons, including ThreeWave CTF (which has the hook), as separate game libraries (https://github.com/yquake2/yquake2). No wasm there; Qwasm2 is the wasm route.
- Older: Google's 2010 HTML5 Quake II was built on Jake2 (Java), not the id code. A Chrome Web Store "Quake II" extension imports pak0.pak from the player's own file, single player only.
- q2pro / vkQuake2: no wasm port found.

**Rocket Arena 2 licence.** I found no readme text. The RA2 client/server packages were free downloads from Planetquake (https://dukeworld.duke4.net/planetquake/servers/arena/index.shtm, server by David "crt" Wright, https://www.fileplanet.com/archive/p-74861/Rocket-Arena-2-Server-v2-22). A freeware download is not a licence to host or modify it. RA2 is a native game DLL (gamex86), so using it in a browser needs the source recompiled to wasm and the DLL ABI matched. I found no evidence the RA2 source is open. UNVERIFIED, treat as: not hostable without asking the authors; wasm not feasible without source.

**Bring-your-own-copy (BYO) route.** Legally the cleanest: the site hosts only the GPL engine; the player picks pak0.pak (and pak1/2) from their own purchased copy (Steam/GOG) on their device; nothing of id's is served. Precedents: lrusso/Quake3 loads PK3s chosen in the browser; the Chrome "Quake II" extension imports pak0 from file; three-quake swaps in your own pak0. Needs: a file picker that writes into Emscripten's IDBFS/MEMFS before startup. Qwasm2 has no such picker, so ~1 to 3 days of work to add it. Rocket Arena as a *mod* would then also be player-supplied (they download RA2 themselves), but still needs a wasm game DLL.

### 2. Quake 1 with a hook

Our games/quake/README.txt and SLICNSE.TXT (read): section 3 forbids "a. Modify... c. Reproduce... d. Publicly display... e. Prepare derivative works based upon the Software"; section 4 forbids using Quake art, sound, screenshots outside the game; section 6 allows distributing "the Software as a whole" free, compressed, with the agreement. Hook mods (Threewave CTF, grapple mods) are QuakeC progs.dat that replace the game logic and need their own maps/models: a mod running against the shareware PAK is at best a derivative work and the licence says "(the shareware version may not run them)" per our own README note. Confirmed: hosting a hook mod alongside the shareware package is not allowed; keep the shareware cabinet unmodified. Note ThreeWave CTF (grappling hook, runes, nine levels) was given away free inside the 2021 Quake re-release (https://steamdb.info/patchnotes/9064857), so it is no longer a free standalone mod to redistribute; it is part of the paid re-release. Free Quake 1 options for a hook: BYO pak0.pak + a hook mod, or LibreQuake (below) + any freely licensed hook mod. Qwasm (Quake wasm, https://github.com/GMH-Code/Quake-WASM) runs standard QuakeC mods and mission packs, but single-player only in the browser; no touch controls.

### 3. Free-content alternatives

| Game | Code / content licence | Browser / wasm | Download | Phone controls | Browser multiplayer | Maturity |
|---|---|---|---|---|---|---|
| **Xonotic** (hook, instagib, CA, freezetag, CTF, Nexball, race) | Site: "Xonotic will always be free to play and modify" under GPLv3+ (https://xonotic.org/). Content mostly GPL/CC, mixed, check per asset | Only an abandoned 2020 hobby port (https://github.com/ctbur/xonotic-js): 5 commits, "performs poorly", "very long loading times", lighting broken, libcurl emulation not working, breaks other builds. DarkPlaces is heavy; not shippable | Full game ~1 GB (known, not on pages I read: UNVERIFIED) | none | none | Native game very mature; web port is a dead experiment |
| **OpenArena** (Q3 clone; has instagib, elimination, CTF, Rocket Arena-style elimination) | "GNU GPL v2 - data and engine" per its fan page; packagers list GPL-2.0 AND CC0-1.0; engine is modified ioq3 with some non-GPL parts (Debian notes). | No official wasm. ioq3 has official Emscripten support (https://github.com/ioquake/ioq3). Q3JS runs ioq3 in wasm and a March 2026 post says it was used to play OpenArena (https://q3js.com/quake-3-webassembly). Also QuakeJS and an itch.io "OpenArena OmegA Live" demo | Debian old data package ~190 MB (old figure, UNVERIFIED for 0.8.8); a wasm engine is a few MB | none (needs on-screen controls added) | Q3JS: browser, WebSocket, gateway, UDP dedicated server; the browser build and native build cannot talk to each other in QuakeJS | Mature content; wasm path proven by Q3JS; no hook in base OA (hook exists in some mods; UNVERIFIED) |
| **Warsow** | Code GPLv2. Media historically proprietary "Warsow Content License"; later mostly CC BY-SA 4.0, some CC-BY-ND (Wikipedia, linuxfr). Project reported ended (Phoronix). Fork "Warfork" lists CC0/CC-BY-SA media. Licence mix = needs per-asset review | none found | ~300 MB UNVERIFIED | none | none | Fast, instagib-like; inactive; no wasm |
| **Alien Arena, Red Eclipse, Tremulous, etc.** | Not researched here | none found | | | | |

The hook is native in **Xonotic** (but not shippable to browser) and in **Quake II ThreeWave CTF** (needs BYO data).

### Rocket-arena feel in free content, honest summary
No free-content game both runs in a phone browser today AND has a hook. The achievable combination is: **ioq3 wasm (Q3JS-style) + OpenArena** (instagib/elimination/CTF content is free), with a hook added by a small game-logic mod. A hook for Q3 needs a QVM/game-module change; ioq3 wasm loads QVM in the VM, so a hook mod as a free-licensed QVM is plausible but no existing one was verified. Alternatively **Quake II (Qwasm2) + BYO pak0 + ThreeWave CTF** gives a real hook but not Rocket Arena, no multiplayer, no touch.

## Part 2. A mod platform for the arcade (RJ's widening)

RJ's wish: pick a mod at start for Doom / Quake / Quake II / Quake III, and have working multiplayer.

### (a) Engines with a mod picker in the browser

| Family | Browser engine | Mod loading | Status |
|---|---|---|---|
| Doom | **Dwasm** (PrBoom+/PrBoomX, GPL-2.0, https://github.com/GMH-Code/Dwasm; demo https://gmh-code.github.io/dwasm). PWADs "can be used in addition to IWAD files", load order matters. Runtime options via URL query string. Recommends Freedoom as the free IWAD. Also js-dos/DOSBox (what games/dos uses) can run original DOOM.EXE with `-file x.wad`. | Files put in `wasm/fs` at build time. A runtime picker is not shown, but URL args + fetching a PWAD into MEMFS before start is simple to add (our code already fetches/unzips). | Single player. No multiplayer in wasm build ("not yet added"); no touch. |
| Quake 1 | **Qwasm** (https://github.com/GMH-Code/Quake-WASM): software + GL via GL4ES; runs QuakeC mods, custom maps, models, Scourge/Dissolution. Needs pak0.pak (shareware 18,689,235 bytes; pak1 34,257,856). A free version with bots runs without original files (their wording). three-quake (mrdoob, GPL v2, three.js port, https://github.com/mrdoob/three-quake) ships shareware pak0 and lets you swap pak0; no mod support stated. QuakeSpasm/vkQuake wasm: none found. | Folder-based mods | Single player; WebSocket proxy "could work after rebuild". |
| Quake 2 | Qwasm2 (above). | Mods need separate wasm builds (game DLL as wasm). Not drop-in. | Single player. |
| Quake 3 | **Q3JS** (ioq3 wasm, "version 1.0.0", GPL ioq3, WebSocket gateway to UDP dedicated server, data cached in IndexedDB, operator supplies data; https://q3js.com/quake-3-webassembly). **lrusso/Quake3** (pure-JS ioq3 fork with a PK3 file picker, includes DEMO.pk3, multiplayer "not available", https://github.com/lrusso/Quake3). Both: PK3 mods are just zips, so mod picking is natural (`fs_game`). | Best mod story of the four: PK3 drop-in, no per-mod compile (QVM mods run in the VM). | Q3JS has multiplayer; lrusso doesn't. |

Verdict: mod pickers are natural for Doom (PWAD) and Quake 3 (PK3), workable for Quake 1 (PAK folder), painful for Quake 2 (each game DLL must be built to wasm).

### (b) Legal content

1. **Id shareware + mods beside it.** Doom (games/doom/LICENCE.txt, read): the Limited Use Licence says you "may not: modify, translate, disassemble, decompile, reverse engineer, or create derivative works based upon the Software"; you may copy it "to give to other persons", no charge. Quake (games/quake SLICNSE.TXT, read): sections 3a/3c/3d/3e above. A PWAD or PAK mod is a separate file, so the bytes of DOOM1.WAD are not modified, but running a total-conversion mod on the shareware data is arguably a derivative use, and a mod that uses shareware art/levels is clearly one. John Carmack's quote in our file says only "the DOOM shareware wad is freely distributable." Conclusion: do not put mods in the shareware cabinets. Keep those cabinets unmodified (as built).
2. **Free-content base games (safe to host, so mods are fine):** Freedoom (Doom IWAD, BSD-style licence; I read only that Dwasm recommends it; licence text UNVERIFIED here, check COPYING before shipping). LibreQuake (free Quake content, art under BSD licence; work in progress, placeholder assets, "game data only so it must be paired with an engine"; pair with QuakeSpasm Spiked/FTEQW; https://www.moddb.com/mods/librequake, https://gamingonlinux.com/2024/09/librequake-aims-to-create-a-completely-free-quake-alternative-compatible-with-mods; older Quake maps still embed non-free textures). OpenArena (GPLv2 data+engine, see above; the real Q3-class option). Xonotic (GPLv3+, too heavy).
3. **Bring your own copy (BYO)** for commercial Doom/Doom II, Quake, Quake II, Quake III data: the site hosts only the GPL engine and freely licensed mods; the player selects their own WAD/PAK/PK3 from their device (never uploaded; kept in the browser's IndexedDB). This is the only clean route to the real games, and it is exactly how lrusso/Quake3 and the Chrome Quake II extension work. Caveat: third-party free mods that were authored for id's art (e.g. most Doom megawads, Arcane Dimensions) remain fine to host only if their own licence allows redistribution; many are "freely distributable" readmes without a formal licence. Safest: ship **no** id-derived mod; ship mods built for Freedoom/LibreQuake/OpenArena, and let the player load their own.

### (c) Redistributable mods worth shipping (check each licence before shipping; I did not verify these individually)

- **Doom (on Freedoom, via Dwasm):** Freedoom's own Phase 1/2 maps; Freedoom-compatible megawads on the idgames archive with readmes that permit redistribution (check each); GZDoom-only mods will not run on PrBoom+ (Dwasm), so stay with Boom-compatible ones. Multiplayer-minded: deathmatch maps for Freedoom.
- **Quake 1:** LibreQuake maps + mods written for it; Threewave CTF is now part of the paid re-release (so hosting it is not allowed); older grapple mods have unknown licences.
- **Quake 3:** OpenArena (GPL) is the base; OpenArena's own game modes (elimination, CTF, last man standing, one flag, harvester, overload) act as the "mods"; a hook module would need writing or finding (UNVERIFIED).
- **Quake 2:** nothing freely redistributable that runs without pak0; Rocket Arena 2 permission unknown.

### (d) Multiplayer through a Cloudflare WebSocket relay

- **Existing:** games/dos/relay/worker.js is a Cloudflare Worker with one Durable Object per 5-character room code, max 4 players, binary frames "uint32 LE peer id + the IPX packet", per-player rate limit (600 msg/s, burst 1200), origin check, 4-hour room life, host/join flow. It is game-agnostic (it never reads packets), so it already supports anything that speaks IPX inside DOSBox: original DOS Doom, Heretic, Duke, DOS Quake IPX if run in DOSBox (UNVERIFIED that DOS Quake over IPX plays well).
- **Doom wasm (Dwasm):** needs a UDP-style transport. Easiest: do the same trick as Q3JS; a tiny gateway that maps PrBoom+'s UDP socket calls to WebSocket frames in the browser, with the Durable Object relaying packets between players (no UDP server; Doom is peer to peer lockstep, so the DO just broadcasts). Our room DO can be reused nearly as-is (4 to 8 players, same frame format). Effort: a day or two in the engine's net layer (replace sockets with emscripten WebSocket), uncertain.
- **Quake 1 (Qwasm):** server/client; the README says "WebSockets proxy could work after rebuilding". A dedicated server cannot run in a Worker, so you would need a native QuakeSpasm dedicated server on a small VPS plus a WebSocket-to-UDP gateway (like Q3JS). Not purely Cloudflare. Alternative: host-in-browser (listen server in one player's tab, DO relays packets); needs engine work.
- **Quake 2 (Qwasm2):** same as Quake 1.
- **Quake 3 / OpenArena (Q3JS style):** Q3JS architecture is browser -> ioq3 wasm -> WebSocket gateway -> UDP dedicated server. The UDP server needs a real host (cheap VPS, Fly/Hetzner). A Cloudflare Worker cannot send raw UDP, so a Worker-only solution requires the listen-server-in-a-tab approach plus relay, which is a custom engine change. Honest summary: only the DO relay is "Cloudflare"; real servers are not.

### Ranking: best fun per effort

1. **Doom mod picker on Freedoom (Dwasm + PWAD picker, plus our existing IPX relay for DOS-era Doom).** Smallest work, safe legally, we already run the relay. Fun: moderate, deathmatch with friends via DOSBox IPX is already possible in games/doom.
2. **OpenArena on Q3JS-style ioq3 wasm with a VPS gateway.** Closest to RJ's Rocket Arena feel (instagib / elimination, any phone with touch overlay), content is GPL. Biggest effort of the feasible options: touch controls, ~200 MB assets, gateway server, and hosting. This is the pick for "Rocket Arena with multiplayer".
3. **Quake II BYO (Qwasm2 + player's pak0 + file picker)**: gets the real Quake II, but no multiplayer and no Rocket Arena without source; low arcade value.
4. **Quake 1 BYO + LibreQuake** low effort once Qwasm works, but single player.
5. **Xonotic**: best game, but not feasible in a browser today.

### Phased plan (suggested)

- **Phase 0 (hours):** ask the RA2 authors/community for permission; check Freedoom and OpenArena COPYING files. No code.
- **Phase 1 (2 to 3 days):** Dwasm cabinet with the Freedoom IWAD and a PWAD picker (player's own PWAD from device, plus 3 to 4 shipped Freedoom-compatible mods). Add touch overlay (twin-stick + fire) since none exists.
- **Phase 2 (3 to 5 days):** reuse the room Durable Object for Doom multiplayer by adding a WebSocket transport to Dwasm's netcode (peer lockstep, no server).
- **Phase 3 (1 to 2 weeks):** OpenArena on ioq3 wasm: build or adapt Q3JS, touch overlay, ship the OpenArena pk3s (hosted on a CDN, compressed, ~100 to 200 MB, lazy-loaded and cached in IndexedDB), a small UDP gateway + dedicated server on a VPS, rooms keyed by the same 5-character codes.
- **Phase 4 (optional, 3 days):** BYO file picker for Q1/Q2/Q3 commercial data, engine only on the site.
- **Estimate for "Quake II Rocket Arena" literally:** not recommended; requires BYO pak0 plus RA2 wasm game module (source not confirmed) plus multiplayer gateway, 3+ weeks with high risk.

### Recommendation

For a phone-first arcade: **OpenArena via ioq3 wasm** (Phase 3), after the cheap **Doom/Freedoom mod picker** (Phase 1 to 2) to get a mod platform and multiplayer out sooner. Pros: fully free content, proven wasm engine (Q3JS), instagib/elimination modes. Cons: big assets (phones on mobile data), no hook out of the box, touch controls to write, and multiplayer needs a real UDP server (not purely Cloudflare). Keep games/quake and games/doom unmodified: their licences forbid modification.

## Sources
- https://github.com/GMH-Code/Quake2-WASM, https://github.com/GMH-Code/Quake-WASM, https://github.com/GMH-Code/Dwasm
- https://github.com/yquake2/yquake2
- https://q3js.com/quake-3-webassembly, https://github.com/lrusso/Quake3, https://github.com/ioquake/ioq3
- https://github.com/mrdoob/three-quake
- https://github.com/ctbur/xonotic-js, https://forums.xonotic.org/showthread.php?tid=8322, https://xonotic.org/
- https://mirror.umd.edu/gentoo-portage/licenses/Q2EULA, https://grok.dragonflybsd.org/xref/dports/games/qudos/QuDos-0.40.1-src/docs/q2_orig/
- https://dukeworld.duke4.net/planetquake/servers/arena/index.shtm, https://www.fileplanet.com/archive/p-74861/Rocket-Arena-2-Server-v2-22
- https://www.moddb.com/mods/librequake, https://gamingonlinux.com/2024/09/librequake-aims-to-create-a-completely-free-quake-alternative-compatible-with-mods
- OpenArena licence: https://sources.debian.org/src/openarena-data/0.8.5split-9/debian/copyright, https://openarena.fandom.com/wiki/OpenArena:About
- Warsow: https://lists.fedoraproject.org/pipermail/legal/2014-May/002456.html, https://libregamewiki.org/Warfork
- ThreeWave CTF in re-release: https://steamdb.info/patchnotes/9064857
- Local: games/quake/SLICNSE.TXT, games/quake/README.txt, games/doom/LICENCE.txt, games/dos/relay/worker.js
