"""Chunky Puck sound pack: python hockey/tools/make_sound.py
Horn, crowd bed, skates, organ calls and both tunes are written and rendered here (original). Hits, whistle, cheers and menu clicks are copied from the site's own packs."""
import os, json, shutil, subprocess, numpy as np, soundfile as sf
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..')); OUT = os.path.join(HERE, '..', 'sfx'); os.makedirs(OUT, exist_ok=True)
SR = 32000; FF = __import__('imageio_ffmpeg').get_ffmpeg_exe(); rng = np.random.default_rng(1988); ev = {}
def filt(x, f, kind): return signal.sosfilt(signal.butter(2, f, kind, fs=SR, output='sos'), x)
def room(x, wet=.22, sec=1.4):
    n = int(sec * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 4.2); ir = filt(ir, 3800, 'low'); ir /= np.sqrt((ir ** 2).sum()); return np.concatenate([x, np.zeros(n)]) + wet * np.pad(signal.fftconvolve(x, ir), (0, 1))[:len(x) + n]
def save(name, x, rms=-20, loop=False, br='80k'):
    x = x - x.mean(); r = np.sqrt((x ** 2).mean()); x = x * 10 ** (rms / 20) / r; x = np.tanh(x * 1.1) / 1.1; pk = np.abs(x).max(); x = x * min(1, .89 / pk)
    if not loop: a = int(.003 * SR); b = int(.04 * SR); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b)
    w = os.path.join(OUT, name + '.wav'); sf.write(w, x, SR); subprocess.run([FF, '-y', '-v', 'error', '-i', w, '-ac', '1', '-b:a', br, os.path.join(OUT, name + '.mp3')], check=True); os.remove(w)
def add(name, files, **o): ev[name] = dict(files=files, **o)
def copy(name, src, **o):
    fs = []
    for i, s in enumerate(src): f = f'{name}-{i + 1}.mp3'; shutil.copyfile(os.path.join(ROOT, s), os.path.join(OUT, f)); fs.append(f)
    add(name, fs, **o)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def tri(ph): return 2 / np.pi * np.arcsin(np.sin(ph))
def pulse(ph, d=.25): x = np.zeros_like(ph)          # a pulse without harsh top: added harmonics
def pulse(ph, d=.25, n=11): return sum(np.sin(np.pi * k * d) / k * np.cos(k * ph) for k in range(1, n)) * .9
def env(n, a=.006, r=.06, dec=None):
    e = np.ones(n) if dec is None else np.exp(-np.arange(n) / SR / dec); q = min(n, int(a * SR)); e[:q] *= np.linspace(0, 1, q); q = min(n, int(r * SR)); e[-q:] *= np.linspace(1, 0, q); return e
def organ(n, midi, vib=5.8):
    t = np.arange(n) / SR; f = hz(midi) * (1 + .0045 * np.sin(2 * np.pi * vib * t)); ph = 2 * np.pi * np.cumsum(f) / SR; return sum(a * np.sin(h * ph) for h, a in [(.5, .5), (1, 1), (2, .6), (3, .4), (4, .28), (6, .16), (8, .1)]) / 2.4

# goal horn: three big detuned reeds
t = np.arange(int(2.3 * SR)) / SR; h = np.zeros_like(t)
for f0 in (185, 233, 277, 370):
    for d in (.994, 1, 1.007): ph = 2 * np.pi * np.cumsum(f0 * d * (1 - .04 * np.exp(-t * 14))) / SR; h += signal.sawtooth(ph)
