"""Tide Pals sound pack: py -3 audio/tidepals/tools/build.py <out folder>
11 animal voices (3 takes each), splash, swipe, new friend, tray full, again, and a calm beach loop. Water and the seal come from Sonniss
recordings (edited, licence in CREDITS.md); the other voices are synthesised here (soft layered tones), so there is nothing raw in the repo."""
import os, sys, json, subprocess, numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
SR = 32000
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
FF = __import__('imageio_ffmpeg').get_ffmpeg_exe()
S = 'D:/_sonniss/raw/'
def find(sub):
    for r, _, fs in os.walk(S):
        for f in fs:
            if sub in f: return os.path.join(r, f)
    raise SystemExit('missing ' + sub)
rng = np.random.default_rng(7)
def t_(d): return np.arange(int(d * SR)) / SR
def env(n, a=.01, r=.12):
    e = np.ones(n); na, nr = max(1, min(n//2, int(a * SR))), max(1, min(n//2, int(r * SR))); e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr) ** 1.5; return e
def tone(f0, f1, d, harm=(1, .3, .1), vib=0, vibf=5.5):
    t = t_(d); f = np.linspace(f0, f1, len(t)) ** 1 if False else f0 * (f1 / f0) ** (t / d)
    f = f * (1 + vib * np.sin(2 * np.pi * vibf * t)); ph = 2 * np.pi * np.cumsum(f) / SR
    return sum(a * np.sin((i + 1) * ph) for i, a in enumerate(harm)) * env(len(t))
def bp(x, lo, hi): return signal.sosfilt(signal.butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f): return signal.sosfilt(signal.butter(2, f, 'low', fs=SR, output='sos'), x)
def hp(x, f): return signal.sosfilt(signal.butter(2, f, 'high', fs=SR, output='sos'), x)
def pad(x, n): return np.pad(x, (0, max(0, n - len(x))))[:n]
def mix(*xs):
    n = max(len(x) for x in xs); return sum(pad(x, n) for x in xs)
def at(x, d): return np.pad(x, (int(d * SR), 0))
def vowel(f0, f1, d, F=(700, 1200), vib=.01):
    src = tone(f0, f1, d, harm=(1, .8, .6, .5, .4, .3, .25, .2), vib=vib); return sum(bp(src, f * .85, f * 1.15) for f in F) * 4
def bloop(f0, f1, d=.12): return tone(f0, f1, d, harm=(1, .15)) 
def wav(path, start, dur, sr_to=SR):
    x, sr = sf.read(path, start=int(start * 44100), frames=int(dur * 44100), always_2d=True)
    x = x.mean(1); 
    if sr != SR: x = signal.resample_poly(x, SR, sr)
    return x
def sr_of(path): return sf.info(path).samplerate
def load(path, start, dur):
    sr = sr_of(path); x, _ = sf.read(path, start=int(start * sr), frames=int(dur * sr), always_2d=True); x = x.mean(1)
    return signal.resample_poly(x, SR, sr) if sr != SR else x
def lufs(x): return pyloudnorm.Meter(SR).integrated_loudness(np.pad(x, (0, max(0, int(.5 * SR) - len(x)))).astype(np.float32))
def norm(x, target):
    l = lufs(x); x = x * 10 ** ((target - l) / 20) if l > -70 else x
    pk = np.abs(x).max(); return x * (.89 / pk) if pk > .89 else x
def echo(x, d=.09, g=.25):
    y = np.pad(x, (0, int(d * SR) * 2)); y[int(d * SR):int(d * SR) + len(x)] += g * x; y[int(2 * d * SR):int(2 * d * SR) + len(x)] += g * g * x; return y
def save(name, x, target=-20):
    x = norm(x - x.mean(), target); x[:int(.004 * SR)] *= np.linspace(0, 1, int(.004 * SR)); x[-int(.02 * SR):] *= np.linspace(1, 0, int(.02 * SR))
    wavp = os.path.join(OUT, name + '.wav'); sf.write(wavp, x, SR)
    subprocess.run([FF, '-y', '-v', 'error', '-i', wavp, '-ac', '1', '-b:a', '56k', os.path.join(OUT, name + '.mp3')], check=True); os.remove(wavp)
def jit(v, s=.06): return v * (1 + rng.uniform(-s, s))
# ---- the eleven voices; k = take number 0..2 gives a different pitch and timing each time
def v_shell(k):   # a soft wooden clack and a tiny bell
    f = jit(1800 + 250 * k); c = hp(lp(rng.standard_normal(int(.06 * SR)), 3500), 700) * env(int(.06 * SR), .001, .05) * 3
    return mix(c, at(tone(f, f, .35, (1, .4, .2)) * .5, .02))
def v_star(k):    # a little rising sparkle of three notes
    b = jit(900 + 80 * k); return mix(*[at(tone(b * r, b * r * 1.02, .22, (1, .3)) * (1 - i * .15), i * .09) for i, r in enumerate((1, 1.25, 1.5, 2))])
def v_crab(k):    # snip snip
    return mix(*[at(hp(lp(rng.standard_normal(int(.05 * SR)), 5000), 1500) * env(int(.05 * SR), .001, .04) * 2.5 + pad(tone(jit(500 + 60 * k), 330, .06) * .6, int(.05 * SR)), i * (.11 + .02 * k)) for i in range(2 + (k == 2))])
def v_fish(k):    # bubbly bloop-bloop
    return mix(*[at(bloop(jit(500 + 120 * i), jit(1100 + 200 * i), .13), i * .15) for i in range(2 + (k > 0))])
def v_puff(k):    # inflating pwoop
    return mix(tone(jit(300), jit(900 + 100 * k), .22, (1, .4, .2)), at(tone(900 + 100 * k, 420, .18, (1, .3)), .22))
def v_turtle(k):  # slow friendly "mmoo"
    return vowel(jit(210), jit(170), .55, F=(400, 900), vib=.012) * 1.2
def v_seal(k):    # a soft "arf arf": a rough low vowel bark, twice
    def bark(f): x = vowel(f, f * .8, .16, F=(500, 1100), vib=.02) + .25 * lp(rng.standard_normal(int(.16 * SR)), 1800) * env(int(.16 * SR), .005, .1); return x
    return mix(bark(jit(250 + 20 * k)), at(bark(jit(220 + 20 * k)), .22))
def v_octo(k):    # wet gloop
    t = t_(.3); f = 140 + 120 * np.sin(2 * np.pi * (6 + 2 * k) * t) * np.linspace(1, .2, len(t)); ph = 2 * np.pi * np.cumsum(f) / SR
    return mix(lp(np.sin(ph) + .4 * np.sin(2 * ph), 900) * env(len(t), .02, .15), at(bloop(300, 800, .1) * .5, .06))
def v_dolphin(k): # chirpy whistle and clicks
    w = mix(tone(jit(1900), jit(3600 + 200 * k), .22, (1, .12)), at(tone(3600, 2200, .2, (1, .1)), .22))
    c = mix(*[at(hp(rng.standard_normal(int(.012 * SR)), 2500) * env(int(.012 * SR), .0005, .01) * 1.5, .5 + i * .035) for i in range(5)])
    return mix(w * .8, c * .5)
def v_shark(k):   # a low friendly "hmm-ha", not scary
    return vowel(jit(95), jit(80), .5, F=(300, 600), vib=.01) * 1.2
def v_whale(k):   # a slow rising-falling song with long tail
    x = mix(tone(jit(120), jit(260 + 20 * k), .7, (1, .35, .12), vib=.015, vibf=4), at(tone(260, 140, .9, (1, .3, .1), vib=.02, vibf=3.5), .6))
    return echo(x, .15, .35)
VOICES = [v_shell, v_star, v_crab, v_fish, v_puff, v_turtle, v_seal, v_octo, v_dolphin, v_shark, v_whale]
ev = {}
for n, fn in enumerate(VOICES, 1):
    files = []
    for k in range(3):
        nm = 'merge%d-%d' % (n, k + 1); save(nm, fn(k), -22 + (-3 if n >= 10 else 0)); files.append(nm + '.mp3')
    ev['merge%d' % n] = dict(files=files, gain=.5, pitch=.04, max=3, verb=.25)
# ---- water: a CC0 wave recording from the repo (volley/sfx/sea-1.mp3, transitking, CC0) plus a soft bloop
SEA = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'volley', 'sfx', 'sea-1.mp3')
def sea_wave():
    x, sr = sf.read(SEA); x = x.mean(1) if x.ndim > 1 else x
    return signal.resample_poly(x, SR, sr) if sr != SR else x
SEAX = sea_wave(); files = []
for k in range(3):
    o = int((1.2 + 2.1 * k) * SR); seg = lp(SEAX[o:o + SR], 4500) * env(SR, .06, .5) * 1.5
    save('splash-%d' % (k + 1), mix(seg, at(bloop(jit(400), jit(900), .1) * .22, .05), at(hp(lp(rng.standard_normal(int(.25 * SR)), 3000), 500) * env(int(.25 * SR), .005, .2) * .6, .02)), -24); files.append('splash-%d.mp3' % (k + 1))
ev['splash'] = dict(files=files, gain=.5, pitch=.05, max=3, verb=.3)
for k in range(3): save('swipe-%d' % (k + 1), lp(rng.standard_normal(int(.25 * SR)), 1800 + 500 * k) * np.sin(np.linspace(0, np.pi, int(.25 * SR))) ** 2 * 1.2, -30)
ev['swipe'] = dict(files=['swipe-%d.mp3' % i for i in (1, 2, 3)], gain=.35, pitch=.06, max=2)
for k in range(3):
    b = 523 * 2 ** (k / 12 * 2); save('friend-%d' % (k + 1), mix(*[at(tone(b * r, b * r, .5, (1, .3, .1)) * .6, i * .1) for i, r in enumerate((1, 1.25, 1.5, 2))]) , -20)
ev['friend'] = dict(files=['friend-%d.mp3' % i for i in (1, 2, 3)], gain=.5, pitch=.02, max=2, verb=.3)
for k in range(2): save('full-%d' % (k + 1), mix(tone(220 - 15 * k, 150, .35, (1, .5, .2)), at(tone(165 - 12 * k, 110, .45, (1, .5, .2)), .25)), -23)
ev['full'] = dict(files=['full-1.mp3', 'full-2.mp3'], gain=.45, pitch=.03, max=1)
for k in range(2): save('again-%d' % (k + 1), mix(tone(392 * (1 + .05 * k), 392 * (1 + .05 * k), .2, (1, .3)), at(tone(587 * (1 + .05 * k), 587 * (1 + .05 * k), .45, (1, .3, .1)), .12)), -22)
ev['again'] = dict(files=['again-1.mp3', 'again-2.mp3'], gain=.45, pitch=.02, max=1, verb=.3)
# ---- the beach: the CC0 wave recording played forward, backward and shifted, cross-faded into a 22 s loop, softened and quiet
x = lp(hp(SEAX, 80), 3500); xf = int(1.5 * SR)
def join(a_, b_): return np.concatenate([a_[:-xf], a_[-xf:] * np.linspace(1, 0, xf) + b_[:xf] * np.linspace(0, 1, xf), b_[xf:]])
seq = join(join(x, x[::-1]), np.roll(x, int(3 * SR)))
loop = seq[:-xf].copy(); loop[:xf] = loop[:xf] * np.linspace(0, 1, xf) + seq[-xf:] * np.linspace(1, 0, xf)
x = norm(loop, -34); sf.write(os.path.join(OUT, 'beach.wav'), x, SR)
subprocess.run([FF, '-y', '-v', 'error', '-i', os.path.join(OUT, 'beach.wav'), '-ac', '1', '-b:a', '56k', os.path.join(OUT, 'beach.mp3')], check=True); os.remove(os.path.join(OUT, 'beach.wav'))
ev['beach'] = dict(files=['beach.mp3'], gain=.5, pitch=0, loop=True, bus='amb')
json.dump(dict(events=ev, trimDb=0), open(os.path.join(OUT, 'sfx.json'), 'w'), indent=1)
open(os.path.join(OUT, 'CREDITS.md'), 'w').write('''# Tide Pals sound
- splash-*, beach: cut from `volley/sfx/sea-1.mp3` (waves, CC0, transitking on freesound; see volley/sfx/CREDITS.md), layered with synthesised tones and noise.
- Every animal voice, swipe, friend, full, again: synthesised by audio/tidepals/tools/build.py (nothing third-party). No real animal recordings: none are available under a licence we own.
''')
print('done', sorted(os.listdir(OUT))[:5], len(os.listdir(OUT)))
