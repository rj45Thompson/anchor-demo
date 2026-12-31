# DON'T MOVE polish list

## Next
- [x] Giger creatures: all six are in (made in Tripo, 12-16): Husk, Listener, Gravid, Reliquary, the Cantor, the Warden.
- [ ] Giger props: stump cap and bone door are in. Ceiling cocoon and watcher mask (DM-09, DM-10 in `../TRIPO_LIST.md`) are not made yet.
- TV + phone mode. Blocked: the PhonePad relay accepts phone sockets only from its own address (`allowedPhone` in its `rules.js`; checked against the deployed relay, a phone socket from github.io gets 403).
- Performance pass on a real mid-range phone (max quality now also draws a puddle reflection). Since 12-31 pixels step down by themselves; not yet seen on a real one.
- More story props of our own (hospital bed, wheelchair, bath): the rooms use what the game already had.

## Not tried
- A real body in front of a real phone or webcam: slash thresholds and the movement threshold are tuned on synthetic bodies.
- A real voice in a real room: the loudness thresholds, and playback of a real yell.
- A real phone's GPU: everything is checked in headless desktop Chrome at phone size with touch.

---

## Creatures to make: H.R. Giger style, our own designs
RJ, 12-16: "I think for the horror movie, Aliens and Monsters from H.R. Geiger style would be better." and "House of the Dead style needs to be much scarier models."
The enemies stop being zombies or people. Biomechanical aliens that look grown out of the same walls. Giger is the reference for material and mood only.
**Never the Alien franchise's creature:** no smooth banana-shaped skull, no inner jaw, no dorsal pipes, no segmented bladed tail, no facehugger.

### How to run one (pipeline: `C:/Users/r_jay/.claude/games-polish/aaa-pipeline/README.md`)
1. Concept image, Nano Banana Pro, 1 image: **9 credits**. Look at it. Redo it if it is weak.
2. Image to 3D, Meshy 7.1, 4K texture, Ultra 2K geometry, pose A-pose: **35 credits**.
3. Rig in Meshy (humanoid): **5 credits**. Animation is free: `../anim/` drives any Mixamo-named rig, so buy no clips.
4. `run.sh raw.glb out/ name --size <height> --tris 15000,5000 --wet 0.7`, drop the GLB in `severance/models/`, set it in `MODELS` in `js/monsters.js` and in `KINDS` in `js/floors.js`.

**49 credits a creature.** They must stay humanoid (one head, two arms, two legs, limbs clear of the body) or the rig, the mocap and the dismemberment will not work.

Put this at the start of every prompt:
> Full body character, front three-quarter view, A-pose, arms held 30 degrees out from the body, legs apart, plain mid-grey background, even studio light, nothing else in frame. Biomechanical alien horror, airbrushed 1970s surrealist style: fused bone, black oiled chitin, ribbed cartilage, tendon cables, wet highlights, palette of bone ivory, gunmetal and dark arterial red. Photoreal, extremely detailed surface.

And this at the end:
> No clothes, no human skin, no human face, no weapons, no tail, no wings, no extra limbs. Original design, not from any film or game.

### The six, in the order to make them
| # | File | Name | Replaces | Its rule in the game | The middle of the prompt | Credits |
|---|---|---|---|---|---|---|
| 1 | `husk.glb` | The Husk | flayed (most fights) | The plain one: cut it before it reaches you. hp 7, 2.0 m | Starved creature whose ribcage is open and empty, spine visible through the front, tendon cables where the muscles should be. Head is a split bone mask cracked down the middle like a seed pod, wet darkness inside, rows of small teeth along both edges of the split. Fingers twice as long as a man's, ending in bone needles. | 49 |
| 2 | `listener.glb` | The Listener | hollow | Comes faster the more you move. hp 5, 1.8 m | Thin eyeless creature. The whole head is one flared cochlea of layered bone, like a shell grown out of a neck, with fine vibrating gills down both sides. Chest and limbs wrapped in black ribbed hose fused into the bone. Knees and elbows knotted and too large. | 49 |
| 3 | `reliquary.glb` | The Reliquary | gaunt | Body cuts do nothing: take its limbs or its head. hp 6, 2.2 m | Very tall creature wearing its own skeleton on the outside: a closed cage of fused ribs and vertebrae plates armours the torso completely. Arms and neck are bare black sinew and look easy to cut. Small elongated skull with a sealed bone plate for a face and one vertical slit. | 49 |
| 4 | `gravid.glb` | The Gravid | bloated | Bursts when it dies and reds out the screen. hp 8, 1.9 m | Heavy creature with a distended translucent abdomen held shut by bone clasps, dark shapes curled inside it, veins lit dark red. Shoulders sunk into a collar of pipes. Face is a ring of puckered valves round a lipless mouth. | 49 |
| 5 | `cantor.glb` | The Cantor | new, level 2 and 3 | It hunts sound: faster while the microphone hears anything, stops dead in silence. hp 6, 2.1 m | Creature whose throat and lower face are a pipe organ of bone tubes of different lengths, jaw hanging open to the collarbone. Upper skull smooth and eyeless with stretched membrane. Ribs flare outward like bellows. Long hands held up beside the head. | 49 |
| 6 | `warden.glb` | The Warden | new, last fight of the pit | The boss: freezes mid-fight and makes you hold still, twice. hp 18, 2.6 m | Massive creature grown from the wall itself, shoulders built of interlocking pelvises, a crown of fused finger bones, chest a vertical slit lined with teeth from neck to navel. Torn umbilical cables hang from its back and arms. Face is a calm sculpted ivory mask with no eye holes. | 49 |

**All six: 294 credits.** With one redo of each concept image: 348. The first four alone replace every zombie in the game: **196 credits**.

### Props that are still not Giger Meshy models
| File | What it replaces | Prompt (object only, plain grey background) | Credits |
|---|---|---|---|
| `stump.glb` | the code-made meat cap on every cut limb | A round cross-section of severed alien flesh: black ribbed outer hide, dark red wet muscle fibres, a ring of bone with marrow in the centre, torn tendon ends. Flat back, shallow disc. | 44 |
| `valve.glb` | the door scares (no door is visible in the flesh corridors) | A doorway grown from bone: two halves of a ribbed sphincter door closed with interlocking teeth, framed by vertebrae and cables. Self-contained slab with a flat back, 2.4 m tall. | 44 |
| `cocoon.glb` | nothing yet: what the ceiling ones drop out of | A torn hanging pod of translucent biomechanical membrane and bone ribs, split open at the bottom, wet, cables attaching it from the top. | 44 |
| `watcher.glb` | the two glowing spheres of the "eyes" scare | An eyeless ivory alien bone mask with two deep wet sockets, emerging from black ribbed hose. Flat back. | 44 |

**All four props: 176 credits** (no rig). Creatures and props together: **470 credits**.
