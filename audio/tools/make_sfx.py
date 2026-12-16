"""Cut game-ready sound takes out of professional recordings.

    py -3 audio/tools/make_sfx.py <recipe.py> <output folder>

The recipe defines SRC (short name -> source file on disk) and EVENTS (event name -> dict with `takes` and the
runtime options). Every take is one or more layers cut from a source, processed, mixed, loudness-matched and written
as mono MP3 (the one format every browser's Web Audio decodes, iPhone included). Writes sfx.json for audio/sound.js
and CREDITS.md naming the source of every file. Needs numpy, scipy, soundfile (0.12+), pyloudnorm.

Licence: only feed it sources that find.py marks OK. Raw source files never go into the repo, only these cut clips.
"""
import os, sys, json, math, glob, runpy
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal

SR = 32000


def L(src, start=0.0, length=None, pitch=0, gain=0, delay=0.0, lp=None, hp=None, rev=False, fade=(0.003, 0.04), verb=None):
    """One layer. start/length in seconds of the source; pitch in semitones (down = longer); gain in dB; delay in seconds."""
    return dict(src=src, start=start, length=length, pitch=pitch, gain=gain, delay=delay, lp=lp, hp=hp, rev=rev, fade=fade, verb=verb)


_cache = {}


def load(path):
    if path not in _cache:
        x, sr = sf.read(path, always_2d=True, dtype='float64')
        _cache[path] = (x.mean(1), sr)
    return _cache[path]


def reverb(x, seconds, mix):
    rng = np.random.default_rng(7)
    n = int(SR * seconds)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (n / 6.5))
    ir = signal.sosfilt(signal.butter(2, 4500, 'low', fs=SR, output='sos'), ir)
    ir /= np.sqrt((ir ** 2).sum())
    wet = signal.fftconvolve(x, ir)
    out = wet * mix
    out[:len(x)] += x * (1 - mix * 0.5)
    return out


