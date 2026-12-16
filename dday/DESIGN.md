# D-DAY

One bomb run, about six minutes, from the gun positions of a B-17G Flying Fortress. PC only, drawn with WebGPU. A demo: one mission, made to look as good as it can.

## The history it sits in

On 6 June 1944 the US Eighth Air Force sent over a thousand B-17s and B-24s against the German beach defences in Normandy in the half hour before the landings. The coast was under overcast, so the heavies bombed through cloud with H2X radar, and held their release for a few seconds so as not to hit the landing craft coming in. Allied fighters flew cover wearing the black and white invasion stripes painted on in the days before (the four-engined bombers were not striped).

The Luftwaffe was nearly absent that morning. The fighter attacks in this game are a dramatisation, taken from what the same crews met on other missions in 1943 and 1944.

German aircraft carry the straight-armed cross only. No swastikas.

## The run

A night raid on the night of 5/6 June 1944 (a dramatisation: the Eighth's heavies bombed by day; RJ asked for night, and for it to be scary). Where the sky is comes from the clock alone, in `js/journey.js`.

| Phase | Time | What happens |
|---|---|---|
| Under the stars | 0:00 | Stars, the Milky Way and a low moon over a moonlit overcast. Fighters from 0:05, known by their exhausts. |
| Going down | 2:08 | The overcast rises to meet the box. |
| In the cloud | 2:52 | Murk, lightning and thunder, the ship bucking. Flak from 3:28. |
| Over the city | 3:34 | Out underneath: a dark city of lights, searchlights that sometimes find us, bursts lighting the dark. |
| Bomb run | 5:00 | "Bombardier has the ship." No evasion. |
| Bombs away | 6:00 | The load lands on the city and it burns. Alive at the drop is victory. Results screen. |

Defeat: the ship takes more damage than it can carry before the drop.

## Positions

Three mounts, twin .50 calibre Brownings each. Changing guns takes under a second.

- **1, Ball turret.** The sphere under the belly. All the way round, level to straight down. 1,000 rounds.
- **2, Top turret.** Behind the cockpit. All the way round, level to nearly straight up. 1,100 rounds.
- **3, Tail guns.** A narrow cone dead astern, the quickest mount. 1,000 rounds.

Holding the trigger for about seven seconds overheats the barrels; they fire again after about two and a half.

## Controls

- Mouse aims (pointer lock); WASD or the arrows also swivel.
- Left button or Space fires. Right button zooms.
- 1, 2, 3 change guns. Esc or P pauses.
- Gamepad: stick aims, right trigger fires, bumpers change guns, Start pauses.

## Aircraft in the sky

B-17G Flying Fortress, B-24 Liberator, P-51D Mustang, P-47 Thunderbolt, P-38 Lightning, Spitfire Mk IX. Against them: Bf 109G and Fw 190A.

## Look

Night: a low moon from the port bow, then cloud, then a city's amber light from below; amber sight and gauges, olive-drab stamped-metal plates for every panel and button. Stencil capitals for headings, typewriter for the small print.

## Files

- `js/rules.js`: rules, no DOM, no three.js. Tested by `dday.test.mjs`.
- `js/planes.js`: the aircraft. `js/world.js`: sky, cloud, city, searchlights; `js/journey.js`: where they are at each second. `js/guns.js`: mounts and rounds. `js/main.js`: loop, input, screens.
- `tests/play.py`: plays it in headless Chrome and saves frames.
