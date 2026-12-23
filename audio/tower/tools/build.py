"""Wobble Tower 3D sound: py -3 audio/tower/tools/build.py <out>. A wind loop, 4 crowd gasps, and a light beach tune in 3 stems that
fade out one by one as the tower grows. Everything here is synthesised (no third-party material); the crate cues stay in audio/arcade."""
import os, sys, json, subprocess, numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
SR = 32000; OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); FF = __import__('imageio_ffmpeg').get_ffmpeg_exe(); rng = np.random.default_rng(11)
def sos(x, kind, f): return signal.sosfilt(signal.butter(2, f, kind, fs=SR, output='sos'), x)
def norm(x, tgt):
    m = pyloudnorm.Meter(SR); l = m.integrated_loudness(np.pad(x, (0, max(0, SR // 2 - len(x)))).astype(np.float32)); x = x * 10 ** ((tgt - l) / 20); pk = np.abs(x).max(); return x * (.89 / pk) if pk > .89 else x
def save(name, x, tgt, fade=True):
    x = norm(x - x.mean(), tgt)
    if fade: x[:200] *= np.linspace(0, 1, 200); x[-640:] *= np.linspace(1, 0, 640)
    w = os.path.join(OUT, name + '.wav'); sf.write(w, x, SR); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-ac', '1', '-b:a', '64k', os.path.join(OUT, name + '.mp3')], check=True); os.remove(w)
def xfloop(x, xf):  # make x loop seamlessly: the tail fades into the head
    y = x[:-xf].copy(); y[:xf] = y[:xf] * np.linspace(0, 1, xf) + x[-xf:] * np.linspace(1, 0, xf); return y
ev = {}
# wind: filtered noise with slow gusts; the game raises gain and (via 'rate') pitch with height
n = 14 * SR; w = rng.standard_normal(n + 3 * SR); w = sos(w, 'band', [120, 1800]); g = 1 + .45 * np.sin(2 * np.pi * np.cumsum(.11 + .05 * sos(rng.standard_normal(len(w)), 'low', .5)) / SR); w = (w * g)[:n + 3 * SR]
save('wind', xfloop(w, 3 * SR), -30, False); ev['wind'] = dict(files=['wind.mp3'], gain=.5, pitch=0, loop=True, bus='amb')
# crowd gasp: a rising "ooh" from many voices: formant-filtered breathy noise, a bit different each time
def gasp(k):
    d = .8 + .1 * k; t = np.arange(int(d * SR)) / SR; out = 0
    for v in range(14):
        f0 = 170 * 2 ** rng.uniform(-.5, 1.1) * (1 + .15 * t / d + 0 * k); ph = 2 * np.pi * np.cumsum(f0 + 6 * np.sin(2 * np.pi * 5 * t + v)) / SR
        s = sum(np.sin((i + 1) * ph) / (i + 1) for i in range(8)) + .4 * rng.standard_normal(len(t)); s = sum(sos(s, 'band', [f * .9, f * 1.1]) for f in (500 + 80 * k, 1100, 2300)); out = out + s * np.roll(np.ones(len(t)), int(rng.uniform(0, .08) * SR))
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6; return out * e
for k in range(4): save('gasp-%d' % (k + 1), gasp(k), -24)
ev['gasp'] = dict(files=['gasp-%d.mp3' % i for i in range(1, 5)], gain=.55, pitch=.06, max=2, verb=.4)
# beach tune: 96 BPM, 8 bars, C - G - Am - F; three stems of the same length so they stay in step
BPM = 96; beat = 60 / BPM; bars = 8; total = int(bars * 4 * beat * SR)
CH = [(0, 4, 7), (7, 11, 14), (9, 12, 16), (5, 9, 12)]
def midi(m): return 440 * 2 ** ((m - 69) / 12)
def pluck(f, d=.5):
    t = np.arange(int(d * SR)) / SR; k = np.zeros(len(t)); s = sum(np.sin(2 * np.pi * f * h * t) / h ** 1.4 * np.exp(-t * (6 + 3 * h)) for h in range(1, 7)); return s
def put(buf, x, at_):
    i = int(at_ * SR); buf[i:i + len(x)] += x[:len(buf) - i]
A = np.zeros(total + SR); B = np.zeros(total + SR); C = np.zeros(total + SR)
for bar in range(bars):
    ch = CH[bar % 4]; b0 = bar * 4 * beat
    for j, off in enumerate((0, .5, 1, 1.5, 2, 2.5, 3, 3.5)):          # A: ukulele-like arpeggio
        put(A, pluck(midi(60 + ch[[0, 1, 2, 1, 0, 2, 1, 2][j] % 3]) , .45) * (1 if j % 2 == 0 else .7), b0 + off * beat)
    for j in range(8):                                                   # B: a shaker and a soft bass
        sh = sos(rng.standard_normal(int(.07 * SR)), 'high', 5000) * np.exp(-np.arange(int(.07 * SR)) / SR * 60) * (1 if j % 2 else .5); put(B, sh * .8, b0 + j * .5 * beat)
    for off in (0, 2):
        t = np.arange(int(1.6 * beat * SR)) / SR; put(B, np.sin(2 * np.pi * midi(36 + ch[0]) * t) * np.exp(-t * 2.2) * .9, b0 + off * beat)
    t = np.arange(int(4 * beat * SR)) / SR                               # C: a warm pad
    pad = sum(np.sin(2 * np.pi * midi(60 + c) * t) + .5 * np.sin(2 * np.pi * midi(60 + c) * 2.003 * t) for c in ch) * np.sin(np.pi * np.clip(t / t[-1], 0, 1)) ** .8; put(C, sos(pad, 'low', 1800) * .3, b0)
for nm, st, lv in (('beach_a', A, -26), ('beach_b', B, -28), ('beach_c', C, -30)):
    x = st[:total + SR]; x = np.concatenate([x[:total]]); x[:total] += 0; tail = st[total:total + SR]; x[:len(tail)] += tail   # the ringing tail wraps onto the start
    save(nm, x, lv, False); ev[nm] = dict(files=[nm + '.mp3'], gain=.5, pitch=0, loop=True, bus='music')
ev['beach_a']['gain'] = ev['beach_b']['gain'] = ev['beach_c']['gain'] = .5
json.dump(dict(events=ev, trimDb=0), open(os.path.join(OUT, 'sfx.json'), 'w'), indent=1)
open(os.path.join(OUT, 'CREDITS.md'), 'w').write('# Wobble Tower sound\nAll files (wind loop, crowd gasps, beach tune stems) are synthesised by audio/tower/tools/build.py; nothing third-party. The crate cues come from audio/arcade.\n')
print('done', len(os.listdir(OUT)))