def layer(spec, src):
    path = src[spec['src']]
    x, sr = load(path)
    a = int(spec['start'] * sr)
    b = len(x) if spec['length'] is None else min(len(x), a + int(spec['length'] * sr))
    y = x[a:b]
    rate = 2 ** (spec['pitch'] / 12)
    frac = SR / (sr * rate)
    from fractions import Fraction
    f = Fraction(frac).limit_denominator(2000)
    y = signal.resample_poly(y, f.numerator, f.denominator)
    if spec['rev']:
        y = y[::-1].copy()
    if spec['hp']:
        y = signal.sosfilt(signal.butter(2, spec['hp'], 'high', fs=SR, output='sos'), y)
    if spec['lp']:
        y = signal.sosfilt(signal.butter(4, spec['lp'], 'low', fs=SR, output='sos'), y)
    fi, fo = (min(len(y) // 2, int(t * SR)) for t in spec['fade'])
    if fi:
        y[:fi] *= np.sin(np.linspace(0, math.pi / 2, fi)) ** 2
    if fo:
        y[-fo:] *= np.cos(np.linspace(0, math.pi / 2, fo)) ** 2
    pk = np.abs(y).max()
    if pk > 0:
        y = y / pk * 10 ** (spec['gain'] / 20)   # layer gains are relative to each layer at full scale
    if spec['verb']:
        y = reverb(y, *spec['verb'])
    return y, int(spec['delay'] * SR), path


def lufs(x):
    pad = x if len(x) >= int(0.41 * SR) else np.concatenate([x, np.zeros(int(0.41 * SR) - len(x))])
    return pyloudnorm.Meter(SR).integrated_loudness(pad)


def limit(x, ceiling=10 ** (-2.2 / 20)):
    """Look-ahead peak limiter: 3 ms attack, 60 ms release."""
    env = np.abs(x)
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    w = int(SR * 0.003)
    env = maximum_filter1d(env, size=w * 2 + 1)
    g = np.minimum(1.0, ceiling / np.maximum(env, 1e-9))
    g = -maximum_filter1d(-g, size=int(SR * 0.06))
    g = uniform_filter1d(g, size=w)
    return np.clip(x * g, -ceiling, ceiling)


def render(take, src, target):
    parts = [layer(s, src) for s in take]
    n = max(len(y) + d for y, d, _ in parts)
    mix = np.zeros(n)
    for y, d, _ in parts:
        mix[d:d + len(y)] += y
    mix = signal.sosfilt(signal.butter(2, 28, 'high', fs=SR, output='sos'), mix)
    # drop the silent tail
    loud = np.flatnonzero(np.abs(mix) > np.abs(mix).max() * 0.004)
    mix = mix[:min(n, loud[-1] + int(0.02 * SR))]
    l = lufs(mix)
    if np.isfinite(l):
        gain = 10 ** ((target - l) / 20)
        gain = min(gain, 10 ** ((-1.5 + 9) / 20) / np.abs(mix).max())   # never more than 9 dB into the limiter
        mix = mix * gain
    mix = limit(mix)
    fo = min(len(mix) // 4, int(0.015 * SR))
    mix[-fo:] *= np.linspace(1, 0, fo)
    return mix, sorted({p for *_, p in parts})


def main():
    recipe, out = sys.argv[1], sys.argv[2]
    ns = runpy.run_path(recipe, init_globals={'L': L})
    src = {}
    for k, pat in ns['SRC'].items():
        hit = glob.glob(pat, recursive=True)
        if not hit:
            sys.exit(f'source "{k}" not found: {pat}')
        src[k] = hit[0]
    os.makedirs(out, exist_ok=True)
    for old in glob.glob(os.path.join(out, '*.mp3')):
        os.remove(old)
    man = {'events': {}}
    rows, total = [], 0
    for name, ev in ns['EVENTS'].items():
        ev = dict(ev)
        takes = ev.pop('takes')
        target = ev.pop('lufs', -24 if ev.get('loop') else -17)
        files = []
        for i, take in enumerate(takes, 1):
            x, used = render(take, src, target)
            fn = f"{name.replace('.', '-')}-{i}.mp3"
            p = os.path.join(out, fn)
            sf.write(p, x.astype('float32'), SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=0.6)
            back, _ = sf.read(p)
            total += os.path.getsize(p)
            rows.append((fn, len(x) / SR, lufs(x), 20 * math.log10(np.abs(back).max() + 1e-9), used))
            files.append(fn)
        man['events'][name] = dict(files=files, **ev)
    json.dump(man, open(os.path.join(out, 'sfx.json'), 'w', newline='\n'), indent=1)

    def who(p):
        p = p.replace('\\', '/')
        if 'Sonniss.com - GDC 2019' in p:
            return 'Sonniss GDC 2019: ' + '/'.join(p.split('/')[-2:])
        if 'kenney' in p.lower() or 'rpg-audio' in p or 'impact-sounds' in p:
            return 'Kenney (CC0): ' + os.path.basename(p)
        return os.path.basename(p)
    with open(os.path.join(out, 'CREDITS.md'), 'w', encoding='utf8', newline='\n') as f:
        f.write('# Where these sounds come from\n\nWritten by `audio/tools/make_sfx.py`. Every file here is cut, pitched, layered and loudness-matched from the recordings named.\n'
                'Sonniss #GameAudioGDC 2019: royalty-free for use in games, no attribution required, not to be sold or passed on as a sound library. '
                'Kenney: CC0 1.0. See `audio/CREDITS.md`.\n\n| file | seconds | LUFS | peak dBFS | made from |\n|---|---|---|---|---|\n')
        for fn, d, l, pk, used in rows:
            f.write(f"| {fn} | {d:.2f} | {l:.1f} | {pk:.1f} | {'; '.join(who(u) for u in used)} |\n")
    print(f'{len(rows)} files, {len(man["events"])} events, {total / 1e6:.2f} MB -> {out}')
    bad = [(fn, round(pk, 1)) for fn, d, l, pk, _ in rows if pk > 0]
    print('over 0 dBFS after encoding:', bad)


if __name__ == '__main__':
    main()