h = filt(filt(h, 2600, 'low'), 120, 'high') * env(len(t), .03, .35); save('horn', room(h, .3), -15); add('horn', ['horn.mp3'], gain=.55, pitch=0, max=1)
b = h[:int(.75 * SR)].copy() * env(int(.75 * SR), .02, .12); save('buzzer', room(b, .25), -16); add('buzzer', ['buzzer.mp3'], gain=.4, pitch=.01, max=1)
# crowd bed (loop): many soft voices plus air; ends cross-faded
def crowd(sec, bright):
    n = int(sec * SR); x = filt(rng.standard_normal(n), [220, 900 if not bright else 1500], 'band') * .8
    for i in range(90 if not bright else 170):
        L = int(rng.uniform(.3, 1.3) * SR); s = int(rng.uniform(0, n)); tt = np.arange(L) / SR; f = rng.uniform(130, 330) * (1.3 if bright else 1); src = signal.sawtooth(2 * np.pi * f * (tt + .01 * np.sin(2 * np.pi * rng.uniform(3, 6) * tt))) + .4 * rng.standard_normal(L)
        c = rng.choice([520, 660, 760, 1050]); v = filt(src, [c * .8, c * 1.25], 'band') * np.hanning(L) * rng.uniform(.2, 1); idx = (s + np.arange(L)) % n; x[idx] += v * .7
    sw = 1 + .22 * np.sin(2 * np.pi * np.arange(n) / n * 3) ; return x * sw
def loopfade(x, sec=.5): k = int(sec * SR); a = x[:k] * np.sqrt(np.linspace(0, 1, k)) + x[-k:] * np.sqrt(np.linspace(1, 0, k)); return np.concatenate([a, x[k:-k]])
save('crowd', loopfade(crowd(11, False)), -26, True, '64k'); add('crowd', ['crowd.mp3'], gain=.5, pitch=0, loop=True, bus='amb')
save('crowdhot', loopfade(crowd(9, True)), -24, True, '64k'); add('crowdhot', ['crowdhot.mp3'], gain=1.0, pitch=0, loop=True, bus='amb')
for i in range(3):
    n = int(1.3 * SR); x = crowd(1.3, True) * np.hanning(n) ** .7; k = np.linspace(1.12, .8, n); pos = np.cumsum(k); x = np.interp(pos, np.arange(n), x, right=0); save(f'ooh-{i + 1}', room(x, .2, .8), -21, False, '64k')
add('ooh', ['ooh-1.mp3', 'ooh-2.mp3', 'ooh-3.mp3'], gain=.6, pitch=.05, max=1)
# skates: a bright scrape with a wobble (carve), and a hard stop
for i in range(4):
    n = int((.16 + .03 * i) * SR); x = filt(rng.standard_normal(n), [2300 + 300 * i, 7800], 'band') * np.hanning(n) ** .8 * (1 + .5 * np.sin(np.arange(n) / SR * 2 * np.pi * (38 + 9 * i))); save(f'skate-{i + 1}', x, -27, False, '64k')
add('skate', [f'skate-{i + 1}.mp3' for i in range(4)], gain=.3, pitch=.12, max=4)
for i in range(3):
    n = int(.42 * SR); e = env(n, .01, .3, .16); x = (filt(rng.standard_normal(n), [1400, 9000], 'band') + .6 * filt(rng.standard_normal(n), [500, 1200], 'band')) * e; save(f'stop-{i + 1}', x, -22, False, '64k')
add('stop', ['stop-1.mp3', 'stop-2.mp3', 'stop-3.mp3'], gain=.42, pitch=.08, max=2)
# stick on puck: a wooden knock with ice under it
for i in range(4):
    n = int(.17 * SR); tt = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * (1 + .03 * i) * tt) * np.exp(-tt * d) for f, a, d in [(640, 1, 55), (1130, .7, 80), (1870, .5, 120), (310, .7, 40)]) + .9 * filt(rng.standard_normal(n), [1500, 6000], 'band') * np.exp(-tt * 150); save(f'stick-{i + 1}', room(x, .12, .35), -21, False, '64k')
add('stick', [f'stick-{i + 1}.mp3' for i in range(4)], gain=.5, pitch=.06, max=3)
for i in range(3):
    n = int(.34 * SR); tt = np.arange(n) / SR; x = 1.3 * np.sin(2 * np.pi * np.cumsum(150 * np.exp(-tt * 9) + 70) / SR) * np.exp(-tt * 13) + sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-tt * d) for f, a, d in [(520, .8, 38), (910, .7, 55), (1700, .5, 90)]) + 1.4 * filt(rng.standard_normal(n), [900, 7000], 'band') * np.exp(-tt * 60); save(f'slap-{i + 1}', room(x, .22, .7), -17)
