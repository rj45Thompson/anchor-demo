# Coloured rim lights on the front crowd's silhouettes in the three flat-look pictures (pink, cyan, amber, by position).
# py -3 jukebox/tools/crowdrim.py        (edits art/stage-*.webp in place from art-src copies if present)
import pathlib, numpy as np
from PIL import Image, ImageFilter
ART = pathlib.Path(__file__).resolve().parents[1] / 'art'
STRENGTH = {'calm': 0.6, 'mid': 0.8, 'hype': 1.0}
COLS = np.array([[255, 70, 200], [70, 200, 255], [255, 170, 60]], dtype=np.float32)
def region(w, h, kind):
    m = np.zeros((h, w), bool)
    if kind == 'wide':
        y0, y1 = int(h * 0.42), int(h * 0.64)
        m[y0:y1, :int(w * 0.265)] = True; m[y0:y1, int(w * 0.73):] = True
    else:
        y0, y1 = int(h * 0.463), int(h * 0.583)
        m[y0:y1, :int(w * 0.34)] = True; m[y0:y1, int(w * 0.66):] = True
        m[int(h * 0.495):, :int(w * 0.18)] = False; m[int(h * 0.495):, int(w * 0.82):] = False   # the amps
    return m
for kind in ('wide', 'tall'):
    for mood in ('calm', 'mid', 'hype'):
        f = ART / f'stage-{kind}-{mood}.webp'; src = ART / f'stage-{kind}-{mood}.src.png'
        if not src.exists(): Image.open(f).convert('RGB').save(src)   # the untouched picture, kept beside it (gitignored)
        im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); h, w = im.shape[:2]
        lum = im.mean(axis=2); dark = (lum < 30) & region(w, h, kind)
        up = np.zeros_like(dark); t = max(2, w // 300)
        up[t:] = dark[:-t]                                   # the pixel t rows above is dark: not an upper edge
        top = dark & ~up                                     # heads, hands and raised arms catch the light from above
        idx = (np.arange(w) // max(24, w // 14)) % 3
        col = COLS[idx][None, :, :].repeat(h, axis=0)
        rim = np.zeros((h, w, 3), np.float32); rim[top] = col[top]
        glow = np.asarray(Image.fromarray(rim.astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(2, w // 280)))).astype(np.float32)
        out = np.clip(im + (rim * 0.75 + glow * 1.3) * STRENGTH[mood], 0, 255).astype(np.uint8)
        Image.fromarray(out).save(f, 'WEBP', quality=58, method=6); print(kind, mood, f.stat().st_size // 1024, 'KB')
