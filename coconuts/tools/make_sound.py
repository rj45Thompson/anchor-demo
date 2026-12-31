"""Coconuts, the sounds of the stages: python coconuts/tools/make_sound.py
Melon, ice, gold, whale and slow clock are written and rendered here (original, nothing recorded) and added to sfx/sfx.json. The older ones come from sfx_recipe.py: if that is run again, run this one after it."""
import os, json, subprocess, numpy as np, soundfile as sf
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'sfx'); SR = 32000; FF = __import__('imageio_ffmpeg').get_ffmpeg_exe(); rng = np.random.default_rng(77); ev = {}
def filt(x, f, kind): return signal.sosfilt(signal.butter(2, f, kind, fs=SR, output='sos'), x)
def noise(n): return rng.standard_normal(n)
def T(sec): return np.arange(int(sec * SR)) / SR
def sweep(f): return 2 * np.pi * np.cumsum(f) / SR
def air(x, wet=.1, sec=.5): n = int(sec * SR); ir = noise(n) * np.exp(-np.arange(n) / SR * 11); ir[:int(.03 * SR)] = 0; ir = filt(ir, 2600, 'low'); ir /= np.sqrt((ir ** 2).sum()); return np.concatenate([x, np.zeros(n)]) + wet * np.pad(signal.fftconvolve(x, ir), (0, 1))[:len(x) + n]
def on(x, *more):
    o = np.zeros(max([len(x)] + [int(s * SR) + len(y) for s, y in more])); o[:len(x)] += x
    for s, y in more: k = int(s * SR); o[k:k + len(y)] += y
    return o
def takes(name, n, make, rms, **o):
    for i in range(n):
        x = make(i); x = x - x.mean(); x = x * 10 ** (rms / 20) / np.sqrt((x ** 2).mean()); x = np.tanh(x * 1.1) / 1.1; x = x * min(1, .89 / np.abs(x).max()); b = min(len(x) // 3, int(.05 * SR)); x[:60] *= np.linspace(0, 1, 60); x[-b:] *= np.linspace(1, 0, b)
        w = os.path.join(OUT, f'{name}-{i + 1}.wav'); sf.write(w, x, SR); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-ac', '1', '-b:a', '72k', w[:-3] + 'mp3'], check=True); os.remove(w)
    ev[name] = dict(files=[f'{name}-{i + 1}.mp3' for i in range(n)], **o)
def squish(sec, lo, hi, v=1.0):   # wet flesh: many short bubbles that slide up in pitch
    x = np.zeros(int(sec * SR) + SR // 10)
    for _ in range(int(90 * sec)): s = int(rng.uniform(0, sec) ** 1.3 * SR * sec ** -.3 * .9); n = int(rng.uniform(.008, .03) * SR); f = rng.uniform(lo, hi); y = np.sin(sweep(f * np.linspace(1, 1.7, n))) * np.hanning(n) * rng.uniform(.2, 1); s = min(s, len(x) - n - 1); x[s:s + n] += y
    return x * np.exp(-np.arange(len(x)) / SR * 4 / sec) * v
def thud(f, d=20): t = T(.3); return np.sin(sweep(f * (.6 + .9 * np.exp(-t * 34)))) * np.exp(-t * d) * 1.5
def bell(f, sec=.8, d=6): t = T(sec); return sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d * q) for k, a, q in [(1, 1, 1), (2.76, .45, 1.7), (5.4, .25, 2.6), (8.9, .12, 4)]) * (1 - np.exp(-t * 1500))
def crackle(sec, n, lo=3000, hi=9000): x = np.zeros(int(sec * SR) + 600); [x.__setitem__(slice(s, s + 260), x[s:s + 260] + filt(noise(260), [lo, hi], 'band') * np.exp(-np.arange(260) / 40) * rng.uniform(.3, 1)) for s in (rng.uniform(0, sec, n) ** 1.0 * SR).astype(int)]; return x
takes('melon', 4, lambda i: air(on(thud(150 + 14 * i, 26), (0, crackle(.05, 9, 900, 4000) * 1.1), (.015, squish(.3, 260 + 30 * i, 1300) * 1.1))), -19, gain=.5, pitch=.05, max=3)
takes('smash', 4, lambda i: air(on(thud(92 + 9 * i, 15) * 1.2, (.0, filt(noise(int(.1 * SR)), [500, 3000], 'band') * np.exp(-T(.1) * 45)), (.02, squish(.22, 200, 900) * .9))), -18, gain=.5, pitch=.06, max=3)
takes('burst', 2, lambda i: air(on(thud(60, 8) * 1.8, (0, filt(noise(int(.6 * SR)), [300, 5200], 'band') * np.exp(-T(.6) * 9) * 1.2), (.03, squish(.8, 180, 1500) * 1.5), (.12, squish(.9, 300, 1900))), .2), -16, gain=.62, pitch=.03, max=1)
takes('ice', 4, lambda i: air(on(crackle(.12, 22) * 1.3, (0, bell([1568, 1760, 2093, 1319][i], .9, 5) * .8), (.05, bell([2349, 2637, 3136, 1976][i], .9, 6) * .5), (.11, bell([3136, 3520, 4186, 2637][i], .8, 7) * .3)), .3, .9), -21, gain=.42, pitch=0, max=2)
takes('gold', 3, lambda i: air(on(bell(1047, .6, 7), (.06, bell(1319, .6, 7)), (.12, bell([1568, 1760, 2093][i], .9, 5))), .25, .8), -21, gain=.42, pitch=0, max=2)
def song(i): t = T(1.7); f = np.interp(t, [0, .35, .8, 1.3, 1.7], [[190, 330, 280, 420, 300], [160, 240, 360, 300, 210]][i]) * (1 + .012 * np.sin(2 * np.pi * 5 * t)); p = sweep(f); return (np.sin(p) + .45 * np.sin(2 * p) + .18 * np.sin(3 * p)) * np.sin(np.pi * np.clip(t / 1.7, 0, 1)) ** .7 * .6
def blow(sec): t = T(sec); return filt(noise(len(t)), [700, 5200], 'band') * (1 - np.exp(-t * 30)) * np.exp(-t * 2.2) + filt(noise(len(t)), [120, 500], 'band') * np.exp(-t * 4) * .9
takes('whale', 2, lambda i: air(on(song(i), (.75, blow(1.6) * 1.2)), .35, 1.2), -19, gain=.55, pitch=.02, max=1)
B = '../../beachkeeper/sfx/'; ev['star'] = dict(files=[B + f'star-{i}.mp3' for i in (1, 2, 3)], gain=.46, pitch=0, max=3); ev['thunder'] = dict(files=[B + 'thunder-1.mp3', B + 'thunder-2.mp3'], gain=.5, pitch=.06, max=1); ev['storm'] = dict(files=[B + 'storm-1.mp3'], gain=.42, pitch=0, loop=True, bus='amb')
p = os.path.join(OUT, 'sfx.json'); J = json.load(open(p)); J['events'].update(ev); json.dump(J, open(p, 'w', newline='\n'), indent=1)
c = os.path.join(OUT, 'CREDITS.md'); s = open(c, encoding='utf8').read().split('\n## Made here')[0].rstrip(); open(c, 'w', encoding='utf8', newline='\n').write(s + '\n\n## Made here\n\n`melon`, `smash`, `burst`, `ice`, `gold`, `whale`: original, written and rendered by `coconuts/tools/make_sound.py`, no recordings and no samples. `star`, `thunder`, `storm`: Beach Keeper\'s own, played from `beachkeeper/sfx/`.\n')
print(len(ev), 'events')