add('slap', ['slap-1.mp3', 'slap-2.mp3', 'slap-3.mp3'], gain=.62, pitch=.05, max=2)
for i in range(3):
    n = int(.9 * SR); tt = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * (1 + .02 * i) * tt) * np.exp(-tt * d) for f, a, d in [(1180, 1, 5), (2310, .7, 7), (3420, .5, 9), (4710, .35, 14)]); save(f'post-{i + 1}', room(x, .3, .8), -20)
add('post', ['post-1.mp3', 'post-2.mp3', 'post-3.mp3'], gain=.5, pitch=.02, max=1)
# organ calls for the rink
def line(notes, bpm, chord=None):
    q = 60 / bpm; out = np.zeros(int((sum(d for _, d in notes) * q + .6) * SR)); p = 0
    for m, d in notes:
        n = int(d * q * SR * .93)
        for k in (m if isinstance(m, tuple) else (m,)):
            if k: out[p:p + n] += organ(n, k) * env(n, .008, .05)
        p += int(d * q * SR)
    return out
calls = [[((55, 67), .5), ((58, 70), .5), ((62, 74), .5), ((65, 77), .5), ((67, 79), 1.5)], [((60, 72), .34), ((60, 72), .33), ((64, 76), .33), ((62, 74), .5), ((67, 79), .5), ((60, 64, 72), 1.6)], [((57, 69), .5), ((60, 72), .25), ((57, 69), .25), ((64, 76), .5), ((62, 74), .5), ((65, 69, 77), 1.4)]]
for i, c in enumerate(calls): save(f'organ-{i + 1}', room(line(c, 128), .35, 1.8), -20)
add('organ', ['organ-1.mp3', 'organ-2.mp3', 'organ-3.mp3'], gain=.6, pitch=0, max=1)
save('win', room(line([((60, 64, 67, 72), .5), ((60, 64, 67, 72), .25), ((62, 65, 69, 74), .25), ((64, 67, 72, 76), .75), ((62, 67, 71, 74), .25), ((60, 64, 67, 72, 79), 2.6)], 126), .35, 1.8), -18); add('win', ['win.mp3'], gain=.6, pitch=0, max=1)
save('lose', room(line([((57, 60, 64), .5), ((55, 58, 62), .5), ((53, 56, 60), .5), ((52, 55, 60), 2)], 100), .35, 1.8), -19); add('lose', ['lose.mp3'], gain=.55, pitch=0, max=1)

