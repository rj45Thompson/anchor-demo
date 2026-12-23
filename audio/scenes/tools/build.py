"""Scene sounds (Dont Move, Suds slow motion, Smashed TV): py -3 audio/scenes/tools/build.py <audio folder>
Referee whistle (start), crowd cheer (finish), small cheer, wave loop. All synthesised here except the wave loop, which is cut from
volley/sfx/sea-1.mp3 (CC0, transitking). Nothing third-party is raw in the repo."""
import os, sys, json, subprocess, numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
SR = 32000; ROOT = sys.argv[1]; OUT = ROOT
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

def at(x, d): return np.pad(x, (int(d * SR), 0))
def mix(*xs):
    n = max(len(x) for x in xs); return sum(np.pad(x, (0, n - len(x))) for x in xs)
def N(d): return rng.standard_normal(int(d * SR))
def T(d): return np.arange(int(d * SR)) / SR
def dec(x, k): return x * np.exp(-T(len(x) / SR) * k)
def sine(f0, f1, d):
    t = T(d); f = f0 * (f1 / f0) ** (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def saw(f0, f1, d):
    t = T(d); f = f0 * (f1 / f0) ** (t / d); return signal.sawtooth(2 * np.pi * np.cumsum(f) / SR)
def bell(f, d, k, r=(1, 2.76, 5.4, 8.9), a=(1, .5, .25, .12)):
    t = T(d); return sum(a_ * np.sin(2 * np.pi * f * r_ * t) * np.exp(-t * k * (1 + .6 * i)) for i, (r_, a_) in enumerate(zip(r, a)))
def echo(x, d=.11, g=.35, n=3):
    y = np.pad(x, (0, int(d * SR) * n)); 
    for i in range(1, n + 1): y[int(i * d * SR):int(i * d * SR) + len(x)] += g ** i * x
    return y
def sv(folder, name, x, t=-22, loop=False):
    d = os.path.join(ROOT, folder); os.makedirs(d, exist_ok=True)
    x = x - x.mean(); l = lufs(x); x = x * 10 ** ((t - l) / 20); pk = abs(x).max(); x = x * (.89 / pk) if pk > .89 else x
    if not loop: x[:int(.003 * SR)] *= np.linspace(0, 1, int(.003 * SR)); x[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR))
    w = os.path.join(d, name + '.wav'); sf.write(w, x, SR); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-ac', '1', '-b:a', '64k', os.path.join(d, name + '.mp3')], check=True); os.remove(w)
EV = {}
def put(folder, name, fn, takes, gain=.6, t=-22, loop=False, **kw):
    fs = []
    for k in range(takes): sv(folder, '%s-%d' % (name, k + 1), fn(k), t, loop); fs.append('%s-%d.mp3' % (name, k + 1))
    e = dict(files=fs, gain=gain, pitch=kw.pop('pitch', .03), max=kw.pop('max', 2)); 
    if loop: e['loop'] = True; e['bus'] = 'amb'
    e.update(kw); EV.setdefault(folder, {})[name] = e
