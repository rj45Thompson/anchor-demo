# Blood on the lens: prior art (chainsaw upgrade, 2026-12-10)

RJ 12-10: "super blood spray that covers the screen and drops down the user's view port. As bloody as possible and find a good blood
look from prior art papers". The screen blood is `void-titan/screenblood.js`; the chainsaw's blood stream is in `gore.js` (fx 'saw').
Public sources only. Each row says what the source is and the ONE technique taken from it. No code was copied from any of them.

| # | Source | Technique taken |
|---|---|---|
| 1 | Kazufumi Kaneda, Takushi Kagawa, Hideo Yamashita, "Animation of Water Droplets on a Glass Plate", Computer Animation '93 (Springer, *Models and Techniques in Computer Animation*, 1993, pp. 177-189). https://home.hiroshima-u.ac.jp/kin/publications/CA93/wdroplet.html | **Stick-slip drops that lose mass to their trail.** A drop on glass holds still until it has enough mass, runs, leaves part of itself behind, and stops again when it thins out. In `screenblood.js` each drip has a mass, accelerates, deposits along its path, catches (stops) more often as it thins, and ends as a bead. This is what makes blood "run down the viewport" instead of fading in place. |
| 2 | Natalya Tatarchuk, John Isidoro (ATI), "Artist-Directable Real-Time Rain Rendering in City Environments", Eurographics Workshop on Natural Phenomena 2006, and the SIGGRAPH 2006 course "Advanced Real-Time Rendering in 3D Graphics and Games". https://advances.realtimerendering.com/s2006/Tatarchuk-Rain.pdf | **Droplets on glass live in a texture, not in the scene.** Their system simulates and renders droplets trickling down a window pane on the GPU, with wetting left behind. We keep the lens as a small off-screen map (thickness + wetness) that is never cleared, only dried, so every trail persists for free and the cost does not grow with the number of drops. |
| 3 | Lucas Bebber, "Rain & Water Effect Experiments", Codrops, 2015-11-04. https://tympanus.net/codrops/2015/11/04/rain-water-effect-experiments/ | **Drops drawn on the CPU into a texture, then used as a lens.** Drops are stamped into a canvas texture and a WebGL pass reads it like a normal map to refract the scene behind each drop. We stamp splats and drip heads into the thickness map from an instanced quad batch, and the composite pass bends the scene by the thickness gradient, so blood on the lens distorts what is behind it instead of being a flat sticker. (Their code is under a no-redistribution licence; we did not use it.) |
| 4 | Wladimir J. van der Laan, Simon Green, Miguel Sainz (NVIDIA), "Screen Space Fluid Rendering with Curvature Flow", I3D 2009, pp. 91-98. https://www.win.tue.nl/~wstahw/edu/2IV05/andrei/particle_rendering/provided/p91-van_der_laan.pdf | **Additive thickness, then colour by absorption.** Fluid particles are splatted additively into a thickness buffer and the fluid is shaded as semi-opaque from that thickness. Our splats add thickness the same way and the composite applies Beer-Lambert absorption per channel (blood absorbs green and blue far more than red), so thin smears read as translucent red and thick pools go nearly black-red with a dark rim. |

## What we built from them, and what we added for the game

- Splat shapes are procedural (`makeAtlas`, seeded, so evidence frames repeat): a central blob, satellite drops, tapered spikes that end
  in a droplet, and fine spatter; a fourth cell is the drip head.
- Wet versus dried: a second channel (wetness) dries faster than thickness, and only wet blood gets the specular glint.
- Game rules that no source has: your own hero's screen window dries far faster after a short grace, and a stream (the saw) can never
  hold it covered; a CPU budget model caps the covered area (Extra 42 %, Normal 22 % of the screen as stamped area); the Blood setting
  Off draws nothing and clears the lens; the pass is off whenever the lens is clean.

## Considered and not taken

- A full SPH or grid fluid on the lens: the four sources above already give the look (drops, trails, refraction, absorption) at a
  fraction of a millisecond; a simulation would only add cost on phones.
