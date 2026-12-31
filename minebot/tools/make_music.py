# Original music for Minebot, made here (no samples): three loops in A minor. Adds them to minebot/sfx/sfx.json.  py -3 minebot/tools/make_music.py
import json, os, sys, numpy as np, soundfile as sf
from scipy import signal
SR = 44100; OUT = os.path.join(os.path.dirname(__file__), '..', 'sfx')
rng = np.random.default_rng(7)
def f(n): return 440 * 2 ** ((n - 69) / 12)
def env(n, a, d, s, r, sus):
    e = np.concatenate([np.linspace(0, 1, max(1, int(a * SR))), np.linspace(1, s, max(1, int(d * SR))), np.full(max(0, int(sus * SR)), s), np.linspace(s, 0, max(1, int(r * SR)))]); return e[:n] if len(e) >= n else np.pad(e, (0, n - len(e)))
def saw(fr, n, det=0.004):
    t = np.arange(n) / SR; y = 0
    for d in (-det, 0, det): y = y + 2 * ((t * fr * (1 + d)) % 1) - 1
    return y / 3
def lp(x, c): return signal.sosfilt(signal.butter(2, c, 'low', fs=SR, output='sos'), x)
def note(mix, t, midi, dur, amp, cut=2400, a=0.01, kind='saw'):
    n = int((dur + 0.35) * SR); fr = f(midi)
    y = saw(fr, n) if kind == 'saw' else np.sin(2 * np.pi * fr * np.arange(n) / SR)
    y = lp(y, cut) * env(n, a, 0.12, 0.55, 0.3, max(0, dur - a - 0.12)) * amp
    i = int(t * SR); mix[i:i + n] += y[:max(0, min(n, len(mix) - i))]
def kick(mix, t, amp=0.9):
    n = int(0.28 * SR); tt = np.arange(n) / SR; y = np.sin(2 * np.pi * (45 * tt + 70 * (1 - np.exp(-tt * 28)) / 28 * 0 + 60 * (1 - np.exp(-tt * 25)) / 25)) * np.exp(-tt * 14) * amp; i = int(t * SR); mix[i:i + n] += y[:max(0, min(n, len(mix) - i))]
def hat(mix, t, amp=0.18, dec=60):
    n = int(0.08 * SR); y = signal.sosfilt(signal.butter(2, 6500, 'high', fs=SR, output='sos'), rng.standard_normal(n)) * np.exp(-np.arange(n) / SR * dec) * amp; i = int(t * SR); mix[i:i + n] += y[:max(0, min(n, len(mix) - i))]
def render(bpm, bars, chords, arp, drums, pad_amp, bass_amp, name):
    beat = 60 / bpm; total = bars * 4 * beat; mix = np.zeros(int((total + 3) * SR))
    for b in range(bars):
        root, tri = chords[b % len(chords)]; t0 = b * 4 * beat
        for k in tri: note(mix, t0, k, 4 * beat, pad_amp, cut=1300, a=0.4)
        for s in range(8):
            if bass_amp: note(mix, t0 + s * beat / 2, root - 24, beat / 2 * 0.9, bass_amp, cut=500, a=0.005)
        if arp:
            for s in range(16):
                m = tri[(s * 2 + (s // 4)) % len(tri)] + 12 * ((s // 3) % 2)
                if s % 4 != 3 or arp > 1: note(mix, t0 + s * beat / 4, m + 12, beat / 4 * 0.8, 0.05 * arp, cut=3200 + 600 * arp, a=0.003)
        if drums:
            for s in range(4): kick(mix, t0 + s * beat, 0.55 if drums == 1 else 0.8)
            for s in range(8 * drums): hat(mix, t0 + s * beat / (2 * drums) + (beat / 4 if drums == 1 else 0), 0.10 + 0.04 * (s % 2))
    n = int(total * SR); loop = mix[:n].copy(); tail = mix[n:n + int(3 * SR)]; loop[:len(tail)] += tail   # tail wraps so the loop has no seam
    loop = signal.sosfilt(signal.butter(2, 30, 'high', fs=SR, output='sos'), loop)
    k = int(0.31 * SR); loop = loop + 0.28 * np.roll(loop, k) + 0.1 * np.roll(loop, 2 * k)  # echo, wraps with the loop
    loop = np.tanh(loop / np.abs(loop).max() * 1.3) * 0.85
    p = os.path.join(OUT, name + '.mp3'); sf.write(p, loop.astype('float32'), SR, format='MP3', subtype='MPEG_LAYER_III', compression_level=0.6); return name + '.mp3'
Am = (57, (57, 60, 64)); F = (53, (53, 57, 60)); C = (60, (60, 64, 67)); G = (55, (55, 59, 62)); Em = (52, (52, 55, 59)); Dm = (50, (50, 53, 57))
man = json.load(open(os.path.join(OUT, 'sfx.json')))
def boss(mix_name):   # low drums and a stubborn two-note bass; made on top of the fight tune's sound
    return render(140, 8, [Am, (56, (56, 59, 64)), Am, Dm], 1, 2, 0.1, 0.17, mix_name)
new = 'new' in sys.argv   # only the two later tunes: python make_music.py new
man['events']['music.tense'] = dict(files=[render(104, 8, [Am, Am, Dm, Em], 0, 1, 0.1, 0.12, 'music-tense')], gain=0.2, loop=True, bus='music')
man['events']['music.boss'] = dict(files=[boss('music-boss')], gain=0.22, loop=True, bus='music')
if new: json.dump(man, open(os.path.join(OUT, 'sfx.json'), 'w', newline='\n'), indent=1); sys.exit('two tunes ok')
man['events']['music.menu'] = dict(files=[render(78, 8, [Am, F, C, G], 0, 0, 0.12, 0.0, 'music-menu')], gain=0.22, loop=True, bus='music')
man['events']['music.mine'] = dict(files=[render(96, 8, [Am, F, C, Em], 1, 1, 0.08, 0.1, 'music-mine')], gain=0.2, loop=True, bus='music')
man['events']['music.fight'] = dict(files=[render(128, 8, [Am, Dm, F, G], 2, 2, 0.07, 0.13, 'music-fight')], gain=0.2, loop=True, bus='music')
json.dump(man, open(os.path.join(OUT, 'sfx.json'), 'w', newline='\n'), indent=1); print('music ok')
