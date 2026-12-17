# Every one-shot in D-Day's sound, and what it is cut from. Rebuild, from the repo root:
#   py -3 audio/tools/make_sfx.py dday/sound/recipe.py dday/sound      (then py -3 dday/sound/loops.py dday/sound, which adds the loops)
# Sonniss files come from the GDC 2019 bundle (find.py marks them OK); the ones not in D:/_sonniss are pulled from its mirror into LIB.
# Film excerpts are short mono wavs cut into FILM from the archive.org items named in dday/CREDITS.md:
#   target-guns.wav   Target for Today (1944), mp3, 3799.9 s to 3809.4 s (waist guns firing)
#   tf-pass-1.wav     Flexible Aerial Gunnery: Making a Gunner (TF 1-760, 1943), ogv, 708.7 s to 713.3 s (aircraft passing)
#   tf-pass-2.wav     the same film, 697.9 s to 702.6 s
#   belle-drone.wav   The Memphis Belle (1944), mp4, 1355 s to 1385 s (B-17 engines in flight, no narration)
import os
FILM = os.environ.get('DDAY_FILM', 'D:/_dday_sfx/film') + '/'
LIB = os.environ.get('DDAY_LIB', 'D:/_dday_sfx/lib') + '/'
S = 'D:/_sonniss/raw/*/*/'
K = 'D:/_tidewall/art_in/sound/'
SRC = {
    'bullets': LIB + 'Guns & Explosions Album - Bullet Impacts - Multiple 1.wav',
    'pipe': LIB + 'Metal,Hits,Pipe,Mixed,Fast,Irregular.wav',
    'sheet': LIB + 'Metal_Large_Sheet_Oscillating_19.wav',
    'how': LIB + 'Howitzer,M101,C1,105 mm,Distant,Right Side,Shot,Pound,Thick.wav',
    'how2': S + 'Howitzer,M101,C3,105 mm,Distant,Right Side,Shot,Explode,Crack,Sweetener.wav',
    'sledge': S + 'Metal_Sheets_Sledgehammer_Hit_02.wav',
    'crash': S + 'Metal,Crash,Concrete,Sheet Metal,20 Gauge,Slow,Complex.wav',
    'squelch': S + 'Accent,Noise,Transmission,Soft,Whine,Crackle,Complex,1.wav',
    'static': LIB + 'Radio Tuning Static Noise Collection 2.Wav',
    'drone': FILM + 'belle-drone.wav', 'wind': LIB + 'wind blowing mike v1.wav',
    'guns': FILM + 'target-guns.wav', 'pass1': FILM + 'tf-pass-1.wav', 'pass2': FILM + 'tf-pass-2.wav',
    'sh1': K + 'oga/bangs/shot_01.ogg', 'sh2': K + 'oga/bangs/shot_02.ogg', 'sh3': K + 'oga/bangs/shot_03.ogg',
    'soft0': K + 'impact-sounds/Audio/impactSoft_heavy_000.ogg', 'soft1': K + 'impact-sounds/Audio/impactSoft_heavy_001.ogg',
    'soft2': K + 'impact-sounds/Audio/impactSoft_heavy_002.ogg',
    **{f'k{w}{i}': K + f'impact-sounds/Audio/impactMetal_{n}_00{i}.ogg' for w, n in (('h', 'heavy'), ('m', 'medium'), ('l', 'light')) for i in range(5)},
}


def bullet(at, length=0.16, **kw):
    return L('bullets', at, length, fade=(0.002, length * 0.6), **kw)


def shot(src, pitch, film_at, how_at=0.0):
    # a recorded shot dropped in pitch for the calibre, a howitzer's first instant under it, and the film's own guns round it
    return [L(src, 0, 0.26, pitch=pitch, fade=(0.001, 0.12)),
            L('how', how_at, 0.2, pitch=3, gain=-7, lp=900, fade=(0.002, 0.14)),
            L('guns', film_at, 0.2, gain=-9, fade=(0.004, 0.13))]