# the two tunes: pulse lead, second pulse, round bass, brushed drums, a breath of organ. Written for this game.
def tune(bpm, bars, chords, melody, busy):
    q = 60 / bpm * SR; N = int(bars * 4 * q); lead = np.zeros(N); har = np.zeros(N); bass = np.zeros(N); dr = np.zeros(N); pad = np.zeros(N)
    def put(tr, at, x): i = int(at * q); idx = (i + np.arange(len(x))) % N; tr[idx] += x
    def note(m, d, kind):
        n = int(d * q * .92); tt = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(hz(m) * (1 + .004 * np.sin(2 * np.pi * 5.5 * tt) * np.minimum(1, tt * 5))) / SR; return (pulse(ph, .25) if kind == 'l' else pulse(ph, .5, 7) if kind == 'h' else tri(ph) * 1.2 + .25 * np.sin(ph / 1)) * env(n, .005, .05, .55 if kind != 'b' else .5)
    for b in range(bars):
        root, tri3 = chords[b % len(chords)]
        for k in range(8): put(bass, b * 4 + k * .5, note(root - 12 + (12 if k % 4 == 3 else 7 if k == 6 else 0), .45, 'b'))
        for k in range(8 if busy else 4): st = k * (.5 if busy else 1) + (0 if busy else .5); put(har, b * 4 + st, note(root + 12 + tri3[k % 3], .22, 'h') * .8)
        n = int(4 * q); put(pad, b * 4, sum(organ(n, root + 12 + i) for i in tri3) * env(n, .08, .2) * .5)
        for k in range(4):
            n = int(.16 * SR); tt = np.arange(n) / SR
            if k % 2 == 0: put(dr, b * 4 + k, np.sin(2 * np.pi * np.cumsum(110 * np.exp(-tt * 22) + 46) / SR) * np.exp(-tt * 17) * 1.5)
            else: put(dr, b * 4 + k, (filt(rng.standard_normal(n), [900, 6500], 'band') * np.exp(-tt * 26) + .5 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 34)) * 1.0)
        for k in range(8): n = int(.05 * SR); put(dr, b * 4 + k * .5, filt(rng.standard_normal(n), 6500, 'high') * np.exp(-np.arange(n) / SR * 80) * (.35 if k % 2 else .2))
        if b % 4 == 3:
            for k in range(3): n = int(.12 * SR); tt = np.arange(n) / SR; put(dr, b * 4 + 3.25 + k * .25, filt(rng.standard_normal(n), [700, 5000], 'band') * np.exp(-tt * 34) * .7)
    at = 0
    for m, d in melody:
        if m: put(lead, at, note(m, d, 'l'))
        at += d
    mix = .5 * filt(lead, 5200, 'low') + .2 * filt(har, 4200, 'low') + .62 * filt(bass, 1400, 'low') + .5 * dr + .13 * pad; n = int(1.1 * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 5.5); ir = filt(ir, 3500, 'low'); ir /= np.sqrt((ir ** 2).sum())
    w = np.fft.irfft(np.fft.rfft(mix) * np.fft.rfft(np.pad(ir, (0, max(0, N - n)))[:N]), N); return mix + .14 * w
M, m_ = (0, 4, 7), (0, 3, 7)
mel = [(76, .75), (74, .25), (72, .5), (67, .5), (69, .5), (72, .5), (74, 1), (72, .75), (69, .25), (65, .5), (69, .5), (72, 1), (0, 1), (74, .75), (76, .25), (77, .5), (74, .5), (71, .5), (74, .5), (79, 1), (76, .5), (74, .5), (72, 1), (0, 2),
       (76, .75), (77, .25), (79, .5), (76, .5), (72, .5), (76, .5), (81, 1), (79, .75), (77, .25), (76, .5), (74, .5), (77, 1), (0, 1), (74, .5), (71, .5), (74, .5), (77, .5), (79, .5), (77, .5), (76, .5), (74, .5), (72, 1.5), (67, .5), (72, 1), (0, 1)]
ch = [(48, M), (53, M), (55, M), (48, M), (45, m_), (53, M), (55, M), (48, M)]
save('music-menu', tune(126, 16, ch, mel + [(k + 12 if k and k < 74 else k, d) for k, d in mel], False), -21, True, '96k'); add('music.menu', ['music-menu.mp3'], gain=.42, pitch=0, loop=True, bus='music')
mel2 = [(69, .5), (72, .5), (76, .5), (72, .5), (74, .5), (71, .5), (67, 1), (0, .5), (69, .5), (72, .5), (74, .5), (76, 1.5), (0, .5), (77, .5), (76, .5), (74, .5), (72, .5), (74, 1), (76, .5), (71, .5), (72, .5), (71, .5), (69, 1), (0, 2),
        (81, .5), (79, .5), (76, .5), (72, .5), (74, .5), (76, .5), (79, 1), (0, .5), (77, .5), (76, .5), (74, .5), (72, 1.5), (0, .5), (69, .5), (71, .5), (72, .5), (74, .5), (76, .5), (74, .5), (71, .5), (68, .5), (69, 2), (0, 2)]
ch2 = [(45, m_), (43, M), (53, M), (48, M), (50, m_), (52, M), (45, m_), (45, m_)]
save('music-play', tune(144, 16, ch2, mel2 + [(0, 16)] + mel2[:0] + [(69, .5), (0, .5), (69, .5), (71, .5), (72, 1), (0, 1), (71, .5), (0, .5), (71, .5), (72, .5), (74, 1), (0, 1), (76, .5), (74, .5), (72, .5), (71, .5), (69, 2)], True), -22, True, '96k'); add('music.play', ['music-play.mp3'], gain=.24, pitch=0, loop=True, bus='music')

