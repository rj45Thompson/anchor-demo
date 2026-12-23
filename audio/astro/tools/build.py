"""Astro Miner sounds: py -3 audio/astro/tools/build.py <out folder>. All synthesised: gem into the hold (3 pitches x3 takes, rising
with the value of the gem), home bell (docking: 2 takes), cargo full (low double thud)."""
import os, sys, json, subprocess, numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
SR = 32000; OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); FF = __import__('imageio_ffmpeg').get_ffmpeg_exe(); rng = np.random.default_rng(5)
def bp(x, lo, hi): return signal.sosfilt(signal.butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def hp(x, f): return signal.sosfilt(signal.butter(2, f, 'high', fs=SR, output='sos'), x)
def lufs(x): return pyloudnorm.Meter(SR).integrated_loudness(np.pad(x, (0, max(0, int(.5 * SR) - len(x)))).astype(np.float32))
def save(name, x, t=-22, fade=True):
    x = x - x.mean(); l = lufs(x); x = x * 10 ** ((t - l) / 20); pk = abs(x).max(); x = x * (.89 / pk) if pk > .89 else x
    if fade: x[:int(.003 * SR)] *= np.linspace(0, 1, int(.003 * SR)); x[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR))
    w = os.path.join(OUT, name + '.wav'); sf.write(w, x, SR); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-ac', '1', '-b:a', '64k', os.path.join(OUT, name + '.mp3')], check=True); os.remove(w)
def bell(f, d, dec, ratios=(1, 2.76, 5.4, 8.9), amps=(1, .5, .25, .12)):   # struck metal: inharmonic partials with their own decay
    t = np.arange(int(d * SR)) / SR; return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * dec * (1 + .6 * i)) for i, (r, a) in enumerate(zip(ratios, amps)))
def at(x, d): return np.pad(x, (int(d * SR), 0))
def mix(*xs):
    n = max(len(x) for x in xs); return sum(np.pad(x, (0, n - len(x))) for x in xs)
ev = {}
for tier, f in enumerate((880, 1175, 1568)):          # small, medium, big gem: higher and with more sparkle
    names = []
    for k in range(3):
        g = f * (1 + .03 * k); tick = hp(rng.standard_normal(int(.02 * SR)), 3000) * np.linspace(1, 0, int(.02 * SR)) ** 2 * .6
        x = mix(tick, bell(g, .5, 9, (1, 2.01, 3.02), (1, .35, .2)), at(bell(g * 1.5, .5, 11, (1, 2.01), (.6, .2)), .06 + .02 * tier))
        save('gem%d-%d' % (tier + 1, k + 1), x); names.append('gem%d-%d.mp3' % (tier + 1, k + 1))
    ev['gem%d' % (tier + 1)] = dict(files=names, gain=.5, pitch=.03, max=3, verb=.15)
for k in range(2):                                    # home bell: two soft strokes of a ship's bell and a low hull thump
    f = 660 * (1 + .04 * k); thump = np.sin(2 * np.pi * 70 * np.arange(int(.2 * SR)) / SR) * np.exp(-np.arange(int(.2 * SR)) / SR * 22) * .6
    save('home-%d' % (k + 1), mix(thump, bell(f, 1.6, 3.2), at(bell(f * 1.25, 1.4, 3.6) * .8, .32)), -21)
ev['home'] = dict(files=['home-1.mp3', 'home-2.mp3'], gain=.55, pitch=.02, max=1, verb=.25)
for k in range(2):
    t = np.arange(int(.18 * SR)) / SR; th = np.sin(2 * np.pi * (95 - 20 * k) * t) * np.exp(-t * 20); save('full-%d' % (k + 1), mix(th, at(th * .8, .16)), -22)
ev['full'] = dict(files=['full-1.mp3', 'full-2.mp3'], gain=.5, pitch=.02, max=1)
t = np.arange(int(1.6 * SR)) / SR; hum = (np.sin(2 * np.pi * 180 * t) + .5 * np.sin(2 * np.pi * 360 * t) + .25 * bp(rng.standard_normal(len(t)), 600, 2500)) * (1 + .15 * np.sin(2 * np.pi * 7.5 * t))
save('hum', hum, -30, False); ev['hum'] = dict(files=['hum.mp3'], gain=.4, pitch=0, loop=True, bus='amb')
for k in range(3):
    sp = mix(*[at(hp(rng.standard_normal(int(.03 * SR)), 2500 + 600 * k) * np.exp(-np.arange(int(.03 * SR)) / SR * 90), rng.uniform(0, .18)) for _ in range(5)])
    save('splinter-%d' % (k + 1), mix(sp, bell(1900 + 200 * k, .2, 25, (1, 1.8), (.4, .2))), -24)
ev['splinter'] = dict(files=['splinter-%d.mp3' % i for i in (1, 2, 3)], gain=.5, pitch=.05, max=3)
json.dump(dict(events=ev, trimDb=0), open(os.path.join(OUT, 'sfx.json'), 'w'), indent=1)
open(os.path.join(OUT, 'CREDITS.md'), 'w').write('# Astro Miner sounds\nSynthesised by audio/astro/tools/build.py. Nothing third-party.\n')