J = lambda k, s=.06: 1 + (k - 1) * s
# ---------------- DON'T MOVE
D = 'dontmove'
put(D, 'door_slam', lambda k: echo(mix(dec(sine(70 * J(k), 32, .5), 9) * 1.2, dec(lp(N(.4), 900), 14) * .8, dec(bp(N(.1), 1400, 3200), 55) * .6), .13, .3, 3), 3, gain=.7)
put(D, 'grip_stone', lambda k: mix(dec(sine(120, 70, .12), 40) * .8, at(bp(N(.7), 1800 * J(k), 5200) * (np.abs(np.sin(2 * np.pi * (5 + k) * T(.7))) ** 2) * np.exp(-T(.7) * 3), .03)), 2, gain=.5)
put(D, 'dust_creak', lambda k: mix(bp(saw(190 * J(k, .1), 235 * J(k, .1), 1.3) * (1 + .5 * np.sin(2 * np.pi * 9 * T(1.3))), 380, 1500) * np.sin(np.pi * T(1.3) / 1.3) ** 2 * 1.4, at(hp(N(1.4), 5000) * np.exp(-T(1.4) * 2.2) * .25 * (rng.random(int(1.4 * SR)) > .96), .1)), 2, gain=.5, t=-26)
put(D, 'land_thud', lambda k: mix(dec(sine(95 * J(k, .1), 38, .5), 11) * 1.2, dec(lp(N(.3), 350), 22) * .8), 3, gain=.7)
put(D, 'breath_behind', lambda k: lp(bp(N(1.8), 450, 2400), 1800 * J(k)) * (np.sin(np.pi * T(1.8) / 1.8) ** 2 * (1 + .35 * np.sin(2 * np.pi * 3.2 * T(1.8)))), 2, gain=.45, t=-30)
put(D, 'lights_cut', lambda k: mix(dec(sine(100, 50, .5), 5) * .5 * np.exp(-T(.5) * 3), dec(bp(N(.5), 2800, 4800), 16) * .5, at(dec(sine(60, 38, .3), 16) * 1.1, .42)), 1, gain=.7)
put(D, 'clang', lambda k: mix(bell(520 * J(k, .15), 1.6, 3.3) * 1.2, dec(hp(N(.12), 1500), 35)), 3, gain=.7, verb=.2)
put(D, 'spark', lambda k: hp(N(.35), 4000) * (rng.random(int(.35 * SR)) > .93) * np.exp(-T(.35) * 9) * 3 + dec(hp(N(.35), 6000), 25) * .3, 3, gain=.5)
put(D, 'neck_cut', lambda k: mix(dec(bp(N(.15), 1200, 5500), 28) * 1.1 * np.linspace(0, 1, int(.15 * SR)) ** .3, at(dec(sine(130, 60, .3), 18) + dec(lp(N(.3), 500), 20) * .6, .1), at(dec(bp(N(.2), 700, 1800), 12) * .3 * (rng.random(int(.2 * SR)) > .8), .2)), 2, gain=.6)
put(D, 'blind_listen', lambda k: (lambda n, ramp: mix(lp(N(3.6), 2500) * np.clip(1 - ramp * 2.2, 0, 1) * .9, lp(N(3.6), 700) * np.clip(1 - abs(ramp - .45) * 3, 0, 1) * .6, lp(N(3.6), 180) * np.clip(ramp * 1.6 - .2, 0, 1) * .5, sine(48, 44, 3.6) * (.2 + .4 * ramp) * .6))(int(3.6 * SR), np.linspace(0, 1, int(3.6 * SR))), 1, gain=.5, t=-28)
put(D, 'blind_swing', lambda k: mix(bp(N(.7), 250, 900 + 700 * k) * np.sin(np.pi * T(.7) / .7) ** 1.5 * 1.6, at(dec(sine(90, 45, .4), 12) * .9, .32)), 3, gain=.7)
# ---------------- SUDS slow motion
S = 'sudsslow'
put(S, 'slowmo_in', lambda k: mix(dec(saw(620, 55, .8), 3.2) * .6 * np.linspace(1, .2, int(.8 * SR)), lp(N(.8), 3000) * np.linspace(.8, 0, int(.8 * SR)) ** 2, at(dec(sine(60, 38, .5), 7) * 1.2, .05)), 2, gain=.7)
beat = lambda k: mix(dec(sine(75, 45, .22), 17) * 1.2, at(dec(sine(62, 40, .2), 20) * .9, .2))
put(S, 'heartbeat', lambda k: mix(beat(0), at(beat(0), .86), np.zeros(int(1.72 * SR))), 1, gain=.6, t=-24, loop=True)
put(S, 'stretch_hit', lambda k: mix(dec(sine(70 * J(k, .1), 28, 1.1), 3.5) * 1.1, dec(lp(N(1.0), 700), 4.5) * .8, dec(bell(180 * J(k, .1), 1.0, 5), 1) * .3), 3, gain=.7)
put(S, 'water_sheet', lambda k: bp(N(2.2), 500 + 400 * k, 5200) * (np.sin(np.pi * T(2.2) / 2.2) ** 1.2) * (1 + .4 * np.sin(2 * np.pi * (2.2 + k) * T(2.2))) + lp(N(2.2), 600) * .4 * np.sin(np.pi * T(2.2) / 2.2), 2, gain=.6)
put(S, 'snap_back', lambda k: mix(bp(N(.35), 300, 6000) * np.linspace(0, 1, int(.35 * SR)) ** 3 * .9, at(mix(dec(hp(N(.15), 2000), 40) * 1.3, dec(sine(110, 50, .3), 14)), .34)), 2, gain=.7)
# ---------------- SMASHED TV
M = 'smashed'
def lamp(k):
    t = []
    for i in range(4): f = 1250 if i % 2 == 0 else 1650; t.append(at(mix(dec(np.sin(2 * np.pi * f * J(k, .03) * T(.14)) + .3 * np.sin(4 * np.pi * f * T(.14)), 12) * .8, dec(hp(N(.03), 2500), 90) * .5), i * .22))
    return mix(*t)
put(M, 'door_lamp', lamp, 2, gain=.6)
put(M, 'charge_warn', lambda k: mix(saw(60 * J(k), 130, 1.5) * (.6 + .4 * np.sign(np.sin(2 * np.pi * np.cumsum(np.linspace(18, 44, int(1.5 * SR))) / SR))) * np.linspace(.3, 1, int(1.5 * SR)), bp(N(1.5), 200, 900) * np.linspace(.1, .7, int(1.5 * SR))), 2, gain=.65)
put(M, 'wall_crash', lambda k: mix(dec(lp(N(1.2), 1500), 4.5) * 1.2, dec(sine(52, 28, .8), 6) * 1.3, *[at(dec(hp(N(.06), 2000 + 500 * j), 45) * rng.uniform(.2, .6), rng.uniform(.1, 1.1)) for j in range(14)]), 3, gain=.75, verb=.15)
put(M, 'dizzy', lambda k: mix(sine(900, 380, 1.5) * (1 + .5 * np.sin(2 * np.pi * 7 * T(1.5))) * np.exp(-T(1.5) * 1.3) * .8, *[at(dec(np.sin(2 * np.pi * (1800 + 300 * j) * T(.25)), 14) * .35, .1 + .3 * j) for j in range(4)]), 2, gain=.55)
for f, e in EV.items(): json.dump(dict(events=e, trimDb=0), open(os.path.join(ROOT, f, 'sfx.json'), 'w'), indent=1); open(os.path.join(ROOT, f, 'CREDITS.md'), 'w').write('# %s sounds\nSynthesised by audio/scenes/tools/build.py. Nothing third-party.\n' % f)