copy('whistle', ['audio/party/whistle-1.mp3', 'audio/party/whistle-2.mp3', 'audio/party/whistle-3.mp3'], gain=.5, pitch=.02, max=1)
copy('cheer', ['audio/party/cheer-1.mp3', 'audio/party/cheer-2.mp3', 'audio/party/cheer-3.mp3'], gain=.7, pitch=.03, max=2)
copy('cheers', ['audio/party/cheerS-1.mp3', 'audio/party/cheerS-2.mp3'], gain=.5, pitch=.04, max=1)
copy('bank', [f'air-hockey/sfx/puck-{i}.mp3' for i in (1, 2, 3, 4)], gain=.45, pitch=.08, max=3)
copy('thud', [f'audio/arcade/sfx/thump-{i}.mp3' for i in (1, 2, 3, 4)], gain=.8, pitch=.06, max=3)
copy('crush', ['volley/sfx/crush-1.mp3', 'volley/sfx/crush-2.mp3'], gain=.75, pitch=.06, max=2)
copy('shove', [f'volley/sfx/bump-{i}.mp3' for i in (1, 2, 3, 4, 5, 6)], gain=.42, pitch=.12, max=4)
copy('click', ['audio/ui/ui_click-1.mp3', 'audio/ui/ui_click-2.mp3', 'audio/ui/ui_click-3.mp3'], gain=.6, pitch=.03, max=2)
copy('confirm', ['audio/ui/ui_confirm-1.mp3', 'audio/ui/ui_confirm-2.mp3'], gain=.6, pitch=0, max=1)
# round 2: a wrist shot (short, bright snap), a helmet and a stick clattering on the ice, and one more organ call (the long climb before a face-off)
for i in range(3):
    n = int(.2 * SR); tt = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * (1 + .04 * i) * tt) * np.exp(-tt * d) for f, a, d in [(980, 1, 70), (1740, .8, 100), (2900, .5, 150)]) + 1.2 * filt(rng.standard_normal(n), [2500, 9000], 'band') * np.exp(-tt * 95) + .35 * filt(rng.standard_normal(n), [1800, 6000], 'band') * np.exp(-((tt - .06) / .035) ** 2); save(f'snap-{i + 1}', room(x, .14, .4), -20, False, '64k')
add('snap', ['snap-1.mp3', 'snap-2.mp3', 'snap-3.mp3'], gain=.6, pitch=.06, max=2)
for i in range(3):
    n = int(.75 * SR); x = np.zeros(n); at = 0; g = 1.0
    for k in range(5):
        L = min(n - at, int(.16 * SR)); tt = np.arange(L) / SR; f = [430, 760, 1210][(k + i) % 3] * (1 + .05 * k); x[at:at + L] += g * (np.sin(2 * np.pi * f * tt) * np.exp(-tt * 48) + .7 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 75) + .5 * filt(rng.standard_normal(L), [1200, 5200], 'band') * np.exp(-tt * 110)); at += int((.17 * .72 ** k + .02) * SR); g *= .66
    save(f'clatter-{i + 1}', room(x, .16, .4), -22, False, '64k')
