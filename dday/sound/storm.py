"""The storm's sounds: rain on metal (a loop) and thunder takes, cut from three Sonniss #GameAudioGDC 2019 recordings.
Run after make_sfx.py and loops.py, which rewrite sfx.json and loops.json:  py -3 dday/sound/storm.py <folder with the three wavs> dday/sound
  rain-metal.wav       Pole Position - Thunder & Rain / rain_medium_steady_some_drops_on_metal_h4n.wav   (bundle part 5)
  thunder-distant.wav  Pole Position - Thunder & Rain / thunderstorm_summer_morning_distant_rumble_sparse_approaching_2.wav   (bundle part 5)
  thunder-close.wav    InspectorJ - 44.1 General Library / Thunder_Very-Close_Rain_08.wav   (bundle part 2)
"""
import json, math, os, sys
from fractions import Fraction
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
src, out = sys.argv[1], sys.argv[2]
SR, PAD = 32000, 0.25


def cut(name, start, length, pitch=0, lp=None, hp=30):
    x, sr = sf.read(os.path.join(src, name), always_2d=True, start=int(start * sf.info(os.path.join(src, name)).samplerate), frames=int(length * sf.info(os.path.join(src, name)).samplerate))
    f = Fraction(SR / (sr * 2 ** (pitch / 12))).limit_denominator(500)
    y = signal.resample_poly(x.mean(1), f.numerator, f.denominator)
    if hp: y = signal.sosfilt(signal.butter(2, hp, 'high', fs=SR, output='sos'), y)
    if lp: y = signal.sosfilt(signal.butter(4, lp, 'low', fs=SR, output='sos'), y)
    return y


def matched(y, lufs):
    y = y * 10 ** ((lufs - pyloudnorm.Meter(SR).integrated_loudness(y)) / 20)
    return np.tanh(y / 0.9) * 0.9


def faded(y, a, b):
    y = y.copy()
    i, o = int(a * SR), int(b * SR)
    y[:i] *= np.linspace(0, 1, i)
    y[-o:] *= np.cos(np.linspace(0, math.pi / 2, o)) ** 2
    return y


def write(name, y):
    sf.write(os.path.join(out, name), y.astype('float32'), SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=0.6)
    print(f'{name:20s} {len(y) / SR:6.2f} s {os.path.getsize(os.path.join(out, name)) // 1024:4d} KB')


events = {
    'thunder.near': [cut('thunder-close.wav', 0.9, 7.6), cut('thunder-close.wav', 1.2, 7.3, pitch=-3), cut('thunder-distant.wav', 40.6, 10.5)],
    'thunder.far': [cut('thunder-distant.wav', 4.3, 10.2, lp=900), cut('thunder-distant.wav', 24.6, 6.8, lp=1100), cut('thunder-distant.wav', 37.3, 13.5, lp=700), cut('thunder-distant.wav', 9.8, 9.5, pitch=-2, lp=800)],
}
man = json.load(open(os.path.join(out, 'sfx.json')))
for ev, takes in events.items():
    near = ev.endswith('near')
    files = []
    for i, y in enumerate(takes):
        name = f"{ev.replace('.', '-')}-{i + 1}.mp3"
        write(name, matched(faded(y, 0.04 if near else 0.6, len(y) / SR * 0.35), -17 if near else -23))
        files.append(name)
    man['events'][ev] = {'files': files, 'pitch': 0.06, 'max': 3}
json.dump(man, open(os.path.join(out, 'sfx.json'), 'w', newline='\n'), indent=1)

y = cut('rain-metal.wav', 8, 22.5, hp=150)
n = int(2.5 * SR)
a = np.linspace(0, math.pi / 2, n)
loop = y[:-n].copy()
loop[:n] = loop[:n] * np.sin(a) + y[-n:] * np.cos(a)
loop = matched(loop, -27)
p = int(PAD * SR)
write('loop-rain.mp3', np.concatenate([loop[-p:], loop, loop[:p]]))
loops = json.load(open(os.path.join(out, 'loops.json')))
loops['loops']['rain'] = {'file': 'loop-rain.mp3', 'seconds': round(len(loop) / SR, 5)}
json.dump(loops, open(os.path.join(out, 'loops.json'), 'w', newline='\n'), indent=1)
