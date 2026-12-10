# Live 5-hero fight, 25 s (measured, nobody has listened)

`py void-titan/polish/tools/sfx_mix.py fight --write`: 2 players + 3 CPUs against the first boss, the real AudioContext, the class analysers polled every 50 ms. Loudest 400 ms RMS in dBFS before the master compressor.

Sounds played by class: {'hit': 512, 'move': 85, 'special': 63, 'boss': 34, 'ui': 26, 'voice': 39}

Jump/land efforts heard: {'vo_m_jump': 3, 'vo_f_land': 3, 'vo_m_land': 6, 'vo_f_jump': 2}

Rumble pulses sent to a fake pad: {'pulses': 95, 'logged': 95, 'why': {'impact': 92, 'hurt': 3}, 'maxStrong': 0.9}

Music: {'node': 'music', 'stage': 'champion', 'layers': ['pad', 'bass', 'lead', 'kick', 'hat', 'snare', 'arp'], 'playing': True}

| class | loudest 400 ms RMS dBFS | seconds above -60 dB |
|---|---|---|
| master | -6.8 | 21.6 |
| special | -8.9 | 18.4 |
| voice | -9.6 | 12.2 |
| hit | -10.0 | 21.6 |
| boss | -10.9 | 17.2 |
| ui | -17.7 | 8.9 |
| move | -25.8 | 7.0 |
| music | -26.5 | 21.6 |