add('clatter', ['clatter-1.mp3', 'clatter-2.mp3', 'clatter-3.mp3'], gain=.45, pitch=.07, max=2)
save('organup', room(line([((48, 60), .5), ((50, 62), .5), ((52, 64), .5), ((53, 65), .5), ((55, 67), .25), ((57, 69), .25), ((59, 71), .25), ((60, 72), .25), ((59, 62, 67, 71), 1.6)], 150), .35, 1.6), -20); add('organup', ['organup.mp3'], gain=.5, pitch=0, max=1)
# round 4, what a real rink has and we lacked: loose glass over the boards, the goalkeeper's pads and glove, the net, sticks tapping the ice, the hall clapping, booing and groaning, the ice machine
for i in range(3):
    n = int(.95 * SR); tt = np.arange(n) / SR; x = .4 * np.sin(2 * np.pi * np.cumsum(92 * np.exp(-tt * 7) + 58) / SR) * np.exp(-tt * 12) + .5 * filt(rng.standard_normal(n), [180, 900], 'band') * np.exp(-tt * 22); at = .012
    for k in range(9):
        s = int(at * SR); L = n - s
        if L < 200: break
        u = np.arange(L) / SR; g = .75 * .74 ** k; x[s:] += g * (sum(a * np.sin(2 * np.pi * f * (1 + .05 * i) * u + k) * np.exp(-u * d) for f, a, d in [(310, .7, 26), (560, 1, 30), (940, .8, 38), (1630, .55, 50), (2480, .3, 70)]) + .6 * filt(rng.standard_normal(L), [900, 3600], 'band') * np.exp(-u * 90)); at += .052 * .9 ** k + rng.uniform(0, .012)
    save(f'glass-{i + 1}', room(x, .2, .6), -20, False, '64k')
add('glass', [f'glass-{i + 1}.mp3' for i in range(3)], gain=.6, pitch=.06, max=2)
for i in range(3):
    n = int(.26 * SR); tt = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(170 * np.exp(-tt * 26) + 84) / SR) * np.exp(-tt * 24) + 1.1 * filt(rng.standard_normal(n), [240, 1300 + 200 * i], 'band') * np.exp(-tt * 48) + .25 * filt(rng.standard_normal(n), [2500, 6000], 'band') * np.exp(-tt * 160); save(f'pad-{i + 1}', room(x, .14, .4), -18, False, '64k')
add('pad', [f'pad-{i + 1}.mp3' for i in range(3)], gain=.7, pitch=.06, max=2)
for i in range(2):
    n = int(.24 * SR); tt = np.arange(n) / SR; x = 1.5 * filt(rng.standard_normal(n), [700, 3300], 'band') * np.exp(-tt * 62) + .8 * np.sin(2 * np.pi * (330 + 40 * i) * tt) * np.exp(-tt * 45) + .5 * filt(rng.standard_normal(n), [400, 1800], 'band') * np.exp(-((tt - .05) / .022) ** 2); save(f'glove-{i + 1}', room(x, .16, .4), -19, False, '64k')
add('glove', ['glove-1.mp3', 'glove-2.mp3'], gain=.65, pitch=.05, max=1)
for i in range(2):
    n = int(.62 * SR); tt = np.arange(n) / SR; x = filt(rng.standard_normal(n), [1100, 6200], 'band') * np.exp(-((tt - .07) / .055) ** 2) * (1 + .7 * np.sin(2 * np.pi * 61 * tt)) + .55 * np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt * 14) + 66) / SR) * np.exp(-tt * 16) + sum(a * np.sin(2 * np.pi * f * np.maximum(0, tt - .05)) * np.exp(-np.maximum(0, tt - .05) * d) for f, a, d in [(505, .3, 11), (1290, .16, 15)]) * (tt > .05); save(f'net-{i + 1}', room(x, .18, .5), -19, False, '64k')
add('net', ['net-1.mp3', 'net-2.mp3'], gain=.7, pitch=.05, max=1)
for i in range(3):                                                             # two or three quick knocks: here, pass it to me
    n = int(.7 * SR); x = np.zeros(n)
    for k in range(2 + (i > 0)): s = int((.02 + k * (.15 + .02 * i)) * SR); L = n - s; u = np.arange(L) / SR; x[s:] += (1 - .12 * k) * (sum(a * np.sin(2 * np.pi * f * (1 + .04 * k) * u) * np.exp(-u * d) for f, a, d in [(520, 1, 60), (1010, .8, 90), (2200, .35, 140)]) + .6 * filt(rng.standard_normal(L), [1500, 5200], 'band') * np.exp(-u * 150))
    save(f'taps-{i + 1}', room(x, .2, .6), -23, False, '64k')
