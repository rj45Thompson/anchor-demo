# The robot's voice: one recorded marimba tone, bent up or down and opened like a mouth, and an electric motor winding up. No synthesis.
# py -3 minebot/tools/make_robot_voice.py   (writes minebot/sfx/bot*.mp3 and their lines in sfx.json; run it after make_sfx.py)
import glob, json, os
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
S, OUT = 'D:/_sonniss/raw/*/**/', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sfx')
def load(name):
    x, r = sf.read(glob.glob(S + name, recursive=True)[0]); x = x.mean(1) if x.ndim > 1 else x
    if r != 44100: x = signal.resample_poly(x, 44100, r)
    a = np.argmax(np.abs(x) > 0.03 * np.abs(x).max()); return x[a:] / np.abs(x).max()
def bend(x, secs, p0, p1, curve=1.0):   # speed goes from p0 to p1 semitones while it plays
    n = int(secs * 44100); u = np.linspace(0, 1, n) ** curve; rate = 2 ** ((p0 + (p1 - p0) * u) / 12); at = np.cumsum(rate) - rate[0]; return np.interp(at, np.arange(len(x)), x, right=0)
def mouth(x, f0, f1, q=1.6):   # a resonance that moves: the vowel
    out, z, n = np.zeros(len(x)), None, 128
    for i in range(0, len(x), n):
        u = np.sin(min(1, i / len(x)) * np.pi); b, a = signal.iirpeak(f0 + (f1 - f0) * u, q, 44100); z = np.zeros(2) if z is None else z; out[i:i + n], z = signal.lfilter(b, a, x[i:i + n], zi=z)
    return x * 0.45 + out * 1.3
def done(x, name, lufs=-20.0):
    n = len(x); a, b = int(0.004 * 44100), int(min(0.05, n / 44100 * 0.35) * 44100); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b) ** 1.5; pad = np.concatenate([x, np.zeros(max(0, 22050 - n))])
    x = x * 10 ** ((lufs - pyloudnorm.Meter(44100).integrated_loudness(np.tile(pad, 3))) / 20); m = np.abs(x).max(); x = x * min(1, 0.8 / m); sf.write(os.path.join(OUT, name), x, 44100, format='MP3'); f = np.abs(np.fft.rfft(x * np.hanning(n), 32768)); print(name, round(n / 44100, 2), 's peak', round(float(np.abs(x).max()), 2), 'main tone', int(f.argmax() * 44100 / 32768), 'Hz')
tone, motor = load('marimba_tone_007.wav'), load('rotator_motor_012.wav')
f = np.abs(np.fft.rfft(tone[:22050] * np.hanning(22050), 65536)); base = f.argmax() * 44100 / 65536; up = 12 * np.log2(620 / base); print('tone', round(base), 'Hz')
done(mouth(bend(tone, 0.15, up, up + 1), 700, 1900), 'bot-1.mp3'); done(mouth(bend(tone, 0.19, up - 3, up + 5, 1.4), 600, 2400), 'bot_up-1.mp3'); done(mouth(bend(tone, 0.24, up + 3, up - 5, 0.8), 1700, 600), 'bot_dn-1.mp3')
done(bend(motor, 0.95, -9, 5, 1.3) * np.sin(np.linspace(0.15, np.pi, int(0.95 * 44100))), 'bot_hum-1.mp3', -26.0)
p = os.path.join(OUT, 'sfx.json'); d = json.load(open(p)); e = d['events']
for k in ('bot', 'bot_up', 'bot_dn'): e[k] = {'files': [k + '-1.mp3'], 'gain': 0.5, 'pitch': 0.015, 'max': 6}
e['bot_hum'] = {'files': ['bot_hum-1.mp3'], 'gain': 0.5, 'pitch': 0.02, 'max': 1}; json.dump(d, open(p, 'w'), indent=1)
c = os.path.join(OUT, 'CREDITS.md'); t = open(c, encoding='utf8').read(); line = '\nThe robot (bot*.mp3, by `minebot/tools/make_robot_voice.py`): Sonniss GDC 2019: 3maze - UI FX/marimba_tone_007.wav (bent) and 3maze - Electric Motors/rotator_motor_012.wav (wound up).\n'
if 'make_robot_voice' not in t: open(c, 'w', encoding='utf8', newline='').write(t.rstrip() + '\n' + line)
