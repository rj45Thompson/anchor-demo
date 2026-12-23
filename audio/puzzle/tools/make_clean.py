# Replaces the 11 Sonniss-sourced puzzle takes with sounds synthesised from nothing (own work, no licence strings) - for the portal build.
# py -3 make_clean.py <outdir>   (writes the same file names; levels match the old takes)
import sys, os, numpy as np, soundfile as sf, pyloudnorm as pl
from scipy import signal
SR = 44100; out = sys.argv[1]; rng = np.random.default_rng(3); meter = pl.Meter(SR)
def f(n): return 440 * 2 ** ((n - 69) / 12)
def tone(fr, d, partials, dec):
    t = np.arange(int(d * SR)) / SR; return sum(a * np.sin(2 * np.pi * fr * h * t) * np.exp(-t * dec / h ** .5) for h, a in partials)
def marimba(m, d=.38): y = tone(f(m), d, ((1, 1), (4, .35), (9.2, .08)), 9); y[:60] *= np.linspace(0, 1, 60); return y
def glass(m, d=.3): y = tone(f(m), d, ((1, 1), (2.76, .5), (5.4, .3), (8.9, .15)), 14); return y
def noise(d, a, b): n = rng.standard_normal(int(d * SR)); return signal.sosfilt(signal.butter(2, [a, b], 'band', fs=SR, output='sos'), n)
def mix(*ys): n = max(len(y) for y in ys); o = np.zeros(n); [o.__setitem__(slice(0, len(y)), o[:len(y)] + y) for y in ys]; return o
def at(y, s): return np.concatenate([np.zeros(int(s * SR)), y])
def save(name, y, lufs, tp=-2.0):
    y = np.concatenate([y, np.zeros(2000)]); l = meter.integrated_loudness(np.pad(y, (0, max(0, SR // 2 - len(y)))) if len(y) < SR // 2 else y)
    y = y * 10 ** ((lufs - l) / 20); pk = np.abs(y).max()
    if pk > 10 ** (tp / 20): y = y * 10 ** (tp / 20) / pk
    y[-300:] *= np.linspace(1, 0, 300); sf.write(f'{out}/{name}.mp3', y.astype('float32'), SR, format='MP3', subtype='MPEG_LAYER_III', compression_level=.6)
os.makedirs(out, exist_ok=True)
for i, m in enumerate((72, 76, 79), 1): save(f'match-{i}', mix(marimba(m), .4 * marimba(m + 12)), -22)
for i, m in enumerate((84, 88, 91), 1): save(f'clear-{i}', mix(glass(m, .26 - .02 * i), .3 * noise(.12, 4000, 9000) * np.exp(-np.arange(int(.12 * SR)) / SR * 40)), -22)
save('chain-1', mix(*[at(glass(m, .5), .09 * k) for k, m in enumerate((79, 83, 86, 91))], at(marimba(55, .9), 0) * .7), -20)
save('chain-2', mix(*[at(marimba(m, .5), .08 * k) for k, m in enumerate((74, 78, 81, 86, 90))], noise(1.0, 3000, 8000) * np.exp(-np.arange(int(1 * SR)) / SR * 5) * .1), -20)
t = np.arange(int(1.4 * SR)) / SR; fr = 300 * 2 ** (t / 1.4 * 2.2); sp = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.sin(np.pi * np.minimum(1, t / 1.4)) ** .7
save('spell-1', mix(sp * .6, glass(93, 1.4) * .3, noise(1.4, 2000, 7000) * (t / 1.4) * .15), -21)
save('word-1', mix(*[at(marimba(m, .5), .13 * k) for k, m in enumerate((72, 76, 79, 84))], at(glass(91, .6), .4) * .5), -22)
save('win-1', mix(*[at(marimba(m, .9), .17 * k) for k, m in enumerate((72, 76, 79, 84, 88))], at(mix(marimba(60, 1.6), marimba(67, 1.6), marimba(76, 1.6)), .85) * .8, noise(2, 4000, 9000) * np.exp(-np.arange(int(2 * SR)) / SR * 3) * .06), -18)
print('ok')
