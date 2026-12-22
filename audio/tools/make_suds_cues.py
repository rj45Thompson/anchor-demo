# Original warning cues for Suds & Thunder, made here (no samples): a low-health heartbeat pulse and boss wind-up growls.
#   py -3 audio/tools/make_suds_cues.py   -> void-titan/sfx/lowhp_1.mp3, windup_1.mp3, windup_2.mp3
import numpy as np, soundfile as sf, os
from scipy import signal
SR = 44100; OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'void-titan', 'sfx'); rng = np.random.default_rng(11)
def lp(x, c, o=2): return signal.sosfilt(signal.butter(o, c, 'low', fs=SR, output='sos'), x)
def bp(x, lo, hi): return signal.sosfilt(signal.butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def thump(n, f0, f1, dec): t = np.arange(n) / SR; ph = 2 * np.pi * (f1 * t + (f0 - f1) * (1 - np.exp(-t * 40)) / 40); return np.sin(ph) * np.exp(-t * dec)
def save(name, x, peak=0.8):
    x = x / (np.abs(x).max() + 1e-9) * peak; fo = int(0.02 * SR); x[-fo:] *= np.linspace(1, 0, fo)
    sf.write(os.path.join(OUT, name), x.astype('float32'), SR, format='MP3', subtype='MPEG_LAYER_III')
# low health: lub-dub, a soft chest thump pair, dark and short so it can repeat about once a second without fatigue
n = int(0.9 * SR); x = np.zeros(n)
for at, amp in ((0.0, 1.0), (0.2, 0.75)):
    i = int(at * SR); y = thump(int(0.3 * SR), 70, 42, 16) * amp; y += lp(rng.standard_normal(len(y)), 220) * np.exp(-np.arange(len(y)) / SR * 40) * 0.25 * amp; x[i:i + len(y)] += y
save('lowhp_1.mp3', lp(x, 400), 0.75)
# boss wind-up: a growl that climbs for 1.0 s (filtered noise sweeping up under a rising low tone), then a hard sub-drop so the hit lands
def windup(seed, f_lo, f_hi):
    r = np.random.default_rng(seed); n = int(1.35 * SR); t = np.arange(n) / SR; rise = np.clip(t / 1.0, 0, 1)
    tone = np.sin(2 * np.pi * np.cumsum(f_lo * (f_hi / f_lo) ** rise) / SR) * rise ** 1.5
    nz = bp(r.standard_normal(n), 120, 900) * (0.3 + 0.7 * rise) * (1 + 0.5 * np.sin(2 * np.pi * (6 + 10 * rise) * t))   # a snarl that speeds up
    env = np.where(t < 1.0, 1.0, np.exp(-(t - 1.0) * 25)); y = (tone * 0.7 + nz * 0.5) * env
    i = int(1.0 * SR); d = thump(int(0.35 * SR), 90, 38, 11) * 1.2; y[i:i + len(d)] += d
    return lp(y, 2600)
save('windup_1.mp3', windup(3, 55, 150)); save('windup_2.mp3', windup(5, 48, 190))
print('cues ok')
