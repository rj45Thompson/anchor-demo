# More takes for the frequent arcade sounds: pitch/tilt/short-echo variants of the existing takes, level-matched. py -3 make_variants.py <sfx dir>
import sys, json, numpy as np, soundfile as sf, pyloudnorm as pl
from scipy import signal
d = sys.argv[1]; SR = 44100; M = pl.Meter(SR); j = json.load(open(d + '/sfx.json'))
WANT = {'gold': 4, 'wrong': 4, 'streak': 3, 'grab': 3, 'cheer': 2, 'win': 2, 'lose': 2}
V = [(0.88, 0, 90, 0), (1.12, 6500, 0, 0), (0.95, 3800, 0, 30), (1.06, 0, 120, 25)]   # speed, lowpass, highpass, echo ms
def lufs(y): return M.integrated_loudness(np.pad(y, (0, max(0, SR // 2 - len(y)))))
for ev, n in WANT.items():
    files = j['events'][ev]['files']; base = [f for f in files if '-v' not in f]; k = 0
    while len(files) < n:
        src = base[k % len(base)]; sp, lpc, hpc, ech = V[k % len(V)]; k += 1
        x, sr = sf.read(f'{d}/{src}'); x = x if x.ndim == 1 else x.mean(1); l0 = lufs(x); pk0 = np.abs(x).max()
        y = signal.resample(x, int(len(x) / sp))
        if lpc: y = signal.sosfilt(signal.butter(2, lpc, 'low', fs=SR, output='sos'), y)
        if hpc: y = signal.sosfilt(signal.butter(2, hpc, 'high', fs=SR, output='sos'), y)
        if ech: e = int(ech * SR / 1000); y[e:] += .3 * y[:-e]
        y = y * 10 ** ((l0 - lufs(y)) / 20); pk = np.abs(y).max()
        if pk > pk0: y = y * pk0 / pk
        y[-200:] *= np.linspace(1, 0, 200)
        name = f'{ev}-{len(files) + 1}.mp3'; sf.write(f'{d}/{name}', y.astype('float32'), SR, format='MP3', subtype='MPEG_LAYER_III', compression_level=.6); files.append(name); print(name, 'from', src)
json.dump(j, open(d + '/sfx.json', 'w', newline='\n'), indent=1)