add('taps', [f'taps-{i + 1}.mp3' for i in range(3)], gain=.4, pitch=.05, max=2)
def claps(at, sec, people=46):                                                  # many hands, each a little early or late
    n = int(sec * SR); x = np.zeros(n)
    for a0 in at:
        for _ in range(people): s = int(max(0, a0 + rng.normal(0, .017)) * SR); L = min(n - s, int(.07 * SR)); u = np.arange(L) / SR; c = rng.uniform(900, 1900); x[s:s + L] += rng.uniform(.2, 1) * filt(rng.standard_normal(L), [c * .7, c * 1.5], 'band') * np.exp(-u * 75)
    return x
q = 60 / 132; beats = [0, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5, 6.5]; save('clap-1', room(claps([.05 + b * q for b in beats], 3.6), .34, 1.5), -21, False, '64k'); save('clap-2', room(claps([.05 + b * q for b in (0, 1, 2, 3, 4, 4.5, 5, 5.5, 6)], 3.4), .34, 1.5), -21, False, '64k'); add('clap', ['clap-1.mp3', 'clap-2.mp3'], gain=.6, pitch=.02, max=1, bus='amb')
def voices(sec, lo, hi, bend, forms, people=120):                               # a hall holding one vowel
    n = int(sec * SR); x = np.zeros(n); tt = np.arange(n) / SR
    for _ in range(people): f = rng.uniform(lo, hi) * (1 + bend * tt / sec) * (1 + .012 * np.sin(2 * np.pi * rng.uniform(3, 6) * tt + rng.uniform(0, 6))); s = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR + rng.uniform(0, 6)); d = rng.uniform(0, .22); x += s * np.clip((tt - d) / .18, 0, 1) * np.clip((sec - .1 - rng.uniform(0, .5) - tt) / .4, 0, 1) * rng.uniform(.3, 1)
    y = sum(a * filt(x, [f * .82, f * 1.2], 'band') for f, a in forms); return y / np.abs(y).max() + .1 * filt(rng.standard_normal(n), [300, 1800], 'band') * np.hanning(n)
save('boo', room(voices(1.9, 105, 210, -.1, [(330, 1), (760, .5), (2300, .05)]), .32, 1.4), -22, False, '64k'); add('boo', ['boo.mp3'], gain=.6, pitch=.03, max=1, bus='amb')
for i in range(2): save(f'groan-{i + 1}', room(voices(1.5, 120, 260, -.3, [(520 + 60 * i, 1), (930, .7), (2500, .08)]), .3, 1.4), -21, False, '64k')
add('groan', ['groan-1.mp3', 'groan-2.mp3'], gain=.7, pitch=.04, max=1, bus='amb')
n = int(4 * SR); tt = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(36 + 1.5 * np.sin(2 * np.pi * .5 * tt)) / SR; x = np.tanh(2.2 * sum(np.sin(k * ph + k * k) / k for k in (1, 2, 3, 4, 6, 8))) + .5 * filt(rng.standard_normal(n), [120, 700], 'band') * (1 + .8 * np.sin(ph)) + .22 * filt(rng.standard_normal(n), [1500, 5000], 'band')
x = filt(filt(x, 210, 'high'), 3200, 'low') + .25 * x; save('machine', loopfade(x), -24, True, '64k'); add('machine', ['machine.mp3'], gain=.4, pitch=0, loop=True, bus='amb')
json.dump({'events': ev, 'trimDb': 0}, open(os.path.join(OUT, 'sfx.json'), 'w'), indent=1)
open(os.path.join(OUT, 'CREDITS.md'), 'w').write("""# Where these sounds come from
Rendered for this game by hockey/tools/make_sound.py (own work, original tunes): horn, buzzer, crowd, crowdhot, ooh, skate, stop, stick, slap, post, organ, organup, snap, clatter, glass, pad, glove, net, taps, clap, boo, groan, machine, win, lose, music-menu, music-play.
Copied from this site's own packs, sources in the CREDITS.md there: whistle, cheer, cheers (audio/party), bank (air-hockey/sfx), thud (audio/arcade/sfx), crush, shove (volley/sfx), click, confirm (audio/ui).
""")
print(len(ev), 'events', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB')
