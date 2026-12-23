"""Rim Riot crowd and net: py -3 audio/rimriot/tools/build.py <out folder>
Referee whistle (start), crowd cheer (finish), small cheer, wave loop. All synthesised here except the wave loop, which is cut from
volley/sfx/sea-1.mp3 (CC0, transitking). Nothing third-party is raw in the repo."""
import os, sys, json, subprocess, numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
SR = 32000; OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
FF = __import__('imageio_ffmpeg').get_ffmpeg_exe(); rng = np.random.default_rng(11)
def bp(x, lo, hi): return signal.sosfilt(signal.butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f): return signal.sosfilt(signal.butter(2, f, 'low', fs=SR, output='sos'), x)
def hp(x, f): return signal.sosfilt(signal.butter(2, f, 'high', fs=SR, output='sos'), x)
def lufs(x): return pyloudnorm.Meter(SR).integrated_loudness(np.pad(x, (0, max(0, int(.5 * SR) - len(x)))).astype(np.float32))
def norm(x, t):
    l = lufs(x); x = x * 10 ** ((t - l) / 20) if l > -70 else x
    pk = np.abs(x).max(); return x * (.89 / pk) if pk > .89 else x
def mp3(name, x):
    w = os.path.join(OUT, name + '.wav'); sf.write(w, x, SR); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-ac', '1', '-b:a', '64k', os.path.join(OUT, name + '.mp3')], check=True); os.remove(w)
def save(name, x, t):
    x = norm(x - x.mean(), t); x[:int(.004 * SR)] *= np.linspace(0, 1, int(.004 * SR)); x[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR)); mp3(name, x)
ev = {}
def crowd(d, voices, peak, k, down=False):
    n = int(d * SR); x = np.zeros(n)
    for i in range(voices):
        s = rng.uniform(0, d * .4); L = rng.uniform(.5, 1.2) * d * .6; a = int(s * SR); m = min(n - a, int(L * SR))
        if m < 100: continue
        f0 = rng.uniform(150, 420) * (1 + .06 * k); t = np.arange(m) / SR
        f = f0 * (np.linspace(1, .62, m) if down else np.linspace(.85, 1.15, m)) * (1 + .05 * np.sin(2 * np.pi * rng.uniform(4, 7) * t))
        ph = 2 * np.pi * np.cumsum(f) / SR; src = sum(np.sin(h * ph) / h for h in range(1, 9)) + .6 * rng.standard_normal(m)
        F = rng.choice([[730, 1090], [570, 840], [300, 2290], [660, 1720]]); v = sum(bp(src, f_ * .85, f_ * 1.15) for f_ in F)
        x[a:a + m] += v * np.sin(np.pi * np.arange(m) / m) ** 1.5 * rng.uniform(.5, 1)
    sw = np.interp(np.arange(n) / SR, [0, d * peak, d], [.05, 1, 0]); return x * sw
def save(name, x, t):
    x = x - x.mean(); l = lufs(x); x = x * 10 ** ((t - l) / 20); pk = abs(x).max(); x = x * (.89 / pk) if pk > .89 else x
    x[:int(.004 * SR)] *= np.linspace(0, 1, int(.004 * SR)); x[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR)); mp3(name, x)
for k in range(3):
    n = int(.7 * SR); t = np.arange(n) / SR; r = bp(rng.standard_normal(n), 1800 + 300 * k, 6500) * np.exp(-t * 7) * (1 + .5 * np.sin(2 * np.pi * (28 + 4 * k) * t))
    th = np.sin(2 * np.pi * (150 - 20 * k) * t) * np.exp(-t * 30) * .5; save('net-%d' % (k + 1), r + np.pad(th, (int(.05 * SR), 0))[:n], -26)
ev['net'] = dict(files=['net-%d.mp3' % i for i in (1, 2, 3)], gain=.6, pitch=.04, max=2)
for k in range(2): save('rise-%d' % (k + 1), crowd(2.6, 34, .85, k), -27)
ev['rise'] = dict(files=['rise-1.mp3', 'rise-2.mp3'], gain=.5, pitch=.02, max=1)
for k in range(3): save('sigh-%d' % (k + 1), crowd(1.5, 22, .2, k + 2, down=True), -26)
ev['sigh'] = dict(files=['sigh-%d.mp3' % i for i in (1, 2, 3)], gain=.5, pitch=.03, max=1)
json.dump(dict(events=ev, trimDb=0), open(os.path.join(OUT, 'sfx.json'), 'w'), indent=1)
open(os.path.join(OUT, 'CREDITS.md'), 'w').write("# Rim Riot net and crowd\nSynthesised by audio/rimriot/tools/build.py. Nothing third-party.\n")
