"""Beach Keeper sound pack: python beachkeeper/tools/make_sound.py
Gloves, saves, misses, throws and weather are written and rendered here (original, nothing recorded). Music, sea, crowd and button clicks are used from Saltwater Slam's pack where they lie."""
import os, json, subprocess, numpy as np, soundfile as sf
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'sfx'); os.makedirs(OUT, exist_ok=True)
SR = 32000; FF = __import__('imageio_ffmpeg').get_ffmpeg_exe(); rng = np.random.default_rng(1231); ev = {}
def filt(x, f, kind): return signal.sosfilt(signal.butter(2, f, kind, fs=SR, output='sos'), x)
def noise(n): return rng.standard_normal(n)
def T(sec): return np.arange(int(sec * SR)) / SR
def sweep(f): return 2 * np.pi * np.cumsum(f) / SR
def air(x, wet=.1, sec=.5):      # the open beach: a short, dark answer from the stands
    n = int(sec * SR); ir = noise(n) * np.exp(-np.arange(n) / SR * 11); ir[:int(.03 * SR)] = 0; ir = filt(ir, 2600, 'low'); ir /= np.sqrt((ir ** 2).sum()); return np.concatenate([x, np.zeros(n)]) + wet * np.pad(signal.fftconvolve(x, ir), (0, 1))[:len(x) + n]
def save(name, x, rms=-20, loop=False, br='72k'):
    x = x - x.mean(); x = x * 10 ** (rms / 20) / np.sqrt((x ** 2).mean()); x = np.tanh(x * 1.1) / 1.1; x = x * min(1, .89 / np.abs(x).max())
    if not loop: a = int(.002 * SR); b = min(len(x) // 3, int(.05 * SR)); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b)
    w = os.path.join(OUT, name + '.wav'); sf.write(w, x, SR); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-ac', '1', '-b:a', br, os.path.join(OUT, name + '.mp3')], check=True); os.remove(w)
def takes(name, n, make, rms, **o):
    fs = []
    for i in range(n): save(f'{name}-{i + 1}', make(i), rms); fs.append(f'{name}-{i + 1}.mp3')
    ev[name] = dict(files=fs, **o)
def old(name, files, **o): ev[name] = dict(files=['../../volley/sfx/' + f + '.mp3' for f in files], **o)

# GLOVE: the palm closes round a leather ball: a dry slap, a soft body under it, the leather giving way after
def glove(i, deep=1.0):
    t = T(.2); f = (205 + 16 * i) * deep; slap = filt(noise(len(t)), [900 + 130 * i, 5200], 'band') * np.exp(-t * 95) * 1.5; body = np.sin(sweep(f * (.62 + .6 * np.exp(-t * 34)))) * np.exp(-t * 24) * 1.5
    give = filt(noise(len(t)), [350, 1300], 'band') * np.exp(-((t - .045 - .006 * i) / .02) ** 2) * .55; ring = np.sin(sweep(f * 2.72 + 0 * t)) * np.exp(-t * 40) * .35; return air(slap + body + give + ring)
takes('glove', 4, glove, -19, gain=.42, pitch=.05, max=3)
# BIG GLOVE: both palms and a heavy ball
def big(i):
    t = T(.34); f = 96 + 7 * i; a = np.sin(sweep(f * (.6 + 1.1 * np.exp(-t * 26)))) * np.exp(-t * 13) * 1.7; b = glove(i, .62)[:len(t)]; d = np.roll(glove((i + 1) % 4, .7)[:len(t)], int(.014 * SR)); return air(a + np.pad(b, (0, len(t) - len(b))) * .8 + np.pad(d, (0, len(t) - len(d))) * .6, .14)
takes('bigglove', 4, big, -18, gain=.55, pitch=.04, max=2)
# SAVE: two warm wooden notes that answer the glove; each take another pair, all in the music's key
def bar(m, sec=.42, d=11): t = T(sec); f = 440 * 2 ** ((m - 69) / 12); return (np.sin(2 * np.pi * f * t) * np.exp(-t * d) + .42 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * d * 2.6) + .16 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * d * 6)) * (1 - np.exp(-t * 900))
def two(a, b, gap=.07): x = np.zeros(int(.6 * SR)); p = bar(a); q = bar(b); x[:len(p)] += p; k = int(gap * SR); x[k:k + len(q)] += q[:len(x) - k] * 1.05; return x
takes('save', 4, lambda i: air(two(*[(67, 72), (69, 74), (72, 76), (67, 76)][i]), .16), -22, gain=.34, pitch=0, max=2)
takes('perfect', 4, lambda i: air(sum(np.pad(bar(m, .5, 8), (int(k * .06 * SR), int((3 - k) * .06 * SR))) for k, m in enumerate([(72, 76, 79, 84), (74, 77, 81, 86), (72, 79, 84, 88), (76, 79, 84, 91)][i])), .22), -21, gain=.36, pitch=0, max=1)
# MISS: a ball that hits sand: a dull thud, the sand it throws up, grains that come down
def miss(i):
    t = T(.52); f = 88 + 9 * i; th = np.sin(sweep(f * (.55 + .7 * np.exp(-t * 30)))) * np.exp(-t * 17) * 1.8; up = filt(noise(len(t)), [700 + 90 * i, 4300], 'band') * np.exp(-t * 15) * (1 - np.exp(-t * 160)) * .9; x = th + up
    for _ in range(26): s = int(rng.uniform(.09, .45) * SR); n = int(.012 * SR); g = filt(noise(n), [1800, 7000], 'band') * np.exp(-np.arange(n) / SR * 420) * rng.uniform(.05, .3); x[s:s + n] += g[:len(x) - s]
    return air(x, .08)
