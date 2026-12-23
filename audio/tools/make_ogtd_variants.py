# 3 extra versions of OG TD's frequent single-recording sounds (bow, cannon, hit, boom): different pitch/tilt/tail, same CC0 source. py -3 make_ogtd_variants.py <ogtd dir>
import sys, os, subprocess, numpy as np, soundfile as sf, imageio_ffmpeg
from scipy import signal
FF = imageio_ffmpeg.get_ffmpeg_exe(); root = sys.argv[1]; SRC = dict(bow='bombThrown', cannon='cannonOwn', hit='hitShip', boom='bombBlast-1')
# (speed factor, lowpass Hz or 0, highpass Hz or 0, gain, echo ms)
V = [(0.84, 0, 0, 1.0, 0), (1.18, 7000, 80, .95, 0), (0.93, 4500, 0, 1.0, 35)]
for k, n in SRC.items():
    tmp = f'{root}/_t.wav'; subprocess.run([FF, '-v', 'error', '-y', '-i', f'{root}/assets/sound/{n}.ogg', '-ac', '1', '-ar', '44100', tmp], check=True); x, sr = sf.read(tmp)
    for i, (sp, lpc, hpc, g, ech) in enumerate(V, 1):
        y = signal.resample(x, int(len(x) / sp))
        if lpc: y = signal.sosfilt(signal.butter(2, lpc, 'low', fs=sr, output='sos'), y)
        if hpc: y = signal.sosfilt(signal.butter(2, hpc, 'high', fs=sr, output='sos'), y)
        if ech: d = int(ech * sr / 1000); y[d:] += .3 * y[:-d]
        pk = np.abs(x).max(); y = y / max(np.abs(y).max(), 1e-6) * pk * g; sf.write(tmp, y.astype('float32'), sr)
        subprocess.run([FF, '-v', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', '80k', f'{root}/sfx/{k}v-{i}.mp3'], check=True)
os.remove(f'{root}/_t.wav'); print('ok')
