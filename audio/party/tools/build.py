"""Party Room beach pack: py -3 audio/party/tools/build.py <out folder>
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
def whistle(k, blasts):
    out = np.zeros(int(sum(d + g for d, g in blasts) * SR) + SR // 4); pos = 0
    for d, g in blasts:
        n = int(d * SR); t = np.arange(n) / SR; f0 = 2850 * (1 + .04 * k)
        f = f0 * (1 + .015 * np.sin(2 * np.pi * 5 * t) + .05 * np.exp(-t * 18))      # small start scoop and wobble
        ph = 2 * np.pi * np.cumsum(f) / SR; trill = .55 + .45 * np.sign(np.sin(2 * np.pi * 36 * t))      # the pea rattling in the whistle
        tone = (np.sin(ph) + .35 * np.sin(2 * ph) + .12 * np.sin(3 * ph)) * (.7 + .3 * trill)
        air = bp(rng.standard_normal(n), 2200, 5200) * .35
        e = np.ones(n); a = int(.012 * SR); r = int(.05 * SR); e[:a] = np.linspace(0, 1, a); e[-r:] *= np.linspace(1, 0, r)
        out[int(pos * SR):int(pos * SR) + n] += (tone + air) * e; pos += d + g
    return out
for k, bl in enumerate([[(.55, 0)], [(.5, 0)], [(.22, .09), (.5, 0)]]): save('whistle-%d' % (k + 1), whistle(k, bl), -22)
ev['whistle'] = dict(files=['whistle-1.mp3', 'whistle-2.mp3', 'whistle-3.mp3'], gain=.55, pitch=.02, max=1)
def crowd(d, voices, peak, k):
    n = int(d * SR); x = np.zeros(n)
    for i in range(voices):                       # each "person": a noisy vowel with its own pitch, onset and length
        s = rng.uniform(0, d * .45); L = rng.uniform(.5, 1.4) * d * .6; a = int(s * SR); m = min(n - a, int(L * SR))
        if m < 100: continue
        f = rng.uniform(150, 420) * (1 + .06 * k); t = np.arange(m) / SR
        src = sum(np.sin(2 * np.pi * f * (1 + .05 * np.sin(2 * np.pi * rng.uniform(4, 7) * t)) * h * t) / h for h in range(1, 9)) + .6 * rng.standard_normal(m)
        F = rng.choice([[730, 1090], [570, 840], [300, 2290], [660, 1720]]); v = sum(bp(src, f_ * .85, f_ * 1.15) for f_ in F)
        e = np.sin(np.pi * np.arange(m) / m) ** 1.5; x[a:a + m] += v * e * rng.uniform(.5, 1)
    swell = np.interp(np.arange(n) / SR, [0, d * peak, d], [.1, 1, 0]) ; x *= swell
    for i in range(int(d * 22)):                  # claps
        c = int(rng.uniform(.1, .9) * n); L = int(.02 * SR)
        if c + L < n: x[c:c + L] += hp(rng.standard_normal(L), 1200) * np.linspace(1, 0, L) ** 2 * rng.uniform(.15, .5) * swell[c] * 3
    return x
for k in range(3): save('cheer-%d' % (k + 1), crowd(3.2 + .4 * k, 46, .3, k), -23)
ev['cheer'] = dict(files=['cheer-%d.mp3' % i for i in (1, 2, 3)], gain=.6, pitch=.03, max=1, verb=.2)
for k in range(2): save('cheerS-%d' % (k + 1), crowd(1.5, 18, .35, k + 3), -26)
ev['cheerS'] = dict(files=['cheerS-1.mp3', 'cheerS-2.mp3'], gain=.5, pitch=.03, max=1)
x, sr = sf.read(os.path.join(os.path.dirname(__file__), '..', '..', '..', 'volley', 'sfx', 'sea-1.mp3'), always_2d=True); x = x.mean(1)
x = signal.resample_poly(x, SR, sr) if sr != SR else x; x = lp(hp(x, 70), 3000); xf = int(1.5 * SR)
def join(a, b): return np.concatenate([a[:-xf], a[-xf:] * np.linspace(1, 0, xf) + b[:xf] * np.linspace(0, 1, xf), b[xf:]])
seq = join(join(x, np.roll(x, int(4 * SR))[::-1]), x); loop = seq[:-xf].copy(); loop[:xf] = loop[:xf] * np.linspace(0, 1, xf) + seq[-xf:] * np.linspace(1, 0, xf)
mp3('waves', norm(loop, -32)); ev['waves'] = dict(files=['waves.mp3'], gain=.5, pitch=0, loop=True, bus='amb')
json.dump(dict(events=ev, trimDb=0), open(os.path.join(OUT, 'sfx.json'), 'w'), indent=1)
open(os.path.join(OUT, 'CREDITS.md'), 'w').write("# Party Room beach pack\n- waves: cut from `volley/sfx/sea-1.mp3` (CC0, transitking on freesound; see volley/sfx/CREDITS.md).\n- whistle, cheer, cheerS: synthesised by audio/party/tools/build.py. No recorded crowd or whistle (none available under a licence we own).\n")