takes('miss', 4, miss, -20, gain=.3, pitch=.05, max=2)
# the throws: Ray's crack and whoosh, Lola's falling whistle, Bo's cannon, Sue's bend, Pip's boing, the Captain's double
def hit(f=150, k=30, hi=1.0): t = T(.22); return np.sin(sweep(f * (.6 + .9 * np.exp(-t * k)))) * np.exp(-t * 22) * 1.4 + filt(noise(len(t)), [1200, 6500], 'band') * np.exp(-t * 80) * 1.3 * hi
def on(x, *more):
    n = max([len(x)] + [int(s * SR) + len(y) for s, y in more]); o = np.zeros(n); o[:len(x)] += x
    for s, y in more: k = int(s * SR); o[k:k + len(y)] += y
    return o
def whoosh(sec, a, b, v=.6): t = T(sec); c = np.linspace(a, b, len(t)); n = noise(len(t)); lo = filt(n, [a * .7, a * 1.6], 'band'); hi = filt(n, [b * .7, b * 1.6], 'band'); u = np.linspace(0, 1, len(t)); return (lo * (1 - u) + hi * u) * np.hanning(len(t)) * v
def tone(sec, f0, f1, v=.3, vib=0): t = T(sec); f = np.geomspace(f0, f1, len(t)) * (1 + .02 * vib * np.sin(2 * np.pi * 11 * t)); return (np.sin(sweep(f)) + .22 * np.sin(2 * sweep(f))) * np.hanning(len(t)) ** .6 * v
takes('throw_plain', 3, lambda i: air(hit(150 + 12 * i)), -20, gain=.42, pitch=.05, max=2)
takes('throw_smash', 3, lambda i: air(on(hit(185 + 14 * i, 44, 1.6), (.02, whoosh(.42, 2600, 700, .9)))), -19, gain=.46, pitch=.04, max=2)
takes('throw_lob', 3, lambda i: air(on(hit(130, 24, .5) * .7, (.05, tone(1.0, 620 + 40 * i, 1180 + 60 * i, .28)), (.98, tone(.85, 1180 + 60 * i, 520, .24)))), -23, gain=.36, pitch=.02, max=2)
takes('throw_heavy', 3, lambda i: air(on(hit(74 + 5 * i, 16, .8), (.0, np.sin(sweep(52 * np.ones(int(.5 * SR)))) * np.exp(-T(.5) * 7) * 1.1), (.05, whoosh(.55, 420, 240, .8))), .2), -18, gain=.55, pitch=.03, max=2)
takes('throw_curve', 3, lambda i: air(on(hit(150, 30, .8), (.04, whoosh(.3, 900, 2600, .8)), (.3, whoosh(.34, 2600, 900, .8)), (.04, tone(.6, 480, 760 + 50 * i, .14, 1.5)))), -21, gain=.42, pitch=.04, max=2)
def boing(i): t = T(.42); f = (210 + 25 * i) * (1 + .5 * np.sin(2 * np.pi * (15 - 14 * t) * t) * np.exp(-t * 5)); return (np.sin(sweep(f)) + .4 * np.sin(3 * sweep(f)) * np.exp(-t * 12)) * np.exp(-t * 7)
takes('throw_fake', 3, lambda i: air(on(boing(i) * .7, (.03, hit(170, 36, .8)))), -21, gain=.42, pitch=.03, max=2)
takes('throw_pair', 3, lambda i: air(on(hit(140 + 9 * i), (.11, hit(165 + 9 * i)))), -19, gain=.46, pitch=.04, max=2)
# tempers: Ray stamps and steams; a heart goes, a heart comes; a star
takes('angry', 2, lambda i: air(on(whoosh(.5, 3200, 5200, .7), (.0, hit(95, 20, .3)), (.17, hit(90, 20, .3)))), -23, gain=.36, pitch=.03, max=1)
takes('heart_lost', 2, lambda i: air(on(bar(60 - i, .4, 9), (.12, bar(56 - i, .5, 7)))), -20, gain=.42, pitch=0, max=1)
takes('heart_won', 2, lambda i: air(on(bar(67, .4, 9), (.09, bar(72, .4, 9)), (.18, bar(76 + 3 * i, .55, 6)))), -20, gain=.42, pitch=0, max=1)
takes('star', 3, lambda i: air(on(bar([72, 76, 79][i], .6, 5), (.05, bar([84, 88, 91][i], .7, 5) * .6)), .3, .9), -20, gain=.46, pitch=0, max=3)
takes('whistle', 2, lambda i: air((lambda t: (np.sin(sweep(2350 + 90 * np.sign(np.sin(2 * np.pi * 34 * t)))) * .7 + filt(noise(len(t)), [1900, 3200], 'band') * .25) * np.minimum(1, t * 60) * np.minimum(1, (t[-1] - t) * 30))(T([.22, .5][i])), .2), -22, gain=.3, pitch=0, max=1)
def thunder(i): t = T(2.6); x = filt(noise(len(t)), [35, 240 - 60 * i], 'band') * np.exp(-t * 1.5) * (1 + .8 * np.sin(2 * np.pi * (3.1 + i) * t) ** 2) * (1 - np.exp(-t * (40 - 25 * i))); return x + .3 * filt(noise(len(t)), [400, 2200], 'band') * np.exp(-t * 11) * (1 - i)
takes('thunder', 2, thunder, -18, gain=.5, pitch=.06, max=1)
def loopfade(x, sec=.6): k = int(sec * SR); a = x[:k] * np.sqrt(np.linspace(0, 1, k)) + x[-k:] * np.sqrt(np.linspace(1, 0, k)); return np.concatenate([a, x[k:-k]])
t = T(9.2); gust = .6 + .4 * np.sin(2 * np.pi * t / 4.3) * np.sin(2 * np.pi * t / 2.9 + 1); rain = filt(noise(len(t)), [1500, 7000], 'band') * .5 + filt(noise(len(t)), [180, 620], 'band') * gust * 1.1
save('storm-1', loopfade(rain), -25, True, '64k'); ev['storm'] = dict(files=['storm-1.mp3'], gain=.42, pitch=0, loop=True, bus='amb')
# used from Saltwater Slam where they lie
old('music.match', ['music-match-1'], gain=.28, loop=True, bus='music'); old('sea', ['sea-1'], gain=.14, loop=True, bus='amb')
old('roar', ['roar-1', 'roar-2'], gain=.45, max=2); old('ohh', ['ohh-1', 'ohh-2'], gain=.5, max=1); old('ui', ['ui-1', 'ui-2', 'ui-3'], gain=.35); old('jump', [f'jump-{i}' for i in range(1, 7)], gain=.3); old('dive', ['dive-1', 'dive-2', 'dive-3'], gain=.5); old('crush', ['crush-1', 'crush-2'], gain=.5)
old('stinger_win', ['stinger_win-1', 'stinger_win-2'], gain=.5, pitch=0, max=1); old('stinger_lose', ['stinger_lose-1', 'stinger_lose-2'], gain=.45, pitch=0, max=1); old('stinger_riser', ['stinger_riser-1', 'stinger_riser-2'], gain=.35, pitch=0, max=1); old('toss', ['toss-1', 'toss-2', 'toss-3'], gain=.42)
json.dump(dict(events=ev, trimDb=6), open(os.path.join(OUT, 'sfx.json'), 'w', newline='\n'), indent=1)
open(os.path.join(OUT, 'CREDITS.md'), 'w', newline='\n').write('# Beach Keeper sounds\n\nEvery file in this folder is original: written and rendered by `beachkeeper/tools/make_sound.py`, no recordings and no samples. Free to use with this site.\n\nMusic, sea, crowd, splash and button clicks are played from `volley/sfx/` (credits there).\n')
print(len(ev), 'events')
