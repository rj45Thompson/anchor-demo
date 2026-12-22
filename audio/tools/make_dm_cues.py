# Don't Move's two rule cues, made here (no samples), so "hold still" and "now" cannot be mistaken for each other:
#   FREEZE: low, dark, falling, ~1.1 s (a held breath and a heavy pulse).   GO: bright, clean, rising bell, ~0.55 s.
#   py -3 audio/tools/make_dm_cues.py   -> severance/sfx/freeze_cue-1.mp3, go_cue-1.mp3 and their entries in sfx.json
import numpy as np, soundfile as sf, os, json
from scipy import signal
SR = 44100; D = os.path.join(os.path.dirname(__file__), '..', '..', 'severance', 'sfx'); rng = np.random.default_rng(4)
def lp(x, c): return signal.sosfilt(signal.butter(2, c, 'low', fs=SR, output='sos'), x)
def bp(x, a, b): return signal.sosfilt(signal.butter(2, [a, b], 'band', fs=SR, output='sos'), x)
def save(name, x, peak):
    x = x / np.abs(x).max() * peak; fo = int(0.03 * SR); x[-fo:] *= np.linspace(1, 0, fo)
    sf.write(os.path.join(D, name), x.astype('float32'), SR, format='MP3', subtype='MPEG_LAYER_III')
# FREEZE
n = int(1.1 * SR); t = np.arange(n) / SR
f = 200 * np.exp(-t * 1.1) + 62; tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.05) * np.exp(-t * 1.6)
pulse = np.sin(2 * np.pi * 52 * t) * np.exp(-t * 7) * 1.3
breath = lp(bp(rng.standard_normal(n), 300, 1500), 1500) * np.minimum(1, t / 0.15) * np.exp(-t * 2.4) * 0.5
save('freeze_cue-1.mp3', lp(tone * 0.8 + pulse + breath, 1800), 0.9)
# GO
n = int(0.6 * SR); t = np.arange(n) / SR; y = np.zeros(n)
for at, f0 in ((0.0, 880.0), (0.13, 1318.5)):
    i = int(at * SR); m = n - i; tt = np.arange(m) / SR
    y[i:] += sum(a * np.sin(2 * np.pi * f0 * r * tt) * np.exp(-tt * d) for r, a, d in ((1, 1, 7), (2.01, 0.5, 11), (3.02, 0.25, 15), (0.5, 0.35, 6)))
save('go_cue-1.mp3', y * np.minimum(1, t / 0.003), 0.9)
p = os.path.join(D, 'sfx.json'); man = json.load(open(p))
man['events']['freeze_cue'] = dict(files=['freeze_cue-1.mp3'], gain=1.0, pitch=0, vol=0, max=1)
man['events']['go_cue'] = dict(files=['go_cue-1.mp3'], gain=1.0, pitch=0, vol=0, max=1)
json.dump(man, open(p, 'w', newline='\n'), indent=1); print('cues ok')
