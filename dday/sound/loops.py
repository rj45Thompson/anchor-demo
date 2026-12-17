"""D-Day's ambience loops. Run after make_sfx.py (which clears the folder's mp3s):  py -3 dday/sound/loops.py dday/sound

Each loop is made periodic (its end is crossfaded into its start) and written with a margin of itself on either side,
so the game can loop [PAD, PAD + seconds) and the silence an mp3 encoder adds at each end is never played.
"""
import os, sys, json, math, glob, runpy
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
here = os.path.dirname(os.path.abspath(__file__))
SRC = runpy.run_path(os.path.join(here, 'recipe.py'), init_globals={'L': lambda *a, **k: None})['SRC']
SR, PAD = 32000, 0.25


def cut(name, start=0, length=None, pitch=0, lp=None, hp=None):
    x, sr = sf.read(glob.glob(SRC[name])[0], always_2d=True)
    x = x.mean(1)[int(start * sr): None if length is None else int((start + length) * sr)]
    from fractions import Fraction
    f = Fraction(SR / (sr * 2 ** (pitch / 12))).limit_denominator(2000)
    y = signal.resample_poly(x, f.numerator, f.denominator)
    if hp: y = signal.sosfilt(signal.butter(2, hp, 'high', fs=SR, output='sos'), y)
    if lp: y = signal.sosfilt(signal.butter(4, lp, 'low', fs=SR, output='sos'), y)
    return y


def periodic(y, fade):
    n = int(fade * SR)
    a = np.linspace(0, math.pi / 2, n)
    out = y[:-n].copy()
    out[:n] = out[:n] * np.sin(a) + y[-n:] * np.cos(a)
    return out


def level(y, seconds=0.5, strength=0.7):
    # even out the slow swells of an old optical track, so the loop does not announce where it turns over
    w = int(seconds * SR)
    e = np.sqrt(np.maximum(signal.fftconvolve(y ** 2, np.ones(w) / w, 'same'), 1e-9))
    return y * (np.median(e) / e) ** strength


def scatter(seconds, events, seed):
    rng = np.random.default_rng(seed)
    out = np.zeros(int(seconds * SR))
    for y, count, lo, hi in events:
        for i in range(count):
            z = y() * rng.uniform(lo, hi)
            at = int((i + rng.uniform(0.05, 0.95)) / count * len(out))
            idx = (np.arange(len(z)) + at) % len(out)
            np.add.at(out, idx, z)
    return out


def faded(y, out):
    n = min(len(y), int(out * SR)); y = y.copy(); y[-n:] *= np.cos(np.linspace(0, math.pi / 2, n)) ** 2
    k = min(len(y), 64); y[:k] *= np.linspace(0, 1, k)
    return y


rng = np.random.default_rng(3)
def one(name, start, length, pitches, **kw):
    return lambda: faded(cut(name, start, length, pitch=rng.uniform(*pitches), **kw), length * 0.6)

LOOPS = {
    'engine': (-20, periodic(level(cut('drone', hp=45)), 2.5)),
    'guns': (-18, periodic(level(cut('guns', 0.1, 9.2, hp=70), 0.25, 0.5), 0.8)),
    'wind': (-29, periodic(level(cut('wind', 18.5, 17, hp=120, lp=4200), 1.0, 0.5), 2.0)),
    'hiss': (-42, periodic(level(cut('static', 19.95, 2.05, hp=700, lp=3400), 0.2, 0.8), 0.35)),
    'rattle': (-31, scatter(13, [(one('sheet', 0.45, 0.7, (2, 7), hp=300), 5, 0.3, 1), (one('crash', 0.82, 0.3, (3, 9), hp=500), 7, 0.2, 0.8),
                                 (one('crash', 1.17, 0.6, (1, 6), hp=400), 4, 0.2, 0.7), (one('pipe', 0.304, 0.12, (-6, 0), hp=500), 6, 0.05, 0.25)], 5)),
    'flak': (-30, scatter(29, [(one('how', 0, 3.0, (-8, -3), lp=520), 9, 0.25, 1), (one('how2', 0, 2.6, (-9, -4), lp=620), 6, 0.2, 0.8)], 9)),
}

man = {'pad': PAD, 'loops': {}}
for name, spec in LOOPS.items():
    target, y = spec
    l = pyloudnorm.Meter(SR).integrated_loudness(y)
    y = y * 10 ** ((target - l) / 20)
    y = np.tanh(y / 0.8) * 0.8
    n, p = len(y), int(PAD * SR)
    full = np.concatenate([y[-p:], y, y[:p]])
    path = os.path.join(sys.argv[1], f'loop-{name}.mp3')
    sf.write(path, full.astype('float32'), SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=0.6)
    seam = abs(y[0] - y[-1]) / (np.abs(np.diff(y)).std() + 1e-9)
    man['loops'][name] = dict(file=f'loop-{name}.mp3', seconds=round(n / SR, 5))
    print(f'{name:7s} {n / SR:6.2f} s  {pyloudnorm.Meter(SR).integrated_loudness(y):6.1f} LUFS  {os.path.getsize(path) // 1024:4d} KB  seam {seam:5.1f}')
json.dump(man, open(os.path.join(sys.argv[1], 'loops.json'), 'w', newline='\n'), indent=1)