EVENTS = {
    # our rounds striking an aeroplane out there: metal, short, no tone
    'hit': dict(max=5, pitch=0.07, lufs=-17, takes=[
        [bullet(0.024, 0.095, hp=250), L('km0', gain=-5)],
        [bullet(0.319, 0.15, hp=250), L('kl1', gain=-6)],
        [bullet(1.144, 0.11, hp=250), L('km2', gain=-4)],
        [bullet(3.779, 0.095, hp=250), L('pipe', 0.304, 0.13, gain=-11, fade=(0.002, 0.09))],
        [bullet(6.204, 0.18, hp=250), L('km4', gain=-6)],
        [bullet(6.809, 0.22, hp=250), L('kl3', gain=-5)],
        [bullet(7.124, 0.22, hp=250), L('km3', gain=-5)],
    ]),
    # theirs coming through our skin, heard from inside
    'hurt': dict(max=6, pitch=0.08, lufs=-14, takes=[
        [bullet(0.554, 0.22), L('sledge', 0, 0.42, pitch=4, gain=-5, fade=(0.002, 0.3))],
        [bullet(3.444, 0.11), L('kh0', gain=-3), L('sheet', 0.56, 0.5, pitch=3, gain=-12, fade=(0.01, 0.35))],
        [bullet(3.549, 0.16), L('sledge', 0, 0.3, pitch=7, gain=-7, fade=(0.002, 0.22))],
        [bullet(3.999, 0.3), L('kh2', gain=-3)],
        [bullet(6.389, 0.08), L('kh1', gain=-2), L('crash', 0.82, 0.4, gain=-10, fade=(0.003, 0.3))],
        [bullet(6.689, 0.12), L('sledge', 0.17, 0.35, pitch=5, gain=-5, fade=(0.002, 0.25))],
        [bullet(1.254, 0.28), L('kh4', gain=-4), L('pipe', 0.439, 0.3, pitch=-4, gain=-13, fade=(0.002, 0.2))],
        [bullet(0.474, 0.08), bullet(3.874, 0.12, delay=0.07, gain=-3), L('kh3', gain=-4)],
    ]),
    'thump': dict(max=3, pitch=0.08, lufs=-19, takes=[
        [L('soft0'), L('how', 0, 0.5, pitch=-4, lp=170, gain=-2, fade=(0.003, 0.35))],
        [L('soft1'), L('how2', 0, 0.45, pitch=-5, lp=150, gain=-2, fade=(0.003, 0.3))],
        [L('soft2'), L('how', 0.02, 0.55, pitch=-6, lp=190, gain=-2, fade=(0.003, 0.4))],
    ]),
    'gun': dict(max=5, pitch=0.045, lufs=-16, takes=[
        shot('sh1', -5, 0.6), shot('sh2', -4, 1.7), shot('sh3', -3, 2.9), shot('sh1', -6, 4.1, 0.01),
        shot('sh2', -6, 5.3, 0.02), shot('sh3', -5, 6.5, 0.01), shot('sh1', -4, 7.4, 0.03), shot('sh2', -5, 8.5),
    ]),
    'flak.near': dict(max=3, pitch=0.06, lufs=-13, takes=[
        [L('how2', 0, 2.6, pitch=-1, fade=(0.001, 1.2)), L('crash', 0.28, 1.0, gain=-12, delay=0.09, fade=(0.02, 0.6))],
        [L('how', 0, 3.0, pitch=2, fade=(0.001, 1.4)), bullet(0.554, 0.3, gain=-10, delay=0.12)],
        [L('how2', 0, 2.7, pitch=-3, fade=(0.001, 1.2)), L('sheet', 0.45, 1.2, gain=-13, delay=0.1, fade=(0.02, 0.8))],
        [L('how', 0, 2.8, fade=(0.001, 1.3)), bullet(6.204, 0.4, gain=-11, delay=0.15)],
    ]),
    'flak.far': dict(max=4, pitch=0.08, lufs=-18, takes=[
        [L('how', 0, 3.2, pitch=-3, lp=1400, fade=(0.004, 1.6))],
        [L('how2', 0, 2.8, pitch=-5, lp=1100, fade=(0.004, 1.4))],
        [L('how', 0.01, 3.4, pitch=-6, lp=900, fade=(0.004, 1.8))],
        [L('how2', 0, 2.8, pitch=-2, lp=1700, fade=(0.004, 1.3))],
        [L('how', 0, 3.0, lp=800, fade=(0.004, 1.5))],
    ]),
    'radio': dict(max=2, pitch=0.04, lufs=-27, takes=[
        [L('squelch', 0, 0.34, hp=500, lp=3200, fade=(0.004, 0.2))],
        [L('static', 4.62, 0.3, hp=500, lp=3000, fade=(0.006, 0.18))],
        [L('static', 20.3, 0.32, hp=500, lp=3000, fade=(0.006, 0.2))],
    ]),
    # one of ours going down
    'dying': dict(max=2, pitch=0.03, lufs=-19, takes=[
        [L('pass1', 0, 4.6, pitch=-4, fade=(0.5, 1.6))],
        [L('pass2', 0, 4.7, pitch=-3, fade=(0.6, 1.8))],
    ]),
}
