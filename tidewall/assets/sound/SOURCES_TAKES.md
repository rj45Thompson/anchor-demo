# Tidewall: extra takes (12-25, sound lane)

New files only; take 1 of each is the existing thimras file (`cannonOwn.ogg`, `hitShip.ogg`, `hitWall.ogg`, `splash.ogg`). Format like the existing ones (opus, mono, 48 kHz). Edited cuts from the Sonniss #GameAudioGDC 2019 bundle (not the raw files). Made by `audio/scenes/tools/build_tidewall.py`. Measured only (check_files.py), not listened to.

| file | source (Sonniss) | length | LUFS / true peak | decoded frames | bytes |
|---|---|---|---|---|---|
| cannonOwn-2.ogg | Airborne Sound Battlefield Howitzers, "Howitzer M101 105 mm Distant Shot Explode Crack Sweetener", low-passed 5 kHz | 3.00 s | -24.6 / -3.5 | 144000 | 13456 |
| cannonOwn-3.ogg | Trailer Booms, "Boom 005", slowed to 0.9, low-passed 4.5 kHz | 3.00 s | -25.1 / -3.2 | 144000 | 16612 |
| hitShip-2.ogg | Sound Spark Metal Hits, "Metal_Sheets_Sledgehammer_Hit_02" | 2.20 s | -22.5 / -3.7 | 105600 | 9406 |
| hitShip-3.ogg | BlueZone Heavy Metal Impact, "steel_barrel_01" | 2.20 s | -21.7 / -4.9 | 105600 | 11015 |
| hitWall-2.ogg | InspectorJ Wooden Fence Destruction, "Destruction_Wooden_2" | 2.40 s | -22.7 / -7.3 | 115200 | 9676 |
| hitWall-3.ogg | Articulated Sounds, "GROUND IMPACT Large, Falling Rocks, Various 04" | 2.40 s | -24.6 / -4.0 | 115200 | 12657 |
| splash-2.ogg | Eclectic Whooshes 3, "Whoosh Sound Design Watery Strong Fast Abrupt", low-passed 6 kHz | 1.50 s | -24.1 / -7.4 | 72000 | 7788 |
| splash-3.ogg | same recording, slowed to 0.8, low-passed 4 kHz (a second cut, not a second recording: the bank had no other water on disk) | 1.50 s | -24.0 / -7.4 | 72000 | 8113 |

How to wire (owner): add the two files to the `files` list of each row in `app/soundbank.js` with these `frames`/`bytes` (budget 65536, channels 1), add a `why` line, then run the bank tests (they check frames and bytes). The player already picks among a row's files (see `bombBlast`). Source rows for `ASSETS.md`: author/bundle as in the table, licence = Sonniss GDC bundle terms.
Weak spot: splash-3 shares its recording with splash-2.
